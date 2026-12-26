'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const pkg = require('../package.json');

const notes = process.argv.slice(2).join(' ') ||
  'Compact layout, working Linux Steam/Proton support, and update compatibility with 1.3.1-1.3.5. / Компактный интерфейс, рабочий Linux и совместимость обновлений с 1.3.1-1.3.5.';
const dir = path.join(__dirname, '..', 'release');
const version = pkg.version;
const primaryInstaller = `MOD-Terminal-${version}-Windows.exe`;
// Older clients (1.3.1-1.3.4) pin their trusted installer URL to the
// `Mod-Terminal-Setup-<version>.exe` naming, so the top-level manifest fields
// must use that name and this byte-identical NSIS copy must ship on the release.
const legacyInstaller = `Mod-Terminal-Setup-${version}.exe`;
const primaryPath = path.join(dir, primaryInstaller);
const legacyPath = path.join(dir, legacyInstaller);

// Установщик NSIS (не uninstaller). Never accidentally sign a stale version.
for (const name of [primaryInstaller, legacyInstaller]) {
  if (!fs.existsSync(path.join(dir, name))) {
    throw new Error(`Expected installer ${name} was not found; stale releases are never reused`);
  }
}
const primarySha = crypto.createHash('sha256').update(fs.readFileSync(primaryPath)).digest('hex');
const legacySha = crypto.createHash('sha256').update(fs.readFileSync(legacyPath)).digest('hex');
if (primarySha !== legacySha) {
  throw new Error('Legacy setup copy differs from the primary Windows installer');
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

const legacy = describeAsset(legacyInstaller, 'windows-legacy');
const manifest = {
  version,
  installer: legacy.url,
  installerUrl: legacy.url,
  assetName: legacy.name,
  sha256: legacy.sha256,
  signature: legacy.signature,
  notes,
  assets,
};

fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'latest.json');
fs.writeFileSync(file, JSON.stringify(manifest, null, 2));
console.log('Manifest written:', file, 'version', version,
  'assets:', Object.keys(assets).join(', '),
  privateKey ? 'signed' : 'UNSIGNED');
