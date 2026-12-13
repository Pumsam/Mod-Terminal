'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const mainSrc = fs.readFileSync(path.join(ROOT, 'electron', 'main.cjs'), 'utf8');
const m = mainSrc.match(/const UPDATE_PUBLIC_KEY = `([\s\S]*?)`;/);
if (!m) { console.error('Public key not found in electron/main.cjs'); process.exit(2); }
const PUBLIC_KEY = m[1].trim();

function verifyFile(filePath, sigPath) {
  const data = fs.readFileSync(filePath);
  const sig = Buffer.from(fs.readFileSync(sigPath, 'utf8').trim(), 'base64');
  return crypto.verify(null, data, PUBLIC_KEY, sig);
}

function main() {
  const files = process.argv.slice(2);
  const targets = files.length ? files : [];
  if (!targets.length) {
    console.error('Usage: node scripts/verify-release-signatures.cjs <file>...');
    process.exit(2);
  }
  let bad = 0;
  for (const f of targets) {
    const full = path.resolve(f);
    const sig = full + '.sig';
    if (!fs.existsSync(sig)) { console.log('MISSING SIG  ' + path.basename(full)); bad++; continue; }
    const ok = verifyFile(full, sig);
    console.log((ok ? 'OK  ' : 'BAD ') + path.basename(full));
    if (!ok) bad++;
  }
  if (bad) process.exit(1);
}

if (require.main === module) main();
module.exports = { verifyFile, PUBLIC_KEY };
