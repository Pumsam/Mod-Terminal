'use strict';

// Build real Linux packages (.deb and .AppImage) for the Electron app on any
// host, including Windows. electron-builder needs fpm / mksquashfs on Linux;
// this script only needs Node's built-in zlib (zstd support since Node 22.15)
// and the already-built `release/linux-unpacked` directory:
//
//   npx electron-builder --linux dir --x64 --publish never
//   node scripts/build-linux-packages.cjs --runtime release/appimage-runtime-x86_64
//
// Outputs:
//   release/MOD-Terminal-<version>-Linux.deb
//   release/MOD-Terminal-<version>-Linux.AppImage
//
// The AppImage runtime prefix (an ELF that mounts the SquashFS) is the same
// standard type-2 x86_64 runtime used by every AppImage; pass it via --runtime
// or APPIMAGE_RUNTIME. It can be extracted from any existing type-2 AppImage:
// the bytes before the "hsqs" SquashFS superblock are the runtime.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const pkg = require('../package.json');
const VERSION = pkg.version;
const RELEASE = path.join(ROOT, 'release');
const UNPACKED = path.join(RELEASE, 'linux-unpacked');
const EXECUTABLE = 'mod-terminal';
const PRODUCT = 'MOD TERMINAL';
const ICON = path.join(ROOT, 'build', 'icon.png');

const BLOCK_SIZE = 131072;
const BLOCK_LOG = 17;
const INVALID_U64 = 0xffffffffffffffffn;
const INVALID_U32 = 0xffffffff;
const UNCOMPRESSED_BLOCK_BIT = 1 << 24;
const UNCOMPRESSED_META_BIT = 0x8000;
const META_SIZE = 8192;

function log(...args) { console.log('[linux-pack]', ...args); }
function die(message) { console.error('[linux-pack] ERROR:', message); process.exit(1); }

function zstdCompress(buf, level) {
  const params = {};
  if (zlib.constants.ZSTD_c_compressionLevel !== undefined) params[zlib.constants.ZSTD_c_compressionLevel] = level;
  try {
    return zlib.zstdCompressSync(buf, Object.keys(params).length ? { params } : undefined);
  } catch (_) {
    return zlib.zstdCompressSync(buf);
  }
}

// ---------------------------------------------------------------------------
// Virtual tree
// ---------------------------------------------------------------------------
function createNode(name, type) {
  return {
    name,
    type, // 'dir' | 'file' | 'symlink'
    mode: type === 'dir' ? 0o755 : type === 'symlink' ? 0o777 : 0o644,
    mtime: 0,
    file: null, // absolute source path for regular files
    data: null, // inline Buffer for regular files
    target: '', // symlink target
    children: new Map(),
    inode: 0,
    inodeStreamOffset: 0,
    inodeBlockOffset: 0,
    inodeOffsetInBlock: 0,
    dataStart: 0,
    blockSizes: [],
    dirData: null,
    dirStreamOffset: 0,
    dirBlockOffset: 0,
    dirOffsetInBlock: 0,
  };
}

function ensureDir(tree, relPath) {
  let node = tree;
  const parts = relPath.split('/').filter(Boolean);
  for (const part of parts) {
    let child = node.children.get(part);
    if (!child) {
      child = createNode(part, 'dir');
      node.children.set(part, child);
    }
    node = child;
  }
  return node;
}

function addNode(tree, relPath, node) {
  const parts = relPath.split('/').filter(Boolean);
  const name = parts.pop();
  const parent = ensureDir(tree, parts.join('/'));
  const existing = parent.children.get(name);
  if (existing && existing.type === 'dir' && node.type === 'dir') return existing;
  node.name = name;
  parent.children.set(name, node);
  return node;
}

function addFile(tree, relPath, opts = {}) {
  const node = createNode('', 'file');
  if (opts.file) node.file = opts.file;
  if (opts.data) node.data = opts.data;
  if (opts.mode !== undefined) node.mode = opts.mode;
  if (opts.mtime !== undefined) node.mtime = opts.mtime;
  return addNode(tree, relPath, node);
}

function addSymlink(tree, relPath, target, opts = {}) {
  const node = createNode('', 'symlink');
  node.target = target;
  node.mode = 0o777;
  if (opts.mtime !== undefined) node.mtime = opts.mtime;
  return addNode(tree, relPath, node);
}

