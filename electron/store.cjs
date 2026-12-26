'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

// v3: comfortable UI — reset legacy 84px rail / giant hero values once.
const SCHEMA = 3;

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
  if (process.platform === 'linux') {
    const proton = detectProtonAssetFolder(['BONELAB', 'Stress Level Zero BONELAB']);
    return proton ? path.join(proton, 'Mods') : path.join(localLowRoot(), 'BONELAB', 'Mods');
  }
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

function steamPaths() {
  if (process.platform === 'win32') {
    const win = readSteamPath();
    return win ? [win] : [];
  }
  const home = require('os').homedir();
  const dataHome = process.env.XDG_DATA_HOME || path.join(home, '.local', 'share');
  return [
    process.env.STEAM_COMPAT_INSTALL_PATH || '',
    path.join(home, '.steam', 'steam'),
    path.join(dataHome, 'Steam'),
    path.join(home, '.steam', 'root'),
  ].filter(Boolean);
}

function libraryFolders(steamPath) {
  const result = [];
  for (const root of Array.isArray(steamPath) ? steamPath : [steamPath]) {
    if (!root || result.includes(root)) continue;
    result.push(root);
    const vdf = path.join(root, 'steamapps', 'libraryfolders.vdf');
    try {
      const text = fs.readFileSync(vdf, 'utf8');
      for (const m of text.matchAll(/"path"\s+"([^"]+)"/g)) {
        const p = process.platform === 'win32'
          ? m[1].replace(/\\\\/g, '\\')
          : m[1].replace(/\\\//g, '/');
        if (p && !result.includes(p)) result.push(p);
      }
    } catch (_) { /* no extra libraries */ }
  }
  return result;
}

function allSteamLibraries() {
  return libraryFolders(steamPaths()).filter((p) => {
    try { return fs.statSync(path.join(p, 'steamapps')).isDirectory(); } catch (_) { return false; }
  });
}

// Steam on Linux runs Windows games through Proton. Mods and in-game content
// live inside the WINE prefix's LocalLow, not in ~/.local/share/BONELAB.
function protonPrefixes() {
  const prefixes = [];
  if (process.env.STEAM_COMPAT_DATA_PATH) {
    const p = path.join(process.env.STEAM_COMPAT_DATA_PATH, 'pfx');
    if (fs.existsSync(p)) prefixes.push(p);
  }
  for (const lib of allSteamLibraries()) {
    const base = path.join(lib, 'steamapps', 'compatdata');
    let entries = [];
    try { entries = fs.readdirSync(base, { withFileTypes: true }).filter((e) => e.isDirectory()); } catch (_) { continue; }
    for (const e of entries) {
      const pfx = path.join(base, e.name, 'pfx');
      try { if (fs.statSync(pfx).isDirectory()) prefixes.push(pfx); } catch (_) { /* no prefix */ }
    }
  }
  return prefixes;
}

function protonLocalLowDirs(prefix) {
  const users = path.join(prefix, 'drive_c', 'users');
  const dirs = [];
  let entries = [];
  try { entries = fs.readdirSync(users, { withFileTypes: true }).filter((e) => e.isDirectory()); } catch (_) { return dirs; }
  for (const u of entries) {
    const localLow = path.join(users, u.name, 'AppData', 'LocalLow');
    try { if (fs.statSync(localLow).isDirectory()) dirs.push(localLow); } catch (_) { /* no LocalLow */ }
  }
  return dirs;
}

function detectProtonAssetFolder(names) {
  if (process.platform !== 'linux') return '';
  const list = Array.isArray(names) ? names : [names];
  const wanted = list.map(normName).filter(Boolean);
  const words = list.map(nameWords);
  const isBonelab = wanted.some((w) => w === 'bonelab');
  let best = '';
  let bestScore = 0;
  for (const prefix of protonPrefixes()) {
    for (const localLow of protonLocalLowDirs(prefix)) {
      if (isBonelab) {
        const preferred = path.join(localLow, 'Stress Level Zero', 'BONELAB');
        try { if (fs.statSync(preferred).isDirectory()) return preferred; } catch (_) { /* keep scanning */ }
      }
      let companies = [];
      try { companies = fs.readdirSync(localLow, { withFileTypes: true }).filter((e) => e.isDirectory()); } catch (_) { continue; }
      for (const c of companies) {
        let games = [];
        try { games = fs.readdirSync(path.join(localLow, c.name), { withFileTypes: true }).filter((e) => e.isDirectory()); } catch (_) { continue; }
        for (const g of games) {
          const n = normName(g.name);
          wanted.forEach((w, i) => {
            let score = 0;
            if (n === w) score = 100;
            else if (w.length >= 6 && n.includes(w)) score = 60;
            else if (n.length >= 6 && w.includes(n)) score = 50;
            else {
              const hits = wordOverlap(words[i], nameWords(g.name));
              if (hits > 0) score = 30 + hits;
            }
            if (score > bestScore) { bestScore = score; best = path.join(localLow, c.name, g.name); }
          });
        }
      }
    }
  }
  return bestScore >= 30 ? best : '';
}

function steamAppIdForFolder(folder) {
  if (!folder) return '';
  const target = normName(path.basename(String(folder)));
  for (const lib of allSteamLibraries()) {
    const dir = path.join(lib, 'steamapps');
    let entries = [];
    try { entries = fs.readdirSync(dir); } catch (_) { continue; }
    for (const file of entries) {
      const m = /^appmanifest_(\d+)\.acf$/i.exec(file);
      if (!m) continue;
      try {
        const text = fs.readFileSync(path.join(dir, file), 'utf8');
        const install = text.match(/"installdir"\s+"([^"]+)"/i);
        if (install && normName(install[1]) === target) return m[1];
      } catch (_) { /* ignore */ }
    }
  }
  return '';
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
  const list = Array.isArray(names) ? names : [names];
  const wanted = list.map(normName).filter(Boolean);
  if (!wanted.length) return '';
  const wantedWords = list.map(nameWords);
  let best = '';
  let bestScore = 0;
  for (const lib of allSteamLibraries()) {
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
  if (process.platform !== 'win32') {
    const locale = String(process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || '').split('.')[0];
    const base = locale.split('_')[0].toLowerCase();
    const byLocale = {
      en: 'en', ru: 'ru', uk: 'uk', de: 'de', fr: 'fr', es: 'es',
      pt: /^pt_br/i.test(locale) ? 'pt' : '', it: 'it', pl: 'pl',
      tr: 'tr', zh: /zh_(cn|hans)/i.test(locale) ? 'zh-CN' : '',
      ja: 'ja', ko: 'ko',
    };
    return byLocale[base] || '';
  }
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
  // v3 one-time layout migration: earlier builds allowed a 84px clipped rail
  // and a 356-620px hero that ate half the window. Give the screen back to mods.
  if (previousSchema < 3) {
    config.railWidth = Math.max(96, Math.min(280, Math.round(Number(config.railWidth) || 96)));
    const legacyHero = Math.round(Number(config.heroHeight) || 0);
    config.heroHeight = legacyHero >= 112 && legacyHero <= 190 ? legacyHero : 144;
    config.schemaVersion = 3;
  }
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
  detectProtonAssetFolder,
  protonLocalLowDirs,
  protonPrefixes,
  steamAppIdForFolder,
  activeGame,
  updateGame,
  patchInstalled,
  removeInstalled,
};
