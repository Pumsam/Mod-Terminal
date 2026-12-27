'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const pkg = require('../package.json');

const notes = process.argv.slice(2).join(' ') ||
  'Comfortable UI, readable fonts, smoother animations, fixed mod.io sync (new mods load again), crash recovery, lower RAM, single clean installer. / Удобный интерфейс, читаемые шрифты, плавные анимации, починена синхронизация mod.io, защита от чёрного экрана, меньше RAM, один понятный установщик.';
const dir = path.join(__dirname, '..', 'release');
const version = pkg.version;
// One installer name for everyone. Clients 1.3.1-1.3.4 trust exactly
// `Mod-Terminal-Setup-<version>.exe`; clients 1.3.5+ trust it too (their
// whitelist contains both names), so no duplicate renamed copy is needed.
const installerName = `Mod-Terminal-Setup-${version}.exe`;
const installerPath = path.join(dir, installerName);
if (!fs.existsSync(installerPath)) {
  throw new Error(`Expected installer ${installerName} was not found; stale releases are never reused`);
}

function canonicalUpdatePayload(ver, url, checksum) {
  return JSON.stringify({
    version: String(ver),
    installerUrl: String(url),
    sha256: String(checksum).toLowerCase(),
  });
}

const privateKeyFile = process.env.MOD_TERMINAL_UPDATE_PRIVATE_KEY_FILE || '';
if (!privateKeyFile && process.env.MOD_TERMINAL_REQUIRE_SIGNED_UPDATE === '1') {
  throw new Error('MOD_TERMINAL_UPDATE_PRIVATE_KEY_FILE is required for a signed update');
}
const privateKey = privateKeyFile ? fs.readFileSync(privateKeyFile, 'utf8') : '';

const base = `https://github.com/Pumsam/Mod-Terminal/releases/download/v${version}/`;

function describeAsset(name) {
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) return null;
  const sha256 = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const url = base + name;
  const signature = privateKey
    ? crypto.sign(null, Buffer.from(canonicalUpdatePayload(version, url, sha256)), privateKey).toString('base64')
    : '';
  return { name, url, sha256, signature };
}

const candidates = [
  ['windows-electron', installerName],
  ['linux-deb', `MOD-Terminal-${version}-Linux.deb`],
  ['linux-appimage', `MOD-Terminal-${version}-Linux.AppImage`],
];
const assets = {};
for (const [key, name] of candidates) {
  const entry = describeAsset(name);
  if (entry) assets[key] = {
    name: entry.name,
    url: entry.url,
    sha256: entry.sha256,
    signature: entry.signature,
  };
}

const win = describeAsset(installerName);
const manifest = {
  version,
  installer: win.url,
  installerUrl: win.url,
  assetName: win.name,
  sha256: win.sha256,
  signature: win.signature,
  notes,
  assets,
};

fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'latest.json');
fs.writeFileSync(file, JSON.stringify(manifest, null, 2));
console.log('Manifest written:', file, 'version', version,
  'assets:', Object.keys(assets).join(', '),
  privateKey ? 'signed' : 'UNSIGNED');
