'use strict';

const fs = require('fs');
const path = require('path');
const { Transform, Readable } = require('stream');
const { pipeline } = require('stream/promises');

const UA = 'BONELAB-MOD-TERMINAL/1.0 (+desktop)';

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout || 30000);
  try {
    const method = String(options.method || 'GET').toUpperCase();
    const res = await fetch(url, {
      method,
      headers: Object.assign({ 'User-Agent': UA, Accept: 'application/json' }, options.headers || {}),
      body: options.body,
      signal: controller.signal,
      redirect: 'follow',
    });
    const text = await res.text();
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      let details = null;
      try {
        details = JSON.parse(text);
        if (details.error && details.error.message) msg += ` — ${details.error.message}`;
      } catch (_) { /* not json */ }
      const err = new Error(msg);
      err.status = res.status;
      err.errorRef = details && details.error && details.error.error_ref;
      err.response = details;
      throw err;
    }
    if (!text.trim()) return null;
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

async function downloadFile(url, dest, onProgress, headers = {}, options = {}) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const controller = new AbortController();
  const timeoutMs = Number(options.timeout || options.timeoutMs || 0);
  const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const maxBytes = Number(options.maxBytes || 0);
  let res;
  try {
    res = await fetch(url, {
      headers: Object.assign({ 'User-Agent': UA }, headers),
      redirect: 'follow',
      signal: controller.signal,
    });
  } catch (err) {
    if (timer) clearTimeout(timer);
    throw err;
  }
  if (!res.ok) {
    if (timer) clearTimeout(timer);
    throw new Error(`Download failed: HTTP ${res.status}`);
  }
  if (!res.body) {
    if (timer) clearTimeout(timer);
    throw new Error('Download failed: empty response');
  }

  const total = Number(res.headers.get('content-length') || 0);
  if (maxBytes > 0 && total > maxBytes) {
    if (timer) clearTimeout(timer);
    throw new Error('Download is too large');
  }
  let received = 0;
  let lastTick = 0;
  const meter = new Transform({
    transform(chunk, _enc, cb) {
      received += chunk.length;
      const now = Date.now();
      if (maxBytes > 0 && received > maxBytes) {
        cb(new Error('Download is too large'));
        return;
      }
      if (onProgress && (now - lastTick > 80 || received === total)) {
        lastTick = now;
        onProgress(total ? Math.min(100, Math.round((received / total) * 100)) : -1, received, total);
      }
      cb(null, chunk);
    },
  });

  const out = fs.createWriteStream(dest);
  try {
    await pipeline(Readable.fromWeb(res.body), meter, out);
  } catch (err) {
    out.destroy();
    try { fs.unlinkSync(dest); } catch (_) { /* ignore */ }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
  return { bytes: received, total, finalUrl: res.url || url };
}

function cachePath(name) {
  const dir = path.join(require('electron').app.getPath('userData'), 'cache');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, name + '.json');
}

async function cachedJson(name, ttlMs, producer) {
  const file = cachePath(name);
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Date.now() - raw._at < ttlMs && raw.data) return { data: raw.data, fresh: true, at: raw._at };
  } catch (_) { /* stale or missing */ }
  const data = await producer();
  fs.writeFileSync(file, JSON.stringify({ _at: Date.now(), data }));
  return { data, fresh: false, at: Date.now() };
}

function readCache(name) {
  try {
    const raw = JSON.parse(fs.readFileSync(cachePath(name), 'utf8'));
    return raw && raw.data ? { data: raw.data, at: raw._at } : null;
  } catch (_) { return null; }
}

function readBundled(dir, name) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, name + '.json'), 'utf8'));
    return raw && raw.data ? { data: raw.data, at: raw._at } : null;
  } catch (_) { return null; }
}

function clearCache(name) {
  try { fs.unlinkSync(cachePath(name)); } catch (_) { /* ignore */ }
}

module.exports = { fetchJson, downloadFile, cachedJson, readCache, readBundled, clearCache, UA };
