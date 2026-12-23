// Verify motion semantics, settings icon and renderer cost via CDP.
const t = await (await fetch('http://127.0.0.1:9222/json')).json();
const p = t.find((x) => x.type === 'page');
const ws = new WebSocket(p.webSocketDebuggerUrl);
let id = 0; const pend = new Map(); const errs = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(m.params.exceptionDetails));
};
await new Promise((r) => ws.onopen = r);
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
await send('Runtime.enable');
const evalJs = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true });
  return r.result.value;
};
const probe = `(() => {
  const s = getComputedStyle(document.documentElement);
  const card = document.querySelector('.mod-card, .library-card, .tool-btn');
  return {
    mode: document.querySelector('.app-shell')?.className.match(/motion-\\w+/)?.[0] || 'full',
    dur1: s.getPropertyValue('--dur-1').trim(), dur2: s.getPropertyValue('--dur-2').trim(),
    motion1: s.getPropertyValue('--motion-1').trim(), motion2: s.getPropertyValue('--motion-2').trim(),
    cardTransition: card ? getComputedStyle(card).transitionDuration : '-',
    ambientFilter: getComputedStyle(document.querySelector('.ambient-a')).filter,
    railBackdrop: getComputedStyle(document.querySelector('.app-rail')).backdropFilter,
    toolbarBackdrop: getComputedStyle(document.querySelector('.toolbar')).backdropFilter
  };
})()`;
console.log('FULL:', await evalJs(probe));
await evalJs(`{ const sh=document.querySelector('.app-shell'); sh.classList.remove('motion-calm'); sh.classList.add('motion-calm'); }`);
console.log('CALM:', await evalJs(probe));
await evalJs(`{ const sh=document.querySelector('.app-shell'); sh.classList.remove('motion-calm'); }`);
console.log('ERRORS:', errs.length);
ws.close();
