'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL, fileURLToPath } = require('url');
const { spawn } = require('child_process');
const WebSocket = require('ws');
const { app, BrowserWindow, ipcMain, dialog, shell, Notification, Menu, clipboard } = require('electron');

// Bound the renderer V8 heap so a large catalog can never grow without limit.
// The cap is far above normal usage (~48 MB) and keeps animations intact; the
// smaller young generation trims RSS by ~20-30 MB.
try { app.commandLine.appendSwitch('js-flags', '--max-old-space-size=96 --max-semi-space-size=1'); } catch (_) { /* sidecar shim */ }

// Memory profile: software compositing + GPU and network service in the browser
// process remove one Chromium process and cut private commit by ~35-40% on
// Windows (measured ~840 MB -> ~500 MB across all processes) without touching
// the UI: CSS transforms/opacity animations stay smooth at 60 fps.
try {
  app.commandLine.appendSwitch('in-process-gpu');
  app.commandLine.appendSwitch('disable-gpu');
  app.commandLine.appendSwitch('enable-features', 'NetworkServiceInProcess');
  app.commandLine.appendSwitch('disable-features', 'SpareRendererForSitePerProcess,BackForwardCache,CalculateNativeWinOcclusion,HardwareMediaKeyHandling,MediaSessionService');
  app.commandLine.appendSwitch('disable-component-update');
  app.commandLine.appendSwitch('disable-background-networking');
  app.commandLine.appendSwitch('disable-sync');
  app.commandLine.appendSwitch('disable-default-apps');
  app.commandLine.appendSwitch('disable-extensions');
  app.commandLine.appendSwitch('disable-client-side-phishing-detection');
  app.commandLine.appendSwitch('disable-breakpad');
  app.commandLine.appendSwitch('metrics-recording-only');
  app.commandLine.appendSwitch('mute-audio');
  app.commandLine.appendSwitch('disk-cache-size', '16777216');
  app.commandLine.appendSwitch('renderer-process-limit', '1');
} catch (_) { /* best effort */ }

// Linux reliability:
//  - basic password store lets Electron safeStorage work without GNOME Keyring /
//    KWallet (otherwise secret writes fail on minimal desktops).
//  - Chromium's SUID chrome-sandbox cannot work inside an AppImage (SquashFS is
//    mounted nosuid) or as root. In those cases use the user-namespace sandbox
//    fallback so the app starts instead of aborting with a sandbox error.
//  - limited /dev/shm is common in containers and causes renderer crashes.
if (process.platform === 'linux') {
  try {
    app.commandLine.appendSwitch('password-store', 'basic');
    app.commandLine.appendSwitch('disable-dev-shm-usage');
    const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
    // Inside an AppImage, SquashFS is mounted nosuid: the SUID chrome-sandbox
    // helper can never work there, and Chromium aborts when it finds a 4755
    // helper it cannot use (the classic "SUID sandbox helper not configured
    // correctly" startup crash). Use Chromium's no-sandbox mode for AppImage;
    // .deb installs keep the 4755 helper and the full sandbox.
    const inAppImage = !!(process.env.APPIMAGE || process.env.APPDIR);
    const helper = path.join(path.dirname(process.execPath), 'chrome-sandbox');
    let suidOk = false;
    if (!isRoot && !inAppImage) {
      try {
        const st = fs.statSync(helper);
        suidOk = (st.mode & 0o4000) !== 0 && st.uid === 0;
      } catch (_) { suidOk = false; }
    }
    if (!suidOk) app.commandLine.appendSwitch('no-sandbox');
  } catch (_) { /* best effort */ }
}


const store = require('./store.cjs');
const net = require('./net.cjs');
const catalog = require('./catalog.cjs');
const installer = require('./installer.cjs');
const modio = require('./modio.cjs');
const { startDeviceLogin, DEVICE_LOGIN_URL } = require('./modio-device.cjs');

app.setPath('userData', path.join(app.getPath('appData'), 'BONE-LAB-MOD-TERMINAL'));

// A second launcher click must focus the existing window, not create another
// full Electron process with its own catalog and renderer heap.
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
  return; // CommonJS top-level return: skip all initialization in duplicate process.
}
app.on('second-instance', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
});

// Ссылка на манифест обновлений, зашитая в приложение: пользователю ничего настраивать не нужно.
const UPDATE_URL = 'https://raw.githubusercontent.com/Pumsam/Mod-Terminal/main/latest.json';
const FONT_PRESET_IDS = new Set(['terminal', 'inter', 'grotesk', 'orbitron', 'mono', 'system']);
const MOTION_IDS = new Set(['full', 'calm', 'off']);
const UPDATE_DOWNLOAD_HOSTS = ['github.com', 'www.github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com'];
const ASSET_DOWNLOAD_HOSTS = ['.modcdn.io', '.mod.io', '.modapi.io', '.thunderstore.io', '.steamstatic.com', 'githubusercontent.com'];
const MOD_DOWNLOAD_HOSTS = ['.thunderstore.io', 'thunderstore.io', '.modcdn.io', '.mod.io', '.modapi.io'];
// Used only when Thunderstore's community API is unreachable or too slow, so
// the GAMES screen is never an empty grid of skeletons on a fresh Linux install.
const OFFLINE_GAMES = Object.entries({
  bonelab: 'BONELAB',
  boneworks: 'Boneworks',
  'blade-and-sorcery': 'Blade And Sorcery',
  'blade-and-sorcery-nomod': 'Blade And Sorcery Nomad',
  'gorilla-tag': 'Gorilla Tag',
  'beyond-sandbox': 'Beyond Sandbox',
  'r-e-p-o': 'R.E.P.O.',
  'lethal-company': 'Lethal Company',
  'half-life-alyx': 'Half-Life: Alyx',
  pavlov: 'Pavlov',
  'pavlov-shack': 'Pavlov Shack',
  brotato: 'Brotato',
  'no-mans-sky': 'No Man\'s Sky',
  vrchat: 'VRChat',
  'rec-room': 'Rec Room',
  'the-living-forest': 'The Living Forest',
  'garry-s-mod': 'Garry\'s Mod',
  rust: 'Rust',
  'content-warning': 'Content Warning',
  ubsim: 'UBSIM',
}).map(([identifier, name]) => ({
  identifier,
  name,
  icon: `https://ccdn.thunderstore.io/assets/${identifier}/${identifier}-bg-1920x620.webp`,
}));

let mainWindow = null;
let catalogState = { ts: null, mio: null, tags: [], errors: {} };
const busy = new Set();
const activeDownloads = new Map(); // key -> { controller, canceled, tmp }
const cancellationRequests = new Set(); // per-key cancellation requested by the user

function downloadCanceledError() {
  const err = new Error('DOWNLOAD_CANCELED');
  err.code = 'DOWNLOAD_CANCELED';
  err.canceled = true;
  return err;
}

function throwIfDownloadCancelled(key) {
  if (cancellationRequests.has(String(key || ''))) throw downloadCanceledError();
}

function cancelDownload(key) {
  const id = String(key || '').trim();
  if (!id) return { ok: false, error: 'MOD_ID_MISSING' };
  const active = activeDownloads.get(id);
  if (!active && !busy.has(id)) return { ok: false, error: 'NO_ACTIVE_DOWNLOAD', canceled: false };
  cancellationRequests.add(id);
  if (active) {
    active.canceled = true;
    try { active.controller.abort(); } catch (_) { /* already settled */ }
  }
  return { ok: true, canceled: !!active };
}

function removePartial(file) {
  if (!file) return;
  try { fs.unlinkSync(file); } catch (_) { /* ignore */ }
}

// --- shared translation cache (disk-backed, no keys, no account) ---
const TRANS_CACHE_FILE = path.join(app.getPath('userData'), 'translations.json');
const translationCache = new Map();
let translationSaveTimer = null;
try {
  const stored = JSON.parse(fs.readFileSync(TRANS_CACHE_FILE, 'utf8'));
  for (const [k, v] of Object.entries(stored)) translationCache.set(k, v);
} catch (_) { /* fresh */ }

function scheduleTranslationSave() {
  clearTimeout(translationSaveTimer);
  translationSaveTimer = setTimeout(() => {
    try {
      const obj = {};
      for (const [k, v] of translationCache) obj[k] = v;
      fs.mkdirSync(path.dirname(TRANS_CACHE_FILE), { recursive: true });
      fs.writeFileSync(TRANS_CACHE_FILE, JSON.stringify(obj));
    } catch (_) { /* best effort */ }
  }, 1500);
}

// Цифровой разделитель: переводчики не трогают цифры, в отличие от слов.
const TRANS_SEP = '\n\n888888888888\n\n';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Несколько бесплатных провайдеров: если один ограничил запросы, берём следующий.
async function translateQuery(query, target) {
  const providers = [
    async () => {
      const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(target)}&dt=t&q=${encodeURIComponent(query)}`, { headers: { 'User-Agent': net.UA } });
      if (!res.ok) return '';
      const data = await res.json();
      return (data[0] || []).map((p) => p[0] || '').join('');
    },
    async () => {
      const res = await fetch(`https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=${encodeURIComponent(target)}&q=${encodeURIComponent(query)}`, { headers: { 'User-Agent': net.UA } });
      if (!res.ok) return '';
      const data = await res.json();
      if (!Array.isArray(data)) return '';
      return data.map((row) => (Array.isArray(row) ? row[0] || '' : String(row || ''))).join('');
    },
    async () => {
      const res = await fetch(`https://translate.google.com/m?sl=auto&tl=${encodeURIComponent(target)}&q=${encodeURIComponent(query)}`, { headers: { 'User-Agent': net.UA } });
      if (!res.ok) return '';
      const html = await res.text();
      const hit = html.match(/class="result-container">([\s\S]*?)<\/div>/);
      if (!hit) return '';
      return hit[1].replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim();
    },
  ];
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const provider of providers) {
      try {
        const translated = await provider();
        if (translated) return translated;
      } catch (_) { /* next provider */ }
    }
    if (attempt === 0) await sleep(500);
  }
  return '';
}