function linuxModeFor(relPath, statMode) {
  const base = path.posix.basename(relPath);
  if (base === 'chrome-sandbox') return 0o4755;
  if (base === EXECUTABLE || base === 'chrome_crashpad_handler') return 0o755;
  if (/\.so(\.|$)/.test(base) || base.endsWith('.so')) return 0o755;
  if ((statMode & 0o111) !== 0) return 0o755;
  return 0o644;
}

function addTreeFromDir(tree, rootDir, prefix, mtime) {
  const walk = (absDir, relDir) => {
    const entries = fs.readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const abs = path.join(absDir, entry.name);
      const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        ensureDir(tree, `${prefix}/${rel}`);
        walk(abs, rel);
      } else if (entry.isSymbolicLink()) {
        addSymlink(tree, `${prefix}/${rel}`, fs.readlinkSync(abs), { mtime });
      } else if (entry.isFile()) {
        const st = fs.statSync(abs);
        addFile(tree, `${prefix}/${rel}`, { file: abs, mode: linuxModeFor(rel, st.mode), mtime });
      }
    }
  };
  walk(rootDir, '');
}

function sortedChildren(node) {
  return Array.from(node.children.values()).sort((a, b) => Buffer.compare(Buffer.from(a.name), Buffer.from(b.name)));
}

function walkTree(node, fn, rel = '') {
  fn(node, rel);
  if (node.type !== 'dir') return;
  for (const child of sortedChildren(node)) {
    walkTree(child, fn, rel ? `${rel}/${child.name}` : child.name);
  }
}

function nodeData(node) {
  if (node.data) return node.data;
  return fs.readFileSync(node.file);
}

// ---------------------------------------------------------------------------
// Metadata blocks (uncompressed + zstd-compressed variants)
// ---------------------------------------------------------------------------
function encodeMetadataUncompressed(stream) {
  const parts = [];
  const offsets = [];
  let pos = 0;
  for (let off = 0; off < stream.length || (stream.length === 0 && off === 0); off += META_SIZE) {
    const chunk = stream.subarray(off, Math.min(stream.length, off + META_SIZE));
    const header = Buffer.alloc(2);
    header.writeUInt16LE((chunk.length | UNCOMPRESSED_META_BIT) & 0xffff, 0);
    offsets.push(pos);
    parts.push(header, chunk);
    pos += 2 + chunk.length;
    if (stream.length === 0) break;
  }
  if (stream.length === 0) {
    // An empty metadata stream still needs a valid (empty) table start.
    return { buffer: Buffer.alloc(0), offsets: [0] };
  }
  return { buffer: Buffer.concat(parts), offsets };
}

function encodeMetadataZstd(stream) {
  const parts = [];
  const offsets = [];
  let pos = 0;
  for (let off = 0; off < stream.length; off += META_SIZE) {
    const chunk = stream.subarray(off, Math.min(stream.length, off + META_SIZE));
    const compressed = zstdCompress(chunk, 12);
    let payload;
    let headerValue;
    if (compressed.length < chunk.length) {
      payload = compressed;
      headerValue = compressed.length;
    } else {
      payload = chunk;
      headerValue = chunk.length | UNCOMPRESSED_META_BIT;
    }
    const header = Buffer.alloc(2);
    header.writeUInt16LE(headerValue & 0xffff, 0);
    offsets.push(pos);
    parts.push(header, payload);
    pos += 2 + payload.length;
  }
  return { buffer: Buffer.concat(parts), offsets };
}

