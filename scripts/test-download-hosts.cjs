'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { downloadFile } = require('../electron/net.cjs');

async function run() {
  const server = http.createServer((req, res) => {
    if (req.url === '/a') {
      const host = req.headers.host.split(':')[0];
      const target = host === '127.0.0.1' ? 'localhost' : '127.0.0.1';
      res.writeHead(302, { Location: `http://${target}:${server.address().port}/b` });
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Length': '2' });
    res.end('ok');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const dest = path.join(os.tmpdir(), `mod-terminal-host-test-${Date.now()}.bin`);
  try {
    await assert.rejects(
      downloadFile(`http://127.0.0.1:${port}/a`, dest, null, {}, { allowedHosts: ['127.0.0.1'], timeout: 15000 }),
      /DOWNLOAD_HOST_UNTRUSTED/,
    );
    await assert.rejects(
      downloadFile(`http://localhost:${port}/b`, dest, null, {}, { allowedHosts: ['127.0.0.1'], timeout: 15000 }),
      /DOWNLOAD_HOST_UNTRUSTED/,
    );
    assert.strictEqual(fs.existsSync(dest), false, 'no untrusted bytes written');
    console.log('PASS  download host allowlist + redirect protection');
  } finally {
    server.close();
    try { fs.unlinkSync(dest); } catch (_) { /* ignore */ }
  }
}

run().catch((e) => { console.error(e); process.exit(1); });