// MyMemory принимает только короткие куски, поэтому переводим по одному тексту.
async function translateWithMyMemory(group, target) {
  const out = [];
  const short = target.split('-')[0];
  for (const text of group) {
    const chunk = String(text).slice(0, 450);
    const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=en|${encodeURIComponent(short)}`, { headers: { 'User-Agent': net.UA } });
    if (!res.ok) return '';
    const data = await res.json();
    const translated = data && data.responseData && data.responseData.translatedText;
    if (!translated || /QUERY LENGTH LIMIT|INVALID|NO QUERY/i.test(translated)) return '';
    out.push(translated);
  }
  return out.join(TRANS_SEP);
}

function splitTranslation(translated, count) {
  let parts = translated.split(TRANS_SEP);
  if (parts.length !== count) parts = translated.split(/\b\d{12}\b/);
  return parts.length === count ? parts : null;
}

async function translateGroup(group, lang = 'en') {
  const target = String(lang || 'en');
  const query = group.join(TRANS_SEP).slice(0, 4500);
  let parts = splitTranslation(await translateQuery(query, target), group.length);
  if (!parts) {
    try { parts = splitTranslation(await translateWithMyMemory(group, target), group.length); } catch (_) { parts = null; }
  }
  // Последняя попытка: переводим каждую строку отдельно.
  if (!parts && group.length <= 10) {
    const single = [];
    for (const text of group) single.push(await translateQuery(String(text).slice(0, 800), target));
    if (single.every(Boolean)) parts = single;
  }
  // If every provider mangled the separator, don't poison the cache.
  if (!parts) return;
  group.forEach((text, i) => {
    if (parts[i] && parts[i].trim()) {
      const key = `${target}::${text}`;
      if (!translationCache.has(key) && translationCache.size >= 200) {
        const oldest = translationCache.keys().next().value;
        if (oldest !== undefined) translationCache.delete(oldest);
      }
      translationCache.set(key, parts[i].trim());
    }
  });
  scheduleTranslationSave();
}

// --- local icon cache: the renderer never fetches remote images itself ---
const ICON_DIR = path.join(app.getPath('userData'), 'icons');
fs.mkdirSync(ICON_DIR, { recursive: true });
const ICON_DIR_REAL = fs.realpathSync(ICON_DIR);

// Обложки приходят из каталогов, но загружать можно только с доверенных
// image-CDN: иначе злоумышленная ссылка из метаданных мода стала бы SSRF.
const ASSET_HOSTS = new Set([
  'mod.io', 'thunderstore.io', 'ccdn.thunderstore.io', 'steamcommunity.com',
  'steamstatic.com', 'akamai.steamstatic.com', 'discordapp.net',
]);
function isSafeAssetUrl(value) {
  try {
    const url = new URL(String(value || ''));
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    return ASSET_HOSTS.has(host)
      || host.endsWith('.modcdn.io')
      || host.endsWith('.mod.io')
      || host.endsWith('.modapi.io')
      || host.endsWith('.thunderstore.io')
      || host.endsWith('.steamstatic.com');
  } catch (_) { return false; }
}

const assetFailures = new Map(); // url -> retry-after timestamp (ms); no permanent image blacklists
let activeAssets = 0;
const assetWaiters = [];

function runLimited(task) {
  return new Promise((resolve, reject) => {
    const go = () => {
      activeAssets++;
      task().then(resolve, reject).finally(() => {
        activeAssets--;
        const next = assetWaiters.shift();
        if (next) next();
      });
    };
    if (activeAssets < 6) go(); else assetWaiters.push(go);
  });
}

async function cacheAsset(url) {
  if (!isSafeAssetUrl(url)) return null;
  const hash = crypto.createHash('sha256').update(url).digest('hex').slice(0, 24);
  let ext = '';
  try { ext = path.extname(new URL(url).pathname) || ''; } catch (_) { /* relative url */ }
  ext = ext.replace(/[^.a-zA-Z0-9]/g, '').slice(0, 6) || '.img';
  const file = path.join(ICON_DIR, hash + ext);
  try { if (fs.statSync(file).size > 0) return pathToFileURL(file).href; } catch (_) { /* need download */ }
  if ((assetFailures.get(url) || 0) > Date.now()) return null;
  assetFailures.delete(url);
  return runLimited(async () => {
    try {
      if (fs.statSync(file).size > 0) return pathToFileURL(file).href;
    } catch (_) { /* need download */ }
    try {
      await net.downloadFile(url, file, null, {}, {
        maxBytes: 4 * 1024 * 1024,
        timeout: 30 * 1000,
        retries: 2,
        allowedHosts: ASSET_DOWNLOAD_HOSTS,
      });
      assetFailures.delete(url);
      return pathToFileURL(file).href;
    } catch (e) {
      assetFailures.set(url, Date.now() + 60 * 1000);
      if (assetFailures.size > 200) {
        const oldest = assetFailures.keys().next().value;
        if (oldest !== undefined) assetFailures.delete(oldest);
      }
      try { fs.unlinkSync(file); } catch (_) { /* ignore */ }
      return null;
    }
  });
}

function normName(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function similarity(a, b) {
  if (!a || !b) return 0;
  const pairs = new Map();
  for (let i = 0; i < a.length - 1; i++) {
    const p = a.slice(i, i + 2);
    pairs.set(p, (pairs.get(p) || 0) + 1);
  }
  let hits = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const p = b.slice(i, i + 2);
    const left = pairs.get(p) || 0;
    if (left > 0) { hits++; pairs.set(p, left - 1); }
  }
  return (2 * hits) / (a.length + b.length - 2 || 1);
}

function notify(title, body) {
  try {
    if (store.get('notifyNew') && Notification.isSupported()) {
      new Notification({
        title: redactSecrets(String(title || 'Mod Terminal').slice(0, 120)),
        body: redactSecrets(String(body || '').slice(0, 1000)),
        icon: path.join(__dirname, '..', 'build', 'icon.png'),
      }).show();
    }
  } catch (_) { /* notifications are optional */ }
}

function walkFiles(dir, depth, out) {
  if (depth < 0 || !dir || !fs.existsSync(dir)) return;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, depth - 1, out);
    else if (entry.isFile()) out.push(full);
  }
}

/** Show cached catalogs instantly, refresh them in the background. */
const BUNDLED_CATALOG = path.join(__dirname, '..', 'build', 'catalog');

function readCatalog(name) {
  return net.readCache(name) || net.readBundled(BUNDLED_CATALOG, name);
}

function gameFolder() {
  const game = store.activeGame();
  return (game && game.gameFolder) || '';
}

// Ассет-моды: если отдельная папка не задана, ставим в папку игры.
function assetFolder() {
  const game = store.activeGame();
  return (game && (game.assetModsFolder || game.gameFolder)) || '';
}

function normalizeItems(items, gameId) {
  // Mutate the freshly parsed snapshot instead of copying every one of ~18k
  // mod objects (a full second heap of description/screenshot strings).
  const list = items || [];
  for (const m of list) {
    if (m && m.key && !String(m.key).includes('::')) {
      m.key = `${gameId}::${m.key}`;
      m.gameId = gameId;
    }
    // Cards/search only need a short snippet; the full text is fetched from
    // the API when a mod is opened. Long markdown for ~18k mods is pure heap.
    if (m && typeof m.description === 'string' && m.description.length > 160) {
      m.description = m.description.slice(0, 160) + '…';
    }
  }
  return list;
}

function loadCachedCatalogs() {
  const game = store.activeGame();
  if (!game) return;
  const isBonelab = game.id === 'bonelab';
  const ts = readCatalog(`thunderstore-${game.id}`) || (isBonelab ? readCatalog('thunderstore') : null);
  if (ts) catalogState.ts = { items: normalizeItems(ts.data, game.id), at: ts.at, fresh: Date.now() - ts.at < 30 * 60 * 1000 };
  const key = String(store.get('apiKey') || '').trim();
  const token = String(store.get('modioToken') || '').trim();
  if ((key || token) && game.modioGameId) {
    const cacheName = catalog.modioCacheName(game, key || token);
    const legacyName = cacheName.replace(`modio-${game.id}-`, 'modio-');
    const mio = readCatalog(cacheName) || (isBonelab ? readCatalog(legacyName) || net.readBundled(BUNDLED_CATALOG, 'modio-catalog') : null);
    if (mio) catalogState.mio = { items: normalizeItems(mio.data, game.id), at: mio.at, fresh: Date.now() - mio.at < 30 * 60 * 1000 };
  }
  const tags = readCatalog(`modio-tags-${game.id}`) || (isBonelab ? readCatalog('modio-tags') : null);
  if (tags) catalogState.tags = tags.data;
}

function catalogSnapshot() {
  return { ts: catalogState.ts, mio: catalogState.mio, tags: catalogState.tags, errors: catalogState.errors || {} };
}

// Догружаем иконки игр, которые были добавлены без mod.io-обложки.
async function fillGameIcons() {
  const key = String(store.get('apiKey') || '').trim();
  const games = store.get('games') || [];
  if (!key || !games.length) return;
  const list = await catalog.getModioGames(key).catch(() => []);
  const byId = new Map(list.map((g) => [String(g.id), g]));
  const byName = new Map(list.map((g) => [normName(g.name), g]));
  let changed = false;
  for (const g of games) {
    if (g.icon && !g.modioGameId) continue;
    const m = (g.modioGameId && byId.get(String(g.modioGameId))) || byName.get(normName(g.name));
    let icon = (m && m.icon) || '';
    if (g.modioGameId) {
      try {
        const detail = await catalog.getModioGameDetail(g.modioGameId, key);
        const logo = detail && detail.logo;
        if (logo) icon = logo.thumb_1280x720 || logo.thumb_640x360 || logo.original || icon;
      } catch (_) { /* ключ без доступа к этой игре */ }
    }
    if (!icon && g.tsCommunity) icon = `https://ccdn.thunderstore.io/assets/${g.tsCommunity}/${g.tsCommunity}-bg-1920x620.webp`;
    // Тот же файл в высоком разрешении доступен заменой сегмента пути.
    if (icon.includes('crop_320x180')) icon = icon.replace('crop_320x180', 'crop_1280x720');
    if (icon && icon !== g.icon) { store.updateGame(g.id, { icon }); changed = true; }
  }
  if (changed) send('app:state', publicConfig());
}

const UPDATE_REPOSITORY = 'https://github.com/Pumsam/Mod-Terminal';
const UPDATE_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAw7b6KJCd/gUQ5neogSKbZCvYQUsXpMRXAub4YRCMvuY=
-----END PUBLIC KEY-----`;

function canonicalUpdatePayload(version, installerUrl, sha256) {
  return JSON.stringify({
    version: String(version),
    installerUrl: String(installerUrl),
    sha256: String(sha256).toLowerCase(),
  });
}

function trustedUpdateAssetNames(version) {
  const latest = String(version || '').replace(/^v/i, '').trim();
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(latest)) return [];
  return [
    `MOD-Terminal-${latest}-Windows.exe`,
    `Mod-Terminal-Setup-${latest}.exe`,
    `MOD-Terminal-${latest}-Linux.deb`,
    `MOD-Terminal-${latest}-Linux.AppImage`,
  ];
}

function trustedInstallerUrl(version, installerUrl) {
  const latest = String(version || '').replace(/^v/i, '').trim();
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(latest)) return false;
  const base = `${UPDATE_REPOSITORY}/releases/download/v${latest}/`;
  const url = String(installerUrl || '');
  return trustedUpdateAssetNames(latest).some((name) => url === base + name);
}

function runningAppImagePath() {
  return String(process.env.APPIMAGE || '');
}

// Detect the running OS *and* the package format this copy came from so the
// updater downloads the right artifact instead of always grabbing the Windows .exe.
function detectUpdatePlatform() {
  if (process.platform === 'win32') {
    return 'windows-electron';
  }
  if (process.platform === 'linux') {
    if (process.env.APPIMAGE || process.env.APPDIR) return 'linux-appimage';
    let exe = '';
    try { exe = fs.realpathSync(process.execPath); } catch (_) { /* fallback below */ }
    try {
      if (exe && /\.AppImage($|\/)/i.test(exe)) return 'linux-appimage';
    } catch (_) { /* ignore */ }
    // .deb installs register their files with dpkg; AppImage builds do not.
    try {
      if (fs.existsSync('/var/lib/dpkg/info/mod-terminal.list')) return 'linux-deb';
    } catch (_) { /* ignore */ }
    try {
      if (fs.existsSync('/usr/bin/mod-terminal') && !process.env.APPIMAGE && !process.env.APPDIR) return 'linux-deb';
    } catch (_) { /* ignore */ }
    return 'linux-appimage';
  }
  return '';
}

function selectUpdateAsset(manifest, platform) {
  const assets = manifest && manifest.assets;
  if (assets && typeof assets === 'object') {
    const chosen = assets[platform];
    if (chosen) return chosen;
    // Fallback: a Linux .deb install can also use the universal AppImage.
    if (platform === 'linux-deb' && assets['linux-appimage']) return assets['linux-appimage'];
  }
  if (platform === 'windows-electron') {
    return {
      name: String(manifest.assetName || '').slice(0, 120),
      url: String(manifest.installerUrl || manifest.installer || ''),
      sha256: String(manifest.sha256 || '').toLowerCase(),
      signature: String(manifest.signature || ''),
    };
  }
  return null;
}

function verifyUpdateSignature(version, installerUrl, sha256, signature) {
  let signatureBytes;
  try { signatureBytes = Buffer.from(String(signature || ''), 'base64'); }
  catch (_) { throw new Error('UPDATE_SIGNATURE_INVALID'); }
  if (signatureBytes.length !== 64) throw new Error('UPDATE_SIGNATURE_MISSING');
  let valid = false;
  try {
    valid = crypto.verify(
      null,
      Buffer.from(canonicalUpdatePayload(version, installerUrl, sha256)),
      UPDATE_PUBLIC_KEY,
      signatureBytes,
    );
  } catch (_) { valid = false; }
  if (!valid) throw new Error('UPDATE_SIGNATURE_INVALID');
}

async function readUpdateManifest(force = false) {
  const base = UPDATE_URL;
  if (!base) return null;
  // force обходит кэш CDN, когда закэшированный манифест ссылается на удалённый файл.
  const url = force ? base + (base.includes('?') ? '&' : '?') + 'v=' + Date.now() : base;
  const manifest = await net.fetchJson(url, { timeout: 20000 });
  if (!manifest || typeof manifest !== 'object') throw new Error('UPDATE_MANIFEST_INVALID');

  const current = app.getVersion();
  const latest = String(manifest.version || manifest.tag || '').replace(/^v/i, '').trim();
  const installerUrl = String(manifest.installerUrl || manifest.installer || '');
  const sha256 = String(manifest.sha256 || '').toLowerCase();
  const signature = String(manifest.signature || '');

  if (!latest) throw new Error('UPDATE_VERSION_MISSING');

  // Verify every signed per-platform asset before selecting one. A bad entry
  // must never be offered to the user, even if the legacy Windows field is fine.
  if (manifest.assets && typeof manifest.assets === 'object') {
    for (const [key, entry] of Object.entries(manifest.assets)) {
      if (!/^(windows-electron|linux-deb|linux-appimage)$/.test(key)) continue;
      if (!entry || !trustedInstallerUrl(latest, entry.url)) throw new Error('UPDATE_URL_UNTRUSTED');
      if (!/^[a-f0-9]{64}$/.test(String(entry.sha256 || '').toLowerCase())) throw new Error('UPDATE_CHECKSUM_MISSING');
      verifyUpdateSignature(latest, entry.url, entry.sha256, entry.signature);
    }
  }

  const platform = detectUpdatePlatform();
  const asset = selectUpdateAsset(manifest, platform);
  if (!asset || !trustedInstallerUrl(latest, asset.url)) throw new Error('UPDATE_ASSET_UNAVAILABLE');
  if (!/^[a-f0-9]{64}$/.test(String(asset.sha256 || '').toLowerCase())) throw new Error('UPDATE_CHECKSUM_MISSING');
  verifyUpdateSignature(latest, asset.url, asset.sha256, asset.signature);

  return {
    ok: true, current, latest,
    platform,
    installerUrl: String(asset.url),
    assetName: String(asset.name || path.basename(new URL(asset.url).pathname)).slice(0, 120),
    sha256: String(asset.sha256).toLowerCase(),
    notes: String(manifest.notes || manifest.changelog || '').slice(0, 8000),
    newer: compareVersions(latest, current) > 0,
  };
}

function compareVersions(a, b) {
  const parse = (v) => {
    const [core, ...pre] = String(v || '').trim().replace(/^v/i, '').split('-');
    const nums = core.split('.').map((n) => parseInt(n, 10) || 0);
    const preIds = pre.join('-').split('.').filter(Boolean)
      .map((id) => (/^\d+$/.test(id) ? parseInt(id, 10) : id));
    return { nums, preIds };
  };
  const left = parse(a);
  const right = parse(b);
  for (let i = 0; i < Math.max(left.nums.length, right.nums.length); i++) {
    const diff = (left.nums[i] || 0) - (right.nums[i] || 0);
    if (diff) return diff > 0 ? 1 : -1;
  }
  // Финальный релиз новее любого своего предрелиза: 1.3.0 > 1.3.0-beta.20.
  if (!left.preIds.length && !right.preIds.length) return 0;
  if (!left.preIds.length) return 1;
  if (!right.preIds.length) return -1;
  for (let i = 0; i < Math.max(left.preIds.length, right.preIds.length); i++) {
    const l = left.preIds[i];
    const r = right.preIds[i];
    if (l === undefined) return -1;
    if (r === undefined) return 1;
    if (l === r) continue;
    if (typeof l === 'number' && typeof r === 'number') return l > r ? 1 : -1;
    if (typeof l === 'number') return -1;
    if (typeof r === 'number') return 1;
    return l > r ? 1 : -1;
  }
  return 0;
}

function dirSize(target) {
  let total = 0;
  const walk = (p, depth) => {
    if (depth > 12) return;
    let stat;
    try { stat = fs.statSync(p); } catch (_) { return; }
    if (stat.isFile()) { total += stat.size; return; }
    if (!stat.isDirectory()) return;
    let entries;
    try { entries = fs.readdirSync(p); } catch (_) { return; }
    for (const entry of entries) walk(path.join(p, entry), depth + 1);
  };
  walk(target, 0);
  return total;
}

function deletionTargets(rec) {
  const files = new Set();
  for (const file of rec.files || []) {
    const base = String(file).replace(/\.disabled$/i, '');
    files.add(base);
    files.add(base + '.disabled');
    if (rec.kind !== 'asset' && /\.dll$/i.test(base)) {
      const stem = base.replace(/\.dll$/i, '');
      for (const ext of ['.dll', '.dll.disabled', '.xml', '.pdb', '.mdb']) files.add(stem + ext);
    }
  }
  return [...files].filter((f) => fs.existsSync(f));
}

/** Find mods that are already sitting in the game folders. */
function scanInstalled() {
  const installed = store.get('installed') || {};
  const tsItems = (catalogState.ts && catalogState.ts.items) || [];
  const mioItems = (catalogState.mio && catalogState.mio.items) || [];
  const aliases = new Map();
  const addAlias = (alias, key) => {
    const n = normName(alias);
    if (n.length > 3 && !aliases.has(n)) aliases.set(n, key);
  };
  for (const p of tsItems) {
    addAlias(p.name, p.key);
    addAlias(p.fullName, p.key);
    const middle = String(p.fullName || p.name || '').split('-').slice(1, -1).join('-');
    addAlias(middle, p.key);
  }
  const mioById = new Map();
  const mioByName = new Map();
  for (const m of mioItems) {
    mioById.set(String(m.id), m);
    mioByName.set(normName(m.nameId || m.name), m);
  }

  let added = 0;
  const active = store.activeGame() || {};
  const activeId = active.id || '';
  const game = gameFolder();
  for (const sub of ['Mods', 'Plugins', 'UserLibs', 'BepInEx/plugins', 'UserData']) {
    const files = [];
    walkFiles(path.join(game, sub), 3, files);
    for (const file of files) {
      if (!/\.dll(\.disabled)?$/i.test(file)) continue;
      const base = path.basename(file).replace(/\.disabled$/i, '').replace(/\.dll$/i, '');
      const n = normName(base);
      let key = aliases.get(n);
      if (!key) {
        let best = 0.72;
        for (const [alias, candidate] of aliases) {
          if (alias.length >= 5 && (n.includes(alias) || alias.includes(n))) { key = candidate; break; }
          const score = alias.length >= 7 ? similarity(n, alias) : 0;
          if (score > best) { best = score; key = candidate; }
        }
      }
      if (!key || installed[key]) continue;
      const mod = tsItems.find((p) => p.key === key);
      let stat;
      try { stat = fs.statSync(file); } catch (_) { continue; }
      installed[key] = {
        key, gameId: activeId, source: 'thunderstore', id: (mod && mod.id) || '', name: (mod && mod.name) || base, owner: (mod && mod.owner) || '',
        icon: (mod && mod.icon) || '', iconLarge: (mod && (mod.iconLarge || mod.icon)) || '', version: (mod && mod.version) || '',
        kind: 'code', files: [file], detected: true,
        disabled: /\.disabled$/i.test(file), installedAt: stat.mtimeMs, url: (mod && mod.url) || '',
      };
      added++;
    }
  }

  const assetRoot = (active.assetModsFolder) || '';
  let dirs = [];
  try { dirs = fs.readdirSync(assetRoot, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch (_) { /* empty */ }
  for (const entry of dirs) {
    const dir = path.join(assetRoot, entry.name);
    let info = null;
    try { info = JSON.parse(fs.readFileSync(path.join(dir, 'modinfo.json'), 'utf8')); } catch (_) { /* no metadata */ }
    const id = info && (info.numericalId || info.modId);
    let mod = id ? mioById.get(String(id)) : null;
    if (!mod) {
      const guess = normName((info && info.modId) || entry.name.split('.').pop());
      mod = mioByName.get(guess);
    }
    const key = `${activeId}::mio:` + (id || (mod && mod.id) || entry.name);
    if (installed[key]) continue;
    let mtime = Date.now();
    try { mtime = fs.statSync(dir).mtimeMs; } catch (_) { /* ignore */ }
    installed[key] = {
      key, gameId: activeId, source: 'modio', id: id || (mod && mod.id) || entry.name,
      name: (info && info.modName) || (mod && mod.name) || entry.name,
      owner: (info && info.author) || (mod && mod.owner) || '',
      icon: (info && info.thumbnailLink) || (mod && mod.icon) || '',
      iconLarge: (info && info.thumbnailLink) || (mod && mod.iconLarge) || (mod && mod.icon) || '',
      version: (info && info.version) || (mod && mod.version) || '',
      kind: 'asset', files: [dir], detected: true,
      installedAt: mtime, tags: (info && info.tags) || [],
      url: mod ? mod.url : `https://mod.io/g/bonelab/m/${id || ''}`,
    };
    added++;
  }

  store.set('installed', installed);
  line(`ОБНАРУЖЕНО  ${added} уже установленных модов`, added ? 'good' : 'dim');
  send('app:state', publicConfig());
  return { added, total: Object.keys(installed).length };
}