// ---------------------------------------------------------------------------
// SquashFS v4 writer (zstd data blocks, no fragments, uncompressed metadata)
// ---------------------------------------------------------------------------
function buildSquashfs(tree, options = {}) {
  const mtime = Math.floor(options.mtime || Date.now() / 1000);
  const level = options.level || 10;

  // 1. Inode numbers in deterministic DFS order (root = 1).
  let nextInode = 1;
  walkTree(tree, (node) => {
    node.inode = nextInode++;
    if (node.mtime === 0) node.mtime = mtime;
  });
  if (nextInode > 65535) throw new Error('Too many inodes for basic SquashFS inodes');

  // 2. Data blocks for regular files. Data area starts right after the 96-byte superblock.
  const dataParts = [];
  let dataOffset = 96;
  walkTree(tree, (node) => {
    if (node.type !== 'file') return;
    node.dataStart = dataOffset;
    node.blockSizes = [];
    const buf = nodeData(node);
    if (!buf.length) return;
    for (let off = 0; off < buf.length; off += BLOCK_SIZE) {
      const raw = buf.subarray(off, Math.min(buf.length, off + BLOCK_SIZE));
      const compressed = raw.length >= 256 ? zstdCompress(raw, level) : Buffer.alloc(0);
      let payload;
      let flag;
      if (compressed.length && compressed.length < raw.length) {
        payload = compressed;
        flag = compressed.length;
      } else {
        payload = raw;
        flag = raw.length | UNCOMPRESSED_BLOCK_BIT;
      }
      node.blockSizes.push(flag >>> 0);
      dataParts.push(payload);
      dataOffset += payload.length;
    }
  });
  const dataBuffer = Buffer.concat(dataParts);

  // 3. Build inode stream with placeholder directory fields. Sizes are fixed
  //    (every record has a constant length for a given file), so the offsets
  //    computed from this stream stay valid after directory fields are patched.
  const inodeChunks = [];
  let inodePos = 0;
  const pushInode = (node) => {
    node.inodeStreamOffset = inodePos;
    const parts = [];
    const header = Buffer.alloc(16);
    header.writeUInt16LE(node.type === 'dir' ? 1 : node.type === 'file' ? 2 : 3, 0);
    header.writeUInt16LE(node.mode & 0o7777, 2);
    header.writeUInt16LE(0, 4); // uid index
    header.writeUInt16LE(0, 6); // gid index
    header.writeUInt32LE(node.mtime >>> 0, 8);
    header.writeUInt32LE(node.inode, 12);
    parts.push(header);
    if (node.type === 'dir') {
      const extra = Buffer.alloc(16);
      // start_block, nlink, file_size, offset, parent_inode — patched in step 6.
      extra.writeUInt32LE(0, 0);
      extra.writeUInt32LE(2, 4);
      extra.writeUInt16LE(0, 8);
      extra.writeUInt16LE(0, 10);
      extra.writeUInt32LE(0, 12);
      parts.push(extra);
    } else if (node.type === 'file') {
      const extra = Buffer.alloc(16);
      const size = node.data ? node.data.length : fs.statSync(node.file).size;
      extra.writeUInt32LE(node.dataStart >>> 0, 0);
      extra.writeUInt32LE(INVALID_U32, 4); // no fragments
      extra.writeUInt32LE(0, 8); // fragment offset
      extra.writeUInt32LE(size >>> 0, 12);
      parts.push(extra);
      if (node.blockSizes.length) {
        const list = Buffer.alloc(node.blockSizes.length * 4);
        node.blockSizes.forEach((value, i) => list.writeUInt32LE(value >>> 0, i * 4));
        parts.push(list);
      }
    } else {
      const target = Buffer.from(node.target, 'utf8');
      const extra = Buffer.alloc(8);
      extra.writeUInt32LE(1, 0); // nlink
      extra.writeUInt32LE(target.length, 4);
      parts.push(extra, target);
    }
    const record = Buffer.concat(parts);
    inodeChunks.push(record);
    inodePos += record.length;
    return record;
  };
  walkTree(tree, (node) => { pushInode(node); });
  const inodeStream = Buffer.concat(inodeChunks);

  // 4. Inode table = metadata blocks. Metadata is stored uncompressed, so the
  //    block layout only depends on the stream length, never on field values.
  const inodeMeta = encodeMetadataUncompressed(inodeStream);
  walkTree(tree, (node) => {
    const blockIndex = Math.floor(node.inodeStreamOffset / META_SIZE);
    node.inodeBlockOffset = inodeMeta.offsets[blockIndex];
    node.inodeOffsetInBlock = node.inodeStreamOffset % META_SIZE;
  });

  // 5. Directory data (entries reference inode block offsets computed above).
  const dirChunks = [];
  let dirPos = 0;
  const buildDirData = (node) => {
    if (node.type !== 'dir') return Buffer.alloc(0);
    const kids = sortedChildren(node);
    const chunks = [];
    // Every directory header names one inode metadata block; all entries that
    // follow it are offsets inside that block. So group by inode block while
    // walking the alphabetically sorted entries (max 256 entries per header).
    for (let i = 0; i < kids.length;) {
      const blockOffset = kids[i].inodeBlockOffset;
      let j = i + 1;
      while (j < kids.length && kids[j].inodeBlockOffset === blockOffset && j - i < 256) j++;
      const group = kids.slice(i, j);
      i = j;
      const header = Buffer.alloc(12);
      header.writeUInt32LE(group.length - 1, 0);
      header.writeUInt32LE(group[0].inodeBlockOffset >>> 0, 4);
      header.writeUInt32LE(group[0].inode, 8);
      chunks.push(header);
      for (const child of group) {
        const nameBytes = Buffer.from(child.name, 'utf8');
        if (nameBytes.length === 0 || nameBytes.length > 256) throw new Error(`Invalid SquashFS name: ${child.name}`);
        const entry = Buffer.alloc(8);
        entry.writeUInt16LE(child.inodeOffsetInBlock, 0);
        entry.writeInt16LE(child.inode - group[0].inode, 2);
        entry.writeUInt16LE(child.type === 'dir' ? 1 : child.type === 'file' ? 2 : 3, 4);
        entry.writeUInt16LE(nameBytes.length - 1, 6);
        chunks.push(entry, nameBytes);
      }
    }
    return Buffer.concat(chunks);
  };
  walkTree(tree, (node) => {
    if (node.type !== 'dir') return;
    node.dirData = buildDirData(node);
    node.dirStreamOffset = dirPos;
    dirPos += node.dirData.length;
    if (node.dirData.length) dirChunks.push(node.dirData);
  });
  const dirStream = dirChunks.length ? Buffer.concat(dirChunks) : Buffer.alloc(0);
  const dirMeta = dirStream.length ? encodeMetadataUncompressed(dirStream) : { buffer: Buffer.alloc(0), offsets: [0] };

  walkTree(tree, (node) => {
    if (node.type !== 'dir') return;
    const blockIndex = node.dirStreamOffset < dirStream.length ? Math.floor(node.dirStreamOffset / META_SIZE) : 0;
    node.dirBlockOffset = dirStream.length ? dirMeta.offsets[blockIndex] : 0;
    node.dirOffsetInBlock = dirStream.length ? node.dirStreamOffset % META_SIZE : 0;
    node.dirSizeField = node.dirData.length + 3;
    if (node.dirSizeField > 0xffff) throw new Error(`Directory too large for a basic SquashFS inode: ${node.name}`);
    node.nlink = 2 + sortedChildren(node).filter((c) => c.type === 'dir').length;
    node.parentInode = 0; // filled below
  });

  // 6. Patch directory inode fields in the inode stream (same record sizes).
  walkTree(tree, (node) => {
    if (node.type !== 'dir') return;
    const off = node.inodeStreamOffset;
    inodeStream.writeUInt32LE(node.dirBlockOffset >>> 0, off + 16); // start_block (dir table relative)
    inodeStream.writeUInt32LE(node.nlink >>> 0, off + 20);
    inodeStream.writeUInt16LE(node.dirSizeField, off + 24);
    inodeStream.writeUInt16LE(node.dirOffsetInBlock, off + 26);
    // parent_inode at off + 28 is patched in a second pass once parents are known.
  });
  const patchParent = (node, parent) => {
    if (node.type === 'dir') {
      inodeStream.writeUInt32LE((parent || node).inode >>> 0, node.inodeStreamOffset + 28);
    }
    if (node.type !== 'dir') return;
    for (const child of sortedChildren(node)) patchParent(child, node);
  };
  patchParent(tree, null);

  // Re-encode the patched inode stream (still fixed-size uncompressed blocks).
  const inodeMetaFinal = encodeMetadataUncompressed(inodeStream);

  // 7. Assemble the filesystem image.
  const inodeTableStart = 96 + dataBuffer.length;
  const dirTableStart = inodeTableStart + inodeMetaFinal.buffer.length;
  const afterDir = dirTableStart + dirMeta.buffer.length;

  // ID table: a single id (0 = root) in one metadata block + one u64 index.
  const idBlock = encodeMetadataUncompressed(Buffer.alloc(4));
  const idBlockStart = afterDir;
  const idIndex = Buffer.alloc(8);
  idIndex.writeBigUInt64LE(BigInt(idBlockStart), 0);
  const idTableStart = idBlockStart + idBlock.buffer.length;
  const bytesUsed = idTableStart + idIndex.length;

  const superblock = Buffer.alloc(96);
  superblock.write('hsqs', 0, 'ascii');
  superblock.writeUInt32LE(nextInode - 1, 4); // inodes
  superblock.writeUInt32LE(mtime >>> 0, 8);
  superblock.writeUInt32LE(BLOCK_SIZE, 12);
  superblock.writeUInt32LE(0, 16); // fragments
  superblock.writeUInt16LE(6, 20); // compression: zstd
  superblock.writeUInt16LE(BLOCK_LOG, 22);
  superblock.writeUInt16LE(0x0001 | 0x0010, 24); // uncompressed inodes | no fragments
  superblock.writeUInt16LE(1, 26); // no_ids
  superblock.writeUInt16LE(4, 28);
  superblock.writeUInt16LE(0, 30);
  const rootRef = (BigInt(tree.inodeBlockOffset) << 16n) | BigInt(tree.inodeOffsetInBlock);
  superblock.writeBigUInt64LE(rootRef, 32);
  superblock.writeBigUInt64LE(BigInt(bytesUsed), 40);
  superblock.writeBigUInt64LE(BigInt(idTableStart), 48);
  superblock.writeBigUInt64LE(INVALID_U64, 56); // xattr id table: none
  superblock.writeBigUInt64LE(BigInt(inodeTableStart), 64);
  superblock.writeBigUInt64LE(BigInt(dirTableStart), 72);
  superblock.writeBigUInt64LE(INVALID_U64, 80); // fragment table: none
  superblock.writeBigUInt64LE(INVALID_U64, 88); // export/lookup table: none

  const image = Buffer.concat([
    superblock,
    dataBuffer,
    inodeMetaFinal.buffer,
    dirMeta.buffer,
    idBlock.buffer,
    idIndex,
  ]);
  if (image.length !== bytesUsed) throw new Error(`SquashFS size mismatch: ${image.length} vs ${bytesUsed}`);
  return image;
}

