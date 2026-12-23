// Inspect the running MOD TERMINAL 1.3.4 renderer via CDP.
import fs from 'node:fs';
const t = await (await fetch('http://127.0.0.1:9222/json')).json();
const p = t.find((x) => x.type === 'page');
if (!p) { console.error('NO_PAGE'); process.exit(1); }
const ws = new WebSocket(p.webSocketDebuggerUrl);
let id = 0; const pend = new Map(); const errs = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errs.push('EXCEPTION: ' + JSON.stringify(m.params.exceptionDetails));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) {
    errs.push(m.params.type.toUpperCase() + ': ' + m.params.args.map((a) => a.value || a.description).join(' '));
  }
};
await new Promise((r) => ws.onopen = r);
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
await send('Runtime.enable');
await send('Page.enable');
await new Promise((r) => setTimeout(r, 3000));
const r = await send('Runtime.evaluate', {
  expression: `(() => ({
    title: document.title,
    lang: document.documentElement.lang,
    railWidth: getComputedStyle(document.documentElement).getPropertyValue('--rail'),
    heroHeight: getComputedStyle(document.documentElement).getPropertyValue('--hero-h'),
    navItems: Array.from(document.querySelectorAll('.app-rail button, .rail button, nav button')).map(b=>b.textContent.trim()).filter(Boolean).slice(0,20),
    bodyText: (document.body.innerText||'').slice(0,600),
    termText: Array.from(document.querySelectorAll('*')).filter(e=>typeof e.className==='string' && /term|log/i.test(e.className) && e.children.length<30).slice(0,4).map(e=>e.className+': '+(e.innerText||'').slice(0,900)).join(' | '),
    railSpans: Array.from(document.querySelectorAll('.app-rail button span')).map(s=>({text:s.textContent.trim(), w:s.getBoundingClientRect().width, h:s.getBoundingClientRect().height, ws:getComputedStyle(s).whiteSpace, parentW:s.parentElement.getBoundingClientRect().width})),
    railBottom: Array.from(document.querySelectorAll('.rail-bottom *')).map(s=>({tag:s.tagName, text:(s.textContent||'').trim().slice(0,60), w:s.getBoundingClientRect().width, h:s.getBoundingClientRect().height}))
  }))()`,
  returnByValue: true
});
console.log('STATE:', JSON.stringify(r.result.value, null, 2));
const shot = await send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync('C:/Users/aleks/Mod-Terminal/tests-original-ui.png', Buffer.from(shot.data, 'base64'));
console.log('ERRORS:', errs.length);
errs.slice(0, 15).forEach((e) => console.log('  ', e.slice(0, 300)));
ws.close();
