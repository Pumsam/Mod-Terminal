'use strict';

const assert = require('assert');
const http = require('http');
const { fetchJson } = require('../electron/net.cjs');

async function run() {
  let seen = null;
  const server = http.createServer((req, res) => {
    if (req.url === '/a') {
      const host = req.headers.host.split(':')[0];
      const target = host === '127.0.0.1' ? 'localhost' : '127.0.0.1';
      res.writeHead(302, { Location: `http://${target}:${server.address().port}/b` });
      res.end();
      return;
    }
    seen = { key: req.headers['x-api-key'] || '', auth: req.headers.authorization || '' };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{"ok":true}');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  try {
    const result = await fetchJson(`http://127.0.0.1:${port}/a`, {
      headers: { 'X-API-KEY': 'super-secret', Authorization: 'Bearer super-secret' },
      timeout: 15000,
    });
    assert.deepStrictEqual(result, { ok: true });
    assert.ok(seen, 'redirect target was reached');
    assert.strictEqual(seen.key, '', 'X-API-KEY stripped on cross-origin redirect');
    assert.strictEqual(seen.auth, '', 'Authorization stripped on cross-origin redirect');
    console.log('PASS  JSON redirect strips auth headers across origins');
  } finally { server.close(); }
}

run().catch((e) => { console.error(e); process.exit(1); });