// ---------------------------------------------------------------------------
// tar (ustar + GNU long names) writer
// ---------------------------------------------------------------------------
function writeOctal(buf, value, offset, length) {
  const str = Math.max(0, value).toString(8).padStart(length - 1, '0');
  buf.write(str.slice(-(length - 1)), offset, 'ascii');
  buf[offset + length - 1] = 0;
}

function tarHeader({ name, mode, size, mtime, type, linkname = '', uid = 0, gid = 0 }) {
  const header = Buffer.alloc(512, 0);
  let nameField = name;
  let prefix = '';
  const nameBytes = Buffer.byteLength(name);
  if (nameBytes > 100) {
    const slash = name.lastIndexOf('/', 155);
    if (slash <= 0) throw new Error(`tar path too long: ${name}`);
    prefix = name.slice(0, slash);
    nameField = name.slice(slash + 1);
    if (Buffer.byteLength(nameField) > 100 || Buffer.byteLength(prefix) > 155) throw new Error(`tar path too long: ${name}`);
  }
  header.write(nameField, 0, Math.min(100, Buffer.byteLength(nameField)), 'utf8');
  writeOctal(header, mode & 0o7777, 100, 8);
  writeOctal(header, uid, 108, 8);
  writeOctal(header, gid, 116, 8);
  writeOctal(header, size, 124, 12);
  writeOctal(header, Math.floor(mtime), 136, 12);
  header.fill(0x20, 148, 156);
  header.write(type, 156, 1, 'ascii');
  if (linkname) header.write(linkname, 157, Math.min(100, Buffer.byteLength(linkname)), 'utf8');
  header.write('ustar', 257, 5, 'ascii');
  header.write('00', 263, 2, 'ascii');
  header.write('root', 265, 4, 'ascii');
  header.write('root', 297, 4, 'ascii');
  writeOctal(header, 0, 329, 8);
  writeOctal(header, 0, 337, 8);
  if (prefix) header.write(prefix, 345, Buffer.byteLength(prefix), 'utf8');
  let sum = 0;
  for (let i = 0; i < 512; i++) sum += header[i];
  header.write(sum.toString(8).padStart(6, '0'), 148, 6, 'ascii');
  header[154] = 0;
  header[155] = 0x20;
  return header;
}

