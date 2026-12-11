'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const React = require('react');
const { renderToString } = require('react-dom/server');
const { createServer } = require('vite');

async function run() {
  const vite = await createServer({
    root: process.cwd(),
    appType: 'custom',
    server: { middlewareMode: true },
    logLevel: 'silent',
  });

  try {
    const SettingsPanelModule = await vite.ssrLoadModule('/src/components/SettingsPanel.jsx');
    const i18n = await vite.ssrLoadModule('/src/lib/i18n.js');
    const SettingsPanel = SettingsPanelModule.default;
    const t = i18n.makeT('en');

    const html = renderToString(React.createElement(SettingsPanel, {
      config: {
        activeGame: 'bonelab',
        games: [{ id: 'bonelab', name: 'BONELAB' }],
        apiKeySet: false,
        modioConnected: false,
        modioUser: '',
        language: 'en',
      },
      onChange() {},
      onClose() {},
      onBrowse() {},
      onDetect() {},
      onDetectAsset() {},
      onOpenExternal() {},
      onModioDeviceLogin() { return Promise.resolve({ ok: true }); },
      onModioLogout() {},
      onResetSeen() {},
      onForceRefresh() {},
      onCheckUpdate() {},
      t,
    }));

    assert.ok(html.includes('Log in with mod.io'), 'Device Login button is shown');
    assert.ok(html.includes('modio-quick-login'), 'single mod.io login block is shown');
    assert.ok(html.includes(t('settings.modioDeviceHintShort')), 'login instructions explain the code');
    assert.strictEqual((html.match(/modio-quick-login/g) || []).length, 1, 'only one login block');
    assert.ok(html.includes('OAuth2 access token'), 'manual OAuth token fallback is available');
    assert.ok(html.includes('Paste OAuth2 access token'), 'OAuth token field is available');
    assert.ok(html.includes('Log in with email'), 'email login fallback is available');
    assert.ok(html.includes('type="email"'), 'email field is available');
    assert.ok(html.includes('you@example.com'), 'email placeholder is available');
    assert.ok(html.includes('Connect'), 'manual token connect button is available');
    assert.ok(html.includes('modio-fallback'), 'fallback login block is shown');

    const keyHtml = renderToString(React.createElement(SettingsPanel, {
      config: { activeGame: 'bonelab', games: [{ id: 'bonelab', name: 'BONELAB' }], apiKeySet: true, language: 'en' },
      onChange() {}, onClose() {}, onBrowse() {}, onDetect() {}, onDetectAsset() {}, onOpenExternal() {},
      onModioCheckKey() { return Promise.resolve({ ok: true, game: 'BONELAB' }); },
      onModioDeviceLogin() { return Promise.resolve({ ok: true }); },
      onModioLogout() {}, onResetSeen() {}, onForceRefresh() {}, onCheckUpdate() {}, t,
    }));
    assert.ok(keyHtml.includes(t('settings.keyCheck')), 'API key check button is shown when a key is configured');
    const source = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'SettingsPanel.jsx'), 'utf8');
    assert.ok(source.includes('className="device-code"'), 'device code panel exists');
    assert.ok(source.includes('copyCode'), 'device code can be copied');
    assert.ok(source.includes('setDeviceCode(code)'), 'code event updates the panel');
    assert.ok(source.includes('api.copyText(value)'), 'copy uses the system clipboard bridge in Electron');
    assert.ok(source.includes("document.execCommand('copy')"), 'legacy clipboard fallback is available');
    assert.ok(!source.includes('setModioStatus(deviceCode);'), 'failed copy never pretends to display copied state');
    const appSource = fs.readFileSync(path.join(process.cwd(), 'src', 'App.jsx'), 'utf8').replace(/\r\n/g, '\n');
    assert.ok(appSource.includes('void (async () => {'), 'optional refresh is scheduled independently');
    assert.ok(appSource.includes('await refreshModioSubscriptions(true);\n        await sync(true, \'modio\');'), 'optional refresh still runs after login');
    assert.ok(appSource.includes('})().catch(() => {});'), 'optional refresh cannot reject login');
    assert.ok(!appSource.includes('await refreshModioSubscriptions(!!(result.config && result.config.modioConnected));\n        await sync(true, \'modio\');'), 'login no longer awaits optional refresh');
    assert.ok(appSource.includes('onModioConnectToken={modioConnectToken}'), 'manual token login is wired');
    assert.ok(appSource.includes('onModioEmailRequest={modioEmailRequest}'), 'email code request is wired');
    assert.ok(appSource.includes('onModioEmailExchange={modioEmailExchange}'), 'email code exchange is wired');
    assert.ok(appSource.includes('fontPresetStyle(config && config.fontPreset)'), 'root font variables follow the saved preset');
    assert.ok(appSource.includes("'motion-off'") && appSource.includes("'motion-calm'"), 'motion level is applied to app shell');
    assert.ok(appSource.includes("{r.source === 'modio' && (() => {"), 'every installed mod.io mod gets a subscription action');
    assert.ok(appSource.includes('const subscribed = modioSubscribedSet.has(String(r.id));'), 'installed subscription state is reactive');
    assert.ok(appSource.includes('setModioSubscription({ ...r, source: \'modio\', id: r.id }, !subscribed)'), 'installed button can unsubscribe and re-subscribe');
    assert.ok(source.includes('font-grid'), 'font preset chooser is rendered');
    assert.ok(source.includes('FONT_PRESETS.map('), 'all curated type systems are offered');
    assert.ok(source.includes("'--font'"), 'interface font variable is set');
    assert.ok(source.includes('segmented-btn'), 'motion level selector is rendered');

    const connectedHtml = renderToString(React.createElement(SettingsPanel, {
      config: {
        activeGame: 'bonelab',
        games: [{ id: 'bonelab', name: 'BONELAB' }],
        modioConnected: true,
        modioUser: '',
        language: 'en',
      },
      t,
      onOpenExternal() {},
    }));
    assert.ok(connectedHtml.includes('mod.io account connected.'), 'connection state means connected');
    assert.ok(connectedHtml.includes(t('settings.modioLogout')), 'logout remains available');
    assert.ok(!connectedHtml.includes(t('settings.modioQuickLogin')), 'login button is removed when already connected');

    const staleProfileHtml = renderToString(React.createElement(SettingsPanel, {
      config: { modioConnected: false, modioUser: 'old-user', language: 'en' },
      t,
    }));
    assert.ok(staleProfileHtml.includes('Log in with mod.io'), 'stale profile name does not imply a token');
    assert.ok(!staleProfileHtml.includes('old-user'), 'stale username is not shown as connected');

    console.log('PASS  settings exposes Device Login plus fallback sign-in');
    console.log('PASS  connected state does not depend on profile name');
    console.log('PASS  stale profile name cannot impersonate a connected token');
  } finally {
    await vite.close();
  }
}

run().catch((e) => { console.error(e); process.exit(1); });
