'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const SCHEMA = 2;

let appRef = null;
let config = null;
let configPath = null;

function safeStorageRef() {
  try {
    const { safeStorage } = require('electron');
    return safeStorage && safeStorage.isEncryptionAvailable() ? safeStorage : null;
  } catch (_) {
    return null;
  }
}

const SECRET_KEYS = ['apiKey', 'modioToken', 'modioRefreshToken'];
const FONT_PRESET_IDS = new Set(['terminal', 'inter', 'grotesk', 'orbitron', 'mono', 'system']);
const MOTION_IDS = new Set(['full', 'calm', 'off']);

function setApp(app) {
  appRef = app;
  configPath = path.join(app.getPath('userData'), 'terminal-config.json');
}

function localLowRoot() {
  if (!appRef || process.platform !== 'win32') return path.join(require('os').homedir(), '.local', 'share');
  // appData == C:\Users\<user>\AppData\Roaming  ->  ..\LocalLow
  return path.join(appRef.getPath('appData'), '..', 'LocalLow');
}

function defaultAssetModsFolder() {
  if (process.platform !== 'win32') return path.join(localLowRoot(), 'BONELAB', 'Mods');
  return path.join(localLowRoot(), 'Stress Level Zero', 'BONELAB', 'Mods');
}

function readSteamPath() {
  const keys = [
    ['HKCU\\Software\\Valve\\Steam', 'SteamPath'],
    ['HKLM\\Software\\WOW6432Node\\Valve\\Steam', 'InstallPath'],
    ['HKLM\\Software\\Valve\\Steam', 'InstallPath'],
  ];
  for (const [key, value] of keys) {
    try {
      const out = execFileSync('reg', ['query', key, '/v', value], { encoding: 'utf8', windowsHide: true });
      const m = out.match(/REG_SZ\s+(.+)$/m);
      if (m && m[1].trim()) return m[1].trim();
    } catch (_) { /* keep looking */ }
  }
  return '';
}

function libraryFolders(steamPath) {
  const result = [];
  if (!steamPath) return result;
  result.push(steamPath);
  const vdf = path.join(steamPath, 'steamapps', 'libraryfolders.vdf');
  try {
    const text = fs.readFileSync(vdf, 'utf8');
    for (const m of text.matchAll(/"path"\s+"([^"]+)"/g)) {
      const p = m[1].replace(/\\\\/g, '\\');
      if (p && !result.includes(p)) result.push(p);
    }
  } catch (_) { /* no extra libraries */ }
  return result;
}

function normName(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Ищет папку игры в библиотеках Steam по названию (точное или похожее).
const STEAM_STOPWORDS = new Set(['the', 'and', 'for', 'mod', 'mods', 'vr', 'game', 'edition', 'of', 'a']);

function nameWords(s) {
  return new Set(String(s || '').toLowerCase().split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STEAM_STOPWORDS.has(w)));
}

function wordOverlap(a, b) {
  let hits = 0;
  for (const w of a) if (b.has(w)) hits++;
  return hits;
}

function detectSteamGame(names) {
  if (process.platform !== 'win32') return '';
  const list = Array.isArray(names) ? names : [names];
  const wanted = list.map(normName).filter(Boolean);
  if (!wanted.length) return '';
  const wantedWords = list.map(nameWords);
  let best = '';
  let bestScore = 0;
  for (const lib of libraryFolders(readSteamPath())) {
    const common = path.join(lib, 'steamapps', 'common');
    let entries = [];
    try { entries = fs.readdirSync(common, { withFileTypes: true }).filter((e) => e.isDirectory()); } catch (_) { continue; }
    for (const entry of entries) {
      const n = normName(entry.name);
      const folderWords = nameWords(entry.name);
      wanted.forEach((w, i) => {
        let score = 0;
        if (n === w) score = 100;
        else if (w.length >= 6 && n.includes(w)) score = 60;
        else if (n.length >= 6 && w.includes(n)) score = 50;
        else {
          const hits = wordOverlap(wantedWords[i], folderWords);
          if (hits > 0 && hits >= Math.min(wantedWords[i].size, folderWords.size)) score = 30 + hits;
        }
        if (score > bestScore) { bestScore = score; best = path.join(common, entry.name); }
      });
    }
  }
  return bestScore >= 30 ? best : '';
}

function detectGameFolder() {
  return detectSteamGame(['BONELAB']);
}