function pad512(buf) {
  const rem = buf.length % 512;
  return rem ? Buffer.concat([buf, Buffer.alloc(512 - rem)]) : buf;
}

function longNameEntry(pathName) {
  const data = Buffer.from(pathName + '\0', 'utf8');
  const header = tarHeader({ name: '././@LongLink', mode: 0o644, size: data.length, mtime: 0, type: 'L' });
  return Buffer.concat([header, pad512(data)]);
}

function tarEntry(name, opts) {
  // Directories get a trailing slash.
  const tarName = opts.type === '5' && !name.endsWith('/') ? name + '/' : name;
  const parts = [];
  if (Buffer.byteLength(tarName) > 100) parts.push(longNameEntry(tarName));
  parts.push(tarHeader({
    name: tarName.length > 100 ? tarName.slice(0, 100) : tarName,
    mode: opts.mode,
    size: opts.type === '0' ? opts.size : 0,
    mtime: opts.mtime,
    type: opts.type,
    linkname: opts.linkname || '',
  }));
  if (opts.type === '0' && opts.size) parts.push(pad512(opts.data));
  return parts;
}

function buildTar(tree, opts = {}) {
  const mtime = opts.mtime || Math.floor(Date.now() / 1000);
  const parts = [];
  const list = [];
  let totalSize = 0;
  let fileCount = 0;
  walkTree(tree, (node, rel) => {
    if (!rel) return;
    const p = `./${rel}`;
    if (node.type === 'dir') {
      list.push({ node, rel, p });
    } else {
      list.push({ node, rel, p });
    }
  });
  for (const { node, rel, p } of list) {
    const mt = node.mtime || mtime;
    if (node.type === 'dir') {
      parts.push(...tarEntry(p, { type: '5', mode: node.mode, mtime: mt }));
    } else if (node.type === 'symlink') {
      parts.push(...tarEntry(p, { type: '2', mode: 0o777, mtime: mt, linkname: node.target }));
    } else {
      const data = nodeData(node);
      parts.push(...tarEntry(p, { type: '0', mode: node.mode, mtime: mt, size: data.length, data }));
      totalSize += data.length;
      fileCount++;
    }
  }
  parts.push(Buffer.alloc(1024));
  return { buffer: Buffer.concat(parts), totalSize, fileCount };
}

