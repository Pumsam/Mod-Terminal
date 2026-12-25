'use strict';

// Stage everything the Node sidecar needs into src-tauri/resources so Tauri
// can bundle it verbatim. The sidecar reuses the exact same business modules
// as the Electron build, so behaviour never diverges.

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dest = path.join(root, 'src-tauri', 'resources');

function rm(target) {
  fs.rmSync(target, { recursive: true, force: true });
}

function copyFile(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function copyDir(from, to) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const name of fs.readdirSync(from)) {
    const src = path.join(from, name);
    const dst = path.join(to, name);
    const stat = fs.statSync(src);
    if (stat.isDirectory()) copyDir(src, dst);
    else copyFile(src, dst);
  }
}

rm(dest);
fs.mkdirSync(dest, { recursive: true });

copyFile(path.join(root, 'sidecar.cjs'), path.join(dest, 'sidecar.cjs'));
copyFile(path.join(root, 'package.json'), path.join(dest, 'package.json'));

for (const name of fs.readdirSync(path.join(root, 'electron'))) {
  if (!/^[\w-]+\.cjs$/.test(name)) continue;
  // preload.cjs is Electron-only (uses contextBridge in the real renderer).
  // main.cjs MUST be staged: sidecar.cjs require()s it to register all 44
  // IPC handlers via the Electron compatibility shim. Excluding it made the
  // Tauri sidecar die with MODULE_NOT_FOUND and every command fail.
  if (name === 'preload.cjs') continue;
  copyFile(path.join(root, 'electron', name), path.join(dest, 'electron', name));
}

copyDir(path.join(root, 'build', 'catalog'), path.join(dest, 'build', 'catalog'));

// Only third-party runtime dependencies used by the business modules.
for (const name of ['ws', 'adm-zip']) {
  copyDir(path.join(root, 'node_modules', name), path.join(dest, 'node_modules', name));
}

// Node runtime: needed by the sidecar in the packaged app. In development the
// Rust shell falls back to `node` from PATH when resources/node.exe is absent.
if (process.execPath && fs.existsSync(process.execPath)) {
  const name = process.platform === 'win32' ? 'node.exe' : 'node';
  const target = path.join(dest, name);
  copyFile(process.execPath, target);
  if (process.platform !== 'win32') {
    try { fs.chmodSync(target, 0o755); } catch (_) { /* best effort */ }
  }
}

const count = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => {
  if (e.isDirectory()) return n + count(path.join(dir, e.name));
  return n + 1;
}, 0);

console.log('Tauri resources staged:', count(dest), 'files in', dest);
