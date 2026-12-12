'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const React = require('react');
const { renderToString } = require('react-dom/server');
const { createServer } = require('vite');

async function run() {
  const app = fs.readFileSync('src/App.jsx', 'utf8');
  const main = fs.readFileSync('electron/main.cjs', 'utf8');
  assert.ok(app.includes("t('toast.launched', { game: gameName })"), 'launch toast uses the active game name');
  assert.ok(app.includes('<LaunchOverlay game={launchOverlay}'), 'launch theatre is wired');
  assert.ok(!/toast\.launched'\)\s*\)/.test(app), 'no launch toast without game name');
  assert.ok(main.includes('function modioCatalogError('), 'catalog errors are classified separately from login errors');
  assert.ok(main.includes("code: 'MODIO_RATE_LIMITED'"), 'rate limit is reported as rate limit');
  assert.ok(app.includes('const mioNoticeText ='), 'mod.io notice is deduplicated');
  assert.ok(!app.includes('mio-error-detail'), 'old duplicate notice rendering is gone');

  const dir = path.join(process.cwd(), 'src', 'lib', 'locales');
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    assert.ok(String(data['toast.launched']).includes('{game}'), file + ' launched toast is game-specific');
    assert.ok(String(data['toast.pickGameFolder']).includes('{game}'), file + ' folder picker is game-specific');
    assert.ok(String(data['detail.targetTs']).includes('{game}') && String(data['detail.targetTs']).includes('{folder}'), file + ' detail path is game-specific');
  }
  const detail = fs.readFileSync('src/components/DetailPanel.jsx', 'utf8');
  assert.ok(detail.includes("t('detail.targetModio', { game, folder: assetFolder"), 'detail shows selected game mod.io path');
  assert.ok(detail.includes("t('detail.targetTs', { game, folder: gameFolder"), 'detail shows selected game folder');

  const vite = await createServer({ root: process.cwd(), appType: 'custom', server: { middlewareMode: true }, logLevel: 'silent' });
  try {
    const mod = await vite.ssrLoadModule('/src/components/LaunchOverlay.jsx');
    const html = renderToString(React.createElement(mod.default, { game: 'Brotato', onClose() {}, t: (k) => k }));
    assert.ok(html.includes('Brotato'), 'launch overlay shows the selected game');
    assert.ok(html.includes('launch-glyph') && html.includes('launch-bar'), 'launch animation stage renders');
    console.log('PASS  game-specific launch toast/overlay + deduplicated mod.io notice');
  } finally { await vite.close(); }
}

run().catch((e) => { console.error(e); process.exit(1); });