function md5List(tree) {
  const rows = [];
  walkTree(tree, (node, rel) => {
    if (node.type !== 'file') return;
    const data = nodeData(node);
    rows.push(`${crypto.createHash('md5').update(data).digest('hex')}  ${rel}`);
  });
  return rows.join('\n') + '\n';
}

function countInstalledKb(tree) {
  let bytes = 0;
  let count = 0;
  walkTree(tree, (node) => {
    if (node.type === 'file') { bytes += nodeData(node).length; count++; }
    else if (node.type === 'dir') count++;
    else if (node.type === 'symlink') count++;
  });
  return { kb: Math.ceil(bytes / 1024), count };
}

// ---------------------------------------------------------------------------
// ar + .deb writer
// ---------------------------------------------------------------------------
function arMember(name, data) {
  const header = Buffer.alloc(60, 0x20);
  header.write(name, 0, Math.min(16, name.length), 'ascii');
  header.write(String(Math.floor(Date.now() / 1000)).padEnd(12, ' '), 16, 12, 'ascii');
  header.write('0'.padEnd(6, ' '), 28, 6, 'ascii');
  header.write('0'.padEnd(6, ' '), 34, 6, 'ascii');
  header.write('100644'.padEnd(8, ' '), 40, 8, 'ascii');
  header.write(String(data.length).padEnd(10, ' '), 48, 10, 'ascii');
  header.write('`\n', 58, 2, 'ascii');
  const pad = data.length % 2 ? Buffer.from('\n') : Buffer.alloc(0);
  return Buffer.concat([header, data, pad]);
}

function buildDeb(tree, controlFields) {
  const tar = buildTar(tree);
  const dataTarGz = zlib.gzipSync(tar.buffer, { level: 9 });

  const controlTree = createNode('', 'dir');
  addFile(controlTree, 'control', { data: Buffer.from(controlFields.control, 'utf8'), mode: 0o644 });
  addFile(controlTree, 'md5sums', { data: Buffer.from(md5List(tree), 'utf8'), mode: 0o644 });
  addFile(controlTree, 'postinst', {
    data: Buffer.from(`#!/bin/sh
set -e
if [ "$1" = "configure" ]; then
  if command -v update-desktop-database >/dev/null 2>&1; then update-desktop-database -q /usr/share/applications || true; fi
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true; fi
fi
exit 0
`, 'utf8'),
    mode: 0o755,
  });
  addFile(controlTree, 'postrm', {
    data: Buffer.from(`#!/bin/sh
set -e
if [ "$1" = "remove" ] || [ "$1" = "purge" ]; then
  if command -v update-desktop-database >/dev/null 2>&1; then update-desktop-database -q /usr/share/applications || true; fi
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true; fi
fi
exit 0
`, 'utf8'),
    mode: 0o755,
  });
  const controlTar = buildTar(controlTree).buffer;
  const controlTarGz = zlib.gzipSync(controlTar, { level: 9 });
  const deb = Buffer.concat([
    Buffer.from('!<arch>\n', 'ascii'),
    arMember('debian-binary', Buffer.from('2.0\n', 'ascii')),
    arMember('control.tar.gz', controlTarGz),
    arMember('data.tar.gz', dataTarGz),
  ]);
  return { deb, dataTarGz, controlTarGz, tar };
}

