'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const pkg = require('../package.json');

const notes = process.argv.slice(2).join(' ') || 'UI updates and fixes. / Обновления интерфейса и исправления.';
const dir = path.join(__dirname, '..', 'release');
const expectedInstaller = `MOD-Terminal-${pkg.version}-Windows.exe`;
const expectedPath = path.join(dir, expectedInstaller);

// Установщик NSIS (не uninstaller). Never accidentally sign a stale version.
if (!fs.existsSync(expectedPath)) {
  throw new Error(`Expected installer ${expectedInstaller} was not found; stale releases are never reused`);
}
const installer = expectedInstaller;
const installerPath = expectedPath;
const sha256 = crypto.createHash('sha256').update(fs.readFileSync(installerPath)).digest('hex');

// Full link to this exact version; never rely on a mutable "latest" redirect.
const assetName = expectedInstaller;
const installerUrl = `https://github.com/Pumsam/Mod-Terminal/releases/download/v${pkg.version}/${assetName}`;

function canonicalUpdatePayload(version, url, checksum) {
  return JSON.stringify({
    version: String(version),
    installerUrl: String(url),
    sha256: String(checksum).toLowerCase(),
  });
}

let signature = '';
const privateKeyFile = process.env.MOD_TERMINAL_UPDATE_PRIVATE_KEY_FILE || '';
if (privateKeyFile) {
  if (!sha256) throw new Error('Cannot sign an update without a built installer');
  if (assetName !== expectedInstaller) throw new Error(`Expected ${expectedInstaller}, found ${assetName}`);
  const privateKey = fs.readFileSync(privateKeyFile, 'utf8');
  signature = crypto.sign(
    null,
    Buffer.from(canonicalUpdatePayload(pkg.version, installerUrl, sha256)),
    privateKey,
  ).toString('base64');
} else if (process.env.MOD_TERMINAL_REQUIRE_SIGNED_UPDATE === '1') {
  throw new Error('MOD_TERMINAL_UPDATE_PRIVATE_KEY_FILE is required for a signed update');
}

const manifest = {
  version: pkg.version,
  installer: installerUrl,
  installerUrl,
  assetName,
  sha256,
  signature,
  notes,
};

fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'latest.json');
fs.writeFileSync(file, JSON.stringify(manifest, null, 2));
console.log('Manifest written:', file, 'version', manifest.version, 'installer', manifest.installer, signature ? 'signed' : 'UNSIGNED');
