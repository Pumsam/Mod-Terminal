'use strict';

const assert = require('assert');
const fs = require('fs');

const app = fs.readFileSync('src/App.jsx', 'utf8');
const main = fs.readFileSync('electron/main.cjs', 'utf8');
const modIcon = fs.readFileSync('src/components/ModIcon.jsx', 'utf8');
const cachedImage = fs.readFileSync('src/components/CachedImage.jsx', 'utf8');
const styles = fs.readFileSync('src/styles.css', 'utf8').replace(/\r\n/g, '\n');

// Single instance prevents accidental multi-process memory multiplication.
assert.ok(main.includes('app.requestSingleInstanceLock()'), 'single instance lock');
assert.ok(main.includes("app.on('second-instance'"), 'second instance focuses existing window');
assert.ok(main.includes('mainWindow.focus()'), 'existing window is reused');
assert.ok(app.includes('<nav className="app-rail"'), 'redesigned left command rail exists');
assert.ok(styles.includes('.app-rail') && styles.includes('--rail:'), 'command rail styling is applied');
assert.ok(!app.includes('className="rail-launch"'), 'duplicate launch action removed from rail');
assert.ok(app.includes('mast-icon rail-dup'), 'duplicate masthead downloads/settings are hidden on desktop when rail is visible');
assert.ok(styles.includes('.mast-icon.rail-dup { display: none; }'), 'rail-dup icons hidden by default for desktop rail layout');
assert.ok(styles.includes('.search {\n  flex: 1 1 380px;'), 'installed search layout is fixed');

// DOM stays paged, not infinite; all existing views remain rendered/paged.
assert.ok(app.includes('const PAGE_SIZE = 24'), 'page size cap');
assert.ok(app.includes('items.slice(feedOffset, feedOffset + PAGE_SIZE).map'), 'catalog renders a bounded page');
assert.ok(app.includes('filteredInstalled.slice(installedOffset, installedOffset + PAGE_SIZE).map'), 'installed renders a bounded page');
assert.ok(app.includes("t('feed.prev')") && app.includes("t('feed.next')"), 'pagination navigation preserves access');
assert.ok(!app.includes('setFeedOffset((v) => v + 48)'), 'no infinite append in catalog');
assert.ok(!app.includes('setInstalledOffset((v) => v + 48)'), 'no infinite append in installed');

// Bounded in-memory caches.
assert.ok(app.includes('function capMap('), 'bounded app cache helper');
assert.ok(app.includes('setScreenshots((prev) => capMap('), 'screenshots cache is capped');
assert.ok(app.includes('function compactQueue('), 'job queue compaction');
assert.ok(app.includes('setQueue((q) => compactQueue('), 'job queue uses compaction');
assert.ok(modIcon.includes('CACHE_LIMIT = 32'), 'mod icon cache is bounded');
assert.ok(modIcon.includes('cache.keys().next().value'), 'mod icon cache evicts old entries');
assert.ok(cachedImage.includes('CACHE_LIMIT = 32'), 'cached image cache is bounded');
assert.ok(cachedImage.includes('cache.keys().next().value'), 'cached image cache evicts old entries');
assert.ok(app.includes('assetFailures') === false, 'renderer has no assetFailures'); // main owns it; checked below
assert.ok(main.includes('assetFailures.size > 200'), 'assetFailures is bounded');
assert.ok(main.includes('translationCache.size >= 200'), 'translation cache is bounded');

// Smaller firstSeen persistence instead of a timestamp for every catalog key.
assert.ok(app.includes('FIRST_SEEN_MAX = 200'), 'firstSeen cap');
assert.ok(app.includes('FIRST_SEEN_TTL'), 'firstSeen expiry');
assert.ok(app.includes('function compactFirstSeen('), 'firstSeen pruning');
assert.ok(app.includes('compactFirstSeen(map, now)'), 'firstSeen writes pruned map');
assert.ok(!app.includes('all.forEach((m) => { map[m.key] = Date.now() - 25 * 60 * 60 * 1000; });'), 'no full-catalog firstSeen seeding');

// Animations are not sacrificed for memory trimming.
for (const animation of ['@keyframes launchEnter', '@keyframes launchRing', '@keyframes titleUnderline', '@keyframes cardRise', '@keyframes auroraFlow', '@keyframes gradientFlow']) {
  assert.ok(styles.includes(animation), 'animation retained: ' + animation);
}
for (const motion of ['.motion-calm', '.motion-off', '@media (prefers-reduced-motion: reduce)']) {
  assert.ok(styles.includes(motion), 'motion safeguard retained: ' + motion);
}

// Installed size must be scoped to the selected game, not all games at once.
assert.ok(app.includes('api.sizes(keys)'), 'disk size request is scoped to the selected game');
assert.ok(!app.includes('api.sizes().then'), 'no unscoped all-game size total');
assert.ok(app.includes('activeGameId, installedSig'), 'size effect reruns when the game changes');

// Internal panel resizing (rail width / hero height), with whitelisted config.
assert.ok(app.includes('startPanelDrag') && app.includes('rail-grip') && app.includes('hero-grip'), 'in-app panel drag handles exist');
assert.ok(main.includes("has('railWidth')") && main.includes("has('heroHeight')"), 'layout sizes are whitelisted in checked IPC');
assert.ok(styles.includes('.panel-grip') && styles.includes('var(--hero-h'), 'panel grip + variable hero height styling present');
assert.ok(main.includes("m.description.slice(0, 160)"), 'long catalog descriptions are trimmed before IPC');
assert.ok(main.includes('pruneOldUpdates()'), 'stale update installers are pruned on startup');
assert.ok(main.includes('--max-old-space-size=128'), 'renderer V8 heap is capped');
assert.ok(main.includes('items.slice(0, 48)'), 'asset batches are capped low');
assert.ok(main.includes('maxBytes: 4 * 1024 * 1024'), 'cached image reads are capped at 4 MB');

console.log('PASS  memory bounds + pagination + single instance + animations retained');