// ---------------------------------------------------------------------------
// Desktop entries and scripts
// ---------------------------------------------------------------------------
function debDesktopEntry() {
  return `[Desktop Entry]
Categories=Game;
Comment=Thunderstore + mod.io mod manager
Exec=mod-terminal %U
StartupWMClass=mod-terminal
Icon=mod-terminal
Name=${PRODUCT}
Terminal=false
Type=Application
`;
}

function appImageDesktopEntry() {
  return `[Desktop Entry]
Categories=Game;
Comment=Thunderstore + mod.io mod manager
Exec=AppRun --no-sandbox %U
StartupWMClass=mod-terminal
Icon=mod-terminal
Name=${PRODUCT}
Terminal=false
Type=Application
X-AppImage-Version=${VERSION}
`;
}

function appRunScript() {
  return `#!/usr/bin/env bash
set -e
HERE="$(dirname "$(readlink -f "$0")")"
export APPDIR="$HERE"
export PATH="$APPDIR:$APPDIR/usr/bin\${PATH:+:$PATH}"
export LD_LIBRARY_PATH="$APPDIR/usr/lib\${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
export XDG_DATA_DIRS="$APPDIR/usr/share\${XDG_DATA_DIRS:+:$XDG_DATA_DIRS}:/usr/share"
exec "$APPDIR/${EXECUTABLE}" "$@"
`;
}

function copyrightText() {
  return `Format: https://www.debian.org/doc/packaging-manuals/copyright-format/1.0/
Upstream-Name: MOD TERMINAL
Source: https://github.com/Pumsam/Mod-Terminal

Files: *
Copyright: ${new Date().getFullYear()} Pumsam
License: MIT

Files: usr/lib/mod-terminal/*
Copyright: Electron contributors, Pumsam
License: MIT and BSD-3-Clause and Apache-2.0
 Bundled Electron runtime and Chromium: see LICENSE.electron.txt and
 LICENSES.chromium.html in /usr/lib/mod-terminal/.
`;
}

// ---------------------------------------------------------------------------
// Package builders
// ---------------------------------------------------------------------------
function buildDebPackage(unpackedDir, outFile, mtime) {
  const tree = createNode('', 'dir');
  const appPrefix = `usr/lib/${EXECUTABLE}`;
  addTreeFromDir(tree, unpackedDir, appPrefix, mtime);
  addFile(tree, `usr/bin/${EXECUTABLE}`, {
    data: Buffer.from(`#!/bin/sh\nexec /${appPrefix}/${EXECUTABLE} "$@"\n`, 'utf8'),
    mode: 0o755,
    mtime,
  });
  addFile(tree, 'usr/share/applications/mod-terminal.desktop', { data: Buffer.from(debDesktopEntry(), 'utf8'), mode: 0o644, mtime });
  addFile(tree, 'usr/share/icons/hicolor/256x256/apps/mod-terminal.png', { file: ICON, mode: 0o644, mtime });
  addFile(tree, 'usr/share/doc/mod-terminal/copyright', { data: Buffer.from(copyrightText(), 'utf8'), mode: 0o644, mtime });

  const { kb } = countInstalledKb(tree);
  const control = `Package: mod-terminal
Version: ${VERSION}
Section: games
Priority: optional
Architecture: amd64
Maintainer: Pumsam <pumsam@users.noreply.github.com>
Installed-Size: ${kb}
Homepage: https://github.com/Pumsam/Mod-Terminal
Depends: libgtk-3-0 | libgtk-3-0t64, libnotify4, libnss3, libxss1, libxtst6, xdg-utils, libatspi2.0-0 | libatspi2.0-0t64, libuuid1, libsecret-1-0, libgbm1, libasound2 | libasound2t64, libcups2 | libcups2t64, libx11-xcb1, libxcb-dri3-0, libdrm2, libxcomposite1, libxdamage1, libxfixes3, libxrandr2, libatk1.0-0 | libatk1.0-0t64, libatk-bridge2.0-0 | libatk-bridge2.0-0t64, libpango-1.0-0, libcairo2, libexpat1, libdbus-1-3, libxkbcommon0
Recommends: libvulkan1
Description: MOD TERMINAL - Thunderstore + mod.io mod manager
 A fast, beautiful mod manager for BONELAB and other games with Thunderstore
 and mod.io catalogs, one-click installs, profiles and a signed self-updater.
 .
 This package contains the full Electron application.
`;
  const { deb } = buildDeb(tree, { control });
  fs.writeFileSync(outFile, deb);
  return { outFile, size: deb.length };
}

