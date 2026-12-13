'use strict';

// MOD TERMINAL Tauri sidecar.
//
// Reuses the exact Electron main-process handlers by providing a tiny Electron
// compatibility layer. Rust owns the OS operations (clipboard, dialogs, shell,
// notifications) and the webview bridge; Node only keeps the business logic.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { EventEmitter } = require('events');
const Module = require('module');
const readline = require('readline');

const userData = process.env.MOD_TERMINAL_USER_DATA
  || path.join(process.env.APPDATA || require('os').homedir(), 'BONE-LAB-MOD-TERMINAL');
const appData = process.env.MOD_TERMINAL_APP_DATA
  || path.dirname(userData);
fs.mkdirSync(userData, { recursive: true });

// ---------------------------------------------------------------------------
// JSON-RPC transport to the Rust host
// ---------------------------------------------------------------------------
let rpcId = 0;
const pendingHost = new Map();

function write(message) {
  try { process.stdout.write(JSON.stringify(message) + '\n'); } catch (_) { /* host gone */ }
}

function host(method, ...args) {
  const id = ++rpcId;
  return new Promise((resolve) => {
    pendingHost.set(id, resolve);
    write({ type: 'hostCall', id, method, args });
  });
}

function emit(event, payload) {
  write({ type: 'event', event, payload });
}

// ---------------------------------------------------------------------------
// safeStorage-compatible secret storage.
// AES-256-GCM with a per-install key file; legacy DPAPI blobs are attempted as
// a fallback so a saved mod.io key survives the move off Electron.
// ---------------------------------------------------------------------------
const secretKeyFile = path.join(userData, '.secret-key');
let secretKey;
try {
  if (fs.existsSync(secretKeyFile)) {
    secretKey = Buffer.from(fs.readFileSync(secretKeyFile, 'utf8').trim(), 'base64');
  }
} catch (_) { /* recreate below */ }
if (!secretKey || secretKey.length !== 32) {
  secretKey = crypto.randomBytes(32);
  try { fs.writeFileSync(secretKeyFile, secretKey.toString('base64'), { mode: 0o600 }); } catch (_) {}
}

