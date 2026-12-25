'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const main = fs.readFileSync(path.join(root, 'electron', 'main.cjs'), 'utf8');
const manifestGen = fs.readFileSync(path.join(root, 'scripts', 'make-update-manifest.cjs'), 'utf8');
const pkg = require('../package.json');
const version = pkg.version;
const pub = main.match(/const UPDATE_PUBLIC_KEY = `([\s\S]*?)`;/)[1].trim();

// Platform detection + asset selection must exist in shared main process code.
assert.match(main, /function detectUpdatePlatform\(\)/, 'OS/package detection exists');
assert.match(main, /function selectUpdateAsset\(/, 'platform-aware asset selection exists');
assert.match(main, /process\.versions.*electron/, 'Electron vs Tauri detection');
assert.match(main, /linux-appimage/, 'AppImage detection');
assert.match(main, /linux-deb/, 'deb detection');
assert.match(main, /pkexec dpkg -i/, 'Linux deb install path');
assert.match(main, /nohup .* --updated/, 'Linux AppImage launch path');

// All asset names stay pinned to this repo + exact version.
const base = `https://github.com/Pumsam/Mod-Terminal/releases/download/v${version}/`;
const names = [
  `MOD-Terminal-${version}-Windows.exe`,
  `MOD-Terminal-${version}-Windows-Tauri.exe`,
  `MOD-Terminal-${version}-Linux.deb`,
  `MOD-Terminal-${version}-Linux.AppImage`,
];
for (const name of names) {
  assert.ok(main.includes('`' + name.replace(version, '${latest}') + '`'),
    `trusted asset whitelist contains ${name}`);
  assert.ok(manifestGen.includes(name.replace(version, '${version}')),
    `manifest generator covers ${name}`);
}

// Public release manifest (if present) must be valid for every listed asset.
const manifestPath = path.join(root, 'latest.json');
if (fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.strictEqual(manifest.version, version);
  assert.ok(manifest.assets && typeof manifest.assets === 'object', 'manifest has per-platform assets');
  for (const key of ['windows-electron', 'linux-deb', 'linux-appimage']) {
    const a = manifest.assets[key];
    assert(a, `manifest contains ${key}`);
    assert.strictEqual(a.url, base + a.name, `${key} URL pinned to release`);
    assert.match(a.sha256, /^[a-f0-9]{64}$/, `${key} SHA-256 present`);
    const payload = JSON.stringify({ version, installerUrl: a.url, sha256: a.sha256 });
    assert(crypto.verify(null, Buffer.from(payload), pub, Buffer.from(a.signature, 'base64')),
      `${key} Ed25519 signature valid`);
  }
}

console.log('PASS  cross-platform updater (OS/package detection, pinned URLs, signed per-OS assets)');
