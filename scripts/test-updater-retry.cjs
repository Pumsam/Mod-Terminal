'use strict';

const assert = require('assert');
const fs = require('fs');

const main = fs.readFileSync('electron/main.cjs', 'utf8');
assert.ok(main.includes('timeout: 5 * 60 * 1000,'), 'update download timeout is 5 minutes');
assert.ok(main.includes('retries: 3,'), 'transient update download failures are retried');
assert.ok(main.includes("const flag = path.join(downloadsDir(), 'relaunch.flag');"), 'relaunch flag is tracked');
assert.ok(main.includes('no stale flag'), 'stale relaunch flag is cleaned before update');
assert.ok((main.match(/const flag = path\.join\(downloadsDir\(\), 'relaunch\.flag'\);/g) || []).length === 1, 'single flag declaration');
console.log('PASS  updater timeout/retry + stale relaunch flag cleanup');
