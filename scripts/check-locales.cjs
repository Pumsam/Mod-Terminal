'use strict';
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'src', 'lib', 'locales');
const en = JSON.parse(fs.readFileSync(path.join(dir, 'en.json'), 'utf8'));
const enKeys = Object.keys(en);
let failed = false;

for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  const keys = Object.keys(data);
  const missing = enKeys.filter((k) => !(k in data));
  const extra = keys.filter((k) => !(k in en));
  const empty = keys.filter((k) => !String(data[k] || '').trim());
  const broken = keys.filter((k) => /\uFFFD/.test(String(data[k])));
  // Плейсхолдеры должны совпадать с английскими.
  const placeholderMismatch = enKeys.filter((k) => {
    const a = (String(en[k]).match(/\{[a-z]+\}/gi) || []).sort().join(',');
    const b = (String(data[k] || '').match(/\{[a-z]+\}/gi) || []).sort().join(',');
    return a !== b;
  });
  console.log(file, 'keys=' + keys.length, missing.length ? `MISSING ${missing.length}` : '', extra.length ? `EXTRA ${extra.length}` : '', empty.length ? `EMPTY ${empty.length}` : '', broken.length ? `BROKEN ${broken.length}` : '', placeholderMismatch.length ? `PLACEHOLDERS ${placeholderMismatch.length}` : '');
  if (missing.length || extra.length || empty.length || broken.length || placeholderMismatch.length) {
    failed = true;
    for (const k of missing.slice(0, 5)) console.log('  missing', k);
    for (const k of extra.slice(0, 5)) console.log('  extra', k);
    for (const k of broken.slice(0, 5)) console.log('  broken', k, JSON.stringify(data[k]));
    for (const k of placeholderMismatch.slice(0, 5)) console.log('  placeholders', k, JSON.stringify(data[k]));
  }
}
process.exit(failed ? 1 : 0);
