'use strict';
const fs = require('fs');
const path = require('path');

const files = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name);
    if (e.isDirectory()) walk(f);
    else if (/\.(jsx|js)$/.test(e.name)) files.push(f);
  }
};
walk(path.join(__dirname, '..', 'src'));

const re = /['`"]([^'`"]*[А-Яа-яЁё][^'`"]*)['`"]/g;
let total = 0;
for (const f of files) {
  const t = fs.readFileSync(f, 'utf8');
  const matches = [...t.matchAll(re)].map((m) => m[1]);
  total += matches.length;
  console.log(path.relative(process.cwd(), f), matches.length);
  for (const s of matches) console.log('   ', JSON.stringify(s).slice(0, 110));
}
console.log('TOTAL', total);