const safeStorage = {
  isEncryptionAvailable: () => true,
  encryptString(text) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', secretKey, iv);
    const encrypted = Buffer.concat([cipher.update(String(text), 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
  },
  decryptString(input) {
    const raw = Buffer.isBuffer(input) ? input : Buffer.from(String(input || ''), 'base64');
    try {
      if (raw.length < 28) throw new Error('short');
      const iv = raw.subarray(0, 12);
      const tag = raw.subarray(12, 28);
      const body = raw.subarray(28);
      const decipher = crypto.createDecipheriv('aes-256-gcm', secretKey, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
    } catch (_) {
      // Legacy Electron safeStorage on Windows used DPAPI (CurrentUser).
      try {
        const { execFileSync } = require('child_process');
        const ps = [
          'Add-Type -AssemblyName System.Security',
          '$b=[Convert]::FromBase64String($env:MOD_TERMINAL_DPAPI_BLOB)',
          '$p=[System.Security.Cryptography.ProtectedData]::Unprotect($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser)',
          '[Console]::Out.Write([Text.Encoding]::UTF8.GetString($p))',
        ].join('\n');
        const value = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], {
          encoding: 'utf8',
          env: { ...process.env, MOD_TERMINAL_DPAPI_BLOB: raw.toString('base64') },
          windowsHide: true,
          timeout: 5000,
          stdio: ['ignore', 'pipe', 'ignore'],
        });
        // Re-encrypt with the new key so this fallback only runs once.
        try { safeStorage.encryptAndReplace(value, raw); } catch (_) {}
        return value;
      } catch (_) {
        throw new Error('cannot decrypt secret');
      }
    }
  },
  encryptAndReplace(plaintext, legacy) {
    const enc = safeStorage.encryptString(plaintext);
    const file = path.join(userData, 'terminal-config.json');
    if (!fs.existsSync(file)) return;
    const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
    let changed = false;
    for (const key of Object.keys(cfg)) {
      if (cfg[key] === legacy.toString('base64')) { cfg[key] = enc; changed = true; }
    }
    if (changed) fs.writeFileSync(file, JSON.stringify(cfg, null, 2));
  },
};

// ---------------------------------------------------------------------------
// Electron compatibility layer
// ---------------------------------------------------------------------------
const handlers = new Map();
const appPaths = new Map();
const mainDir = path.join(__dirname, 'electron');
const trustedUrl = require('url').pathToFileURL(path.join(mainDir, '..', 'app-dist', 'index.html')).href;

class FakeFrame {
  constructor(url) { this.url = url; }
}

class FakeWebContents extends EventEmitter {
  constructor() {
    super();
    this.mainFrame = new FakeFrame(trustedUrl);
    this.session = {
      setPermissionRequestHandler() {},
      setPermissionCheckHandler() {},
    };
  }
  send(channel, payload) { emit(channel, payload); }
  setWindowOpenHandler() {}
  isDestroyed() { return false; }
}

const windows = [];
class BrowserWindow {
  constructor(options = {}) {
    this.options = options;
    this.webContents = new FakeWebContents();
    windows.push(this);
  }
  loadURL() {}
  loadFile() {}
  on() { return this; }
  isDestroyed() { return false; }
  isMinimized() { return false; }
  restore() {}
  show() {}
  focus() {}
  static getAllWindows() { return windows; }
}

const app = {
  setPath(name, value) { appPaths.set(name, value); },
  getPath(name) {
    if (appPaths.has(name)) return appPaths.get(name);
    if (name === 'userData') return userData;
    if (name === 'appData') return appData;
    if (name === 'home') return require('os').homedir();
    return path.join(appData, name);
  },
  getVersion() {
    try { return require(path.join(__dirname, 'package.json')).version; }
    catch (_) { return '1.3.4'; }
  },
  requestSingleInstanceLock() { return true; },
  whenReady() { return Promise.resolve(); },
  on() { return this; },
  quit() { write({ type: 'quit' }); },
  exit() { write({ type: 'quit' }); },
  getAppPath() { return __dirname; },
};

const ipcMain = {
  handle(channel, listener) { handlers.set(channel, listener); },
  on() {},
};

const dialog = {
  async showOpenDialog(_parent, options = {}) {
    const result = await host('pickFolder', options.title || 'Select folder');
    return { canceled: !result, filePaths: result ? [result] : [] };
  },
};

const shell = {
  async openExternal(value) { await host('openExternal', String(value)); },
  async openPath(value) {
    const ok = await host('openPath', String(value));
    return ok ? '' : 'failed to open path';
  },
};

class Notification {
  constructor(options = {}) { this.options = options; }
  static isSupported() { return true; }
  show() { return host('notify', this.options.title || 'MOD TERMINAL', this.options.body || ''); }
}

const clipboard = { writeText(text) { return host('copyText', String(text || '')); } };
const Menu = { setApplicationMenu() {} };

const electronShim = {
  app, BrowserWindow, ipcMain, dialog, shell, Notification, Menu, clipboard, safeStorage,
  contextBridge: { exposeInMainWorld() {} },
  ipcRenderer: { invoke() {}, on() {} },
};

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'electron') return electronShim;
  return originalLoad.call(this, request, parent, isMain);
};

// The original main process registers all 44 handlers on app.whenReady().
require(path.join(__dirname, 'electron', 'main.cjs'));

// ---------------------------------------------------------------------------
// RPC dispatch
// ---------------------------------------------------------------------------
async function dispatch(message) {
  if (!message || message.type !== 'invoke') return;
  const { id, command, args } = message;
  try {
    const listener = handlers.get(String(command));
    if (!listener) throw new Error('UNKNOWN_COMMAND ' + command);
    const fakeEvent = {
      sender: windows[0] && windows[0].webContents,
      senderFrame: windows[0] && windows[0].webContents.mainFrame,
    };
    if (process.env.MOD_TERMINAL_DEBUG) {
      write({ type: 'event', event: 'debug', payload: {
        windows: windows.length,
        sameSender: fakeEvent.sender === (windows[0] && windows[0].webContents),
        url: fakeEvent.senderFrame && fakeEvent.senderFrame.url,
        trusted: true,
      } });
    }
    const value = await listener(fakeEvent, ...(Array.isArray(args) ? args : []));
    write({
      type: 'commandResult',
      id,
      ok: true,
      value: value === undefined ? null : value,
    });
  } catch (error) {
    write({
      type: 'commandResult',
      id,
      ok: false,
      error: String((error && error.message) || error || 'command failed'),
      code: error && error.code,
      status: error && error.status,
    });
  }
}

readline.createInterface({ input: process.stdin, crlfDelay: Infinity }).on('line', (line) => {
  let message;
  try { message = JSON.parse(line); } catch (_) { return; }
  if (message.type === 'invoke') {
    setImmediate(() => { void dispatch(message); });
  } else if (message.type === 'hostResult') {
    const resolve = pendingHost.get(message.id);
    if (resolve) {
      pendingHost.delete(message.id);
      resolve(message.ok ? message.value : null);
    }
  }
});

// Keep the process alive until the host closes stdin.
process.stdin.resume();
