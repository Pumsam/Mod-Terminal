'use strict';

// Генерирует переводы интерфейса с английского на остальные языки.
// Уже существующие строки не трогает, поэтому ru.json (ручной) сохраняется как есть.
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'src', 'lib', 'locales');
const en = JSON.parse(fs.readFileSync(path.join(dir, 'en.json'), 'utf8'));

const TARGETS = {
  ru: 'ru', uk: 'uk', de: 'de', fr: 'fr', es: 'es', pt: 'pt', it: 'it',
  pl: 'pl', tr: 'tr', 'zh-CN': 'zh-CN', ja: 'ja', ko: 'ko',
};

const SEP = '\n\n888888888888\n\n';
const UA = 'BONELAB-Mod-Terminal/1.1 (+locale build)';

// Плейсхолдеры заменяются числовыми маркерами: переводчики цифры не трогают.
function protect(text) {
  const map = [];
  const out = String(text).replace(/\{[a-z]+\}/gi, (m) => {
    map.push(m);
    return ` 77${map.length + 10}77 `;
  });
  return { out, map };
}
function restore(text, map) {
  return text.replace(/77\s*(\d+)\s*77/g, (m, n) => {
    const i = Number(n) - 11;
    return map[i] !== undefined ? map[i] : m;
  });
}
function placeholdersOf(text) {
  return (String(text).match(/\{[a-z]+\}/gi) || []).sort().join(',');
}

async function translateChunk(chunk, target) {
  const prepared = chunk.map(protect);
  const query = prepared.map((p) => p.out).join(SEP);
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(target)}&dt=t&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  const translated = (data[0] || []).map((p) => p[0] || '').join('');
  let parts = translated.split(SEP);
  if (parts.length !== chunk.length) parts = translated.split(/\b\d{12}\b/);
  if (parts.length !== chunk.length) return null;
  return parts.map((p, i) => {
    const value = restore(p.trim(), prepared[i].map);
    return placeholdersOf(value) === placeholdersOf(chunk[i]) ? value : null;
  });
}

async function translateOne(text, target) {
  const prepared = protect(text);
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(target)}&dt=t&q=${encodeURIComponent(prepared.out)}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  const translated = (data[0] || []).map((p) => p[0] || '').join('');
  const value = restore(translated.trim(), prepared.map);
  return placeholdersOf(value) === placeholdersOf(text) ? value : null;
}

async function translateAll() {
  for (const [code, target] of Object.entries(TARGETS)) {
    const file = path.join(dir, code + '.json');
    let existing = {};
    try { existing = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { /* new language */ }
    const missing = Object.keys(en).filter((k) => !(k in existing) && en[k].trim());
    if (!missing.length) { console.log(code, 'up to date'); continue; }

    const out = Object.assign({}, existing);
    let done = 0;
    let group = [];
    let size = 0;
    const flush = async () => {
      if (!group.length) return;
      let result = null;
      for (let attempt = 0; attempt < 2 && !result; attempt++) {
        try { result = await translateChunk(group.map((k) => en[k]), target); } catch (e) { /* retry */ }
      }
      if (result) {
        for (let i = 0; i < group.length; i++) {
          if (result[i]) { out[group[i]] = result[i]; done++; }
          else {
            try {
              const one = await translateOne(en[group[i]], target);
              if (one) { out[group[i]] = one; done++; }
            } catch (_) { /* останется английский */ }
          }
        }
      } else {
        for (const k of group) {
          try {
            const one = await translateOne(en[k], target);
            if (one) { out[k] = one; done++; }
          } catch (_) { /* skip */ }
        }
      }
      fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
      group = []; size = 0;
    };
    for (const k of missing) {
      const len = en[k].length + SEP.length;
      if (group.length && size + len > 2600) await flush();
      group.push(k);
      size += len;
    }
    await flush();
    console.log(code, `translated ${done}/${missing.length}`);
  }
}

translateAll().catch((e) => { console.error(e); process.exit(1); });
