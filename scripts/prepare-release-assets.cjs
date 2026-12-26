'use strict';

// Prepare, checksum and Ed25519-sign the exact 1.3.6 release artifacts locally,
// before uploading them to the GitHub release. Run after the Windows and Linux
// builds are in release/ and after make-update-manifest.cjs.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const VERSION = require('../package.json').version;
const REPO = 'Pumsam/Mod-Terminal';
const pub = fs.readFileSync(path.join(ROOT, 'electron', 'main.cjs'), 'utf8')
  .match(/const UPDATE_PUBLIC_KEY = `([\s\S]*?)`;/)[1].trim();
const privateKey = fs.readFileSync(
  process.env.MOD_TERMINAL_UPDATE_PRIVATE_KEY_FILE
  || path.join(process.env.USERPROFILE || process.env.HOME, '.mod-terminal', 'mod-terminal-update-ed25519-private.pem'),
  'utf8',
);

const releaseDir = path.join(ROOT, 'release');
const out = path.join(releaseDir, 'publish');
fs.mkdirSync(out, { recursive: true });
const expectedPublish = new Set();
for (const f of ['latest.json', 'SHA256SUMS', 'VERIFICATION.md']) expectedPublish.add(f);
for (const f of ['SHA256SUMS', 'VERIFICATION.md']) expectedPublish.add(f + '.sig');
for (const n of [
  `MOD-Terminal-${VERSION}-Windows.exe`, `Mod-Terminal-Setup-${VERSION}.exe`,
  `MOD-Terminal-${VERSION}-Linux.deb`, `MOD-Terminal-${VERSION}-Linux.AppImage`, 'latest.json',
]) { expectedPublish.add(n); expectedPublish.add(n + '.sig'); }
// Stale artifacts from previous releases must never be uploaded together with this one.
for (const f of fs.readdirSync(out)) {
  if (!expectedPublish.has(f)) { fs.rmSync(path.join(out, f), { recursive: true, force: true }); console.log('removed stale publish file:', f); }
}

const names = [
  `MOD-Terminal-${VERSION}-Windows.exe`,
  `Mod-Terminal-Setup-${VERSION}.exe`,
  `MOD-Terminal-${VERSION}-Linux.deb`,
  `MOD-Terminal-${VERSION}-Linux.AppImage`,
  'latest.json',
];

function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function sign(buf) { return crypto.sign(null, buf, privateKey).toString('base64') + '\n'; }

const sums = [];
for (const name of names) {
  const src = path.join(releaseDir, name);
  if (!fs.existsSync(src)) throw new Error('Missing built artifact: ' + src);
  const buf = fs.readFileSync(src);
  fs.writeFileSync(path.join(out, name), buf);
  fs.writeFileSync(path.join(out, name + '.sig'), sign(buf), 'utf8');
  sums.push(`${sha256(buf)}  ${name}`);
}

// Keep root latest.json identical to the published manifest (updater reads main).
const manifestBuf = fs.readFileSync(path.join(out, 'latest.json'));
fs.writeFileSync(path.join(ROOT, 'latest.json'), manifestBuf);
fs.writeFileSync(path.join(ROOT, 'latest.json.sig'), fs.readFileSync(path.join(out, 'latest.json.sig')));

const sumsText = sums.join('\n') + '\n';
fs.writeFileSync(path.join(out, 'SHA256SUMS'), sumsText, 'utf8');
fs.writeFileSync(path.join(out, 'SHA256SUMS.sig'), sign(Buffer.from(sumsText, 'utf8')), 'utf8');

const verify = `# Release verification — MOD TERMINAL ${VERSION}

Repository: https://github.com/${REPO}
Release: https://github.com/${REPO}/releases/tag/v${VERSION}
Source revision: ${require('child_process').execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim()}

## Public key (Ed25519)

\`\`\`
${pub}
\`\`\`

Every artifact below has a detached \`.sig\` (Ed25519 over raw file bytes).
Verify from a repo checkout:

\`\`\`
node scripts/verify-release-signatures.cjs ${names.join(' ')} SHA256SUMS
\`\`\`

## SHA-256

\`\`\`
${sumsText.trim()}
\`\`\`

## Signed update manifest

\`\`\`json
${manifestBuf.toString('utf8').trim()}
\`\`\`

## Compatibility

- \`Mod-Terminal-Setup-${VERSION}.exe\` is byte-identical to \`MOD-Terminal-${VERSION}-Windows.exe\` and is the top-level \`installerUrl\` in \`latest.json\`, so clients 1.3.1–1.3.4 (which pin the legacy name) can verify and update.
- \`assets\` in \`latest.json\` carry Ed25519 + SHA-256 for Windows Electron, Linux \`.deb\` and Linux AppImage (clients 1.3.5+).
- Client 1.3.0 used a different signing key whose private key is unavailable; upgrade manually.

Notes: app-level Ed25519 + SHA-256 + trusted GitHub release URL; no Authenticode/SmartScreen claim.
Windows = Electron NSIS; Linux = Electron \`.deb\` (Debian/Ubuntu) and AppImage (any distro, \`chmod +x\` or \`--appimage-extract\`).
`;
fs.writeFileSync(path.join(out, 'VERIFICATION.md'), verify, 'utf8');
fs.writeFileSync(path.join(out, 'VERIFICATION.md.sig'), sign(Buffer.from(verify, 'utf8')), 'utf8');

// Keep the verification files in the repository root in sync with the release.
for (const f of ['SHA256SUMS', 'SHA256SUMS.sig', 'VERIFICATION.md', 'VERIFICATION.md.sig']) {
  fs.copyFileSync(path.join(out, f), path.join(ROOT, f));
}

console.log('Prepared publication assets in', out);
console.log(sumsText.trim());