function tr(en, ru) {
  return store.get('language') === 'ru' ? ru : en;
}

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, scrubRendererResult(payload));
}

function redactSecrets(value) {
  let text = String(value || '');
  text = text
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]')
    .replace(/([?&](?:api_key|access_token|refresh_token|token)=)[^&\s]+/gi, '$1[redacted]')
    .replace(/(X-API-KEY\s*:\s*)\S+/gi, '$1[redacted]')
    .replace(/("(?:api_key|apiKey|access_token|refresh_token|refreshToken|token)"\s*:\s*")[^"]+(")/gi, '$1[redacted]$2');
  const secrets = ['apiKey', 'modioToken', 'modioRefreshToken']
    .map((key) => (store ? store.get(key) : ''))
    .filter((secret) => typeof secret === 'string' && secret.length > 0);
  for (const secret of secrets) text = text.split(secret).join('[redacted]');
  return text;
}

const TRUSTED_FILE_URL = pathToFileURL(path.join(__dirname, '..', 'app-dist', 'index.html')).href;

function isSafeExternalUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch (_) { return false; }
}

function isTrustedRendererUrl(value) {
  const raw = String(value || '');
  if (!raw || raw.includes('\0')) return false;
  if (raw === TRUSTED_FILE_URL || raw.startsWith(TRUSTED_FILE_URL + '#')) return true;
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    try {
      const url = new URL(raw);
      const allowed = new URL(devUrl);
      return url.origin === allowed.origin;
    } catch (_) { return false; }
  }
  return false;
}

function eventSenderUrl(event) {
  try {
    if (event && event.senderFrame && event.senderFrame.url) return event.senderFrame.url;
    if (event && event.sender && event.sender.getURL) return event.sender.getURL();
  } catch (_) { /* disposed frame */ }
  return '';
}

function isTrustedSender(event) {
  if (!event || !mainWindow || mainWindow.isDestroyed()) return false;
  const contents = mainWindow.webContents;
  if (!contents || event.sender !== contents) return false;
  if (contents.isDestroyed && contents.isDestroyed()) return false;
  const frame = event.senderFrame;
  if (!frame) return false;
  try { if (contents.mainFrame && frame !== contents.mainFrame) return false; } catch (_) { return false; }
  return isTrustedRendererUrl(eventSenderUrl(event));
}

function scrubRendererResult(value) {
  if (typeof value === 'string') return redactSecrets(value);
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(scrubRendererResult);
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    out[key] = scrubRendererResult(item);
  }
  return out;
}

function handle(channel, listener, options = {}) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!isTrustedSender(event)) throw new Error('UNTRUSTED_IPC_SENDER');
    try {
      const result = await listener(event, ...args);
      // Explicitly user-requested secret reveal only. Every other renderer
      // result is recursively redacted/scrubbed; nothing is logged here.
      if (options && options.revealSecret) return result;
      return scrubRendererResult(result);
    }
    catch (e) {
      const safe = new Error(redactSecrets((e && e.message) || String(e)));
      if (e && e.code) safe.code = e.code;
      if (e && e.status) safe.status = e.status;
      throw safe;
    }
  });
}

function openExternalSafe(value) {
  if (!isSafeExternalUrl(value)) return false;
  return Promise.resolve(shell.openExternal(new URL(String(value)).toString())).then(() => true).catch(() => false);
}

function line(text, tone = 'dim') {
  send('terminal:line', { text: redactSecrets(text), tone, at: Date.now() });
}

function progress(key, phase, percent, detail = '') {
  const rec = (store.get('installed') || {})[key];
  const mod = findMod(key) || rec;
  send('install:progress', { key, phase, percent, detail, at: Date.now(), name: mod && mod.name });
}

// Local-only crash journal (userData/renderer-errors.log). No network, no secrets.
function logRendererError(kind, payload = {}) {
  try {
    const file = path.join(app.getPath('userData'), 'renderer-errors.log');
    const entry = JSON.stringify({ at: new Date().toISOString(), kind, ...payload }) + '\n';
    let size = 0;
    try { size = fs.statSync(file).size; } catch (_) { size = 0; }
    if (size > 128 * 1024) { try { fs.writeFileSync(file, ''); } catch (_) { /* ignore */ } }
    fs.appendFileSync(file, entry);
  } catch (_) { /* logging must never break the app */ }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    // Open large and maximized: the mod grid is the main screen, not a 1280x800
    // window lost in the corner of a Full HD / 2K / 4K desktop.
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 620,
    show: false,
    backgroundColor: '#0a0c0b',
    title: 'Mod Terminal',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      navigateOnDragDrop: false,
      spellcheck: false,
    },
  });

  // No renderer-created windows. HTTP(S) links are handed to the OS browser;
  // every other navigation, including file://, javascript:, data:, and about:,
  // is denied. The app itself only navigates inside its packaged renderer.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) openExternalSafe(url);
    return { action: 'deny' };
  });
  const guardNavigation = (event, url) => {
    if (isTrustedRendererUrl(url)) return;
    event.preventDefault();
    if (isSafeExternalUrl(url)) openExternalSafe(url);
  };
  mainWindow.webContents.on('will-navigate', guardNavigation);
  mainWindow.webContents.on('will-redirect', guardNavigation);
  mainWindow.webContents.on('will-attach-webview', (event) => event.preventDefault());
  mainWindow.webContents.session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  mainWindow.webContents.session.setPermissionCheckHandler(() => false);

  // F11 toggles real fullscreen; the window itself starts maximized.
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input && input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault();
      try { mainWindow.setFullScreen(!mainWindow.isFullScreen()); } catch (_) { /* ignore */ }
    }
  });
  mainWindow.once('ready-to-show', () => {
    if (!mainWindow) return;
    try { mainWindow.maximize(); } catch (_) { /* ignore */ }
    try { mainWindow.show(); } catch (_) { /* ignore */ }
  });

  // A crashed or hung renderer must never leave an unexplained black window:
  // log the reason locally and bring the interface back automatically.
  let recoveryTimer = null;
  const recoverRenderer = (kind, details) => {
    logRendererError(kind, details);
    if (recoveryTimer) return;
    recoveryTimer = setTimeout(() => {
      recoveryTimer = null;
      try { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.reload(); } catch (_) { /* ignore */ }
    }, 700);
  };
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    if (!details || details.reason === 'clean-exit') return;
    recoverRenderer('render-process-gone', { reason: details.reason, exitCode: details.exitCode });
  });
  mainWindow.webContents.on('did-fail-load', (_event, code, description, validatedURL, isMainFrame) => {
    if (!isMainFrame || code === -3) return; // -3 = user-aborted navigation
    recoverRenderer('did-fail-load', { code, description: String(description || '').slice(0, 200), url: String(validatedURL || '').slice(0, 300) });
  });
  mainWindow.on('unresponsive', () => {
    logRendererError('unresponsive', {});
    try {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.forcefullyCrashRenderer();
        recoverRenderer('forced-reload', {});
      }
    } catch (_) { /* ignore */ }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) mainWindow.loadURL(devUrl);
  else mainWindow.loadFile(path.join(__dirname, '..', 'app-dist', 'index.html'));

  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  pruneOldUpdates();
  store.setApp(app);
  store.init();
  const activeAtStart = store.activeGame();
  if (activeAtStart && !activeAtStart.gameFolder) {
    const found = store.detectSteamGame([activeAtStart.name || '', activeAtStart.tsCommunity || '', activeAtStart.id || '']);
    if (found) store.updateGame(activeAtStart.id, { gameFolder: found });
  }
  loadCachedCatalogs();
  fillGameIcons().catch(() => {});
  registerHandlers();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
  line(tr('APP STARTED - WAITING FOR CATALOG', 'ПРОГРАММА ЗАПУЩЕНА — ЖДЁМ ОБНОВЛЕНИЯ КАТАЛОГА'), 'good');
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

