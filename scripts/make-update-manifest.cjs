'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const pkg = require('../package.json');

const notes = process.argv.slice(2).join(' ') || 'UI updates and fixes. / Обновления интерфейса и исправления.';
const dir = path.join(__dirname, '..', 'release');
const version = pkg.version;
const primaryInstaller = `MOD-Terminal-${version}-Windows.exe`;
const primaryPath = path.join(dir, primaryInstaller);

// Установщик NSIS (не uninstaller). Never accidentally sign a stale version.
if (!fs.existsSync(primaryPath)) {
  throw new Error(`Expected installer ${primaryInstaller} was not found; stale releases are never reused`);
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

function describeAsset(name, platformKey) {
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) return null;
  const sha256 = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const url = base + name;
  const signature = privateKey
    ? crypto.sign(null, Buffer.from(canonicalUpdatePayload(version, url, sha256)), privateKey).toString('base64')
    : '';
  return { name, url, sha256, signature, platform: platformKey };
}

// Every supported OS/package format gets a signed entry in `assets`, while the
// top-level fields stay intact for already-installed 1.3.4 clients.
const candidates = [
  ['windows-electron', primaryInstaller],
  ['windows-tauri', `MOD-Terminal-${version}-Windows-Tauri.exe`],
  ['linux-deb', `MOD-Terminal-${version}-Linux.deb`],
  ['linux-appimage', `MOD-Terminal-${version}-Linux.AppImage`],
];
const assets = {};
for (const [key, name] of candidates) {
  const entry = describeAsset(name, key);
  if (entry) assets[key] = {
    name: entry.name,
    url: entry.url,
    sha256: entry.sha256,
    signature: entry.signature,
  };
}

const primary = describeAsset(primaryInstaller, 'windows-electron');
const manifest = {
  version,
  installer: primary.url,
  installerUrl: primary.url,
  assetName: primary.name,
  sha256: primary.sha256,
  signature: primary.signature,
  notes,
  assets,
};

fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'latest.json');
fs.writeFileSync(file, JSON.stringify(manifest, null, 2));
console.log('Manifest written:', file, 'version', version,
  'assets:', Object.keys(assets).join(', '),
  privateKey ? 'signed' : 'UNSIGNED');
