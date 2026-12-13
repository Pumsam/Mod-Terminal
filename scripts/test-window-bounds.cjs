'use strict';

const assert = require('assert');
const wb = require('../electron/window-bounds.cjs');

const area = { x: 0, y: 0, width: 1920, height: 1080 };
const empty = { get: () => undefined };
const limits = wb.fitLimits(wb.readLimits(empty), area);

assert.deepStrictEqual(wb.readLimits(empty), { minWidth: 960, minHeight: 600, maxWidth: 2560, maxHeight: 1440 });
assert.deepStrictEqual(limits, { minWidth: 960, minHeight: 600, maxWidth: 1920, maxHeight: 1080 });

const saved = { get: (k) => ({ minWidth: 500, minHeight: 100, maxWidth: 99999, maxHeight: 99999 })[k] };
assert.deepStrictEqual(wb.readLimits(saved), { minWidth: 900, minHeight: 560, maxWidth: 3840, maxHeight: 2160 });
const narrow = wb.fitLimits(wb.readLimits(saved), { x: 0, y: 0, width: 800, height: 600 });
assert.ok(narrow.maxWidth <= 800 && narrow.maxHeight <= 600, 'limits respect the display work area');

assert.deepStrictEqual(wb.clampSize(100, 99999, limits), { width: 960, height: 1080 });

const origin = { x: 100, y: 80, width: 1000, height: 700 };
const right = wb.resolveBounds({ width: 1300, height: 700, origin, anchor: 'right' }, limits, area);
assert.deepStrictEqual(right, { x: 100, y: 80, width: 1300, height: 700 });
const left = wb.resolveBounds({ width: 1300, height: 700, origin, anchor: 'left' }, limits, area);
assert.strictEqual(left.width, 1300);
assert.ok(left.x >= 0, 'left drag never pushes the window off screen');
const top = wb.resolveBounds({ width: 1000, height: 900, origin, anchor: 'top' }, limits, area);
assert.ok(top.y >= 0, 'top drag never pushes the window off screen');
const tiny = wb.resolveBounds({ width: -50, height: -50, origin, anchor: '' }, limits, area);
assert.strictEqual(tiny.width, 960);
assert.strictEqual(tiny.height, limits.minHeight);

const centered = wb.centered(1440, 900, limits, area);
assert.deepStrictEqual(centered, { x: 240, y: 90, width: 1440, height: 900 });
const fill = wb.preset('fill', limits, area);
assert.strictEqual(fill.width, 1920);
assert.strictEqual(fill.height, 1080);
const compact = wb.preset('compact', limits, area);
assert.deepStrictEqual(compact, { x: 320, y: 140, width: 1280, height: 800 });
assert.deepStrictEqual(wb.resolveBounds(compact, limits, area), compact);

for (const bad of [null, undefined, 'x', [], { width: 'abc', height: null }]) {
  const b = wb.resolveBounds(bad, limits, area);
  assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && b.width >= limits.minWidth && b.height >= limits.minHeight, 'invalid input is sanitised');
}

console.log('PASS  window bounds: limits, anchors, presets, invalid input');