function publicConfig() {
  const active = store.activeGame() || {};
  const games = (store.get('games') || []).map((g) => ({
    id: g.id, name: g.name, icon: g.icon || '', tsCommunity: g.tsCommunity || '', modioGameId: g.modioGameId || '', loader: g.loader || '',
  }));
  return {
    apiKeySet: !!String(store.get('apiKey') || '').trim(),
    modioConnected: !!String(store.get('modioToken') || '').trim(),
    modioUser: store.get('modioUser') || '',
    modioTokenExpires: store.get('modioTokenExpires') || 0,
    language: store.get('language') || 'en',
    fontPreset: FONT_PRESET_IDS.has(store.get('fontPreset')) ? store.get('fontPreset') : 'terminal',
    motion: MOTION_IDS.has(store.get('motion')) ? store.get('motion') : 'full',
    railWidth: Math.max(96, Math.min(280, Math.round(Number(store.get('railWidth')) || 96))),
    heroHeight: Math.max(112, Math.min(240, Math.round(Number(store.get('heroHeight')) || 144))),
    games,
    activeGame: active.id || '',
    activeGameName: active.name || '',
    gameFolder: active.gameFolder || '',
    melonLoader: !!active.gameFolder && fs.existsSync(path.join(active.gameFolder, 'MelonLoader')),
    assetModsFolder: active.assetModsFolder || '',
    refreshSeconds: store.get('refreshSeconds') || 120,
    notifyNew: !!store.get('notifyNew'),
    lastView: ['library', 'feed', 'installed'].includes(store.get('lastView')) ? store.get('lastView') : 'feed',
    onboarded: !!store.get('onboarded'),
    welcomed: !!store.get('welcomed'),
    firstSeen: store.get('firstSeen') || {},
    installed: store.get('installed') || {},
    profiles: store.get('profiles') || [],
    activeProfile: store.get('activeProfile') || '',
    lastSync: store.get('lastSync') || {},
    version: app.getVersion(),
  };
}

function modioError(error) {
  const raw = redactSecrets((error && error.message) || String(error || 'MODIO_ERROR'));
  const ref = Number(error && (error.errorRef || error.error_ref ||
    (error.response && error.response.error && error.response.error.error_ref)) || 0);
  if (/11008|11009|too many requests|ratelimit/i.test(raw) || ref === 11008 || ref === 11009) {
    return tr(
      'mod.io temporarily blocked further attempts (too many requests). Wait 2–5 minutes, then press Login again.',
      'mod.io временно заблокировал попытки входа (слишком много запросов). Подождите 2–5 минут и нажмите «Войти» снова.');
  }
  if (/14000|deprecated/i.test(raw) || ref === 14000) {
    return tr(
      'This game requires its own mod.io domain. Open Settings and check the API key again.',
      'Для этой игры нужен отдельный домен mod.io. Откройте настройки и проверьте API-ключ ещё раз.');
  }
  if (/NO_MODIO|MODIO_KEY_MISSING/i.test(raw)) {
    return tr('Choose a mod.io game first, then log in or enter an API key.', 'Сначала выберите игру из mod.io, затем входите или введите API-ключ.');
  }
  if (/TIMEOUT/i.test(raw)) {
    return tr('mod.io did not answer in time. Try again in a minute.', 'mod.io не ответил вовремя. Попробуйте ещё раз через минуту.');
  }
  if (/CLOSED/i.test(raw)) {
    return tr('mod.io closed the connection. Try again in a minute.', 'mod.io закрыл соединение. Попробуйте ещё раз через минуту.');
  }
  if (/UNAVAILABLE/i.test(raw)) {
    return tr('Device login is unavailable in this build. Use the installer from GitHub.', 'Вход через код недоступен в этой сборке. Используйте установщик с GitHub.');
  }
  if (/LOGIN_FAILED/i.test(raw)) {
    return tr('Could not connect to mod.io. Check your internet connection and try again.', 'Не удалось соединиться с mod.io. Проверьте интернет и попробуйте снова.');
  }
  return raw;
}

function modioCatalogError(error) {
  const raw = redactSecrets((error && error.message) || String(error || 'MODIO_ERROR'));
  const status = Number(error && error.status || 0);
  const ref = Number(error && (error.errorRef || error.error_ref ||
    (error.response && error.response.error && error.response.error.error_ref)) || 0);
  if (status === 429 || status === 502 || status === 503 || status === 504
      || ref === 11008 || ref === 11009 || /too many requests|ratelimit/i.test(raw)) {
    return {
      code: 'MODIO_RATE_LIMITED',
      detail: tr(
        'mod.io is rate limiting requests. Wait 2–5 minutes, then retry the catalog.',
        'mod.io временно ограничивает запросы. Подождите 2–5 минут и попробуйте обновить каталог снова.'),
    };
  }
  if (status === 401 || status === 403 || status === 404 || ref === 14000 || /14000|invalid key|not authorized/i.test(raw)) {
    return {
      code: 'MODIO_GAME_UNAVAILABLE',
      detail: tr(
        'This API key has no read access to this game on mod.io. Create a key for this game or use the Thunderstore tab.',
        'Этот API-ключ не имеет доступа к модам этой игры на mod.io. Создай ключ для этой игры или открой вкладку Thunderstore.'),
    };
  }
  if (/timeout|aborted|closed|fetch failed|network/i.test(raw) || status === 0) {
    return {
      code: 'MODIO_UNAVAILABLE',
      detail: tr('mod.io did not answer in time. Try again in a minute.', 'mod.io не ответил вовремя. Попробуйте ещё раз через минуту.'),
    };
  }
  return { code: 'MODIO_ERROR', detail: raw.slice(0, 500) };
}

function modioAuth() {
  return {
    apiKey: String(store.get('apiKey') || '').trim(),
    token: String(store.get('modioToken') || '').trim(),
    game: store.activeGame() || {},
  };
}

function clearModioLogin() {
  // One encrypted write: never persist a state where only part of the old
  // session was removed.
  store.setMany({
    modioToken: '',
    modioRefreshToken: '',
    modioTokenExpires: 0,
    modioUser: '',
  });
}

function storeModioAccess(access, apiKey = '') {
  const token = String((access && (access.access_token || access.accessToken || access.token)) || '').trim();
  if (!token) throw new Error('MODIO_TOKEN_MISSING');
  const refreshToken = String((access && (access.refresh_token || access.refreshToken)) || '').trim();
  const expires = Number((access && (access.date_expires || access.dateExpires || access.expires_in || access.expiresIn)) || 0);
  store.setMany({
    modioToken: token,
    modioRefreshToken: refreshToken,
    modioTokenExpires: Number.isFinite(expires) ? expires : 0,
    modioUser: 'mod.io user',
  });
  return token;
}

async function modioDisplayName(token, apiKey = '') {
  try {
    const me = await modio.getMe(apiKey, token);
    const name = String((me && (me.username || me.name || me.email)) || '').trim().slice(0, 120);
    if (name) {
      store.set('modioUser', name);
      return name;
    }
  } catch (_) { /* profile name is optional; the token itself is valid */ }
  return String(store.get('modioUser') || '') || 'mod.io user';
}

function broadcastConfig() {
  const next = publicConfig();
  send('app:state', next);
  return next;
}

function findMod(key) {
  const activeId = String(store.get('activeGame') || '');
  for (const list of [catalogState.ts, catalogState.mio]) {
    if (!list || !list.items) continue;
    const hit = list.items.find((m) => {
      if (activeId && m.gameId && m.gameId !== activeId) return false;
      return m.key === key || String(m.id) === String(key);
    });
    if (hit) return hit;
  }
  return null;
}

function downloadsDir() {
  const dir = path.join(app.getPath('userData'), 'downloads');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// Downloaded update installers are only needed for the current update. Old
// ones silently accumulated to >1.5 GB on long-lived installs.
function pruneOldUpdates() {
  const dir = downloadsDir();
  const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
  try {
    for (const name of fs.readdirSync(dir)) {
      if (!/^mod-terminal-update-.*\.(exe|deb|AppImage)$/i.test(name)) continue;
      const file = path.join(dir, name);
      try {
        const stat = fs.statSync(file);
        if (stat.mtimeMs < cutoff) fs.unlinkSync(file);
      } catch (_) { /* ignore a single locked file */ }
    }
  } catch (_) { /* no download dir yet */ }
}

function safeFilePart(text) {
  return String(text).replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 90);
}

function safeHttpUrl(value, fallback) {
  try {
    const url = new URL(String(value || fallback));
    if (!/^https?:$/.test(url.protocol)) return fallback;
    return url.toString();
  } catch (_) { return fallback; }
}

function modioTokenError(error) {
  const ref = Number(error && (error.errorRef || error.error_ref ||
    (error.response && error.response.error && error.response.error.error_ref)) || 0);
  return ref === 11005 || ref === 11001 || ref === 11002 || Number(error && error.status) === 401;
}

// Subscribing on mod.io is a best-effort add-on to a local install. A read-only
// API key, a missing OAuth login, or a mod.io failure must never undo or block
// an installation which has already completed on disk.
async function subscribeModioBestEffort(mod) {
  const result = { attempted: false, ok: false, skipped: true };
  if (!mod || mod.source !== 'modio') return result;

  const id = String(mod.id || '').trim();
  const auth = modioAuth();
  if (!id || !auth.token || !auth.game.modioGameId) {
    return { ...result, reason: !id ? 'MODIO_MOD_ID_MISSING' : (!auth.token ? 'MODIO_LOGIN_REQUIRED' : 'NO_MODIO') };
  }

  try {
    await modio.setSubscribed(auth.apiKey, auth.token, auth.game.modioGameId, id, true);
    return { attempted: true, ok: true, skipped: false, id };
  } catch (e) {
    if (modioTokenError(e)) {
      try {
        clearModioLogin();
        broadcastConfig();
      } catch (_) { /* local installation remains successful */ }
    }
    // Keep local installation successful. The renderer re-reads actual
    // subscriptions, and a warning is enough for diagnostics.
    line(`${tr('MODIO_SUBSCRIBE_SKIPPED', 'MOD.IO ПОДПИСКА НЕ ОБНОВЛЕНА')}  ${mod.name || id}: ${e.message || e}`, 'warn');
    return { attempted: true, ok: false, skipped: false, id, error: modioError(e) };
  }
}

