'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const pkg = require('../package.json');
const releaseDir = process.argv[2] && !process.argv[2].startsWith('--') ? path.resolve(process.argv[2]) : path.join(root, 'release');
const requireAuthenticode = process.argv.includes('--require-authenticode');
const checkGithub = process.argv.includes('--github');
const repo = 'Pumsam/Mod-Terminal';

function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }
function sha256(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function run(cmd, args, options = {}) { return execFileSync(cmd, args, { encoding: 'utf8', ...options }).trim(); }

function embeddedPublicKey() {
  const source = fs.readFileSync(path.join(root, 'electron', 'main.cjs'), 'utf8');
  const match = source.match(/const UPDATE_PUBLIC_KEY = `([\s\S]*?)`;/);
  assert(match, 'embedded update public key');
  return match[1];
}

function canonical(version, installerUrl, checksum) {
  return JSON.stringify({ version: String(version), installerUrl: String(installerUrl), sha256: String(checksum).toLowerCase() });
}

function verifyAuthenticode(file) {
  const script = `
    $s = Get-AuthenticodeSignature -LiteralPath $env:MOD_TERMINAL_VERIFY_PATH
    [pscustomobject]@{
      Status = $s.Status.ToString()
      Subject = if ($s.SignerCertificate) { $s.SignerCertificate.Subject } else { '' }
      Thumbprint = if ($s.SignerCertificate) { $s.SignerCertificate.Thumbprint } else { '' }
      TimestampSubject = if ($s.TimeStamperCertificate) { $s.TimeStamperCertificate.Subject } else { '' }
    } | ConvertTo-Json -Compress
  `;
  const output = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    encoding: 'utf8',
    env: { ...process.env, MOD_TERMINAL_VERIFY_PATH: file },
  });
  const result = JSON.parse(output);
  assert.strictEqual(result.Status, 'Valid', `Authenticode status is ${result.Status}`);
  assert(result.Subject, 'Authenticode publisher subject');
  assert(result.TimestampSubject, 'Authenticode timestamp');
  return result;
}

function verifyGithub(installerName, manifestName, expectedSha) {
  const tag = `v${pkg.version}`;
  const release = JSON.parse(run('gh', ['release', 'view', tag, '--repo', repo, '--json', 'tagName,isDraft,isPrerelease,url,assets,targetCommitish']));
  assert.strictEqual(release.tagName, tag);
  assert.strictEqual(release.isDraft, false, 'release is not a draft');
  assert.strictEqual(release.isPrerelease, false, 'release is not a pre-release');
  const assetNames = (release.assets || []).map((a) => a.name);
  for (const name of [installerName, manifestName, 'SHA256SUMS', 'VERIFICATION.md']) assert(assetNames.includes(name), `release asset ${name}`);
  const tagCommit = run('git', ['rev-parse', `${tag}^{commit}`], { cwd: root });
  const headCommit = run('git', ['rev-parse', 'HEAD'], { cwd: root });
  assert.strictEqual(tagCommit, headCommit, 'tag and source match');

  // Confirm the actual GitHub asset matches the local artifact, not just its name.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mod-terminal-github-verify-'));
  try {
    run('gh', ['release', 'download', tag, '--repo', repo, '--pattern', installerName, '--dir', dir]);
    const downloaded = path.join(dir, installerName);
    assert.strictEqual(sha256(downloaded), expectedSha, 'GitHub installer checksum matches local artifact');
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); }
  return release;
}

const version = pkg.version;
assert.strictEqual(readJson(path.join(root, 'src-tauri', 'tauri.conf.json')).version, version, 'Tauri version matches package.json');
const installerName = `MOD-Terminal-${version}-Windows.exe`;
const manifestName = 'latest.json';
const installerPath = path.join(releaseDir, installerName);
const manifestPath = path.join(releaseDir, manifestName);
assert(fs.existsSync(installerPath), `missing ${installerPath}`);
assert(fs.existsSync(manifestPath), `missing ${manifestPath}`);

const installerChecksum = sha256(installerPath);
const manifest = readJson(manifestPath);
const expectedUrl = `https://github.com/${repo}/releases/download/v${version}/${installerName}`;
assert.strictEqual(manifest.version, version);
assert.strictEqual(manifest.installerUrl, expectedUrl);
assert.strictEqual(manifest.installer, expectedUrl);
assert.strictEqual(manifest.assetName, installerName);
assert.strictEqual(manifest.sha256, installerChecksum);
assert.match(manifest.sha256, /^[a-f0-9]{64}$/);
assert(manifest.signature, 'Ed25519 update signature');
assert.strictEqual(Buffer.from(manifest.signature, 'base64').length, 64);
assert.strictEqual(Buffer.from(manifest.sha256, 'hex').length, 32);
const validSignature = crypto.verify(
  null,
  Buffer.from(canonical(version, manifest.installerUrl, manifest.sha256)),
  embeddedPublicKey(),
  Buffer.from(manifest.signature, 'base64'),
);
assert(validSignature, 'Ed25519 update signature verifies');

for (const requiredSource of [
  'package.json', 'package-lock.json', 'electron/main.cjs', 'electron/preload.cjs', 'electron/store.cjs', 'electron/installer.cjs',
  'src/App.jsx', 'README.md', 'CHANGELOG.md', 'docs/RELEASE-CHECKLIST.md', 'build/installer.nsh', 'build/icon.ico',
]) assert(fs.existsSync(path.join(root, requiredSource)), `matching source ${requiredSource}`);

let authenticode = null;
if (requireAuthenticode) authenticode = verifyAuthenticode(installerPath);
let github = null;
if (checkGithub) github = verifyGithub(installerName, manifestName, installerChecksum);

const report = {
  version,
  sourceRevision: run('git', ['rev-parse', 'HEAD'], { cwd: root }),
  installer: path.basename(installerPath),
  sha256: installerChecksum,
  ed25519Manifest: true,
  matchingSourceChecked: true,
  authenticodeChecked: !!authenticode,
  authenticode,
  publicReleaseChecked: !!github,
  githubReleaseUrl: github && github.url,
};
fs.writeFileSync(path.join(releaseDir, 'VERIFICATION.md'), `# Release verification — Mod Terminal ${version}\n\n\`\`\`json\n${JSON.stringify(report, null, 2)}\n\`\`\`\n`);
console.log(JSON.stringify(report, null, 2));
