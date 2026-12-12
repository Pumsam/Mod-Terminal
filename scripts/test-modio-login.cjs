'use strict';

const assert = require('assert');
const net = require('../electron/net.cjs');
const modio = require('../electron/modio.cjs');

async function run() {
  const originalFetchJson = net.fetchJson;
  const calls = [];
  try {
    net.fetchJson = async (url, options = {}) => {
      calls.push({ url, options });
      return { access_token: 'oauth-token', refresh_token: 'refresh-token', date_expires: 12345 };
    };

    await modio.requestEmailCode(' user@example.com ', 'api-key');
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].options.method, 'POST');
    assert.strictEqual(new URL(calls[0].url).origin, 'https://api.mod.io');
    assert.strictEqual(new URL(calls[0].url).pathname, '/v1/oauth/emailrequest');
    assert.strictEqual(calls[0].options.body, 'email=user%40example.com');

    calls.length = 0;
    const access = await modio.exchangeEmailCode(' 123456 ', 'api-key');
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(new URL(calls[0].url).pathname, '/v1/oauth/emailexchange');
    assert.strictEqual(calls[0].options.body, 'security_code=123456');
    assert.strictEqual(access.access_token, 'oauth-token');

    calls.length = 0;
    await modio.getMe('api-key', 'oauth-token');
    assert.strictEqual(calls[0].options.headers.Authorization, 'Bearer oauth-token');
    assert.strictEqual(calls[0].options.headers['X-API-KEY'], 'api-key');
    assert.strictEqual(new URL(calls[0].url).searchParams.get('api_key'), null);
  } finally {
    net.fetchJson = originalFetchJson;
  }

  console.log('PASS  mod.io email-code and access-token login payloads');
}

run().catch((e) => { console.error(e); process.exit(1); });