async function installOne(mod, key, done, options = {}) {
  const isTs = mod.source === 'thunderstore';
  const game = store.activeGame() || {};
  const folders = {
    game: gameFolder(),
    asset: assetFolder(),
  };

  let url;
  let version = mod.version || '';
  let fileInfo = null;
  if (isTs) {
    url = mod.downloadUrl;
  } else {
    progress(key, 'resolving', -1, tr('Resolving mod file', 'Ищем файл мода'));
    const auth = modioAuth();
    fileInfo = await catalog.getModioFiles(game, mod.id, auth.apiKey, auth.token);
    url = fileInfo.url;
    // Версия мода берётся из каталога: у mod.io могут быть файлы только для другой платформы.
    // Фактически установленная версия файла сохраняется отдельно в fileVersion.
  }
  if (!url) throw new Error(tr('No download URL available', 'Нет ссылки для скачивания'));

  throwIfDownloadCancelled(key);
  progress(key, 'downloading', 0, isTs ? tr('Downloading from Thunderstore', 'Скачиваем с Thunderstore') : tr('Downloading from mod.io', 'Скачиваем с mod.io'));
  line(`${tr('DOWNLOADING', 'ЗАГРУЗКА')}  ${mod.name}`, 'info');
  const tmp = path.join(downloadsDir(), `${safeFilePart(key)}.zip`);
  const headers = {};
  if (!isTs) {
    const auth = modioAuth();
    if (auth.apiKey) headers['X-API-KEY'] = auth.apiKey;
    if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  }
  const reportProgress = (pct, got, total) => {
    progress(key, 'downloading', pct, pct < 0 ? formatBytes(got) : `${formatBytes(got)} / ${formatBytes(total)}`);
  };
  const downloadController = new AbortController();
  const downloadOptions = {
    maxBytes: installer.ARCHIVE_LIMITS.maxArchiveBytes,
    timeout: 10 * 60 * 1000,
    signal: downloadController.signal,
    allowedHosts: isTs ? ['.thunderstore.io', 'thunderstore.io'] : MOD_DOWNLOAD_HOSTS,
  };
  const activeKey = String(key || '');
  activeDownloads.set(activeKey, { controller: downloadController, canceled: false, tmp });
  try {
    try {
      await net.downloadFile(url, tmp, reportProgress, headers, downloadOptions);
    } catch (e) {
      // If an expired OAuth token was left in place, mod.io prefers it over a
      // valid API key. Retry read-only without Bearer; this changes nothing for
      // API-key-only users and never affects local installation requirements.
      if (e && e.code === 'DOWNLOAD_CANCELED') throw e;
      if (cancellationRequests.has(activeKey)) throw downloadCanceledError();
      if (!isTs && headers.Authorization && /\bHTTP 401\b/.test(String(e && e.message || ''))) {
        const readOnlyHeaders = Object.assign({}, headers);
        delete readOnlyHeaders.Authorization;
        await net.downloadFile(url, tmp, reportProgress, readOnlyHeaders, downloadOptions);
      } else if (!isTs && auth.apiKey && /api_key/i.test(String(e && e.message || ''))) {
        // Some mod.io file hosts only accept the query form of the key.
        const fallbackUrl = new URL(url);
        fallbackUrl.searchParams.set('api_key', auth.apiKey);
        const fallbackHeaders = Object.assign({}, headers);
        delete fallbackHeaders.Authorization;
        delete fallbackHeaders['X-API-KEY'];
        await net.downloadFile(fallbackUrl.toString(), tmp, reportProgress, fallbackHeaders, downloadOptions);
      } else {
        throw e;
      }
    }
  } finally {
    activeDownloads.delete(activeKey);
  }
  try {
    throwIfDownloadCancelled(key);
  } catch (e) {
    removePartial(tmp);
    throw e;
  }

  progress(key, 'extracting', -1, tr('Reading archive', 'Определяем содержимое архива'));
  const zip = new AdmZipSafe(tmp);
  const plan = installer.analyze(zip.names(), {
    isLoader: isTs && /^LavaGang-MelonLoader$/i.test(mod.fullName || ''),
    preserveRoot: !isTs,
    wrapFolder: safeFilePart(`${mod.owner || 'mod'}.${mod.nameId || mod.name}`),
  });
  if (isTs && plan.kind === 'loader' && !folders.game) {
    throw new Error(tr('Game folder is not set', 'Папка игры не выбрана'));
  }
  if (plan.kind !== 'loader' && plan.kind === 'asset' && !folders.asset) {
    throw new Error(tr('Mods folder is not set', 'Папка модов не выбрана'));
  }
  if (plan.kind === 'code' && !folders.game) {
    throw new Error(tr('Game folder is not set', 'Папка игры не выбрана'));
  }

  // При обновлении полностью убираем старые файлы мода, иначе остаётся смесь версий.
  // Old files are touched only after the complete new archive passed all checks.
  const previous = options.replace ? (store.get('installed') || {})[key] : null;
  const result = installer.extractArchive(
    tmp,
    plan,
    folders,
    (text) => line(text, 'dim'),
    () => {
      if (!previous) return;
      const guards = [folders.game, folders.asset].filter(Boolean);
      installer.deleteFiles(deletionTargets(previous), guards);
      line(`${tr('REPLACING', 'ЗАМЕНА')}  ${mod.name}${tr(' - old files removed', ' — старые файлы удалены')}`, 'info');
    },
  );
  if (!result.files.length) {
    try { fs.unlinkSync(tmp); } catch (_) { /* ignore */ }
    throw new Error(tr('Archive contained no installable files', 'В архиве нет файлов для установки'));
  }
  try { fs.unlinkSync(tmp); } catch (_) { /* ignore */ }

  let bytes = 0;
  if (!isTs && result.files.length) {
    const firstRel = path.relative(folders.asset, result.files[0]);
    const rootName = firstRel.split(path.sep)[0];
    const modDir = path.resolve(folders.asset, rootName);
    if (modDir.startsWith(path.resolve(folders.asset) + path.sep) && fs.existsSync(modDir)) {
      const info = {
        isValidMod: true, downloading: false, mature: false, isTracked: true,
        modId: mod.nameId || String(mod.id), numericalId: String(mod.id),
        modName: mod.name, modSummary: mod.description || '',
        thumbnailLink: mod.icon || '', version: version || '',
        fileName: path.basename(url.split('?')[0]),
        windowsDownloadLink: url.split('?')[0], androidDownloadLink: '',
        directDownloadLink: 'nothing', modDownloadPercentage: 100,
        fileSizeKB: Math.round(((fileInfo && fileInfo.size) || mod.fileSize || 0) / 1024 * 10) / 10,
        tags: mod.tags || [], author: mod.owner || '', structureVersion: 4, temp: false,
      };
      const infoPath = path.join(modDir, 'modinfo.json');
      fs.writeFileSync(infoPath, JSON.stringify(info, null, 2));
      if (!result.files.includes(infoPath)) result.files.push(infoPath);
      line(`MODINFO  ${mod.name}${tr(' - metadata file created', ' — файл учёта создан')}`, 'info');
    }
    bytes = dirSize(modDir);
  } else {
    for (const file of result.files) bytes += dirSize(file);
  }

  const guards = [folders.game, folders.asset].filter(Boolean);
  const relatives = result.files.map((f) => {
    const root = path.resolve(f).startsWith(path.resolve(folders.asset || '__none__'))
      ? folders.asset : folders.game;
    return root ? path.relative(root, f) : f;
  });

  store.patchInstalled(key, {
    key,
    gameId: game.id || '',
    source: mod.source,
    id: mod.id,
    name: mod.name,
    owner: mod.owner || '',
    nameId: mod.nameId || '',
    icon: mod.icon || '',
    iconLarge: mod.iconLarge || mod.icon || '',
    version,
    fileVersion: fileInfo ? fileInfo.version : '',
    bytes,
    kind: result.kind,
    files: result.files,
    relatives,
    installedAt: Date.now(),
    disabled: false,
    url: mod.url || '',
  });

  // Installing a mod.io mod also subscribes the authenticated user. This is
  // intentionally independent of the local installation result above.
  if (mod.source === 'modio') {
    try { await subscribeModioBestEffort(mod); }
    catch (e) { line(`${tr('MODIO_SUBSCRIBE_SKIPPED', 'MOD.IO ПОДПИСКА НЕ ОБНОВЛЕНА')}  ${e.message || e}`, 'warn'); }
  }

  line(`${options.replace ? tr('UPDATED', 'ОБНОВЛЕНО') : tr('DONE', 'ГОТОВО')}  ${mod.name} → ${result.kind === 'asset' ? tr('game mods folder', 'папка модов игры') : tr('BONELAB folder', 'папка BONELAB')}`, 'good');
  progress(key, 'done', 100, `${tr('Files', 'Файлов')}: ${result.files.length}`);
  notify(options.replace ? tr('Mod updated', 'Мод обновлён') : tr('Mod installed', 'Мод установлен'), mod.name);
  if (done) done();
  return result;
}

function formatBytes(n) {
  if (!n || n < 0) return '?';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}

// Tiny wrapper so a bad archive gives a clean error before we touch disk.
const AdmZipModule = require('adm-zip');
class AdmZipSafe {
  constructor(file) {
    const stat = fs.statSync(file);
    if (stat.size > installer.ARCHIVE_LIMITS.maxArchiveBytes) throw new Error('Archive is too large');
    this.zip = new AdmZipModule(file);
    const entries = this.zip.getEntries();
    if (entries.length > installer.ARCHIVE_LIMITS.maxEntries) throw new Error('Too many files in archive');
    this._names = entries.map((e) => e.entryName);
  }
  names() { return this._names; }
}

async function installWithDependencies(mod, key) {
  const activeKey = String(key || '');
  if (busy.has(key)) return { ok: false, error: tr('Already in queue', 'Уже в очереди') };
  cancellationRequests.delete(activeKey);
  busy.add(key);
  try {
    if (mod.source === 'thunderstore') {
      const installed = store.get('installed') || {};
      const depTasks = [];
      for (const dep of mod.dependencies || []) {
        const hit = (catalogState.ts ? catalogState.ts.items : []).find(
          (p) => `${p.fullName}-${p.version}` === dep || p.fullName === dep,
        );
        if (!hit) {
          line(`DEPENDENCY  ${dep}${tr(' - not in catalog', ' — нет в каталоге')}`, 'warn');
          continue;
        }
        if (installed[hit.key] && installed[hit.key].version === hit.version) continue;
        if (/^LavaGang-MelonLoader$/i.test(hit.fullName)
            && fs.existsSync(path.join(gameFolder(), 'MelonLoader'))) {
          line(tr('DEPENDENCY  MelonLoader already installed - skipped', 'ЗАВИСИМОСТЬ  MelonLoader уже установлен — пропускаем'), 'good');
          continue;
        }
        depTasks.push(hit);
      }
      for (const dep of depTasks.slice(0, 6)) {
        if (busy.has(dep.key)) continue;
        const depActiveKey = String(dep.key || '');
        busy.add(dep.key);
        progress(dep.key, 'queued', -1, 'dependency of ' + mod.name);
        try {
          await installOne(dep, dep.key);
        } catch (e) {
          if (e && (e.code === 'DOWNLOAD_CANCELED' || e.canceled) || cancellationRequests.has(depActiveKey)) {
            const message = tr('Download canceled', 'Загрузка отменена');
            progress(dep.key, 'canceled', 0, message);
            throw downloadCanceledError();
          }
          line(`DEPENDENCY  ${dep.name}${tr(' failed: ', ' не установилась: ')}${e.message}`, 'warn');
        } finally {
          cancellationRequests.delete(depActiveKey);
          activeDownloads.delete(depActiveKey);
          busy.delete(dep.key);
        }
      }
    }
    const previous = (store.get('installed') || {})[key];
    await installOne(mod, key, null, { replace: !!previous });
    send('app:state', publicConfig());
    return { ok: true };
  } catch (e) {
    const canceled = !!(e && (e.code === 'DOWNLOAD_CANCELED' || e.canceled)) || cancellationRequests.has(activeKey);
    if (canceled) {
      removePartial(path.join(downloadsDir(), `${safeFilePart(key)}.zip`));
      const message = tr('Download canceled', 'Загрузка отменена');
      line(`${tr('CANCELED', 'ОТМЕНЕНО')}  ${mod.name}`, 'warn');
      progress(key, 'canceled', 0, message);
      return { ok: false, canceled: true, error: message };
    }
    line(`${tr('FAIL', 'ОШИБКА')}  ${mod.name}: ${e.message}`, 'bad');
    progress(key, 'error', 0, e.message);
    return { ok: false, error: e.message };
  } finally {
    cancellationRequests.delete(activeKey);
    activeDownloads.delete(activeKey);
    busy.delete(key);
    store.save();
  }
}

function registerModioHandlers() {
  // Explicit user click only: return the saved read-only API key to the trusted
  // renderer so the owner can inspect/copy it. Never expose it in publicConfig,
  // logs, telemetry, or automatic responses. Other results remain scrubbed.
  handle('modio:reveal-api-key', () => String(store.get('apiKey') || ''), { revealSecret: true });

  // Проверяем ключ сразу после сохранения: пользователь видит, работает он
  // для выбранной игры или нет, вместо молчаливого пустого каталога.
  handle('modio:check-key', async () => {
    const key = String(store.get('apiKey') || '').trim();
    const game = store.activeGame() || {};
    if (!key) return { ok: false, error: 'MODIO_KEY_MISSING' };
    if (!game.modioGameId) return { ok: false, error: 'NO_MODIO' };
    try {
      await modio.request(`/games/${encodeURIComponent(String(game.modioGameId))}/mods`, {
        apiKey: key,
        gameId: game.modioGameId,
        query: { _limit: 1 },
        timeout: 15000,
      });
      return { ok: true, game: game.name || '' };
    } catch (e) {
      return { ok: false, error: modioError(e) };
    }
  });

  handle('modio:device-login', async () => {
    try {
      const game = store.activeGame() || {};
      if (!game.modioGameId) return { ok: false, error: 'NO_MODIO' };
      const apiKey = String(store.get('apiKey') || '').trim();

      // A revoked/expired token left by an older session must not poison the
      // new Device Login attempt (mod.io prefers Bearer over an API key).
      clearModioLogin();

      const result = await startDeviceLogin(game.modioGameId, {
        WebSocketImpl: WebSocket,
        // Bound memory used by untrusted mod.io frames; a device-login message
        // is tiny, so a large frame is never legitimate.
        socketOptions: { maxPayload: 1024 * 1024 },
        heartbeatMs: 20000,
        onCode(payload) {
          const code = String(payload.code || '');
          const loginUrl = safeHttpUrl(payload && payload.loginUrl, DEVICE_LOGIN_URL);
          send('modio:device-login-code', { code, loginUrl });
          try { Promise.resolve(openExternalSafe(loginUrl)).catch(() => {}); } catch (_) { /* app can show the code + URL instead */ }
        },
      });

      const accessToken = storeModioAccess({ accessToken: result && result.accessToken, refreshToken: result && result.refreshToken, dateExpires: result && result.dateExpires }, apiKey);
      await modioDisplayName(accessToken, apiKey);
      return { ok: true, config: broadcastConfig() };
    } catch (e) {
      return { ok: false, error: modioError(e), config: broadcastConfig() };
    }
  });

  // Fallback sign-in paths. Device Login depends on a long-lived WebSocket and
  // a website code; these use the documented OAuth endpoints directly, so a
  // player can still connect an account when that handshake fails.
  handle('modio:connect-token', async (_event, rawToken) => {
    try {
      const token = String(rawToken || '').trim();
      if (!token) return { ok: false, error: 'MODIO_TOKEN_MISSING' };
      const me = await modio.getMe(String(store.get('apiKey') || '').trim(), token);
      const displayName = String((me && (me.username || me.name || me.email)) || '').trim().slice(0, 120);
      store.setMany({
        modioToken: token,
        modioRefreshToken: '',
        modioTokenExpires: Number((me && (me.date_expires || me.dateExpires)) || 0) || 0,
        modioUser: displayName || 'mod.io user',
      });
      return { ok: true, config: broadcastConfig() };
    } catch (e) {
      return { ok: false, error: modioError(e), config: broadcastConfig() };
    }
  });

  handle('modio:email-request', async (_event, rawEmail) => {
    try {
      const apiKey = String(store.get('apiKey') || '').trim();
      if (!apiKey) return { ok: false, error: 'MODIO_KEY_MISSING' };
      await modio.requestEmailCode(String(rawEmail || '').trim(), apiKey);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: modioError(e) };
    }
  });

  handle('modio:email-exchange', async (_event, rawCode) => {
    try {
      const apiKey = String(store.get('apiKey') || '').trim();
      if (!apiKey) return { ok: false, error: 'MODIO_KEY_MISSING' };
      const securityCode = String(rawCode || '').trim();
      if (!securityCode) return { ok: false, error: 'MODIO_CODE_MISSING' };
      const access = await modio.exchangeEmailCode(securityCode, apiKey);
      const token = storeModioAccess(access, apiKey);
      await modioDisplayName(token, apiKey);
      return { ok: true, config: broadcastConfig() };
    } catch (e) {
      return { ok: false, error: modioError(e), config: broadcastConfig() };
    }
  });

  handle('modio:logout', async () => {
    const auth = modioAuth();
    try { await modio.logout(auth.apiKey, auth.token); } catch (_) { /* local logout still works */ }
    clearModioLogin();
    return { ok: true, config: broadcastConfig() };
  });

  handle('modio:subscriptions', async () => {
    const auth = modioAuth();
    if (!auth.token) throw new Error('MODIO_LOGIN_REQUIRED');
    if (!auth.game.modioGameId) throw new Error('NO_MODIO');
    const ids = await modio.listSubscriptions(auth.apiKey, auth.token, auth.game.modioGameId);
    return ids.map(String);
  });

  handle('modio:is-subscribed', async (_e, gameId, modId) => {
    const auth = modioAuth();
    if (!auth.token) throw new Error('MODIO_LOGIN_REQUIRED');
    if (!auth.game.modioGameId) throw new Error('NO_MODIO');
    const id = String(modId || '').trim();
    if (!id) throw new Error('MODIO_MOD_ID_MISSING');
    return modio.isModioSubscribed(auth.apiKey, auth.token, Number(gameId) || auth.game.modioGameId, id);
  });

  async function setSubscribed(modId, subscribed) {
    const auth = modioAuth();
    if (!auth.token) return { ok: false, error: 'MODIO_LOGIN_REQUIRED' };
    if (!auth.game.modioGameId) return { ok: false, error: 'NO_MODIO' };
    const id = String(modId || '').trim();
    if (!id) return { ok: false, error: 'MODIO_MOD_ID_MISSING' };
    try {
      await modio.setSubscribed(auth.apiKey, auth.token, auth.game.modioGameId, id, subscribed);
      return { ok: true, id, subscribed };
    } catch (e) {
      if (modioTokenError(e)) {
        clearModioLogin();
        broadcastConfig();
        return { ok: false, error: 'MODIO_LOGIN_REQUIRED' };
      }
      return { ok: false, error: modioError(e) };
    }
  }

  handle('modio:subscribe', async (_e, modId) => setSubscribed(modId, true));
  handle('modio:unsubscribe', async (_e, modId) => setSubscribed(modId, false));
}

