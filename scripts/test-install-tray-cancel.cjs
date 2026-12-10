'use strict';

const assert = require('assert');
const React = require('react');
const { renderToString } = require('react-dom/server');
const { createServer } = require('vite');

async function run() {
  const vite = await createServer({ root: process.cwd(), appType: 'custom', server: { middlewareMode: true }, logLevel: 'silent' });
  try {
    const InstallTray = (await vite.ssrLoadModule('/src/components/InstallTray.jsx')).default;
    let canceledKey = '';
    const html = renderToString(React.createElement(InstallTray, {
      open: true,
      setOpen() {},
      onCancel(key) { canceledKey = key; },
      t: (k) => k,
      queue: {
        'bonelab::mio:1': { name: 'One', phase: 'downloading', percent: 12 },
        'bonelab::mio:2': { name: 'Two', phase: 'downloading', percent: 30 },
        'bonelab::mio:3': { name: 'Three', phase: 'done', percent: 100 },
        'bonelab::mio:4': { name: 'Four', phase: 'canceled', percent: 0 },
      },
    }));
    const cancelButtons = (html.match(/job-cancel/g) || []).length;
    assert.strictEqual(cancelButtons, 2, 'one visible cancel button per active mod');
    assert.ok(html.includes('aria-label="common.cancel: One"'), 'cancel is named per mod');
    assert.ok(html.includes('aria-label="common.cancel: Two"'), 'each active mod has its own cancel');
    assert.ok(!html.includes('aria-label="common.cancel: Three"'), 'done job has no cancel');
    assert.ok(html.includes('tray.canceled'), 'canceled phase is shown');
    assert.strictEqual(canceledKey, '', 'SSR render does not invoke cancellation');
    console.log('PASS  per-mod cancel button + canceled phase');
  } finally { await vite.close(); }
}

run().catch((e) => { console.error(e); process.exit(1); });
