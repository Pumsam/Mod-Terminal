'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const pkg = require('../package.json');
const version = pkg.version;
const main = fs.readFileSync(path.join(root, 'electron', 'main.cjs'), 'utf8');
const pub = main.match(/const UPDATE_PUBLIC_KEY = `([\s\S]*?)`;/)[1].trim();
const base = `https://github.com/Pumsam/Mod-Terminal/releases/download/v${version}/`;

const manifestPath = path.join(root, 'latest.json');
assert.ok(fs.existsSync(manifestPath), 'latest.json exists at repo root');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
assert.strictEqual(manifest.version, version, 'manifest version matches package.json');

function canonical(ver, url, sha256) {
  return JSON.stringify({ version: String(ver), installerUrl: String(url), sha256: String(sha256).toLowerCase() });
}

function verify(url, sha256, signature, label) {
  assert.strictEqual(url, base + path.basename(new URL(url).pathname), `${label}: URL pinned to this release`);
  assert.match(String(sha256), /^[a-f0-9]{64}$/, `${label}: SHA-256 present`);
  assert.strictEqual(Buffer.from(String(signature || ''), 'base64').length, 64, `${label}: 64-byte Ed25519 signature`);
  assert.ok(crypto.verify(null, Buffer.from(canonical(version, url, sha256)), pub, Buffer.from(signature, 'base64')),
    `${label}: Ed25519 signature valid`);
  const local = path.join(root, 'release', path.basename(new URL(url).pathname));
  if (fs.existsSync(local)) {
    const actual = crypto.createHash('sha256').update(fs.readFileSync(local)).digest('hex');
    assert.strictEqual(actual, sha256, `${label}: local file matches manifest SHA-256`);
  }
}

// Top-level fields are what 1.3.1-1.3.5 read for Windows. Their trusted URL
// whitelist only allows `Mod-Terminal-Setup-<version>.exe` up to 1.3.4.
assert.strictEqual(manifest.assetName, `Mod-Terminal-Setup-${version}.exe`,
  'legacy-compatible top-level asset name for 1.3.1-1.3.4');
verify(manifest.installerUrl, manifest.sha256, manifest.signature, 'top-level');
assert.strictEqual(manifest.installer, manifest.installerUrl, 'installer alias matches');

// Per-platform signed assets for 1.3.5+ cross-platform updater.
for (const key of ['windows-electron', 'linux-deb', 'linux-appimage']) {
  const asset = manifest.assets && manifest.assets[key];
  assert(asset, `assets.${key} present`);
  verify(asset.url, asset.sha256, asset.signature, `assets.${key}`);
}

// Newer 1.3.5/1.3.6 whitelist accepts both Windows naming variants.
const whitelist = main.match(/function trustedUpdateAssetNames\(version\)[\s\S]*?\n\}/)[0];
assert.ok(whitelist.includes('Mod-Terminal-Setup-${latest}.exe'), 'legacy name whitelisted');
assert.ok(whitelist.includes('MOD-Terminal-${latest}-Windows.exe'), 'new name whitelisted');

console.log(`PASS  update compatibility 1.3.1-1.3.5 -> ${version} (signed top-level + per-OS assets)`);
