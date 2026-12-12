'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const main = read('electron/main.cjs');
const preload = read('electron/preload.cjs');
const store = read('electron/store.cjs');
const vite = read('vite.config.mjs');
const detail = read('src/components/DetailPanel.jsx');
const app = read('src/App.jsx');
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));

// Renderer isolation and Chromium sandbox.
assert.match(main, /contextIsolation:\s*true/);
assert.match(main, /nodeIntegration:\s*false/);
assert.match(main, /sandbox:\s*true/);
assert.doesNotMatch(main, /sandbox:\s*false/);
assert.match(main, /webSecurity:\s*true/);
assert.match(main, /allowRunningInsecureContent:\s*false/);
assert.match(main, /webviewTag:\s*false/);
assert.doesNotMatch(preload, /require\(['"](?!electron)/);
assert.doesNotMatch(preload, /nodeIntegration:\s*true/);

// Content Security Policy. The production build injects a restrictive policy.
for (const directive of [
  "default-src 'self'", "script-src 'self'", "script-src-attr 'none'",
  "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-src 'none'",
]) assert.ok(vite.includes(directive), directive);
assert.ok(!vite.includes("script-src 'self' 'unsafe-inline'"), 'no inline scripts');
assert.ok(!vite.includes("script-src 'self' 'unsafe-eval'"), 'no eval');
const builtIndex = path.join(root, 'app-dist', 'index.html');
if (fs.existsSync(builtIndex)) {
  const html = fs.readFileSync(builtIndex, 'utf8');
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  assert.ok(html.includes("default-src 'self'"));
  assert.ok(!/<script(?![^>]*\ssrc=)[^>]*>/.test(html), 'no inline scripts in build');
}

// Navigation/window-opening policy and sender checks on every IPC handler.
assert.match(main, /setWindowOpenHandler/);
assert.match(main, /action:\s*'deny'/);
assert.match(main, /will-navigate/);
assert.match(main, /will-redirect/);
assert.match(main, /will-attach-webview/);
assert.match(main, /setPermissionRequestHandler[\s\S]*callback\(false\)/);
assert.match(main, /setPermissionCheckHandler\(\(\)\s*=>\s*false\)/);
assert.match(main, /function isSafeExternalUrl/);
assert.match(main, /function isTrustedRendererUrl/);
assert.match(main, /function isTrustedSender/);
assert.match(main, /event\.sender\s*!==\s*contents/);
assert.match(main, /frame\s*!==\s*contents\.mainFrame/);
assert.match(main, /UNTRUSTED_IPC_SENDER/);
assert.match(main, /function handle\(channel, listener, options = \{\}\)/);
assert.match(main, /clipboard\.writeText\(/);
assert.ok(main.includes("require('ws')"), 'Device Login uses a WebSocket client with heartbeat support');
assert.ok(main.includes('heartbeatMs: 20000'), 'Device Login keeps the socket alive while the code is entered');
const deviceLogin = fs.readFileSync(path.join(root, 'electron', 'modio-device.cjs'), 'utf8');
assert.ok(deviceLogin.includes("operation !== 'login_success'"), 'real mod.io success operation is accepted');
assert.ok(main.includes('timeout: 10 * 60 * 1000'), 'large mod downloads get a longer timeout');
assert.match(preload, /copyText:\s*\(text\)\s*=>\s*ipcRenderer\.invoke\('app:copy-text',\s*text\)/);
assert.match(main, /handle\('app:copy-text'/);
const directIpcHandlers = (main.match(/ipcMain\.handle\(/g) || []).length;
assert.strictEqual(directIpcHandlers, 1, 'all renderer IPC goes through the checked handle() wrapper');
const wrappedHandlers = (main.match(/\bhandle\('[a-z0-9:-]+'/gi) || []).length;
assert.ok(wrappedHandlers >= 30, 'IPC surface remains implemented through wrapper');

// Secrets stay in main; renderer receives capabilities/status only.
const publicStart = main.indexOf('function publicConfig()');
const publicEnd = main.indexOf('\n}', publicStart);
const publicConfig = main.slice(publicStart, publicEnd);
assert.ok(!/\n\s*apiKey:\s*store\.get\('apiKey'\)(?:\s*\|\|\s*'')?\s*,/.test(publicConfig));
assert.ok(!/\n\s*modioToken:\s*store\.get\('modioToken'\)(?:\s*\|\|\s*'')?\s*,/.test(publicConfig));
assert.ok(!/\n\s*modioRefreshToken\s*:/.test(publicConfig));
assert.ok(/\n\s*apiKeySet:/.test(publicConfig));
assert.ok(/\n\s*fontPreset:/.test(publicConfig), 'font preset is exposed to renderer');
assert.ok(/\n\s*motion:/.test(publicConfig), 'motion level is exposed to renderer');
assert.ok(main.includes("if (has('fontPreset'))") && main.includes("if (has('motion'))"), 'appearance settings are whitelisted in checked IPC');
assert.ok(/\n\s*modioConnected:/.test(publicConfig));
assert.ok(!publicConfig.includes('apiKey: store.get'));
assert.ok(!publicConfig.includes('modioToken: store.get'));
const renderer = read('src/components/SettingsPanel.jsx');
assert.ok(!renderer.includes('value={c.apiKey'));
assert.ok(!renderer.includes('value={c.modioToken'));
assert.ok(renderer.includes('value={apiKeyDraft}'));
assert.ok(renderer.includes('toggleRevealApiKey'), 'saved key reveal is explicit and user-triggered');
assert.ok(renderer.includes("t('common.show')"), 'key reveal button remains visible');
assert.ok(preload.includes("modioRevealApiKey: () => ipcRenderer.invoke('modio:reveal-api-key')"));
assert.ok(main.includes("handle('modio:reveal-api-key'"), 'reveal uses checked IPC wrapper');
assert.ok(main.includes('{ revealSecret: true }'), 'reveal bypass is explicitly narrow');
assert.ok(!/console\.(?:log|info|warn|error)[^\n]*(?:apiKey|reveal-api-key)/.test(main), 'secrets are not logged');

// No silent plaintext secret storage.
assert.doesNotMatch(store, /fall back to plain text/i);
assert.doesNotMatch(store, /serialized\s*=\s*out/);
assert.match(store, /Secure storage is unavailable; secrets were not saved/);
assert.match(store, /safeStorage/);
assert.match(store, /Windows DPAPI/);
assert.ok(!/\n\s*apiKey\s*\+\s*'Enc'/.test(store));
assert.ok(store.includes("const SECRET_KEYS = ['apiKey', 'modioToken', 'modioRefreshToken']"));
assert.ok(!/\n\s*secured\[key\]\s*=/.test(store));

// All login paths go through the checked handle() wrapper. Device Login is
// primary; manual token and email-code flows are documented fallbacks.
for (const bridge of ['modioConnectToken', 'modioEmailRequest', 'modioEmailExchange']) {
  assert.ok(preload.includes(`${bridge}:`), bridge);
}
for (const channel of ['modio:connect-token', 'modio:email-request', 'modio:email-exchange']) {
  assert.ok(main.includes(`handle('${channel}'`), channel);
}
assert.ok(!/ipcMain\.handle\(\s*'modio:/.test(main), 'mod.io IPC is never registered outside the checked wrapper');
for (const removed of ['demoEnter', 'demoRestore', 'getCatalog']) assert.ok(!preload.includes(removed), removed);

// No automatic third-party translation. Explicit user action carries consent.
assert.ok(!app.includes('visibleSignature'));
assert.ok(!detail.includes('setTranslated(\'\');\n    setShowOriginal(false);\n    setFailed(false);\n    translateNow();'));
const detailTranslationEffects = detail.match(/useEffect\([\s\S]*?\}, \[[^\]]*\]\);/g) || [];
for (const effect of detailTranslationEffects) assert.ok(!effect.includes('translateNow();'), 'translation not run by an effect');
assert.match(detail, /onClick=\{translateNow\}/);
assert.match(app, /onTranslate=\{\(texts\)\s*=>\s*translateBatch\(texts,\s*true\)\}/);
assert.match(preload, /userConsent\s*===\s*true/);
assert.match(main, /userConsent\s*!==\s*true[\s\S]*return list/);

// Signed, version-pinned updates; renderer cannot pick URL/checksum.
assert.strictEqual(pkg.dependencies['adm-zip'], '0.6.1');
assert.strictEqual(lock.packages['node_modules/adm-zip'].version, '0.6.1');
assert.strictEqual(lock.packages[''].dependencies['adm-zip'], '0.6.1');
assert.match(main, /UPDATE_PUBLIC_KEY/);
assert.match(main, /crypto\.verify\(/);
assert.match(main, /UPDATE_SIGNATURE_INVALID/);
assert.match(main, /trustedInstallerUrl/);
assert.match(main, /releases\/download\/v\$\{latest\}/);
assert.match(main, /trustedDownloadRedirect/);
assert.match(main, /handle\('updater:install',\s*async\s*\(\)\s*=>/);
assert.ok(!main.includes('handle(\'updater:install\', async (_e, installerUrl, expectedSha)'));
assert.ok(!main.includes('BONE_UPDATE_URL'));
assert.match(main, /expectedSha|expected sha/i);
assert.doesNotMatch(main, /\bif\s*\(sha\)\s*\{[\s\S]*checksum/i); // checksum can never be optional
const updaterStart = main.indexOf("handle('updater:install'");
const updaterEnd = main.indexOf("handle('translate:batch'", updaterStart);
const updater = main.slice(updaterStart, updaterEnd);
assert.ok(updater.includes('const expectedSha = info.sha256'));
assert.ok(updater.includes('if (!/^[a-f0-9]{64}$/.test(expectedSha))'));
assert.ok(updater.includes('actual !== expectedSha'));
assert.ok(!updater.includes('process.env'));
// Windows updater: don't spawn PowerShell directly; reliably hand off a
// detached CMD, encode the script, and wait for NSIS itself (not its children)
// while reading ExitCode rather than the unset $LASTEXITCODE.
assert.ok(updater.includes("spawn('cmd.exe', ['/C', command]"));
assert.ok(updater.includes('powershell.exe -NoProfile -NonInteractive -EncodedCommand'));
assert.ok(updater.includes("Buffer.from(script, 'utf16le').toString('base64')"));
assert.ok(!updater.includes("spawn('powershell.exe'"));
assert.ok(updater.includes("$modPid = ${process.pid};"));
assert.ok(updater.includes('Get-Process -Id $modPid'));
assert.ok(updater.includes('Start-Sleep -Milliseconds 800'));
assert.ok(updater.includes('Start-Process -FilePath'));
assert.ok(updater.includes("-ArgumentList @('/S','--updated') -PassThru"));
assert.ok(updater.includes('$updateProcess.WaitForExit()'));
assert.ok(updater.includes('$updateProcess.ExitCode'));
assert.ok(!updater.includes('$LASTEXITCODE'));
assert.ok(updater.includes('if ($updateExitCode -ne 0)'));
assert.ok(updater.includes('removeRelaunchFlag'));
assert.ok(updater.includes("helper.on('error'"));
assert.ok(updater.includes("helper.on('exit'"));
assert.ok(updater.includes("fs.writeFileSync(flag, String(Date.now()))"));
assert.ok(app.includes('api.updaterInstall()'));
assert.ok(!app.includes('api.updaterInstall(appUpdate.installerUrl, appUpdate.sha256)'));

// No hidden demo behaviour switch; assets may only come from trusted image hosts.
assert.ok(!main.includes("store.get('demoNewUser')"));
assert.ok(!store.includes('demoNewUser:'));
assert.match(main, /function isSafeAssetUrl/);
assert.match(main, /if \(!isSafeAssetUrl\(url\)\) return null/);
assert.match(main, /fs\.lstatSync\(file\)\.isSymbolicLink\(\)/);
assert.match(main, /fs\.realpathSync\(file\)/);

console.log('PASS  renderer CSP + sandbox + navigation + sender + minimal IPC + secrets + signed update checks');