// --- games picker: instant list, background live refresh --------------------
// The library screen must open instantly even on a slow/offline network. We
// return the offline catalog + user's games right away and fetch Thunderstore
// and mod.io games in parallel in the background, then push an update event.
const GAMES_CACHE_TTL = 24 * 60 * 60 * 1000;
const GAMES_CACHE_REFRESH_AFTER = 6 * 60 * 60 * 1000;
let gamesSourcesCache = null;
let gamesSourcesCacheAt = 0;
let gamesSourcesPromise = null;

function gamesSourcesCacheFile() {
  return path.join(app.getPath('userData'), 'games-sources-cache.json');
}

function readGamesSourcesCache() {
  if (gamesSourcesCache) return gamesSourcesCache;
  try {
    const raw = JSON.parse(fs.readFileSync(gamesSourcesCacheFile(), 'utf8'));
    const at = Number(raw && raw.at) || 0;
    if (raw && Array.isArray(raw.items) && raw.items.length && Date.now() - at < GAMES_CACHE_TTL) {
      gamesSourcesCache = raw.items;
      gamesSourcesCacheAt = at;
      return gamesSourcesCache;
    }
  } catch (_) { /* no cache yet */ }
  return null;
}

function fastGamesSources() {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const out = [];
  const seen = new Set();
  const push = (entry) => {
    const key = norm(entry.name) || norm(entry.tsCommunity) || String(entry.modioGameId || '');
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(entry);
  };
  for (const c of OFFLINE_GAMES) {
    push({ id: c.identifier, name: c.name, tsCommunity: c.identifier, modioGameId: '', icon: c.icon });
  }
  for (const g of store.get('games') || []) {
    const id = g.tsCommunity || (g.modioGameId ? 'mio-' + g.modioGameId : g.id);
    if (!id) continue;
    push({ id, name: g.name, tsCommunity: g.tsCommunity || '', modioGameId: g.modioGameId || '', icon: g.icon || '' });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

function gamesWithTimeout(promise, ms) {
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => { if (!done) { done = true; resolve(null); } }, ms);
    Promise.resolve(promise).then(
      (v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } },
      () => { if (!done) { done = true; clearTimeout(timer); resolve(null); } },
    );
  });
}

async function computeGamesSources() {
  if (gamesSourcesPromise) return gamesSourcesPromise;
  gamesSourcesPromise = (async () => {
    const key = String(store.get('apiKey') || '').trim();
    const [tsRaw, mioRaw] = await Promise.all([
      gamesWithTimeout(catalog.getThunderstoreCommunities(), 12000),
      key ? gamesWithTimeout(catalog.getModioGames(key), 9000) : Promise.resolve(null),
    ]);
    const liveTs = Array.isArray(tsRaw) && tsRaw.length > 0;
    const ts = liveTs ? tsRaw : OFFLINE_GAMES.slice();
    const mio = Array.isArray(mioRaw) ? mioRaw : [];
    const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const remaining = new Map();
    for (const g of mio) {
      const n = norm(g.name);
      if (n && !remaining.has(n)) remaining.set(n, g);
    }
    const merged = ts.map((c) => {
      const n = norm(c.name);
      const m = remaining.get(n) || null;
      if (m) remaining.delete(n);
      const banner = `https://ccdn.thunderstore.io/assets/${c.identifier}/${c.identifier}-bg-1920x620.webp`;
      const mioIcon = String((m && m.icon) || '').replace('crop_320x180', 'crop_1280x720');
      return { id: c.identifier, name: c.name, tsCommunity: c.identifier, modioGameId: m ? m.id : '', icon: mioIcon || banner };
    });
    // Второй проход: названия на источниках часто чуть отличаются («Lethal Company» / «Lethal Company VR»).
    for (const entry of merged) {
      if (entry.modioGameId) continue;
      const n = norm(entry.name) || norm(entry.tsCommunity);
      if (n.length < 5) continue;
      let bestKey = '';
      let bestScore = 0;
      for (const [mn] of remaining) {
        let score = 0;
        if (mn === n) score = 100;
        else if (mn.startsWith(n) || n.startsWith(mn)) score = Math.min(mn.length, n.length);
        if (score > bestScore) { bestScore = score; bestKey = mn; }
      }
      if (bestKey && bestScore >= 5) {
        const g = remaining.get(bestKey);
        remaining.delete(bestKey);
        entry.modioGameId = g.id;
        entry.icon = entry.icon || g.icon;
      }
    }
    for (const m of remaining.values()) merged.push({ id: 'mio-' + m.id, name: m.name, tsCommunity: '', modioGameId: m.id, icon: m.icon });

    const current = store.get('games') || [];
    // Добавленные игры не должны пропадать из списка даже при полном офлайне.
    const knownIds = new Set(merged.map((g) => g.id));
    for (const g of current) {
      const id = g.tsCommunity || (g.modioGameId ? 'mio-' + g.modioGameId : '');
      if (id && !knownIds.has(id)) {
        merged.push({ id, name: g.name, tsCommunity: g.tsCommunity || '', modioGameId: g.modioGameId || '', icon: g.icon || '' });
        knownIds.add(id);
      }
    }

    // Восстанавливаем иконки уже добавленных игр, если они были когда-то пустыми.
    const byId = new Map(mio.map((g) => [String(g.id), g]));
    const byName = new Map(mio.map((g) => [norm(g.name), g]));
    const byTs = new Map(merged.filter((g) => g.tsCommunity).map((g) => [g.tsCommunity, g]));
    for (const g of current) {
      if (g.icon) continue;
      const m = (g.modioGameId && byId.get(String(g.modioGameId))) || byName.get(norm(g.name));
      const tsG = g.tsCommunity && byTs.get(g.tsCommunity);
      const icon = (m && m.icon) || (tsG && tsG.icon);
      if (icon) store.updateGame(g.id, { icon });
    }
    const result = merged.sort((a, b) => a.name.localeCompare(b.name));
    if (liveTs || mio.length) {
      gamesSourcesCache = result;
      gamesSourcesCacheAt = Date.now();
      try {
        fs.mkdirSync(path.dirname(gamesSourcesCacheFile()), { recursive: true });
        fs.writeFileSync(gamesSourcesCacheFile(), JSON.stringify({ at: gamesSourcesCacheAt, items: result }));
      } catch (_) { /* cache is best-effort */ }
    }
    return result;
  })().finally(() => { gamesSourcesPromise = null; });
  return gamesSourcesPromise;
}

function kickGamesSourcesRefresh() {
  computeGamesSources().then((list) => {
    if (Array.isArray(list) && list.length) send('games:sources-updated', list);
  }).catch(() => {});
}

