'use strict';

const fs = require('fs');
const path = require('path');
const { Transform, Readable } = require('stream');
const { pipeline } = require('stream/promises');

const UA = 'BONELAB-MOD-TERMINAL/1.0 (+desktop)';

function canceledError() {
  const err = new Error('DOWNLOAD_CANCELED');
  err.code = 'DOWNLOAD_CANCELED';
  err.canceled = true;
  return err;
}

// Transient statuses that are worth retrying. 429 (rate limited) is the most
// common one: mod.io returns it during bursty catalog refreshes.
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Honour a Retry-After header (seconds or HTTP date) but never wait absurdly
// long; clamp to a sane ceiling so the UI does not appear frozen.
function retryAfterMs(res) {
  const raw = res.headers && res.headers.get && res.headers.get('retry-after');
  if (!raw) return null;
  const asNum = Number(raw);
  if (Number.isFinite(asNum) && asNum >= 0) return Math.min(asNum * 1000, 15000);
  const asDate = Date.parse(raw);
  if (Number.isFinite(asDate)) return Math.min(Math.max(0, asDate - Date.now()), 15000);
  return 0;
}

function isTrustedModioHost(host) {
  const h = String(host || '').toLowerCase();
  return h === 'api.mod.io' || h === 'mod.io' || h === 'www.mod.io'
    || h === 'modapi.io' || h.endsWith('.mod.io') || h.endsWith('.modapi.io');
}

function authHeadersForRedirect(headers, nextUrl) {
  const out = Object.assign({}, headers);
  if (!isTrustedModioHost(new URL(String(nextUrl)).hostname)) {
    for (const key of Object.keys(out)) {
      if (/^(authorization|x-api-key|api-key|cookie)$/i.test(key)) delete out[key];
    }
  }
  return out;
}

// Keys must not survive a redirect to an untrusted origin, even when they were
// sent in the query string as a compatibility fallback.
function stripSecretsFromUrl(urlString) {
  const next = new URL(String(urlString));
  for (const key of ['api_key', 'access_token', 'refresh_token', 'token']) next.searchParams.delete(key);
  return next.toString();
}

async function fetchJsonOnce(url, options) {
  const method = String(options.method || 'GET').toUpperCase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout || 30000);
  try {
    let currentUrl = String(url);
    let origin = new URL(currentUrl).origin;
    let activeHeaders = Object.assign({ 'User-Agent': UA, Accept: 'application/json' }, options.headers || {});
    let res = null;
    for (let hop = 0; hop <= 5; hop++) {
      res = await fetch(currentUrl, {
        method,
        headers: activeHeaders,
        body: options.body,
        signal: controller.signal,
        redirect: 'manual',
      });
      const location = res.headers.get('location');
      if (res.status < 300 || res.status >= 400 || !location) break;
      if (hop === 5) throw new Error('Too many redirects');
      const next = new URL(location, currentUrl);
      if (next.origin !== origin) {
        const trusted = isTrustedModioHost(next.hostname);
        activeHeaders = authHeadersForRedirect(activeHeaders, next.toString());
        if (!trusted) next.href = stripSecretsFromUrl(next.toString());
        origin = next.origin;
      }
      currentUrl = next.toString();
    }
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
      err.retryAfterMs = retryAfterMs(res);
      throw err;
    }
    if (!text.trim()) return null;
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson(url, options = {}) {
  // Retries are only safe for idempotent requests; POSTs (login, subscribe)
  // are never retried automatically to avoid duplicate side effects.
  const method = String(options.method || 'GET').toUpperCase();
  const retryable = method === 'GET' || method === 'HEAD';
  const maxRetries = retryable ? Math.max(0, Number(options.retries ?? 2)) : 0;
  let attempt = 0;
  for (;;) {
    try {
      return await fetchJsonOnce(url, options);
    } catch (err) {
      const status = err && err.status;
      const canRetry = retryable
        && attempt < maxRetries
        && (RETRYABLE_STATUS.has(status) || !status);
      if (!canRetry) throw err;
      const backoff = err.retryAfterMs
        ?? (Math.min(4000, 400 * 2 ** attempt) + Math.floor(Math.random() * 250));
      await sleep(backoff);
      attempt += 1;
    }
  }
}

