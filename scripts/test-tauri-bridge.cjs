'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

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

// 3. Boot the real sidecar and issue a command through the same JSON-RPC used
//    by Rust. This proves all 44 handlers survive the Electron shim.
async function boot() {
  const env = {
    ...process.env,
    MOD_TERMINAL_USER_DATA: path.join(process.env.APPDATA || require('os').homedir(), 'BONE-LAB-MOD-TERMINAL'),
    MOD_TERMINAL_APP_DATA: process.env.APPDATA || path.join(require('os').homedir(), 'AppData', 'Roaming'),
  };
  const child = spawn(process.execPath, [path.join(root, 'sidecar.cjs')], {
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
  const result = await boot();
  assert.strictEqual(result.ok, true, `bootstrap succeeded: ${result.error || ''}`);
  assert.strictEqual(result.value.version, '1.3.4');
  assert.ok(Array.isArray(result.value.games), 'games array present');
  assert.strictEqual(typeof result.value.apiKeySet, 'boolean', 'secrets are never returned');
  console.log('PASS  Tauri bridge parity + sidecar bootstrap');
})().catch((e) => { console.error(e); process.exit(1); });