function legacyGame(base) {
  return {
    id: 'bonelab',
    name: 'BONELAB',
    tsCommunity: 'bonelab',
    modioGameId: '3809',
    icon: 'https://thumb.modcdn.io/games/38ef/3809/crop_320x180/bonelabhero.png',
    loader: 'melon',
    gameFolder: detectGameFolder(),
    assetModsFolder: defaultAssetModsFolder(),
  };
}

function defaults() {
  return {
    schemaVersion: SCHEMA,
    apiKey: '',
    modioToken: '',
    modioRefreshToken: '',
    modioTokenExpires: 0,
    modioUser: '',
    language: 'en',
    languageExplicit: false,
    fontPreset: 'terminal',
    motion: 'full',
    games: [legacyGame()],
    activeGame: '',
    profiles: [],
    activeProfile: '',
    refreshSeconds: 120,
    notifyNew: true,
    firstSeen: {},
    installed: {},
    lastSync: {},
    onboarded: false,
  };
}

// Приводим старые ключи (`ts:...`, `mio:...`) к новым и склеиваем дубли.
function normalizeInstalled(installed) {
  const out = {};
  for (const [rawKey, raw] of Object.entries(installed || {})) {
    if (rawKey === '__proto__' || rawKey === 'constructor' || rawKey === 'prototype') continue;
    const key = rawKey.includes('::') ? rawKey : `bonelab::${rawKey}`;
    if (!raw || typeof raw !== 'object') { out[key] = raw; continue; }
    const gameId = raw.gameId || key.split('::')[0];
    const rec = Object.assign({}, raw, { key, gameId });
    const prev = out[key];
    if (!prev) { out[key] = rec; continue; }
    const newer = (rec.installedAt || 0) >= (prev.installedAt || 0) ? rec : prev;
    const older = newer === rec ? prev : rec;
    out[key] = Object.assign({}, older, newer, {
      key,
      gameId: newer.gameId || older.gameId || gameId,
      files: Array.from(new Set([...(older.files || []), ...(newer.files || [])])),
    });
  }
  return out;
}

function normalizeSeen(seen) {
  const out = {};
  for (const [key, value] of Object.entries(seen || {})) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    out[key.includes('::') ? key : `bonelab::${key}`] = value;
  }
  return out;
}

function normalizeProfiles(profiles) {
  return (profiles || []).map((p) => Object.assign({}, p, {
    gameId: p.gameId || 'bonelab',
    mods: Array.from(new Set((p.mods || []).map((k) => (k.includes('::') ? k : `bonelab::${k}`)))),
  }));
}

// Язык, выбранный в NSIS-установщике, пишется в реестр. Используем его при первом запуске.
const INSTALLER_LANGS = {
  1033: 'en', 1049: 'ru', 1058: 'uk', 1031: 'de', 1036: 'fr', 1034: 'es',
  1046: 'pt', 1040: 'it', 1045: 'pl', 1055: 'tr', 2052: 'zh-CN', 1041: 'ja', 1042: 'ko',
};

function installerLanguage() {
  if (process.platform !== 'win32') return '';
  try {
    const out = execFileSync('reg', ['query', 'HKCU\\Software\\BONELABModTerminal', '/v', 'Installer Language'], { encoding: 'utf8', windowsHide: true });
    const hex = out.match(/REG_DWORD\s+0x([0-9a-f]+)/i);
    const dec = out.match(/(?:REG_DWORD|REG_SZ)\s+(\d+)/);
    const id = hex ? parseInt(hex[1], 16) : dec ? parseInt(dec[1], 10) : 0;
    return INSTALLER_LANGS[id] || '';
  } catch (_) { return ''; }
}

