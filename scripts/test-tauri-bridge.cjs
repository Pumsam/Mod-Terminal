'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const version = require(path.join(root, 'package.json')).version;

// 1. The Tauri bridge must expose exactly the same command names as Electron.
const electron = read('electron/preload.cjs');
const tauri = read('src/lib/tauri-bridge.js');
const electronChannels = [...electron.matchAll(/invoke\('([a-z0-9:-]+)'/g)].map((m) => m[1]).sort();
const tauriChannels = [...tauri.matchAll(/call\('([a-z0-9:-]+)'/g)].map((m) => m[1]).sort();
assert.deepStrictEqual(tauriChannels, electronChannels, 'Tauri bridge covers every Electron IPC command');
assert.ok(tauri.includes('window.__TAURI_INTERNALS__'), 'bridge only activates inside Tauri');
assert.ok(tauri.includes("emit('catalog:updated'") === false, 'events are re-emitted by Rust, not forged in JS');

// 2. The Rust shell forwards commands and events.
const rust = read('src-tauri/src/main.rs');
assert.ok(rust.includes('#[tauri::command]') && rust.includes('async fn proxy('), 'Rust proxy command exists');
assert.ok(rust.includes('app.emit(event, payload)'), 'sidecar events are forwarded to the webview');
assert.ok(rust.includes('run_on_main_thread'), 'host operations run on the main thread');

// 3. Regression: the packaged resources must contain main.cjs. The sidecar
//    require()s resources/electron/main.cjs to register all 44 handlers; when
//    it was excluded the packaged app booted a dead sidecar and every command
//    failed even though the UI rendered. Verify the STAGED sidecar boots.
const prepare = path.join(root, 'scripts', 'prepare-tauri-resources.cjs');
const stagedRoot = path.join(root, 'src-tauri', 'resources');
const stagedSidecar = path.join(stagedRoot, 'sidecar.cjs');
const stagedMain = path.join(stagedRoot, 'electron', 'main.cjs');

// Re-stage from the current sources so the check always reflects the build.
execFileSync(process.execPath, [prepare], { cwd: root, stdio: 'ignore' });
assert.ok(fs.existsSync(stagedMain), 'resources/electron/main.cjs is staged (sidecar requires it)');
assert.ok(fs.existsSync(stagedSidecar), 'resources/sidecar.cjs is staged');

async function boot(sidecarPath) {
  const env = {
    ...process.env,
    MOD_TERMINAL_USER_DATA: path.join(process.env.APPDATA || require('os').homedir(), 'BONE-LAB-MOD-TERMINAL'),
    MOD_TERMINAL_APP_DATA: process.env.APPDATA || path.join(require('os').homedir(), 'AppData', 'Roaming'),
    MOD_TERMINAL_RESOURCES: stagedRoot,
  };
  const child = spawn(process.execPath, [sidecarPath], {
    env, stdio: ['pipe', 'pipe', 'ignore'],
  });
  const result = new Promise((resolve, reject) => {
    let buffer = '';
    const timer = setTimeout(() => { child.kill(); reject(new Error('sidecar timeout')); }, 20000);
    child.stdout.on('data', (chunk) => {
      buffer += chunk.toString();
      let index;
      while ((index = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 1);
        let message;
        try { message = JSON.parse(line); } catch (_) { continue; }
        if (message.type === 'commandResult' && message.id === 1) {
          clearTimeout(timer);
          child.kill();
          resolve(message);
        }
      }
    });
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
  });
  child.stdin.write(JSON.stringify({ type: 'invoke', id: 1, command: 'app:bootstrap', args: [] }) + '\n');
  return result;
}

(async () => {
  const sourceResult = await boot(path.join(root, 'sidecar.cjs'));
  assert.strictEqual(sourceResult.ok, true, `source bootstrap succeeded: ${sourceResult.error || ''}`);
  assert.strictEqual(sourceResult.value.version, version);
  assert.ok(Array.isArray(sourceResult.value.games), 'games array present');
  assert.strictEqual(typeof sourceResult.value.apiKeySet, 'boolean', 'secrets are never returned');

  const stagedResult = await boot(stagedSidecar);
  assert.strictEqual(stagedResult.ok, true, `packaged sidecar bootstrap succeeded: ${stagedResult.error || ''}`);
  assert.strictEqual(stagedResult.value.version, version);
  console.log('PASS  Tauri bridge parity + sidecar bootstrap (source + packaged)');
})().catch((e) => { console.error(e); process.exit(1); });
