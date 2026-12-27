'use strict';

// Prepare, checksum and Ed25519-sign the release artifacts locally, before
// uploading them to the GitHub release. Run after the Windows and Linux builds
// are in release/ and after make-update-manifest.cjs.
//
// release/publish/ contains exactly what is uploaded to GitHub:
//   Mod-Terminal-Setup-<v>.exe      Windows installer (one file, clear name)
//   MOD-Terminal-<v>-Linux.AppImage  Linux, any distro
//   MOD-Terminal-<v>-Linux.deb       Linux, Debian/Ubuntu
//   latest.json                      signed update manifest
//   SHA256SUMS                       checksums of the four files above
//   VERIFICATION.md                  hashes + Ed25519 signatures + notes
//
// Detached .sig files are written next to the build artifacts and to the repo
// root for scripts/verify-release-signatures.cjs, but are not uploaded — the
// release page stays short and obvious.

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

const installer = `Mod-Terminal-Setup-${VERSION}.exe`;
const linuxDeb = `MOD-Terminal-${VERSION}-Linux.deb`;
const linuxAppImage = `MOD-Terminal-${VERSION}-Linux.AppImage`;
const payloads = [installer, linuxDeb, linuxAppImage, 'latest.json'];
const uploadNames = [...payloads, 'SHA256SUMS', 'VERIFICATION.md'];

function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function sign(buf) { return crypto.sign(null, buf, privateKey).toString('base64'); }
function sigOf(file) { return sign(fs.readFileSync(file)) + '\n'; }

// Never upload leftovers from previous releases.
for (const f of fs.readdirSync(out)) {
  if (!uploadNames.includes(f)) {
    fs.rmSync(path.join(out, f), { recursive: true, force: true });
    console.log('removed stale publish file:', f);
  }
}

const sums = [];
const sigRows = [];
for (const name of payloads) {
  const src = path.join(releaseDir, name);
  if (!fs.existsSync(src)) throw new Error('Missing built artifact: ' + src);
  const buf = fs.readFileSync(src);
  const sig = sign(buf);
  // Repo copy + local detached signature for verify-release-signatures.cjs.
  fs.writeFileSync(path.join(out, name), buf);
  fs.writeFileSync(path.join(releaseDir, name + '.sig'), sig + '\n', 'utf8');
  const hash = sha256(buf);
  sums.push(`${hash}  ${name}`);
  sigRows.push(`| \`${name}\` | ${buf.length.toLocaleString('en-US')} | \`${hash}\` | \`${sig.slice(0, 24)}…\` |`);
}

// Keep root latest.json identical to the published manifest (the updater reads main).
const manifestBuf = fs.readFileSync(path.join(out, 'latest.json'));
fs.writeFileSync(path.join(ROOT, 'latest.json'), manifestBuf);
fs.writeFileSync(path.join(ROOT, 'latest.json.sig'), sigOf(path.join(out, 'latest.json')));

const sumsText = sums.join('\n') + '\n';
fs.writeFileSync(path.join(out, 'SHA256SUMS'), sumsText, 'utf8');
fs.writeFileSync(path.join(ROOT, 'SHA256SUMS'), sumsText, 'utf8');
fs.writeFileSync(path.join(ROOT, 'SHA256SUMS.sig'), sign(Buffer.from(sumsText, 'utf8')) + '\n', 'utf8');

const sourceRevision = require('child_process').execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
const verify = `# Release verification — MOD TERMINAL ${VERSION}

Repository: https://github.com/${REPO}
Release: https://github.com/${REPO}/releases/tag/v${VERSION}
Source revision: ${sourceRevision}

## What to download

| Platform | File |
|---|---|
| Windows (x64 installer) | \`${installer}\` |
| Linux (any distro) | \`${linuxAppImage}\` — \`chmod +x\` and run |
| Linux (Debian/Ubuntu) | \`${linuxDeb}\` — \`sudo dpkg -i\` |

\`latest.json\` is the signed update manifest read by the in-app updater from
\`https://raw.githubusercontent.com/${REPO}/main/latest.json\`.

## Public key (Ed25519)

\`\`\`
${pub}
\`\`\`

## SHA-256 and Ed25519 signatures (over raw file bytes)

| File | Bytes | SHA-256 | Ed25519 (base64, truncated) |
|---|---:|---|---|
${sigRows.join('\n')}

\`SHA256SUMS\` lists the four payloads above. Full base64 signatures for every file
are stored in the repository as \`<file>.sig\` (next to \`latest.json\` and \`SHA256SUMS\`),
and the updater verifies the per-asset \`signature\` fields inside \`latest.json\`.

Verify from a repository checkout:

\`\`\`
node scripts/verify-release-signatures.cjs release/${installer} release/${linuxDeb} release/${linuxAppImage} release/latest.json
\`\`\`

## Signed update manifest

\`\`\`json
${manifestBuf.toString('utf8').trim()}
\`\`\`

## Compatibility

- \`${installer}\` is the single Windows installer: the clearly named file for new users
  and the legacy-trusted name for clients 1.3.1–1.3.4 at the same time.
- Top-level \`installerUrl\`/\`sha256\`/\`signature\` in \`latest.json\` match it, so clients
  1.3.1–1.3.5 verify and install the update directly; \`assets\` carry signed entries
  for Windows Electron, Linux \`.deb\` and Linux AppImage (clients 1.3.5+).
- Client 1.3.0 used a different signing key whose private key is unavailable;
  upgrade it manually with \`${installer}\`.

Notes: app-level Ed25519 + SHA-256 + pinned GitHub release URLs; no Authenticode/SmartScreen
claim without a trusted certificate. Windows/Linux = Electron 45. Linux packages are built
from the official Electron distribution with \`scripts/build-linux-packages.cjs\`.
`;
fs.writeFileSync(path.join(out, 'VERIFICATION.md'), verify, 'utf8');
fs.writeFileSync(path.join(ROOT, 'VERIFICATION.md'), verify, 'utf8');
const verifySig = sign(Buffer.from(verify, 'utf8')) + '\n';
fs.writeFileSync(path.join(ROOT, 'VERIFICATION.md.sig'), verifySig, 'utf8');
fs.writeFileSync(path.join(releaseDir, 'VERIFICATION.md.sig'), verifySig, 'utf8');

console.log('Prepared publication assets in', out);
console.log(uploadNames.join('\n'));
console.log(sumsText.trim());
