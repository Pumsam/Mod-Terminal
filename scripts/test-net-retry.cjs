'use strict';

// Regression: transient HTTP statuses (429 rate limits, 502/503/504) must be
// retried for idempotent GETs, while POSTs must never be retried to avoid
// duplicate side effects (login, subscribe).

const assert = require('assert');
const net = require('../electron/net.cjs');

async function run() {
  const originalFetch = global.fetch;
  try {
    // --- GET: 429 then 200 -> retried once, resolves with the body ---
    {
      let calls = 0;
      global.fetch = async () => {
        calls += 1;
        if (calls === 1) {
          return new Response('{"error":{"message":"too many requests"}}', {
            status: 429,
            headers: { 'retry-after': '0' },
          });
        }
        return new Response('{"ok":true}', { status: 200 });
      };
      const result = await net.fetchJson('https://example.test/get', { retries: 2 });
      assert.deepStrictEqual(result, { ok: true });
      assert.strictEqual(calls, 2, 'GET should retry a 429 once');
    }

    // --- GET: 503 keeps failing -> throws after exhausting retries ---
    {
      let calls = 0;
      global.fetch = async () => {
        calls += 1;
        return new Response('{"error":{"message":"unavailable"}}', { status: 503 });
      };
      await assert.rejects(() => net.fetchJson('https://example.test/down', { retries: 2 }), /HTTP 503/);
      assert.strictEqual(calls, 3, 'GET should try 1 + retries times');
    }

    // --- POST: 429 must NOT be retried ---
    {
      let calls = 0;
      global.fetch = async () => {
        calls += 1;
        return new Response('{"error":{"message":"too many requests"}}', { status: 429 });
      };
      await assert.rejects(
        () => net.fetchJson('https://example.test/post', { method: 'POST', body: '', retries: 3 }),
        /HTTP 429/,
      );
      assert.strictEqual(calls, 1, 'POST must never be retried automatically');
    }

    // --- GET: non-retryable status (404) throws immediately ---
    {
      let calls = 0;
      global.fetch = async () => {
        calls += 1;
        return new Response('{"error":{"message":"not found"}}', { status: 404 });
      };
      await assert.rejects(() => net.fetchJson('https://example.test/missing', { retries: 2 }), /HTTP 404/);
      assert.strictEqual(calls, 1, '404 must not be retried');
    }
  } finally {
    global.fetch = originalFetch;
  }

  console.log('PASS  net retry: GET retries 429/5xx, POST never retries, 4xx fails fast');
}

run().catch((e) => { console.error(e); process.exit(1); });