async function downloadFileOnce(url, dest, onProgress, headers = {}, options = {}) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const controller = new AbortController();
  const externalSignal = options.signal || null;
  const timeoutMs = Number(options.timeout || options.timeoutMs || 0);
  const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const maxBytes = Number(options.maxBytes || 0);
  const allowedHosts = Array.isArray(options.allowedHosts) ? options.allowedHosts : [];
  const removePartial = async () => { try { await fs.promises.unlink(dest); } catch (_) { /* ignore */ } };
  const onExternalAbort = () => controller.abort();

  const hostAllowed = (value) => {
    if (!allowedHosts.length) return true;
    try {
      const host = new URL(String(value)).hostname.toLowerCase();
      return allowedHosts.some((rule) => {
        const expected = String(rule).toLowerCase();
        return expected.startsWith('.') ? host.endsWith(expected) || host === expected.slice(1) : host === expected;
      });
    } catch (_) { return false; }
  };
  let out = null;

  if (externalSignal) {
    if (externalSignal.aborted) {
      if (timer) clearTimeout(timer);
      await removePartial();
      throw canceledError();
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    let currentUrl = String(url);
    if (!hostAllowed(currentUrl)) throw new Error('DOWNLOAD_HOST_UNTRUSTED');
    let origin = new URL(currentUrl).origin;
    let activeHeaders = Object.assign({ 'User-Agent': UA }, headers);
    let res = null;
    for (let hop = 0; hop <= 5; hop++) {
      res = await fetch(currentUrl, { headers: activeHeaders, redirect: 'manual', signal: controller.signal });
      const location = res.headers.get('location');
      if (res.status < 300 || res.status >= 400 || !location) break;
      if (hop === 5) throw new Error('Too many redirects');
      const next = new URL(location, currentUrl);
      const nextUrl = next.toString();
      if (!hostAllowed(nextUrl)) throw new Error('DOWNLOAD_HOST_UNTRUSTED');
      if (next.origin !== origin) {
        // Never forward API keys or tokens to a different origin.
        activeHeaders = { 'User-Agent': UA };
        origin = next.origin;
      }
      currentUrl = nextUrl;
    }
    if (!res || !res.ok) {
      const err = new Error(`Download failed: HTTP ${res ? res.status : 0}`);
      err.status = res ? res.status : 0;
      err.retryable = RETRYABLE_STATUS.has(err.status);
      err.retryAfterMs = retryAfterMs(res);
      throw err;
    }
    if (!res.body) throw new Error('Download failed: empty response');

    const total = Number(res.headers.get('content-length') || 0);
    if (maxBytes > 0 && total > maxBytes) throw new Error('Download is too large');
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

    out = fs.createWriteStream(dest);
    await pipeline(Readable.fromWeb(res.body), meter, out);
    return { bytes: received, total, finalUrl: currentUrl };
  } catch (err) {
    if (out) { out.destroy(); await removePartial(); }
    if (externalSignal && externalSignal.aborted) throw canceledError();
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
  }
}

async function downloadFile(url, dest, onProgress, headers = {}, options = {}) {
  const externalSignal = options.signal || null;
  const maxRetries = Math.max(0, Number(options.retries ?? 2));
  let attempt = 0;
  for (;;) {
    try {
      return await downloadFileOnce(url, dest, onProgress, headers, options);
    } catch (err) {
      if (!err || !err.retryable) throw err;
      if (externalSignal && externalSignal.aborted) throw canceledError();
      if (attempt >= maxRetries) throw err;
      const backoff = err.retryAfterMs
        ?? (Math.min(8000, 600 * 2 ** attempt) + Math.floor(Math.random() * 250));
      await sleep(backoff);
      if (externalSignal && externalSignal.aborted) throw canceledError();
      attempt += 1;
    }
  }
}

