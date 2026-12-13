// Tauri bridge. Recreates the exact `window.terminal` API that the React app
// already uses, so no component has to change between Electron and Tauri.
//
// Every call goes through the Rust `proxy` command, which forwards it to the
// Node sidecar over JSON-RPC. Events are re-emitted through Tauri's event bus.

import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

const ALLOWED_EVENTS = new Set([
  'terminal:line', 'install:progress', 'app:state', 'update:progress',
  'catalog:updated', 'modio:device-login-code',
]);

const channels = new Map();

function call(command, ...args) {
  return invoke('proxy', { command, args });
}

function on(channel, handler) {
  if (!ALLOWED_EVENTS.has(channel)) return () => {};
  let entry = channels.get(channel);
  if (!entry) {
    entry = { handlers: new Set(), unlisten: null, ready: null };
    channels.set(channel, entry);
    entry.ready = listen(channel, (event) => {
      for (const fn of [...entry.handlers]) {
        try { fn(event.payload); } catch (error) { console.error(channel, error); }
      }
    }).then((unlisten) => {
      entry.unlisten = unlisten;
      // If handlers were removed while the listener was registering, detach.
      if (entry.handlers.size === 0 && entry.unlisten) {
        entry.unlisten();
        entry.unlisten = null;
      }
    }).catch(() => {});
  }
  entry.handlers.add(handler);
  return () => {
    entry.handlers.delete(handler);
    if (entry.handlers.size === 0) {
      const detach = () => {
        if (entry.unlisten) {
          entry.unlisten();
          entry.unlisten = null;
        }
      };
      if (entry.ready) entry.ready.then(detach); else detach();
      channels.delete(channel);
    }
  };
}

function installBridge() {
  if (typeof window === 'undefined') return;
  // Only take over when running inside Tauri. Under Electron the real preload
  // bridge is already present and must not be replaced.
  if (!window.__TAURI_INTERNALS__ || window.terminal) return;

  window.terminal = {
    bootstrap: () => call('app:bootstrap'),
    copyText: (text) => call('app:copy-text', text),
    setConfig: (patch) => call('app:set-config', patch),
    pickFolder: (title) => call('app:pick-folder', title),
    detectGame: () => call('app:detect-game'),
    openPath: (p) => call('app:open-path', p),
    openExternal: (url) => call('app:open-external', url),
    launchGame: () => call('app:launch-game'),
    translate: (texts, lang, userConsent = false) => call('translate:batch', texts, lang, userConsent === true),
    assets: (items) => call('asset:batch', items),
    assetData: (url) => call('asset:data', url),
    modioDetail: (id) => call('modio:detail', id),
    modioImages: (id) => call('modio:images', id),
    modioCheckKey: () => call('modio:check-key'),
    modioRevealApiKey: () => call('modio:reveal-api-key'),
    modioDeviceLogin: () => call('modio:device-login'),
    modioConnectToken: (token) => call('modio:connect-token', token),
    modioEmailRequest: (email) => call('modio:email-request', email),
    modioEmailExchange: (code) => call('modio:email-exchange', code),
    modioLogout: () => call('modio:logout'),
    modioSubscriptions: () => call('modio:subscriptions'),
    modioSubscribe: (id) => call('modio:subscribe', id),
    modioUnsubscribe: (id) => call('modio:unsubscribe', id),
    scanInstalled: () => call('install:scan'),
    sizes: (keys) => call('install:sizes', keys),
    notify: (payload) => call('notify:send', payload),
    updaterCheck: () => call('updater:check'),
    updaterInstall: () => call('updater:install'),
    refresh: (source, force) => call('catalog:refresh', source, !!force),
    install: (source, id) => call('install:start', source, id),
    cancelInstall: (key) => call('install:cancel', key),
    uninstall: (key) => call('install:remove', key),
    removeMany: (keys) => call('install:remove-many', keys),
    toggle: (key) => call('install:toggle', key),
    toggleAll: (enabled) => call('install:toggle-all', enabled),
    detectAsset: () => call('app:detect-asset'),
    gamesSources: () => call('games:sources'),
    gamesAdd: (entry) => call('games:add', entry),
    gamesSelect: (id) => call('games:select', id),
    gamesRemove: (id) => call('games:remove', id),
    profilesSave: (profile) => call('profiles:save', profile),
    profilesDelete: (id) => call('profiles:delete', id),
    profilesApply: (id) => call('profiles:apply', id),
    checkUpdates: () => call('install:check-updates'),
    on,
  };

  window.__MOD_TERMINAL_TAURI__ = true;
}

installBridge();
