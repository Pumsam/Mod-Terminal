'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const net = require('../electron/net.cjs');
const modio = require('../electron/modio.cjs');

async function run() {
  const originalFetchJson = net.fetchJson;
  const calls = [];
  try {
    net.fetchJson = async (url, options = {}) => {
      calls.push({ url, options });
      return { id: 123 };
    };

    await modio.setSubscribed('api-key', 'oauth-token', '3809', '123', true);
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].options.method, 'POST');
    assert.strictEqual(calls[0].options.headers.Authorization, 'Bearer oauth-token');
    assert.strictEqual(calls[0].options.headers['Content-Type'], 'application/x-www-form-urlencoded');
    assert.strictEqual(calls[0].options.body, '');
    const subscribeUrl = new URL(calls[0].url);
    assert.strictEqual(subscribeUrl.origin, 'https://api.mod.io');
    assert.strictEqual(subscribeUrl.pathname, '/v1/games/3809/mods/123/subscribe');
    assert.strictEqual(calls[0].options.headers['X-API-KEY'], 'api-key');
    assert.strictEqual(subscribeUrl.searchParams.get('api_key'), null, 'api key never in URL');

    calls.length = 0;
    await modio.setSubscribed('api-key', 'oauth-token', '3809', '123', false);
    assert.strictEqual(calls[0].options.method, 'DELETE');
    assert.strictEqual(new URL(calls[0].url).pathname, '/v1/games/3809/mods/123/subscribe');

    // Per-game domain is only a fallback for games that api.mod.io refuses (e.g. 6657).
    calls.length = 0;
    net.fetchJson = async (url, options = {}) => {
      calls.push({ url, options });
      if (new URL(url).origin === 'https://api.mod.io') {
        const error = new Error('HTTP 404 — Game not found');
        error.status = 404;
        error.errorRef = 14000;
        throw error;
      }
      return { data: [] };
    };
    await modio.listSubscriptions('api-key', 'oauth-token', '6657');
    assert.strictEqual(new URL(calls[0].url).origin, 'https://api.mod.io');
    assert.strictEqual(new URL(calls[1].url).origin, 'https://g-6657.modapi.io');
    assert.strictEqual(new URL(calls[1].url).pathname, '/v1/me/subscribed');
    // Global endpoints stay on the shared host.
    calls.length = 0;
    net.fetchJson = async (url, options = {}) => { calls.push({ url, options }); return { data: { id: 1 } }; };
    await modio.getMe('api-key', 'oauth-token');
    assert.strictEqual(new URL(calls[0].url).origin, 'https://api.mod.io');

    // mod.io may report an already-subscribed race; installation should not
    // turn that into a user-facing failure.
    net.fetchJson = async () => {
      const error = new Error('HTTP 400 — Already Subscribed');
      error.status = 400;
      error.errorRef = 15004;
      throw error;
    };
    await modio.setSubscribed('api-key', 'oauth-token', '3809', '123', true);

    net.fetchJson = async () => {
      const error = new Error('HTTP 400 — not currently subscribed');
      error.status = 400;
      error.errorRef = 15005;
      throw error;
    };
    await modio.setSubscribed('api-key', 'oauth-token', '3809', '123', false);

    net.fetchJson = async () => {
      const error = new Error('mod.io unavailable');
      error.status = 503;
      error.errorRef = 10000;
      throw error;
    };
    await assert.rejects(() => modio.setSubscribed('api-key', 'oauth-token', '3809', '123', true), /mod\.io unavailable/);
  } finally {
    net.fetchJson = originalFetchJson;
  }

  const catalog = fs.readFileSync(path.join(__dirname, '..', 'electron', 'catalog.cjs'), 'utf8');
  const modioSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'modio.cjs'), 'utf8');
  assert.ok(!catalog.includes("url.searchParams.set('api_key'"), 'catalog never puts API key in URL');
  assert.ok(catalog.includes("'X-API-KEY': key"), 'catalog sends API key in header');
  assert.ok(!modioSource.includes("url.searchParams.set('api_key'"), 'modio client never puts API key in URL');

  console.log('PASS  mod.io subscribe payload');
  console.log('PASS  mod.io unsubscribe payload');
  console.log('PASS  mod.io already-subscribed / not-subscribed races');
}

run().catch((e) => { console.error(e); process.exit(1); });
