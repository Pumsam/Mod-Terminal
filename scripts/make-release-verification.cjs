'use strict';

// Build SHA256SUMS, detached Ed25519 signatures and VERIFICATION.md for the
// exact artifacts published in a GitHub release. Run after CI uploads Linux.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const PKG = require('../package.json');
const VERSION = PKG.version;
const TAG = `v${VERSION}`;
const REPO = 'Pumsam/Mod-Terminal';
const PRIVATE_KEY = process.env.MOD_TERMINAL_UPDATE_PRIVATE_KEY_FILE
  || path.join(process.env.USERPROFILE || process.env.HOME, '.mod-terminal', 'mod-terminal-update-ed25519-private.pem');
const privateKey = fs.readFileSync(PRIVATE_KEY, 'utf8');
const mainSrc = fs.readFileSync(path.join(ROOT, 'electron', 'main.cjs'), 'utf8');
const pub = mainSrc.match(/const UPDATE_PUBLIC_KEY = `([\s\S]*?)`;/)[1].trim();

const out = path.join(ROOT, 'release', 'publish');
fs.mkdirSync(out, { recursive: true });
const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'mod-terminal-ver-'));

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
function sign(data) {
  return crypto.sign(null, data, privateKey).toString('base64') + '\n';
}

const expected = [
  `MOD-Terminal-${VERSION}-Windows.exe`,
  `MOD-Terminal-${VERSION}-Windows.exe.sig`,
  `MOD-Terminal-${VERSION}-Linux.deb`,
  `MOD-Terminal-${VERSION}-Linux.AppImage`,
  'latest.json',
];
execFileSync('gh', ['release', 'download', TAG, '--repo', REPO, '--dir', dir], { stdio: 'inherit' });

const checksumLines = [];
for (const name of expected) {
  const src = path.join(dir, name);
  if (!fs.existsSync(src)) throw new Error(`Missing release asset ${name}`);
  const buf = fs.readFileSync(src);
  fs.writeFileSync(path.join(out, name), buf);
  if (!name.endsWith('.sig')) {
    fs.writeFileSync(path.join(out, name + '.sig'), sign(buf), 'utf8');
    checksumLines.push(`${sha256(src)}  ${name}`);
  }
}
const sums = checksumLines.join('\n') + '\n';
fs.writeFileSync(path.join(out, 'SHA256SUMS'), sums, 'utf8');
fs.writeFileSync(path.join(out, 'SHA256SUMS.sig'), sign(Buffer.from(sums, 'utf8')), 'utf8');
const manifest = fs.readFileSync(path.join(out, 'latest.json'), 'utf8');
const verify = `# Release verification — MOD TERMINAL ${VERSION}

## Public key (Ed25519)
\`\`\`
${pub}
\`\`\`

Every file below has a detached \`.sig\` (Ed25519). Verify from a repo checkout:
\`\`\`
node scripts/verify-release-signatures.cjs ${expected.filter((n) => !n.endsWith('.sig')).join(' ')} SHA256SUMS
\`\`\`

## SHA-256
\`\`\`
${sums.trim()}
\`\`\`

## Signed update manifest
\`\`\`json
${manifest.trim()}
\`\`\`

Notes: Ed25519 for all artifacts; SHA-256 checksums; no Authenticode/SmartScreen claim.
Windows = Electron (lowest RAM); Linux .deb = app-menu install; Linux AppImage = any distro (FUSE or --appimage-extract).
In-app Update button uses the signed \`latest.json\` from \`main\` and verifies Ed25519 + SHA-256 before launching the installer.
`;
fs.writeFileSync(path.join(out, 'VERIFICATION.md'), verify, 'utf8');
fs.writeFileSync(path.join(out, 'VERIFICATION.md.sig'), sign(Buffer.from(verify, 'utf8')), 'utf8');
fs.rmSync(dir, { recursive: true, force: true });
console.log('Prepared publication assets in', out);
console.log(checksumLines.join('\n'));
