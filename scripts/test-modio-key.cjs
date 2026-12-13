'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const net = require('../electron/net.cjs');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
assert.strictEqual(typeof net.fetchModioJson, 'function', 'mod.io fetch helper is exported');
const source = read('electron/net.cjs');
assert.ok(source.includes("'X-API-KEY': key"), 'header auth is attempted first');
assert.ok(source.includes("searchParams.set('api_key', key)"), 'query fallback exists for mod.io');
assert.ok(source.includes('stripSecretsFromUrl'), 'secrets are stripped on untrusted redirects');
assert.ok(read('electron/modio.cjs').includes('net.fetchModioJson('), 'modio client uses the fallback helper');
assert.ok(read('electron/catalog.cjs').includes('net.fetchModioJson('), 'catalog uses the fallback helper');
const main = read('electron/main.cjs');
assert.ok(main.includes("m.key = `${gameId}::${m.key}`"), 'catalog keys are normalized in place');
assert.ok(!main.includes('{ ...m, key: `${gameId}::${m.key}`'), 'no full heap copy of the catalog');

function response(status, body, location = null) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: (key) => (key === 'location' ? location : null) },
    text: async () => JSON.stringify(body),
  };
}

(async () => {
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push({ url, headers: Object.assign({}, options.headers) });
    return calls.length === 1
      ? response(401, { error: { message: 'We cannot complete your request due to a malformed/missing api_key' } })
      : response(200, { data: { ok: true } });
  };
  const result = await net.fetchModioJson('https://g-3809.modapi.io/v1/games/3809/mods?_limit=1', { timeout: 1000 }, 'TEST-KEY');
  assert.deepStrictEqual(result, { data: { ok: true } });
  assert.strictEqual(calls[0].headers['X-API-KEY'], 'TEST-KEY');
  assert.strictEqual(new URL(calls[1].url).searchParams.get('api_key'), 'TEST-KEY');
  assert.ok(!('X-API-KEY' in calls[1].headers), 'header is removed on query fallback');

  const redirected = [];
  global.fetch = async (url, options) => {
    redirected.push({ url, headers: Object.assign({}, options.headers) });
    return redirected.length === 1
      ? response(302, {}, 'https://untrusted.example/collect?api_key=TEST-KEY')
      : response(200, { data: { ok: true } });
  };
  await net.fetchModioJson('https://g-3809.modapi.io/v1/games/3809/mods?api_key=TEST-KEY', { timeout: 1000 }, '');
  assert.ok(!new URL(redirected[1].url).searchParams.has('api_key'), 'api_key is stripped on untrusted redirect');
  assert.ok(!('X-API-KEY' in redirected[1].headers), 'auth headers are stripped on untrusted redirect');

  console.log('PASS  mod.io key header/query fallback + redirect scrubbing');
})().catch((e) => { console.error(e); process.exit(1); });
