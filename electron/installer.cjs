'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const AdmZip = require('adm-zip');

const GAME_DIRS = new Set(['mods', 'plugins', 'userlibs', 'userdata', 'bepinex', 'config', 'configs', 'udon', 'packages']);
const IGNORE_ROOT = /^(readme|license|licence|changelog|changes|manifest|icon|preview|thumbnail)(\.[^.]*)?$/i;
const JUNK = /(^|\/)(__MACOSX|\.DS_Store|thumbs\.db)(\/|$)/i;
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;

// Untrusted archives are limited before any output file is created. The limits
// are deliberately generous for real mods, but stop zip bombs and inode floods.
const ARCHIVE_LIMITS = Object.freeze({
  // Real mod packs can exceed 512 MB. Keep the limits generous for legitimate
  // archives while the entry-count, entry-size and compression-ratio checks
  // still stop zip bombs.
  maxArchiveBytes: 2 * 1024 * 1024 * 1024,
  maxEntries: 10000,
  maxEntryBytes: 1024 * 1024 * 1024,
  maxTotalBytes: 4 * 1024 * 1024 * 1024,
  maxCompressionRatio: 200,
  maxPathLength: 1024,
  maxDepth: 32,
});

function safeRel(rel) {
  const raw = String(rel || '');
  if (!raw || raw.includes('\0')) throw new Error('Unsafe path in archive: ' + raw);
  if (raw.length > ARCHIVE_LIMITS.maxPathLength) throw new Error('Path too long in archive');

  const slashed = raw.replace(/\\/g, '/');
  if (slashed.startsWith('/') || slashed.startsWith('//') || /^[A-Za-z]:/.test(slashed)) {
    throw new Error('Unsafe absolute path in archive: ' + raw);
  }

  const parts = slashed.split('/').filter((p) => p && p !== '.');
  if (parts.includes('..')) throw new Error('Unsafe path in archive: ' + raw);
  if (parts.length > ARCHIVE_LIMITS.maxDepth) throw new Error('Path too deep in archive: ' + raw);
  for (const part of parts) {
    if (part === '..' || part.includes('\0') || /[<>:"|?*\x00-\x1F]/.test(part)) {
      throw new Error('Unsafe path in archive: ' + raw);
    }
    if (part.endsWith('.') || part.endsWith(' ') || WINDOWS_RESERVED.test(part)) {
      throw new Error('Unsafe Windows path in archive: ' + raw);
    }
    if (part.length > 255) throw new Error('Path segment too long in archive: ' + raw);
  }
  return parts.join(path.sep);
}

function cleanNames(names) {
  const out = [];
  for (const value of names || []) {
    const n = String(value || '').replace(/\\/g, '/').replace(/^\.\//, '');
    if (!n) continue;
    // Validate before dropping directory/junk entries. A harmless-looking
    // __MACOSX/.../../... must not hide an unsafe archive member.
    safeRel(n.replace(/\/+$/, ''));
    if (JUNK.test(n)) continue;
    if (n.endsWith('/')) continue;
    if (n.indexOf('/') === -1 && IGNORE_ROOT.test(n)) continue;
    out.push(n);
  }
  return out;
}

/** Decide what goes where from the archive's own structure. */
function analyze(names, meta = {}) {
  const entries = cleanNames(names);
  if (!entries.length) return { kind: 'asset', mappings: [] };

  const tops = new Set(entries.map((e) => e.split('/')[0]));
  let prefix = '';
  for (const t of tops) {
    if (/bonelab/i.test(t) && t.length > 2) { prefix = t; break; }
  }
  if (!prefix && tops.size === 1) {
    const only = [...tops][0];
    if (!GAME_DIRS.has(only.toLowerCase()) && !only.includes('.')) prefix = only;
  }
  let scoped = entries.map((e) => ({ original: e, path: e }));
  if (!meta.preserveRoot && prefix) {
    const p = prefix + '/';
    const narrowed = scoped
      .filter((x) => x.path.startsWith(p))
      .map((x) => ({ original: x.original, path: x.path.slice(p.length) }))
      .filter((x) => x.path);
    if (narrowed.length) scoped = narrowed;
  }
  // mod.io archives must keep their own top folder — that's how the game finds the mod.
  if (meta.preserveRoot && meta.wrapFolder && !entries.some((e) => e.includes('/'))) {
    scoped = entries.map((e) => ({ original: e, path: meta.wrapFolder + '/' + e }));
  }

  const isLoader = !!meta.isLoader;
  const paths = scoped.map((x) => x.path);
  const dlls = paths.filter((e) => /\.dll$/i.test(e));
  const codeDll = dlls.some((e) => {
    const first = e.split('/')[0].toLowerCase();
    return GAME_DIRS.has(first) && first !== 'userdata' || e.split('/').length === 1;
  });

  let kind = 'asset';
  if (isLoader) kind = 'loader';
  else if (codeDll) kind = 'code';

  const mappings = scoped.map(({ original, path: e }) => {
    const segs = e.split('/');
    const first = segs[0].toLowerCase();
    let target = 'asset';
    let rel = e;

    if (isLoader) {
      target = 'game';
      rel = e;
    } else if (GAME_DIRS.has(first)) {
      if (codeDll || first !== 'mods') {
        target = 'game';
        rel = e;
      } else {
        // A "Mods" wrapper around non-code files is the asset-mod's own root.
        target = 'asset';
        rel = segs.slice(1).join('/');
      }
    } else if (/\.dll$/i.test(e) && segs.length === 1) {
      target = 'game';
      rel = 'Mods/' + e;
    }
    return { entry: original, target, rel: safeRel(rel) };
  }).filter((m) => m.rel);

  return { kind, mappings, prefix };
}

function isSymlink(header = {}) {
  const attr = Number(header.attr || 0) >>> 0;
  const unixMode = attr >>> 16;
  const windowsReparse = (attr & 0x400) !== 0;
  return windowsReparse || (unixMode & 0o170000) === 0o120000;
}

function assertSafeDestination(base, dest) {
  const root = path.resolve(base);
  const target = path.resolve(dest);
  if (target !== root && !target.startsWith(root + path.sep)) throw new Error('Unsafe output path in archive');

  // Do not follow a symlink/reparse point planted in an existing output tree.
  let current = target;
  while (current.startsWith(root)) {
    try {
      const stat = fs.lstatSync(current);
      if (stat.isSymbolicLink()) throw new Error('Unsafe symlink output in archive: ' + current);
    } catch (e) {
      if (e && e.code !== 'ENOENT') throw e;
    }
    if (current === root) break;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  // If the root itself exists it must not be a symlink either.
  try {
    if (fs.lstatSync(root).isSymbolicLink()) throw new Error('Unsafe symlink output root: ' + root);
  } catch (e) {
    if (e && e.code !== 'ENOENT') throw e;
  }
}

function extractArchive(zipPath, plan, folders, onLine, beforeCommit, limits = {}) {
  const lim = Object.assign({}, ARCHIVE_LIMITS, limits || {});
  let archiveBytes = 0;
  try { archiveBytes = fs.statSync(zipPath).size; } catch (_) { throw new Error('Archive not found'); }
  if (archiveBytes <= 0) throw new Error('Empty archive');
  if (archiveBytes > lim.maxArchiveBytes) throw new Error('Archive is too large');

  const zip = new AdmZip(zipPath);
  const entries = zip.getEntries();
  if (entries.length > lim.maxEntries) throw new Error('Too many files in archive');

  const index = new Map();
  const seenNames = new Set();
  let declaredTotal = 0;
  for (const e of entries) {
    const originalName = String(e.entryName || '');
    if (!originalName || originalName.includes('\0')) throw new Error('Unsafe path in archive');
    // safeRel rejects absolute paths, drive letters, traversal, NUL, reserved
    // Windows names and over-deep paths. It applies to directories as well.
    safeRel(originalName.replace(/\/+$/, ''));
    const normalizedName = originalName.replace(/\\/g, '/').replace(/^\.\//, '');
    const duplicateKey = normalizedName.replace(/\/+$/, '').toLowerCase();
    if (duplicateKey && seenNames.has(duplicateKey)) throw new Error('Duplicate archive entry: ' + originalName);
    if (duplicateKey) seenNames.add(duplicateKey);
    if (e.isDirectory) continue;

    const header = e.header || {};
    const declaredSize = Number(header.size || 0);
    const compressedSize = Number(header.compressedSize || 0);
    if (!Number.isSafeInteger(declaredSize) || declaredSize < 0 || declaredSize > lim.maxEntryBytes) {
      throw new Error('Archive entry is too large: ' + originalName);
    }
    if (!Number.isSafeInteger(compressedSize) || compressedSize < 0) throw new Error('Invalid archive sizes: ' + originalName);
    if (declaredSize > 0 && compressedSize === 0) throw new Error('Invalid compressed size: ' + originalName);
    if (declaredSize > 0 && declaredSize / compressedSize > lim.maxCompressionRatio) {
      throw new Error('Suspicious compression ratio in archive: ' + originalName);
    }
    const method = Number(header.method === undefined ? 8 : header.method);
    if (method !== 0 && method !== 8) throw new Error('Unsupported archive compression method: ' + originalName);
    if (header.encrypted) throw new Error('Encrypted archives are not supported: ' + originalName);
    if (isSymlink(header)) throw new Error('Symbolic links are not allowed in archive: ' + originalName);

    declaredTotal += declaredSize;
    if (declaredTotal > lim.maxTotalBytes) throw new Error('Archive expands to too much data');
    index.set(normalizedName.replace(/\/+$/, ''), e);
  }

  const files = [];
  const destinations = new Set();
  const seenOutputs = new Set();
  const stagingRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mod-terminal-zip-'));
  let stagedCount = 0;
  let actualTotal = 0;
  try {
    const outputs = [];
    for (const m of (plan && plan.mappings) || []) {
      // Re-check outputs from the analyzer; never trust a caller's plan.
      const safeOutput = safeRel(m.rel || '');
      if (!safeOutput) continue;
      const entryKey = String(m.entry || '').replace(/\\/g, '/').replace(/^\.\//, '');
      const ent = index.get(entryKey);
      if (!ent) {
        if (onLine) onLine('SKIP  ' + m.entry + ' (missing in archive)');
        continue;
      }
      const root = m.target === 'game' ? folders.game : folders.asset;
      if (!root) {
        if (onLine) onLine('SKIP  ' + m.entry + ' (target folder not set)');
        continue;
      }
      const base = path.resolve(root);
      const dest = path.resolve(base, safeOutput);
      if (dest !== base && !dest.startsWith(base + path.sep)) throw new Error('Unsafe path in archive: ' + m.entry);
      const outputKey = (process.platform === 'win32' ? dest.toLowerCase() : dest);
      if (seenOutputs.has(outputKey)) throw new Error('Duplicate output in archive: ' + m.entry);
      seenOutputs.add(outputKey);

      const staged = path.join(stagingRoot, String(stagedCount++));
      const data = ent.getData();
      const actualSize = data ? data.length : 0;
      if (actualSize > lim.maxEntryBytes) throw new Error('Archive entry is too large: ' + m.entry);
      actualTotal += actualSize;
      if (actualTotal > lim.maxTotalBytes) throw new Error('Archive expands to too much data');
      fs.writeFileSync(staged, data || Buffer.alloc(0));
      outputs.push({ base, dest, staged, m });
    }

    // A validated archive may replace an old version. The caller removes old
    // files here, only after every entry has been read successfully.
    if (beforeCommit) beforeCommit();

    // Commit only after the complete untrusted archive has passed validation.
    for (const output of outputs) {
      assertSafeDestination(output.base, output.dest);
      fs.mkdirSync(path.dirname(output.dest), { recursive: true });
      assertSafeDestination(output.base, output.dest);
      fs.copyFileSync(output.staged, output.dest);
      files.push(output.dest);
      destinations.add(output.base);
    }
    return { kind: (plan && plan.kind) || 'asset', files, destinations: [...destinations] };
  } finally {
    try { fs.rmSync(stagingRoot, { recursive: true, force: true }); } catch (_) { /* best effort */ }
  }
}

function deleteFiles(files, protectedRoots = []) {
  const sep = path.sep;
  const roots = (protectedRoots || []).filter(Boolean).map((p) => path.resolve(String(p)).toLowerCase());
  if (!roots.length) return; // never perform unguarded recursive deletion
  const rootPrefixes = roots.map((root) => (root.endsWith(sep) ? root : root + sep));
  const isInsideRoot = (target) => {
    const lower = path.resolve(String(target)).toLowerCase();
    return rootPrefixes.some((prefix) => lower.startsWith(prefix));
  };
  const dirs = new Set();

  for (const file of files || []) {
    if (!file || typeof file !== 'string' || file.includes('\0')) continue;
    let target;
    try { target = path.resolve(file); } catch (_) { continue; }
    // The renderer cannot nominate arbitrary files. Delete only paths created
    // inside one of the configured game/asset roots, never the roots themselves.
    if (!isInsideRoot(target)) continue;
    try { fs.rmSync(target, { force: true, recursive: true }); } catch (_) { /* already gone */ }

    let dir = path.dirname(target);
    for (let i = 0; i < 12 && dir; i++) {
      const lower = dir.toLowerCase();
      if (roots.includes(lower)) break;
      if (isInsideRoot(dir)) dirs.add(dir);
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  for (const dir of [...dirs].sort((a, b) => b.length - a.length)) {
    try {
      if (fs.existsSync(dir) && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
    } catch (_) { /* leave it */ }
  }
}

// Пути храним каноническими (без .disabled). Переключаем только верхний уровень:
// если файл лежит внутри уже переключаемой папки, его трогать не нужно.
function canonicalFiles(files) {
  const unique = [...new Set((files || []).map((f) => String(f).replace(/\.disabled$/i, '')))];
  unique.sort((a, b) => a.length - b.length);
  const roots = [];
  for (const file of unique) {
    const lower = file.toLowerCase();
    if (!roots.some((root) => lower === root.toLowerCase() || lower.startsWith(root.toLowerCase() + path.sep))) {
      roots.push(file);
    }
  }
  return { unique, roots };
}

function toggleFiles(files, disable) {
  const { unique, roots } = canonicalFiles(files);
  for (const root of roots) {
    const off = root + '.disabled';
    try {
      if (disable) {
        if (fs.existsSync(root)) fs.renameSync(root, off);
      } else if (!fs.existsSync(root) && fs.existsSync(off)) {
        fs.renameSync(off, root);
      }
    } catch (_) { /* keep as is */ }
  }
  return unique;
}

module.exports = { analyze, extractArchive, deleteFiles, toggleFiles, canonicalFiles, cleanNames, ARCHIVE_LIMITS };