function cachePath(name) {
  const dir = path.join(require('electron').app.getPath('userData'), 'cache');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, name + '.json');
}

async function cachedJson(name, ttlMs, producer) {
  const file = cachePath(name);
  let stale = null;
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (raw && raw.data) {
      stale = { data: raw.data, at: raw._at };
      if (Date.now() - raw._at < ttlMs) return { data: raw.data, fresh: true, at: raw._at };
    }
  } catch (_) { /* stale or missing */ }
  let data;
  try {
    data = await producer();
  } catch (err) {
    // Network failure or rate limit (e.g. mod.io 429): serving the last good
    // snapshot is far better than showing an empty catalog. Mark it stale.
    if (stale) return { data: stale.data, fresh: false, at: stale.at, stale: true };
    throw err;
  }
  try { fs.writeFileSync(file, JSON.stringify({ _at: Date.now(), data })); } catch (_) { /* read-only fs */ }
  return { data, fresh: false, at: Date.now() };
}

function readCache(name) {
  try {
    const raw = JSON.parse(fs.readFileSync(cachePath(name), 'utf8'));
    return raw && raw.data ? { data: raw.data, at: raw._at } : null;
  } catch (_) { return null; }
}

function writeCache(name, data) {
  try {
    const raw = JSON.stringify({ _at: Date.now(), data });
    const file = cachePath(name);
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, raw);
    fs.renameSync(tmp, file);
    return true;
  } catch (_) { return false; }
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

// mod.io accepts an API key either in X-API-KEY or as ?api_key=. Some setups
// (proxies, per-game modapi.io domains, older keys) only honour the query form.
// Try the safe header first and fall back only when mod.io explicitly says the
// key is missing/malformed. Never log or persist the key.
// Hosts that rejected X-API-KEY with error_ref 11000 ("missing api_key").
// mod.io currently only honours ?api_key= on api.mod.io, so remember it for the
// rest of the session and skip the guaranteed 401 on every following page.
const modioQueryKeyHosts = new Set();

async function fetchModioJson(url, options = {}, apiKey = '') {
  const key = String(apiKey || '').trim();
  // Go through the exported reference so callers/tests can stub the transport.
  if (!key) return module.exports.fetchJson(url, options);
  let target = String(url);
  let host = '';
  try { host = new URL(target).hostname.toLowerCase(); } catch (_) { host = ''; }
  const preferQueryForm = host && modioQueryKeyHosts.has(host);
  let fallbackUrl = target;
  let fallbackHeaders = Object.assign({}, options.headers || {});
  try {
    if (preferQueryForm) {
      const u = new URL(target);
      u.searchParams.set('api_key', key);
      fallbackUrl = u.toString();
      delete fallbackHeaders['X-API-KEY'];
      delete fallbackHeaders['api-key'];
      return await module.exports.fetchJson(fallbackUrl, Object.assign({}, options, { headers: fallbackHeaders }));
    }
    const headers = Object.assign({}, options.headers || {}, { 'X-API-KEY': key });
    return await module.exports.fetchJson(target, Object.assign({}, options, { headers }));
  } catch (err) {
    const message = String((err && err.message) || '');
    const ref = Number(err && (err.errorRef || (err.response && err.response.error && err.response.error.error_ref)) || 0);
    if (Number(err && err.status) !== 401 || !(ref === 11000 || /api_key/i.test(message))) throw err;
    if (host) modioQueryKeyHosts.add(host);
    const u = new URL(target);
    u.searchParams.set('api_key', key);
    fallbackHeaders = Object.assign({}, options.headers || {});
    delete fallbackHeaders['X-API-KEY'];
    delete fallbackHeaders['api-key'];
    return module.exports.fetchJson(u.toString(), Object.assign({}, options, { headers: fallbackHeaders }));
  }
}

module.exports = { fetchJson, fetchModioJson, downloadFile, cachedJson, readCache, writeCache, readBundled, clearCache, UA };
