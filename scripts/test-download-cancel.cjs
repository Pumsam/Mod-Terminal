'use strict';

// Per-mod cancellation relies on a real abortable download and partial cleanup.
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { downloadFile } = require('../electron/net.cjs');

async function run() {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
    res.write(Buffer.alloc(1024, 'a'));
    const timer = setInterval(() => res.write(Buffer.alloc(1024, 'b')), 50);
    req.on('close', () => clearInterval(timer));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const dest = path.join(os.tmpdir(), `mod-terminal-cancel-test-${Date.now()}.zip`);
  const controller = new AbortController();
  try {
    let sawProgress = false;
    const pending = downloadFile(`http://127.0.0.1:${port}`, dest, () => {
      if (sawProgress) return;
      sawProgress = true;
      controller.abort();
    }, {}, { signal: controller.signal, timeout: 30000 });
    await assert.rejects(pending, (e) => e && e.code === 'DOWNLOAD_CANCELED');
    await new Promise((resolve) => setTimeout(resolve, 250));
    assert.strictEqual(sawProgress, true, 'download had started');
    assert.strictEqual(fs.existsSync(dest), false, 'partial file removed');
    console.log('PASS  per-download cancellation + partial cleanup');
  } finally {
    server.close();
    try { fs.unlinkSync(dest); } catch (_) { /* ignore */ }
  }
}

run().catch((e) => { console.error(e); process.exit(1); });
