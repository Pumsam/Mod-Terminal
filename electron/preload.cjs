'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const listeners = new Map();
const ALLOWED_EVENTS = new Set([
  'terminal:line', 'install:progress', 'app:state', 'update:progress',
  'catalog:updated', 'modio:device-login-code', 'games:sources-updated',
]);

contextBridge.exposeInMainWorld('terminal', {
  bootstrap: () => ipcRenderer.invoke('app:bootstrap'),
  reportError: (payload) => {
    try {
      const clean = {
        message: String((payload && payload.message) || '').slice(0, 500),
        stack: String((payload && payload.stack) || '').slice(0, 4000),
        componentStack: String((payload && payload.componentStack) || '').slice(0, 4000),
        source: String((payload && payload.source) || '').slice(0, 300),
      };
      ipcRenderer.send('renderer:error', clean);
    } catch (_) { /* never throw from telemetry */ }
  },
  copyText: (text) => ipcRenderer.invoke('app:copy-text', text),
  setConfig: (patch) => ipcRenderer.invoke('app:set-config', patch),
  pickFolder: (title) => ipcRenderer.invoke('app:pick-folder', title),
  detectGame: () => ipcRenderer.invoke('app:detect-game'),
  openPath: (p) => ipcRenderer.invoke('app:open-path', p),
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),
  launchGame: () => ipcRenderer.invoke('app:launch-game'),
  translate: (texts, lang, userConsent = false) => ipcRenderer.invoke('translate:batch', texts, lang, userConsent === true),
  assets: (items) => ipcRenderer.invoke('asset:batch', items),
  assetData: (url) => ipcRenderer.invoke('asset:data', url),
  modioDetail: (id) => ipcRenderer.invoke('modio:detail', id),
  modioImages: (id) => ipcRenderer.invoke('modio:images', id),
  modioCheckKey: () => ipcRenderer.invoke('modio:check-key'),
  modioRevealApiKey: () => ipcRenderer.invoke('modio:reveal-api-key'),
  modioDeviceLogin: () => ipcRenderer.invoke('modio:device-login'),
  modioConnectToken: (token) => ipcRenderer.invoke('modio:connect-token', token),
  modioEmailRequest: (email) => ipcRenderer.invoke('modio:email-request', email),
  modioEmailExchange: (code) => ipcRenderer.invoke('modio:email-exchange', code),
  modioLogout: () => ipcRenderer.invoke('modio:logout'),
  modioSubscriptions: () => ipcRenderer.invoke('modio:subscriptions'),
  modioIsSubscribed: (gameId, modId) => ipcRenderer.invoke('modio:is-subscribed', gameId, modId),
  modioSubscribe: (id) => ipcRenderer.invoke('modio:subscribe', id),
  modioUnsubscribe: (id) => ipcRenderer.invoke('modio:unsubscribe', id),
  scanInstalled: () => ipcRenderer.invoke('install:scan'),
  sizes: (keys) => ipcRenderer.invoke('install:sizes', keys),
  notify: (payload) => ipcRenderer.invoke('notify:send', payload),
  updaterCheck: () => ipcRenderer.invoke('updater:check'),
  updaterInstall: () => ipcRenderer.invoke('updater:install'),

  refresh: (source, force) => ipcRenderer.invoke('catalog:refresh', source, !!force),

  install: (source, id) => ipcRenderer.invoke('install:start', source, id),
  cancelInstall: (key) => ipcRenderer.invoke('install:cancel', key),
  uninstall: (key) => ipcRenderer.invoke('install:remove', key),
  removeMany: (keys) => ipcRenderer.invoke('install:remove-many', keys),
  toggle: (key) => ipcRenderer.invoke('install:toggle', key),
  toggleAll: (enabled) => ipcRenderer.invoke('install:toggle-all', enabled),
  detectAsset: () => ipcRenderer.invoke('app:detect-asset'),
  gamesSources: () => ipcRenderer.invoke('games:sources'),
  gamesAdd: (entry) => ipcRenderer.invoke('games:add', entry),
  gamesSelect: (id) => ipcRenderer.invoke('games:select', id),
  gamesRemove: (id) => ipcRenderer.invoke('games:remove', id),
  profilesSave: (profile) => ipcRenderer.invoke('profiles:save', profile),
  profilesDelete: (id) => ipcRenderer.invoke('profiles:delete', id),
  profilesApply: (id) => ipcRenderer.invoke('profiles:apply', id),
  checkUpdates: () => ipcRenderer.invoke('install:check-updates'),

  on: (channel, handler) => {
    if (!ALLOWED_EVENTS.has(channel)) return () => {};
    if (!listeners.has(channel)) {
      listeners.set(channel, new Set());
      ipcRenderer.on(channel, (_event, payload) => {
        for (const fn of listeners.get(channel) || []) {
          try { fn(payload); } catch (e) { console.error(channel, e); }
        }
      });
    }
    listeners.get(channel).add(handler);
    return () => listeners.get(channel).delete(handler);
  },
});