function buildAppImagePackage(unpackedDir, runtimeFile, outFile, mtime) {
  const runtime = fs.readFileSync(runtimeFile);
  if (runtime.length < 64 || runtime.readUInt32BE(0) !== 0x7f454c46) throw new Error('AppImage runtime is not an ELF binary');
  if (runtime.subarray(8, 11).toString('ascii') !== 'AI\x02') throw new Error('AppImage runtime is not a type-2 runtime (missing AI\\x02 magic)');

  const tree = createNode('', 'dir');
  addTreeFromDir(tree, unpackedDir, '', mtime);
  addFile(tree, 'AppRun', { data: Buffer.from(appRunScript(), 'utf8'), mode: 0o755, mtime });
  addFile(tree, 'mod-terminal.desktop', { data: Buffer.from(appImageDesktopEntry(), 'utf8'), mode: 0o644, mtime });
  addFile(tree, 'mod-terminal.png', { file: ICON, mode: 0o644, mtime });
  addFile(tree, '.DirIcon', { file: ICON, mode: 0o644, mtime });
  addFile(tree, 'usr/share/applications/mod-terminal.desktop', { data: Buffer.from(appImageDesktopEntry(), 'utf8'), mode: 0o644, mtime });
  addFile(tree, 'usr/share/icons/hicolor/256x256/apps/mod-terminal.png', { file: ICON, mode: 0o644, mtime });

  log('building SquashFS (zstd)...');
  const squashfs = buildSquashfs(tree, { mtime });
  const image = Buffer.concat([runtime, squashfs]);
  fs.writeFileSync(outFile, image);
  return { outFile, size: image.length, squashfsSize: squashfs.length, runtimeSize: runtime.length };
}

function main() {
  const args = process.argv.slice(2);
  const flag = (name) => args.includes(name);
  const value = (name, fallback = '') => {
    const i = args.indexOf(name);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  const unpacked = path.resolve(value('--unpacked', UNPACKED));
  const runtimeFile = path.resolve(value('--runtime', process.env.APPIMAGE_RUNTIME || path.join(RELEASE, 'appimage-runtime-x86_64')));
  const outDir = path.resolve(value('--out', RELEASE));
  const debOut = path.join(outDir, `MOD-Terminal-${VERSION}-Linux.deb`);
  const appImageOut = path.join(outDir, `MOD-Terminal-${VERSION}-Linux.AppImage`);
  const mtime = Math.floor(Date.now() / 1000);

  if (!fs.existsSync(unpacked)) die(`Missing ${unpacked}. Build it first: npx electron-builder --linux dir --x64 --publish never`);
  if (!fs.existsSync(path.join(unpacked, EXECUTABLE))) die(`Missing ${EXECUTABLE} binary in ${unpacked}`);
  if (!fs.existsSync(path.join(unpacked, 'resources', 'app.asar'))) die(`Missing resources/app.asar in ${unpacked}`);
  if (!fs.existsSync(ICON)) die(`Missing icon ${ICON}`);
  fs.mkdirSync(outDir, { recursive: true });

  if (!flag('--appimage-only')) {
    log('building .deb...');
    const r = buildDebPackage(unpacked, debOut, mtime);
    log(`wrote ${path.relative(ROOT, r.outFile)} (${(r.size / 1024 / 1024).toFixed(1)} MB)`);
  }
  if (!flag('--deb-only')) {
    if (!fs.existsSync(runtimeFile)) die(`Missing AppImage runtime ${runtimeFile}. Pass --runtime <file> or set APPIMAGE_RUNTIME.`);
    log('building AppImage...');
    const r = buildAppImagePackage(unpacked, runtimeFile, appImageOut, mtime);
    log(`wrote ${path.relative(ROOT, r.outFile)} (${(r.size / 1024 / 1024).toFixed(1)} MB: runtime ${r.runtimeSize} + squashfs ${(r.squashfsSize / 1024 / 1024).toFixed(1)} MB)`);
  }
  log('done.');
}

if (require.main === module) main();

module.exports = { buildSquashfs, buildTar, buildDeb, buildDebPackage, buildAppImagePackage, encodeMetadataZstd, encodeMetadataUncompressed };