function registerHandlers() {
  registerModioHandlers();

  // Renderer crash reports (ErrorBoundary / window.onerror) -> local journal.
  ipcMain.on('renderer:error', (event, payload) => {
    if (!isTrustedSender(event)) return;
    const p = payload && typeof payload === 'object' ? payload : {};
    logRendererError('renderer-error', {
      message: String(p.message || '').slice(0, 500),
      stack: String(p.stack || '').slice(0, 4000),
      componentStack: String(p.componentStack || '').slice(0, 4000),
      source: String(p.source || '').slice(0, 300),
    });
  });

  handle('app:bootstrap', () => publicConfig());

  handle('app:copy-text', (_event, value) => {
    const text = String(value || '');
    if (!text) return false;
    clipboard.writeText(text);
    return true;
  });

  handle('updater:check', async () => {
    try {
      const info = await readUpdateManifest(false);
      if (!info) return { ok: false, reason: 'NO_URL' };
      return info;
    } catch (e) {
      return { ok: false, reason: e.message };
    }
  });

  handle('updater:install', async () => {
    // The renderer cannot choose an update URL or checksum. Re-fetch the
    // signed, version-pinned manifest from the trusted repository and verify
    // its Ed25519 signature, trusted GitHub URL, version, and SHA-256.
    let info;
    try { info = await readUpdateManifest(true); }
    catch (e) { return { ok: false, error: e.message }; }
    if (!info) return { ok: false, error: tr('No installer URL', 'Нет ссылки на установщик') };
    if (!info.newer) return { ok: false, error: tr('No newer verified version', 'Нет новой проверенной версии') };

    const installerUrl = info.installerUrl;
    const expectedSha = info.sha256;
    if (!trustedInstallerUrl(info.latest, installerUrl)) return { ok: false, error: 'UPDATE_URL_UNTRUSTED' };
    if (!/^[a-f0-9]{64}$/.test(expectedSha)) return { ok: false, error: 'UPDATE_CHECKSUM_MISSING' };

    const ext = /\.deb$/i.test(info.assetName) ? '.deb'
      : /\.AppImage$/i.test(info.assetName) ? '.AppImage' : '.exe';
    const file = path.join(downloadsDir(), `mod-terminal-update-${info.latest}${ext}`);
    try { fs.unlinkSync(file); } catch (_) { /* no stale update */ }

    async function sha256File(target) {
      const hash = crypto.createHash('sha256');
      for await (const chunk of fs.createReadStream(target)) hash.update(chunk);
      return hash.digest('hex');
    }
    function trustedDownloadRedirect(value) {
      try {
        const url = new URL(String(value || installerUrl));
        const host = url.hostname.toLowerCase();
        if (url.protocol !== 'https:') return false;
        return host === 'github.com' || host === 'www.github.com' || host.endsWith('.github.com') || host.endsWith('.githubusercontent.com');
      } catch (_) { return false; }
    }

    try {
      const downloaded = await net.downloadFile(installerUrl, file, (pct) => send('update:progress', { percent: pct }), {}, {
        maxBytes: 512 * 1024 * 1024,
        timeout: 5 * 60 * 1000,
        retries: 3,
        allowedHosts: UPDATE_DOWNLOAD_HOSTS,
      });
      if (downloaded.finalUrl && !trustedDownloadRedirect(downloaded.finalUrl)) throw new Error('UPDATE_REDIRECT_UNTRUSTED');
      const actual = await sha256File(file);
      if (actual !== expectedSha) throw new Error(tr('Checksum mismatch - file not started', 'Контрольная сумма не совпала — файл не запущен'));
      if (process.platform !== 'win32') {
        try { fs.chmodSync(file, 0o755); } catch (_) { /* best effort */ }
      }
    } catch (e) {
      try { fs.unlinkSync(file); } catch (_) { /* ignore */ }
      return { ok: false, error: e.message };
    }

    line(tr('UPDATE  downloaded, starting installer', 'ОБНОВЛЕНИЕ  загружено, запускаем установщик'), 'good');
    // Метка для установщика: после обновления снова открыть приложение.
    const flag = path.join(downloadsDir(), 'relaunch.flag');
    try { fs.writeFileSync(flag, String(Date.now())); } catch (_) { /* best effort */ }
    const removeRelaunchFlag = () => { try { fs.unlinkSync(flag); } catch (_) { /* ignore */ } };

    const escapedWin = (value) => String(value).replace(/'/g, "''");
    const escapedSh = (value) => "'" + String(value).replace(/'/g, "'\\''") + "'";
    let helper;

    if (process.platform === 'win32') {
      // NSIS проверяет, не запущено ли приложение, и в тихом режиме просто
      // прерывается. Ждём выхода процесса отдельным отсоединённым помощником,
      // затем ставим обновление и убираем метку при неудаче.
      const script = [
        `$modPid = ${process.pid};`,
        'for ($i = 0; $i -lt 120; $i++) {',
        '  if (-not (Get-Process -Id $modPid -ErrorAction SilentlyContinue)) { break }',
        '  Start-Sleep -Milliseconds 500',
        '}',
        'Start-Sleep -Milliseconds 800',
        `$updateProcess = Start-Process -FilePath '${escapedWin(file)}' -ArgumentList @('/S','--updated') -PassThru`,
        '$updateProcess.WaitForExit()',
        '$updateExitCode = 0',
        'if ($null -eq $updateProcess.ExitCode) { $updateExitCode = 1 } else { $updateExitCode = $updateProcess.ExitCode }',
        `if ($updateExitCode -ne 0) { Remove-Item -LiteralPath '${escapedWin(flag)}' -Force -ErrorAction SilentlyContinue }`,
      ].join('\n');
      // On Windows a directly detached PowerShell process can exit before its
      // command runs. A short-lived CMD parent hands PowerShell over reliably.
      const encodedScript = Buffer.from(script, 'utf16le').toString('base64');
      const command = `powershell.exe -NoProfile -NonInteractive -EncodedCommand ${encodedScript}`;
      helper = spawn('cmd.exe', ['/C', command], {
        detached: true, stdio: 'ignore', windowsHide: true,
      });
    } else {
      const qFile = escapedSh(file);
      const qFlag = escapedSh(flag);
      const waitExit = [
        `i=0; while [ "$i" -lt 120 ]; do kill -0 ${process.pid} 2>/dev/null || break; sleep 0.5; i=$((i+1)); done`,
        'sleep 0.8',
      ].join('; ');
      const installStep = ext === '.deb'
        ? [
            'rc=1',
            `if command -v pkexec >/dev/null 2>&1; then pkexec dpkg -i ${qFile}; rc=$?; fi`,
            `if [ "$rc" -ne 0 ] && command -v sudo >/dev/null 2>&1; then sudo -n dpkg -i ${qFile}; rc=$?; fi`,
            `if [ "$rc" -ne 0 ] && command -v xdg-open >/dev/null 2>&1; then xdg-open ${qFile} >/dev/null 2>&1; rc=$?; fi`,
            `[ "$rc" -eq 0 ] || rm -f ${qFlag}`,
            'exit 0',
          ].join('; ')
        : [
            `chmod +x ${qFile}`,
            `target=${escapedSh(runningAppImagePath())}`,
            'if [ -n "$target" ] && [ -f "$target" ] && [ -w "$target" ] && [ -w "$(dirname "$target")" ]; then',
            `  cp -f ${qFile} "$target" 2>/dev/null || target=${qFile}`,
            '  chmod +x "$target" 2>/dev/null || true',
            'else',
            `  target=${qFile}`,
            'fi',
            'nohup "$target" --updated >/dev/null 2>&1 &',
            'exit 0',
          ].join('\n');
      const script = `${waitExit}; ${installStep}`;
      helper = spawn('/bin/sh', ['-c', script], { detached: true, stdio: 'ignore' });
    }

    try {
      helper.unref();
      helper.on('error', (e) => {
        line(`${tr('UPDATE failed to start', 'ОШИБКА ОБНОВЛЕНИЯ')}  ${e.message || e}`, 'bad');
        removeRelaunchFlag();
      });
      helper.on('exit', (code) => { if (code !== 0) removeRelaunchFlag(); });
    } catch (e) {
      line(`${tr('UPDATE failed to start', 'ОШИБКА ОБНОВЛЕНИЯ')}  ${e.message || e}`, 'bad');
      removeRelaunchFlag();
      return { ok: false, error: 'UPDATE_LAUNCH_FAILED' };
    }
    setTimeout(() => app.quit(), 400);
    return { ok: true };
  });

  handle('translate:batch', async (_e, texts, targetLang, userConsent) => {
    const list = (Array.isArray(texts) ? texts : []).slice(0, 50).map((t) => String(t || '').slice(0, 500));
    // No renderer, timer, card render, or detail prefetch may cause a request
    // to a third-party translation provider. Every request needs a fresh,
    // explicit user action (userConsent === true); cached text needs no resend.
    if (userConsent !== true) return list;
    const target = String(targetLang || 'en').slice(0, 32);
    const missing = [...new Set(list.filter((t) => t.trim() && !translationCache.has(`${target}::${t}`)))];
    const groups = [];
    let group = [];
    let chars = 0;
    for (const text of missing) {
      if (group.length && chars + text.length > 3200) {
        groups.push(group); group = []; chars = 0;
      }
      group.push(text);
      chars += text.length + TRANS_SEP.length;
    }
    if (group.length) groups.push(group);
    for (const g of groups) await translateGroup(g, target);
    return list.map((t) => (t && translationCache.get(`${target}::${t}`)) || t);
  });

  handle('app:set-config', (_e, patch) => {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return publicConfig();
    const has = (key) => Object.prototype.hasOwnProperty.call(patch, key);
    const rest = {};

    if (has('apiKey')) rest.apiKey = String(patch.apiKey || '').trim().slice(0, 4096);
    if (has('language')) rest.language = String(patch.language || 'en').slice(0, 32);
    if (has('fontPreset')) rest.fontPreset = FONT_PRESET_IDS.has(patch.fontPreset) ? patch.fontPreset : 'terminal';
    if (has('motion')) rest.motion = MOTION_IDS.has(patch.motion) ? patch.motion : 'full';
    if (has('railWidth')) {
      const n = Number(patch.railWidth);
      rest.railWidth = Number.isFinite(n) ? Math.max(96, Math.min(280, Math.round(n))) : 96;
    }
    if (has('heroHeight')) {
      const n = Number(patch.heroHeight);
      rest.heroHeight = Number.isFinite(n) ? Math.max(112, Math.min(240, Math.round(n))) : 144;
    }
    if (has('lastView')) rest.lastView = ['library', 'feed', 'installed'].includes(patch.lastView) ? patch.lastView : 'feed';
    if (has('notifyNew')) rest.notifyNew = patch.notifyNew === true;
    if (has('onboarded')) rest.onboarded = patch.onboarded === true;
    if (has('welcomed')) rest.welcomed = patch.welcomed === true;
    if (has('refreshSeconds')) {
      const requested = Number(patch.refreshSeconds);
      rest.refreshSeconds = Number.isFinite(requested) ? Math.max(30, Math.min(3600, Math.round(requested))) : 120;
    }
    if (has('firstSeen')) {
      const firstSeen = {};
      if (patch.firstSeen && typeof patch.firstSeen === 'object' && !Array.isArray(patch.firstSeen)) {
        for (const [key, value] of Object.entries(patch.firstSeen)) {
          if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
          const at = Number(value);
          if (Number.isFinite(at) && at >= 0) firstSeen[key] = at;
        }
      }
      rest.firstSeen = firstSeen;
    }

    if (has('language')) rest.languageExplicit = true;
    if (Object.keys(rest).length) store.setMany(rest);

    const game = store.activeGame();
    if (game) {
      const update = {};
      if (has('gameFolder')) update.gameFolder = typeof patch.gameFolder === 'string' ? patch.gameFolder : '';
      if (has('assetModsFolder')) update.assetModsFolder = typeof patch.assetModsFolder === 'string' ? patch.assetModsFolder : '';
      if (Object.keys(update).length) store.updateGame(game.id, update);
    }
    line(tr('SETTINGS  saved', 'НАСТРОЙКИ  сохранены'), 'info');
    return publicConfig();
  });

  handle('games:sources', async () => {
    const cached = readGamesSourcesCache();
    if (cached) {
      if (Date.now() - gamesSourcesCacheAt > GAMES_CACHE_REFRESH_AFTER) kickGamesSourcesRefresh();
      return cached;
    }
    kickGamesSourcesRefresh();
    return fastGamesSources();
  });

  handle('games:add', (_e, entry) => {
    if (!entry || (!entry.tsCommunity && !entry.modioGameId)) return publicConfig();
    const games = store.get('games') || [];
    const name = String(entry.name || entry.tsCommunity || entry.modioGameId);
    const existing = games.find((g) => (entry.tsCommunity && g.tsCommunity === entry.tsCommunity)
      || (entry.modioGameId && g.modioGameId === entry.modioGameId));
    if (existing) {
      if (!existing.icon && entry.icon) store.updateGame(existing.id, { icon: entry.icon });
      store.set('activeGame', existing.id);
      return publicConfig();
    }
    if (games.length >= 15) throw new Error(tr('Up to 15 games in the quick list', 'В быстром списке максимум 15 игр'));
    const id = String(entry.tsCommunity || ('mio-' + entry.modioGameId)).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const game = {
      id,
      name,
      tsCommunity: entry.tsCommunity || '',
      modioGameId: entry.modioGameId || '',
      icon: entry.icon || '',
      loader: '',
      gameFolder: store.detectSteamGame([name, entry.tsCommunity || '']),
      assetModsFolder: '',
    };
    games.push(game);
    store.set('games', games);
    store.set('activeGame', id);
    catalogState = { ts: null, mio: null, tags: [] };
    line(`${tr('GAME ADDED', 'ИГРА ДОБАВЛЕНА')}  ${name}`, 'good');
    send('app:state', publicConfig());
    fillGameIcons().catch(() => {});
    return publicConfig();
  });

  handle('games:select', (_e, id) => {
    const games = store.get('games') || [];
    const chosen = games.find((g) => g.id === id);
    if (!chosen) return publicConfig();
    if (!chosen.gameFolder) {
      const found = store.detectSteamGame([chosen.name || '', chosen.tsCommunity || '', chosen.id || '']);
      if (found) store.updateGame(chosen.id, { gameFolder: found });
    }
    store.set('activeGame', id);
    catalogState = { ts: null, mio: null, tags: [] };
    loadCachedCatalogs();
    send('catalog:updated', catalogSnapshot());
    send('app:state', publicConfig());
    return publicConfig();
  });

  handle('games:remove', (_e, id) => {
    let games = store.get('games') || [];
    if (games.length <= 1) return publicConfig();
    games = games.filter((g) => g.id !== id);
    store.set('games', games);
    if (store.get('activeGame') === id) store.set('activeGame', games[0].id);
    catalogState = { ts: null, mio: null, tags: [] };
    loadCachedCatalogs();
    send('catalog:updated', catalogSnapshot());
    send('app:state', publicConfig());
    return publicConfig();
  });

  handle('app:pick-folder', async (_e, title) => {
    const r = await dialog.showOpenDialog(mainWindow, {
      title: title || 'Select folder',
      properties: ['openDirectory', 'createDirectory'],
    });
    return r.canceled ? null : r.filePaths[0];
  });

  handle('app:detect-game', () => {
    const game = store.activeGame() || {};
    const found = store.detectSteamGame([game.name || '', game.tsCommunity || '', game.id || '']);
    if (found) store.updateGame(game.id, { gameFolder: found });
    line(found ? `SETTINGS  game folder found: ${found}` : tr('SETTINGS  game folder not found', 'НАСТРОЙКИ  папку игры найти не удалось'), found ? 'good' : 'warn');
    return { found, config: publicConfig() };
  });

  handle('app:open-path', async (_e, p) => {
    if (!p || typeof p !== 'string' || p.includes('\0')) return false;
    try {
      const real = fs.realpathSync(path.resolve(p));
      if (!fs.statSync(real).isDirectory()) return false;
      const normalizeRoot = (value) => {
        try { return fs.realpathSync(path.resolve(value)).toLowerCase(); } catch (_) { return ''; }
      };
      const target = real.toLowerCase();
      const roots = [gameFolder(), assetFolder()].filter(Boolean).map(normalizeRoot).filter(Boolean);
      const allowed = roots.some((root) => target === root || target.startsWith(root + path.sep));
      if (!allowed) return false;
      const error = await shell.openPath(real);
      return error === '';
    } catch (_) { return false; }
  });

  handle('app:open-external', async (_e, url) => openExternalSafe(url));

  handle('app:launch-game', async () => {
    const root = gameFolder();
    const game = store.activeGame() || {};
    if (!root) return { ok: false, error: tr('Game folder is not set', 'Папка игры не выбрана') };
    // On Linux the game is a Windows executable running under Steam/Proton,
    // so spawning BONELAB.exe directly fails with ENOEXEC. Launch via Steam.
    if (process.platform === 'linux') {
      const appId = store.steamAppIdForFolder(root) || (game.id === 'bonelab' ? '1337660' : '');
      const home = require('os').homedir();
      const candidates = appId ? [
        ['steam', ['-applaunch', appId]],
        ['flatpak', ['run', 'com.valvesoftware.Steam', '-applaunch', appId]],
        [path.join(home, '.steam', 'steam', 'steam.sh'), ['-applaunch', appId]],
        [path.join(home, '.local', 'share', 'Steam', 'steam.sh'), ['-applaunch', appId]],
      ] : [];
      let outcome = false;
      for (const [cmd, args] of candidates) {
        outcome = await new Promise((resolve) => {
          const child = spawn(cmd, args, { detached: true, stdio: 'ignore' });
          let settled = false;
          child.once('error', (e) => {
            if (!settled) { settled = true; resolve(e && e.code === 'ENOENT' ? false : (e && e.message) || false); }
          });
          child.once('spawn', () => { if (!settled) { settled = true; child.unref(); resolve(true); } });
        });
        if (outcome === true) break;
      }
      if (outcome === true) {
        line(`${tr('LAUNCH', 'ЗАПУСК')}  Steam -applaunch ${appId}`, 'good');
        return { ok: true };
      }
      return {
        ok: false,
        error: typeof outcome === 'string'
          ? outcome
          : tr('Steam not found - launch the game from Steam instead', 'Steam не найден — запусти игру через Steam'),
      };
    }
    let exe = '';
    try {
      const names = [game.name, game.tsCommunity, game.id].filter(Boolean).map((n) => String(n).replace(/\s+/g, ''));
      const entries = fs.readdirSync(root).filter((f) => /\.exe$/i.test(f));
      exe = entries.find((f) => names.some((n) => f.toLowerCase().includes(n.toLowerCase().slice(0, 8))))
        || entries.find((f) => /BONELAB/i.test(f))
        || '';
    } catch (_) { /* ignore */ }
    if (!exe) return { ok: false, error: tr('Game executable not found in that folder', 'BONELAB.exe не найден в этой папке') };
    const full = path.join(root, exe);
    const child = spawn(full, [], { cwd: root, detached: true, stdio: 'ignore' });
    child.on('error', (e) => line(`${tr('LAUNCH FAILED', 'ОШИБКА ЗАПУСКА')}  ${e.message || e}`, 'bad'));
    child.unref();
    line(`${tr('LAUNCH', 'ЗАПУСК')}  ${full}`, 'good');
    return { ok: true };
  });

  handle('catalog:refresh', (_e, source, force) => {
    loadCachedCatalogs();
    const game = store.activeGame() || {};
    const wantsTs = (!source || source === 'thunderstore' || source === 'all') && !!game.tsCommunity;
    const wantsMio = (!source || source === 'modio' || source === 'all') && !!game.modioGameId;
    const tasks = [];
    const errors = {};
    const needs = (state) => force || !state || !state.fresh;

    if (wantsTs && needs(catalogState.ts)) {
      tasks.push(catalog.getThunderstore(game, force)
        .then((r) => {
          catalogState.ts = r;
          store.set('lastSync', Object.assign({}, store.get('lastSync'), { ts: r.at }));
          line(`SYNC  Thunderstore: ${r.items.length} ${tr('mods', 'модов')}`, 'good');
          send('catalog:updated', catalogSnapshot());
        })
        .catch((e) => { errors.ts = e.message || 'TS_ERROR'; line(`${tr('SYNC', 'СИНХРОНИЗАЦИЯ')}  Thunderstore: ${e.message}`, 'bad'); }));
    }

    if (wantsMio) {
      const key = String(store.get('apiKey') || '').trim();
      const token = String(store.get('modioToken') || '').trim();
      if (!key && !token) {
        errors.mio = 'MODIO_KEY_MISSING';
        line(tr('SYNC  mod.io skipped - no API key or login', 'СИНХРОНИЗАЦИЯ  mod.io пропущена — нет API-ключа или входа'), 'warn');
      } else {
        if (needs(catalogState.mio)) {
          // Seed the incremental sync with the snapshot already shown on screen
          // (cache or bundled catalogue) so new mods are merged into it.
          const seed = (catalogState.mio && Array.isArray(catalogState.mio.items)) ? catalogState.mio.items : [];
          tasks.push(catalog.getModio(game, key, force, (count) => {
            line(`SYNC  mod.io: ${count}…`, 'info');
          }, token, seed)
            .then((r) => {
              catalogState.mio = r;
              store.set('lastSync', Object.assign({}, store.get('lastSync'), { mio: r.at }));
              line(`SYNC  mod.io: ${r.items.length} ${tr('mods', 'модов')}`, 'good');
              send('catalog:updated', catalogSnapshot());
            })
            .catch((e) => {
              const classified = modioCatalogError(e);
              errors.mio = classified.code;
              errors.mioDetail = classified.detail;
              line(`${tr('SYNC', 'СИНХРОНИЗАЦИЯ')}  mod.io: ${classified.detail}`, 'bad');
            }));
        }
        if (!catalogState.tags.length) {
          tasks.push(catalog.getModioTags(game, key, token)
            .then((tags) => { catalogState.tags = tags || []; })
            .catch(() => { /* filters are optional */ }));
        }
      }
    }

    const finish = () => {
      catalogState.errors = errors;
      send('catalog:updated', catalogSnapshot());
      send('app:state', publicConfig());
    };
    if (tasks.length) Promise.all(tasks).then(finish);
    return Object.assign(catalogSnapshot(), { errors });
  });

  // catalog:get removed; renderer receives catalog snapshots from catalog:refresh/updated.

  handle('asset:batch', async (_e, items) => {
    const batch = Array.isArray(items) ? items.slice(0, 48) : [];
    return Promise.all(batch.map((item) => cacheAsset(item && item.url)));
  });

  // data-URL локальной картинки: canvas в рендерере не «загрязняется» при чтении пикселей.
  handle('asset:data', async (_e, url) => {
    if (!url || typeof url !== 'string' || !url.startsWith('file:')) return null;
    try {
      const file = path.resolve(fileURLToPath(url));
      const dirname = path.dirname(file);
      // Reject symlinks and anything whose real path escapes the icon cache.
      if (dirname !== ICON_DIR_REAL || fs.lstatSync(file).isSymbolicLink()) return null;
      const real = fs.realpathSync(file);
      if (path.dirname(real) !== ICON_DIR_REAL) return null;
      const buf = fs.readFileSync(real);
      const ext = path.extname(file).toLowerCase();
      const mime = ext === '.png' ? 'image/png'
        : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg'
        : ext === '.webp' ? 'image/webp'
        : ext === '.gif' ? 'image/gif' : 'image/png';
      return `data:${mime};base64,${buf.toString('base64')}`;
    } catch (_) { return null; }
  });

  handle('modio:detail', async (_e, modId) => {
    const key = String(store.get('apiKey') || '').trim();
    const token = String(store.get('modioToken') || '').trim();
    const game = store.activeGame() || {};
    if ((!key && !token) || !game.modioGameId) return null;
    try { return await catalog.getModioDetail(game, modId, key, token); } catch (_) { return null; }
  });

  handle('modio:images', async (_e, modId) => {
    const key = String(store.get('apiKey') || '').trim();
    const token = String(store.get('modioToken') || '').trim();
    const game = store.activeGame() || {};
    if ((!key && !token) || !game.modioGameId) return [];
    try { return await catalog.getModioImages(game, modId, key, token); } catch (_) { return []; }
  });

  handle('install:scan', () => scanInstalled());

  handle('notify:send', (_e, payload) => {
    notify((payload && payload.title) || 'Mod Terminal', (payload && payload.body) || '');
    return true;
  });

  handle('install:sizes', (_e, keys) => {
    const installed = store.get('installed') || {};
    const wanted = keys && keys.length ? keys : Object.keys(installed);
    const sizes = {};
    let total = 0;
    let changed = false;
    for (const key of wanted) {
      const rec = installed[key];
      if (!rec) continue;
      const { roots } = installer.canonicalFiles(rec.files || []);
      const signature = roots.join('|');
      const present = roots.length > 0 && roots.every((f) => fs.existsSync(f) || fs.existsSync(f + '.disabled'));
      let bytes = 0;
      if (rec.bytes > 0 && present && rec.sizeSig === signature) {
        bytes = rec.bytes;
      } else {
        for (const root of roots) {
          bytes += dirSize(root);
          if (fs.existsSync(root + '.disabled')) bytes += dirSize(root + '.disabled');
        }
        if (rec.bytes !== bytes || rec.sizeSig !== signature) {
          rec.bytes = bytes;
          rec.sizeSig = signature;
          changed = true;
        }
      }
      sizes[key] = bytes;
      total += bytes;
    }
    if (changed) store.set('installed', installed);
    return { sizes, total };
  });

  handle('install:start', async (_e, source, key) => {
    const mod = findMod(key);
    if (!mod) return { ok: false, error: tr('Mod not found in catalog. Refresh the list.', 'Мод не найден в каталоге. Обновите список.') };
    return installWithDependencies(mod, key);
  });

  // Per-mod cancellation; harmless if the job has already finished.
  handle('install:cancel', (_e, key) => cancelDownload(String(key || '').trim()));

  handle('install:remove', async (_e, key) => {
    const rec = store.get('installed')[key];
    if (!rec) return { ok: false, error: tr('Mod is not installed', 'Мод не установлен') };
    const guards = [gameFolder(), assetFolder()].filter(Boolean);
    installer.deleteFiles(deletionTargets(rec), guards);
    store.removeInstalled(key);
    line(`${tr('DELETED', 'УДАЛЕНИЕ')}  ${rec.name}`, 'warn');
    send('app:state', publicConfig());
    return { ok: true };
  });

  handle('install:remove-many', async (_e, keys) => {
    const installed = store.get('installed') || {};
    const guards = [gameFolder(), assetFolder()].filter(Boolean);
    let removed = 0;
    for (const key of (Array.isArray(keys) ? keys : [])) {
      const rec = installed[key];
      if (!rec) continue;
      installer.deleteFiles(deletionTargets(rec), guards);
      delete installed[key];
      removed++;
    }
    if (removed) store.set('installed', installed);
    line(`${tr('DELETED', 'УДАЛЕНИЕ')}  ${removed} mod.io ${tr('mods', 'модов')}`, 'warn');
    send('app:state', publicConfig());
    return { removed };
  });

  handle('install:toggle', async (_e, key) => {
    const rec = store.get('installed')[key];
    if (!rec) return { ok: false, error: tr('Mod is not installed', 'Мод не установлен') };
    const enable = !!rec.disabled;
    const next = installer.toggleFiles(rec.files || [], !enable);
    store.patchInstalled(key, { files: next, disabled: !enable, bytes: 0, sizeSig: '' });
    line(`${enable ? tr('ENABLED  ', 'ВКЛЮЧЕН  ') : tr('DISABLED  ', 'ВЫКЛЮЧЕН  ')} ${rec.name}`, 'info');
    send('app:state', publicConfig());
    return { ok: true, enabled: enable };
  });

  handle('install:toggle-all', (_e, enabled) => {
    const installed = store.get('installed') || {};
    const gameId = (store.activeGame() || {}).id;
    const shouldEnable = !!enabled;
    let changed = 0;
    for (const rec of Object.values(installed)) {
      if ((rec.gameId || 'bonelab') !== gameId) continue;
      if (shouldEnable === !rec.disabled) continue;
      rec.files = installer.toggleFiles(rec.files || [], !shouldEnable);
      rec.disabled = !shouldEnable;
      rec.bytes = 0;
      rec.sizeSig = '';
      changed++;
    }
    store.set('installed', installed);
    line(`${shouldEnable ? tr('ENABLED ALL', 'ВКЛЮЧЕНЫ ВСЕ') : tr('DISABLED ALL', 'ВЫКЛЮЧЕНЫ ВСЕ')} (${changed})`, 'good');
    send('app:state', publicConfig());
    return { ok: true, changed };
  });

  handle('app:detect-asset', () => {
    const game = store.activeGame() || {};
    const candidates = [];
    if (game.id === 'bonelab') candidates.push(store.defaultAssetModsFolder());
    // On Linux, mod.io content for Steam games lives inside Proton prefixes.
    if (process.platform === 'linux') {
      const proton = store.detectProtonAssetFolder([game.name, game.tsCommunity, game.id].filter(Boolean));
      if (proton) candidates.push(proton);
    }
    // Эвристика для других игр: ищем папку с подходящим названием в LocalLow.
    try {
      const root = process.platform === 'linux'
        ? path.join(require('os').homedir(), '.local', 'share')
        : path.join(app.getPath('appData'), '..', 'LocalLow');
      const wanted = [game.name, game.tsCommunity].filter(Boolean).map((n) => String(n).toLowerCase().replace(/[^a-z0-9]/g, ''));
      for (const company of fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())) {
        for (const sub of fs.readdirSync(path.join(root, company.name), { withFileTypes: true }).filter((d) => d.isDirectory())) {
          const n = sub.name.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (wanted.some((w) => w && (n.includes(w) || w.includes(n)))) candidates.push(path.join(root, company.name, sub.name));
        }
      }
    } catch (_) { /* no LocalLow match */ }
    const found = candidates.find((p) => {
      try { return fs.statSync(p).isDirectory(); } catch (_) { return false; }
    }) || '';
    if (found) store.updateGame(game.id, { assetModsFolder: found });
    line(found
      ? `${tr('SETTINGS', 'НАСТРОЙКИ')}  mod.io ${tr('mods folder', 'папка модов')}: ${found}`
      : tr('SETTINGS  mod.io mods folder not found', 'НАСТРОЙКИ  папка модов mod.io не найдена'), found ? 'good' : 'warn');
    return { found, config: publicConfig() };
  });

  handle('profiles:save', (_e, profile) => {
    const list = store.get('profiles') || [];
    const name = String((profile && profile.name) || '').trim() || tr('Profile', 'Профиль');
    const mods = Array.isArray(profile && profile.mods) ? profile.mods : [];
    const id = (profile && profile.id) || 'p' + Date.now().toString(36);
    const existing = list.findIndex((p) => p.id === id);
    const gameId = (store.activeGame() || {}).id || '';
    const entry = { id, gameId, name, mods, createdAt: (profile && profile.createdAt) || Date.now() };
    if (existing >= 0) list[existing] = Object.assign({}, list[existing], entry); else list.push(entry);
    store.set('profiles', list);
    send('app:state', publicConfig());
    return { ok: true, profiles: list };
  });

  handle('profiles:delete', (_e, id) => {
    const list = (store.get('profiles') || []).filter((p) => p.id !== id);
    store.set('profiles', list);
    if (store.get('activeProfile') === id) store.set('activeProfile', '');
    send('app:state', publicConfig());
    return { ok: true, profiles: list };
  });

  handle('profiles:apply', (_e, id) => {
    const profile = (store.get('profiles') || []).find((p) => p.id === id);
    if (!profile) return { ok: false, error: tr('Profile not found', 'Профиль не найден') };
    const wanted = new Set(profile.mods || []);
    const installed = store.get('installed') || {};
    const gameId = profile.gameId || (store.activeGame() || {}).id;
    let changed = 0;
    for (const [, rec] of Object.entries(installed)) {
      if ((rec.gameId || 'bonelab') !== gameId) continue;
      const shouldEnable = wanted.has(rec.key);
      if (shouldEnable === !rec.disabled) continue;
      const nextFiles = installer.toggleFiles(rec.files || [], !shouldEnable);
      rec.files = nextFiles;
      rec.disabled = !shouldEnable;
      rec.bytes = 0;
      rec.sizeSig = '';
      changed++;
    }
    store.set('installed', installed);
    store.set('activeProfile', id);
    line(`${tr('PROFILE', 'ПРОФИЛЬ')}  ${profile.name} (${changed})`, 'good');
    send('app:state', publicConfig());
    return { ok: true, changed };
  });

  handle('install:check-updates', async () => {
    const installed = store.get('installed') || {};
    const updates = [];
    for (const [key, rec] of Object.entries(installed)) {
      const live = findMod(key);
      if (!live) continue;
      if (rec.version && live.version && rec.version !== live.version) {
        updates.push({ key, name: rec.name, from: rec.version, to: live.version });
      } else if (rec.source === 'modio' && live.fileDate && rec.installedAt && live.fileDate > rec.installedAt) {
        updates.push({ key, name: rec.name, from: rec.version, to: live.version || 'newer' });
      }
    }
    return { updates };
  });
}