function init() {
  const base = defaults();
  let stored = {};
  try {
    stored = JSON.parse(fs.readFileSync(configPath, 'utf8')) || {};
  } catch (_) { /* fresh install */ }
  // API keys and OAuth tokens are encrypted with Electron safeStorage
  // (Windows DPAPI, scoped to this Windows account). Legacy plaintext is
  // migrated to encrypted storage when available; it is never retained.
  const ss = safeStorageRef();
  for (const key of SECRET_KEYS) {
    const encKey = key + 'Enc';
    let value = typeof stored[key] === 'string' ? stored[key] : '';
    if (stored[encKey]) {
      try { value = ss ? ss.decryptString(Buffer.from(String(stored[encKey]), 'base64')) : ''; }
      catch (_) { value = ''; }
    }
    delete stored[key];
    delete stored[encKey];
    // save() writes only key + 'Enc' when a secret exists, and omits it when
    // secure encryption is unavailable. It never emits a plaintext fallback.
    if (value && ss) stored[key] = value; else stored[key] = '';
  }
  const previousSchema = stored.schemaVersion || 1;
  const legacyFolder = stored.gameFolder;
  const legacyAsset = stored.assetModsFolder;
  delete stored.gameFolder;
  delete stored.assetModsFolder;
  delete stored.__proto__;
  delete stored.constructor;
  delete stored.prototype;

  config = Object.assign(base, stored);
  if (!FONT_PRESET_IDS.has(config.fontPreset)) config.fontPreset = base.fontPreset;
  if (!MOTION_IDS.has(config.motion)) config.motion = base.motion;
  if (!Array.isArray(config.games) || !config.games.length) config.games = [legacyGame()];
  if (legacyFolder) config.games[0].gameFolder = legacyFolder;
  if (legacyAsset) config.games[0].assetModsFolder = legacyAsset;
  if (!config.games[0].gameFolder) config.games[0].gameFolder = detectGameFolder();
  if (!config.games[0].assetModsFolder) config.games[0].assetModsFolder = defaultAssetModsFolder();
  // Пустой activeGame — нормальное состояние «пользователь ещё не выбрал игру».
  if (config.activeGame && !config.games.some((g) => g.id === config.activeGame)) config.activeGame = '';

  // Нормализация выполняется всегда: чинит уже испорченные конфиги с дублями.
  config.installed = normalizeInstalled(config.installed);
  config.firstSeen = normalizeSeen(config.firstSeen);
  config.profiles = normalizeProfiles(config.profiles);
  if (!config.languageExplicit) {
    const lang = installerLanguage();
    if (lang) config.language = lang;
  }
  if (previousSchema < SCHEMA) config.schemaVersion = SCHEMA;
  save();
  return config;
}

function save() {
  if (!configPath || !config) return;
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  const serialized = Object.assign({}, config);
  const ss = safeStorageRef();
  for (const key of SECRET_KEYS) {
    const value = serialized[key];
    delete serialized[key];
    delete serialized[key + 'Enc'];
    if (!value) continue;
    if (!ss) {
      // Fail closed. Secrets are neither returned to the renderer nor written
      // to disk when operating-system encryption cannot protect them.
      throw new Error('Secure storage is unavailable; secrets were not saved');
    }
    try { serialized[key + 'Enc'] = ss.encryptString(String(value)).toString('base64'); }
    catch (e) { throw new Error('Secure storage failed; secrets were not saved'); }
  }

  const tmp = configPath + '.tmp';
  try {
    fs.writeFileSync(tmp, JSON.stringify(serialized, null, 2));
    fs.renameSync(tmp, configPath);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch (_) { /* ignore */ }
    throw e;
  }
}

function get(key) {
  return config ? config[key] : undefined;
}

function all() {
  return config;
}

function set(key, value) {
  config[key] = value;
  save();
}

// Several mod.io credentials belong to one login. Writing them together
// avoids leaving a half-updated session if the encrypted save fails.
function setMany(patch) {
  if (!config || !patch || typeof patch !== 'object' || Array.isArray(patch)) return config;
  for (const [key, value] of Object.entries(patch)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    config[key] = value;
  }
  save();
  return config;
}

function activeGame() {
  const games = (config && config.games) || [];
  return games.find((g) => g.id === (config && config.activeGame)) || null;
}

function updateGame(id, patch) {
  const game = (config.games || []).find((g) => g.id === id);
  if (!game) return null;
  Object.assign(game, patch);
  save();
  return game;
}

function patchInstalled(id, patch) {
  const prev = config.installed[id] || {};
  config.installed[id] = Object.assign({}, prev, patch);
  save();
  return config.installed[id];
}

function removeInstalled(id) {
  delete config.installed[id];
  save();
}

module.exports = {
  setApp,
  init,
  get,
  all,
  set,
  setMany,
  save,
  detectGameFolder,
  detectSteamGame,
  defaultAssetModsFolder,
  activeGame,
  updateGame,
  patchInstalled,
  removeInstalled,
};
