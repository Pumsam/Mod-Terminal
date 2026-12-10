'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { downloadFile } = require('../electron/net.cjs');

async function run() {
  let calls = 0;
  const server = http.createServer((req, res) => {
    calls += 1;
    if (calls === 1) {
      res.writeHead(429, { 'Retry-After': '0' });
      res.end('slow down');
      return;
    }
    res.writeHead(200, { 'Content-Length': '4' });
    res.end('data');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const dest = path.join(os.tmpdir(), `mod-terminal-retry-test-${Date.now()}.bin`);
  try {
    await downloadFile(`http://127.0.0.1:${port}`, dest, null, {}, { timeout: 30000 });
    assert.strictEqual(calls, 2, '429 download is retried');
    assert.strictEqual(fs.readFileSync(dest, 'utf8'), 'data');
    console.log('PASS  download retries transient 429 + Retry-After');
  } finally {
    server.close();
    try { fs.unlinkSync(dest); } catch (_) { /* ignore */ }
  }
}

run().catch((e) => { console.error(e); process.exit(1); });
