'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const DEFAULT_KEY = path.join(process.env.USERPROFILE || process.env.HOME || '', '.mod-terminal', 'mod-terminal-update-ed25519-private.pem');

function loadPrivateKey() {
  const keyFile = process.env.MOD_TERMINAL_UPDATE_PRIVATE_KEY_FILE || DEFAULT_KEY;
  if (!fs.existsSync(keyFile)) throw new Error('Private signing key not found. Set MOD_TERMINAL_UPDATE_PRIVATE_KEY_FILE.');
  return fs.readFileSync(keyFile, 'utf8');
}

function signFile(filePath, privateKey) {
  const data = fs.readFileSync(filePath);
  const sig = crypto.sign(null, data, privateKey).toString('base64');
  const sigPath = filePath + '.sig';
  fs.writeFileSync(sigPath, sig + '\n', 'utf8');
  return { file: path.basename(filePath), sig: path.basename(sigPath), bytes: data.length };
}

function main() {
  const privateKey = loadPrivateKey();
  const files = process.argv.slice(2);
  if (!files.length) {
    console.error('Usage: node scripts/sign-release-assets.cjs <file>...');
    process.exit(2);
  }
  const out = [];
  for (const f of files) {
    const full = path.resolve(f);
    if (!fs.existsSync(full)) throw new Error('Missing file: ' + full);
    out.push(signFile(full, privateKey));
  }
  console.log(JSON.stringify(out, null, 2));
}

if (require.main === module) main();
module.exports = { signFile, loadPrivateKey };
