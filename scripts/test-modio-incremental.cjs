'use strict';

const assert = require('assert');
const net = require('../electron/net.cjs');
const catalog = require('../electron/catalog.cjs');

function rawMod(id, name, addedSec, updatedSec) {
  return {
    id, name, name_id: name.toLowerCase().replace(/\s+/g, '_'), summary: 'summary ' + name,
    date_added: addedSec, date_updated: updatedSec,
    submitted_by: { username: 'tester' }, stats: { downloads_total: 1 },
    logo: { thumb_320x180: 'https://example.invalid/icon.png' },
    modfile: { version: '1.0', filesize: 1000 },
  };
}

(async () => {
  const originalFetchJson = net.fetchJson;
  const originalRead = net.readCache;
  const originalWrite = net.writeCache;
  const calls = [];
  const store = new Map();
  const now = Math.floor(Date.now() / 1000);
  const base = [
    catalog.mapModio(rawMod(1, 'Old One', now - 100000, now - 50000), 'bonelab'),
    catalog.mapModio(rawMod(2, 'Old Two', now - 90000, now - 40000), 'bonelab'),
  ];
  const newest = [];
  for (let i = 0; i < 100; i++) newest.push(rawMod(1000 + i, 'New ' + i, now - i * 60, now - i * 60));
  const older = [rawMod(500, 'Ancient', now - 500000, now - 500000)];
  const updated = [rawMod(2, 'Old Two Updated', now - 90000, now - 10), rawMod(2000, 'Fresh Update', now - 5000, now - 5)];

  try {
    net.readCache = () => null;
    net.writeCache = (name, data) => { store.set(name, data); return true; };
    net.fetchJson = async (url, options = {}) => {
      const u = new URL(url);
      const headers = options.headers || {};
      calls.push({ url: u.toString(), host: u.hostname, hasHeader: !!headers['X-API-KEY'], hasQuery: u.searchParams.has('api_key') });
      // mod.io today rejects X-API-KEY with error_ref 11000 and only accepts ?api_key=.
      if (headers['X-API-KEY']) {
        const err = new Error('HTTP 401 — missing api_key');
        err.status = 401; err.errorRef = 11000;
        throw err;
      }
      const sort = u.searchParams.get('_sort');
      const offset = Number(u.searchParams.get('_offset') || 0);
      if (sort === '-date_added') return { data: offset === 0 ? newest : older };
      if (sort === '-date_updated') return { data: offset === 0 ? updated : [] };
      return { data: [] };
    };

    const game = { id: 'bonelab', modioGameId: '3809', name: 'BONELAB' };
    const out = await catalog.getModio(game, 'KEY-123', true, null, '', base);
    const ids = new Set(out.items.map((m) => String(m.id)));
    assert.ok(out.items.length > base.length, 'new mods were merged into the snapshot');
    assert.ok(ids.has('1000') && ids.has('1099'), 'newest mods from date_added are present');
    assert.ok(ids.has('1'), 'existing seeded mods are kept');
    assert.ok(ids.has('2000'), 'recently updated mods are merged');
    assert.strictEqual(out.items.find((m) => m.id === '2').name, 'Old Two Updated', 'updated metadata wins');
    assert.strictEqual(out.items.find((m) => m.id === '2').key, 'bonelab::mio:2', 'keys stay normalized');
    assert.ok(out.items.some((m) => m.id === '1000'), 'the newest mod is the first one');
    assert.strictEqual(out.items[0].id, '1000', 'catalogue is sorted newest-first');

    // Bounded, polite sync: page 1 of -date_added already reaches known mods -> stop.
    // 1 failed header call + 2 new pages + up to 4 updated pages.
    assert.ok(calls.length <= 8, 'incremental sync uses a handful of requests, got ' + calls.length);
    assert.ok(calls.every((c) => c.host === 'api.mod.io'), 'all catalogue requests use api.mod.io');
    const headerCalls = calls.filter((c) => c.hasHeader);
    assert.strictEqual(headerCalls.length, 1, 'header auth is attempted once, then the host remembers query auth');
    assert.ok(calls.slice(1).every((c) => c.hasQuery && !c.hasHeader), 'later requests use ?api_key= without X-API-KEY');

    const cached = store.get(catalog.modioCacheName(game, 'KEY-123'));
    assert.ok(Array.isArray(cached) && cached.length === out.items.length, 'merged snapshot is persisted');

    // Fresh cache short-circuits the network.
    net.readCache = () => ({ data: cached, at: Date.now() });
    const before = calls.length;
    const again = await catalog.getModio(game, 'KEY-123', false, null, '', base);
    assert.strictEqual(again.fresh, true, 'fresh cache is reused');
    assert.strictEqual(calls.length, before, 'no network requests while the cache is fresh');

    // Fallback to g-<id>.modapi.io only when api.mod.io refuses the game.
    net.readCache = () => null;
    const fallbackCalls = [];
    net.fetchJson = async (url, options = {}) => {
      const u = new URL(url);
      fallbackCalls.push(u.hostname);
      if (u.hostname === 'api.mod.io') { const e = new Error('HTTP 404 — game not found'); e.status = 404; e.errorRef = 14000; throw e; }
      return { data: [rawMod(7, 'Per Game', now - 30, now - 30)] };
    };
    const alt = await catalog.getModio({ id: 'mio-6657', modioGameId: '6657' }, 'KEY', true, null, '', []);
    assert.ok(alt.items.some((m) => m.id === '7'), 'per-game fallback host works');
    assert.ok(fallbackCalls.includes('api.mod.io') && fallbackCalls.includes('g-6657.modapi.io'), 'api first, per-game fallback second');

    console.log('PASS  mod.io incremental sync: newest+updated merge, query-key memory, bounded requests, per-game fallback');
  } finally {
    net.fetchJson = originalFetchJson;
    net.readCache = originalRead;
    net.writeCache = originalWrite;
  }
})().catch((e) => { console.error(e); process.exit(1); });
