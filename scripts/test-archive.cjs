'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const AdmZip = require('adm-zip');
const { analyze, extractArchive, deleteFiles, ARCHIVE_LIMITS } = require('../electron/installer.cjs');

function tmp() { return fs.mkdtempSync(path.join(os.tmpdir(), 'mod-terminal-archive-test-')); }
function files(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...files(full)); else out.push(full);
  }
  return out;
}
function expectThrows(fn, pattern, message) {
  let error = null;
  try { fn(); } catch (e) { error = e; }
  assert(error, message || 'expected throw');
  if (pattern) assert(pattern.test(error.message), `${error.message} !~ ${pattern}`);
}
function zipFile(root, name, entries) {
  const zip = new AdmZip();
  for (const [entryName, data] of entries) zip.addFile(entryName, Buffer.isBuffer(data) ? data : Buffer.from(data));
  const target = path.join(root, name);
  zip.writeZip(target);
  return target;
}
function folders(root) {
  return { game: path.join(root, 'game'), asset: path.join(root, 'asset') };
}
function rejectRawName(name) {
  expectThrows(() => analyze(['safe.dll', name]), /unsafe|path|archive|absolute|traversal/i, name);
}

// Core extraction and archive-structure tests.
{
  const root = tmp();
  const target = folders(root);
  fs.mkdirSync(target.game, { recursive: true });
  const archive = zipFile(root, 'good.zip', [['SomeMod.dll', Buffer.from('not-a-real-dll-but-safe')]]);
  const names = new AdmZip(archive).getEntries().map((e) => e.entryName);
  const plan = analyze(names);
  const result = extractArchive(archive, plan, target, null);
  assert.strictEqual(result.files.length, 1);
  const out = path.join(target.game, 'Mods', 'SomeMod.dll');
  assert(fs.existsSync(out));
  assert.strictEqual(fs.readFileSync(out, 'utf8'), 'not-a-real-dll-but-safe');
  assert(!fs.readFileSync(out, 'utf8').includes(root));
}

for (const unsafe of [
  '../evil.dll', 'a/../../evil.dll', 'a/../evil.dll', '/evil.dll', '\\evil.dll',
  'C:\\evil.dll', 'C:/evil.dll', 'C:evil.dll', 'a\\..\\evil.dll', 'a/../../evil.dll',
  'a//..//evil.dll', 'CON', 'CON.dll', 'NUL.txt', 'file.dll ', 'file.dll.', 'a\0.dll',
]) rejectRawName(unsafe);

// Reject unsafe entries before any target output; a safe first member is not extracted.
{
  const root = tmp();
  const target = folders(root);
  fs.mkdirSync(target.game, { recursive: true });
  const zip = new AdmZip();
  zip.addFile('Safe.dll', Buffer.from('safe'));
  zip.addFile('Docs.txt', Buffer.from('docs'));
  // AdmZip normalizes some separators, so test traversal with a normalized name.
  zip.getEntry('Docs.txt').entryName = '../evil.txt';
  const archive = path.join(root, 'traversal.zip');
  zip.writeZip(archive);
  let called = false;
  expectThrows(() => extractArchive(archive, { kind: 'asset', mappings: [] }, target, null, () => { called = true; }), /unsafe|path|archive/i);
  assert.strictEqual(files(target.game).length, 0);
  assert.strictEqual(called, false);
}

// Limits: entry count, per-entry size, total size, ratio, archive size, and explicit caps.
function rejectsWithLimits(entries, limits, pattern) {
  const root = tmp();
  const target = folders(root);
  fs.mkdirSync(target.game, { recursive: true });
  const archive = zipFile(root, 'limited.zip', entries);
  const names = new AdmZip(archive).getEntries().map((e) => e.entryName);
  const plan = analyze(names);
  let committed = false;
  expectThrows(
    () => extractArchive(archive, plan, target, null, () => { committed = true; }, limits),
    pattern || /too|large|much|suspicious|ratio/i,
  );
  assert.strictEqual(files(target.game).length, 0);
  assert.strictEqual(committed, false);
}

rejectsWithLimits([['a.txt', 'a'], ['b.txt', 'b']], { maxEntries: 1 }, /too many/i);
rejectsWithLimits([['a.txt', Buffer.alloc(128)]], { maxEntryBytes: 16 }, /too large/i);
rejectsWithLimits([['a.txt', Buffer.alloc(32)], ['b.txt', Buffer.alloc(32)]], { maxTotalBytes: 40 }, /too much/i);
rejectsWithLimits([['a.txt', 'a']], { maxArchiveBytes: 1 }, /too large/i);
rejectsWithLimits([['a.txt', Buffer.alloc(4096, 65)]], { maxCompressionRatio: 2 }, /ratio|suspicious/i);

// The shipped defaults are finite and strictly positive.
for (const key of ['maxArchiveBytes', 'maxEntries', 'maxEntryBytes', 'maxTotalBytes', 'maxCompressionRatio']) {
  assert(Number.isFinite(ARCHIVE_LIMITS[key]) && ARCHIVE_LIMITS[key] > 0, key);
}
assert.ok(ARCHIVE_LIMITS.maxArchiveBytes >= 1024 * 1024 * 1024, 'large legitimate mod packs are allowed');
assert.ok(ARCHIVE_LIMITS.maxEntryBytes >= 512 * 1024 * 1024, 'large single files are allowed');

