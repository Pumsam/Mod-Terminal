'use strict';

const assert = require('assert');
const { createServer } = require('vite');

async function run() {
  const vite = await createServer({ root: process.cwd(), appType: 'custom', server: { middlewareMode: true }, logLevel: 'silent' });
  try {
    const mod = await vite.ssrLoadModule('/src/lib/fonts.js');
    assert.ok(mod.FONT_PRESETS.length >= 6, 'six curated type systems');
    assert.strictEqual(new Set(mod.FONT_PRESETS.map((p) => p.id)).size, mod.FONT_PRESETS.length, 'unique preset ids');
    assert.strictEqual(mod.normalizeFontPreset('unknown').id, 'terminal', 'unknown id falls back safely');
    for (const preset of mod.FONT_PRESETS) {
      const style = mod.fontPresetStyle(preset.id);
      assert.ok(style['--font'].includes(preset.font), preset.font + ' applied to interface');
      assert.ok(style['--display'].includes(preset.display), preset.display + ' applied to display');
      assert.ok(style['--mono'].includes(preset.mono), preset.mono + ' applied to monospace');
    }
    const css = require('fs').readFileSync('src/styles.css', 'utf8');
    for (const name of ['Inter', 'Russo One', 'Play', 'Rubik', 'Manrope', 'Unbounded', 'JetBrains Mono']) assert.ok(css.includes("font-family: '" + name + "'"), name + ' @font-face');
    assert.ok(!/fonts\.googleapis|fonts\.gstatic|@import url\(https?:/i.test(css), 'font CSS has no external requests');
    console.log('PASS  local font presets + no external font requests');
  } finally { await vite.close(); }
}

run().catch((e) => { console.error(e); process.exit(1); });
