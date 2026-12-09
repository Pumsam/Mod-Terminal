'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const store = require('../electron/store.cjs');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mod-terminal-store-test-'));
const configPath = path.join(root, 'terminal-config.json');
const secretValues = ['test-api-key-do-not-store', 'test-oauth-token-do-not-store', 'test-refresh-token-do-not-store'];

fs.writeFileSync(configPath, JSON.stringify({
  apiKey: secretValues[0],
  modioToken: secretValues[1],
  modioRefreshToken: secretValues[2],
  language: 'en',
}));

store.setApp({
  getPath(name) {
    if (name === 'userData' || name === 'appData') return root;
    return root;
  },
});

store.init();
let raw = fs.readFileSync(configPath, 'utf8');
for (const secret of secretValues) assert(!raw.includes(secret), 'legacy plaintext was rewritten');
assert(!JSON.parse(raw).apiKey);
assert(!JSON.parse(raw).modioToken);
assert(!JSON.parse(raw).modioRefreshToken);
assert(!JSON.parse(raw).apiKeyEnc);
assert(!JSON.parse(raw).modioTokenEnc);
assert(!JSON.parse(raw).modioRefreshTokenEnc);

// In the no-secure-storage test environment, setting a secret must fail closed
// rather than silently serialize it. No plaintext is introduced on disk.
let rejected = false;
try { store.set('apiKey', secretValues[0]); } catch (_) { rejected = true; }
raw = fs.readFileSync(configPath, 'utf8');
assert(!raw.includes(secretValues[0]));
assert(!JSON.parse(raw).apiKey);
if (rejected) assert(!JSON.parse(raw).apiKeyEnc); else assert(JSON.parse(raw).apiKeyEnc);

console.log('PASS  secrets are not silently written as plaintext');