// Duplicate names cannot make AdmZip choose one payload while checks see another.
{
  const root = tmp();
  const target = folders(root);
  fs.mkdirSync(target.game, { recursive: true });
  const zip = new AdmZip();
  zip.addFile('a.txt', Buffer.from('first'));
  zip.addFile('a-other.txt', Buffer.from('second'));
  zip.getEntry('a-other.txt').entryName = 'a.txt';
  const archive = path.join(root, 'duplicate.zip');
  zip.writeZip(archive);
  expectThrows(() => extractArchive(archive, { kind: 'asset', mappings: [] }, target, null), /duplicate/i);
  assert.strictEqual(files(target.game).length, 0);
}

// Case-only duplicates are rejected for Windows and portable archive safety.
{
  const root = tmp();
  const zip = new AdmZip();
  zip.addFile('a.txt', Buffer.from('first'));
  zip.addFile('A-other.txt', Buffer.from('second'));
  zip.getEntry('A-other.txt').entryName = 'A.TXT';
  const archive = path.join(root, 'case-duplicate.zip');
  zip.writeZip(archive);
  expectThrows(() => extractArchive(archive, { kind: 'asset', mappings: [] }, folders(root), null), /duplicate/i);
}

// Symbolic links, encrypted entries, and unsupported compression are rejected.
{
  const root = tmp();
  const zip = new AdmZip();
  zip.addFile('link', Buffer.from('outside'));
  const entry = zip.getEntry('link');
  entry.attr = (0o120777 << 16) >>> 0;
  const archive = path.join(root, 'symlink.zip');
  zip.writeZip(archive);
  expectThrows(() => extractArchive(archive, { kind: 'asset', mappings: [] }, folders(root), null), /symlink|symbolic/i);
}
{
  const root = tmp();
  const zip = new AdmZip();
  zip.addFile('a', Buffer.from('a'));
  zip.getEntry('a').header.flags = zip.getEntry('a').header.flags | 1;
  const archive = path.join(root, 'encrypted.zip');
  zip.writeZip(archive);
  expectThrows(() => extractArchive(archive, { kind: 'asset', mappings: [] }, folders(root), null), /encrypted/i);
}
{
  const root = tmp();
  const zip = new AdmZip();
  zip.addFile('a', Buffer.from('a'));
  zip.getEntry('a').header.method = 99;
  const archive = path.join(root, 'method.zip');
  zip.writeZip(archive);
  expectThrows(() => extractArchive(archive, { kind: 'asset', mappings: [] }, folders(root), null), /compression/i);
}

// Destination symlinks are rejected when the platform permits creating them.
{
  const root = tmp();
  const target = folders(root);
  const outside = path.join(root, 'outside');
  fs.mkdirSync(outside, { recursive: true });
  const base = path.join(target.asset, 'mod');
  fs.mkdirSync(base, { recursive: true });
  let linked = false;
  try { fs.symlinkSync(outside, path.join(base, 'linked'), 'junction'); linked = true; } catch (_) { /* privilege */ }
  if (linked) {
    const archive = zipFile(root, 'destination-link.zip', [['mod/linked/pwned.txt', 'no']]);
    expectThrows(() => extractArchive(archive, analyze(['mod/linked/pwned.txt'], { preserveRoot: true }), target, null), /symlink/i);
    assert.strictEqual(files(outside).length, 0);
  }
}

// A failed member does not call the replace-old-files hook.
{
  const root = tmp();
  const zip = new AdmZip();
  zip.addFile('ok.txt', Buffer.from('ok'));
  zip.addFile('bad.txt', Buffer.from('bad'));
  zip.getEntry('bad.txt').header.method = 99;
  const archive = path.join(root, 'partial.zip');
  zip.writeZip(archive);
  let committed = false;
  expectThrows(() => extractArchive(archive, analyze(['ok.txt']), folders(root), null, () => { committed = true; }));
  assert.strictEqual(committed, false);
}

// Recursive removal is allowed only inside protected roots; never delete roots
// or outside files, and installed directory-based mods are actually removable.
{
  const root = tmp();
  const game = path.join(root, 'game');
  const asset = path.join(root, 'asset');
  const inside = path.join(asset, 'Example.1.0.0');
  const outside = path.join(root, 'outside');
  fs.mkdirSync(inside, { recursive: true });
  fs.mkdirSync(outside, { recursive: true });
  fs.writeFileSync(path.join(inside, 'a.txt'), 'a');
  fs.writeFileSync(path.join(outside, 'b.txt'), 'b');
  fs.writeFileSync(path.join(asset, 'loose.dll'), 'x');
  deleteFiles([inside, path.join(outside, 'b.txt'), path.join(asset, 'loose.dll'), asset], [game, asset]);
  assert(!fs.existsSync(inside));
  assert(!fs.existsSync(path.join(asset, 'loose.dll')));
  assert(fs.existsSync(asset), 'protected root is not removed');
  assert(fs.existsSync(path.join(outside, 'b.txt')), 'outside file is not removed');
  assert(!fs.existsSync(inside));
}

console.log('PASS  archive traversal + duplicate + symlink + resource-limit checks');
