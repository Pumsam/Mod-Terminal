'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const AdmZip = require('adm-zip');
const { analyze, extractArchive } = require('../electron/installer.cjs');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'blmt-'));
const zipPath = path.join(tmp, 'probe.zip');
const game = path.join(tmp, 'game');
const asset = path.join(tmp, 'localLow');
fs.mkdirSync(game, { recursive: true });
fs.mkdirSync(asset, { recursive: true });

function run(title, entries, meta, expect) {
  const zip = new AdmZip();
  for (const [name, body] of entries) zip.addFile(name, Buffer.from(body));
  zip.writeZip(zipPath);
  const plan = analyze(entries.map((e) => e[0]), meta);
  const result = extractArchive(zipPath, plan, { game, asset });
  const written = result.files.map((f) => path.relative(path.dirname(f), f)).join(', ');
  const okKind = plan.kind === expect.kind;
  const okFile = expect.file ? result.files.some((f) => f.endsWith(expect.file)) : true;
  const okSkip = expect.no ? !result.files.some((f) => f.includes(expect.no)) : true;
  console.log(`${okKind && okFile && okSkip ? 'PASS' : 'FAIL'}  ${title} :: ${plan.kind} :: ${written}`);
  if (!okKind || !okFile || !okSkip) process.exitCode = 1;
}

run('code mod', [['manifest.json', '{}'], ['Mods/BoneLib.dll', 'dll'], ['README.md', 'x']], {}, { kind: 'code', file: 'BoneLib.dll' });
run('bonelab branch', [['For BONELAB/Mods/Hit.dll', 'a'], ['For BONEWORKS/Mods/Hit.dll', 'b']], {}, { kind: 'code', file: 'Hit.dll', no: 'BONEWORKS' });
run('mod.io asset', [['MyAvatar/avatar.json', '{}'], ['MyAvatar/icon.png', 'png']], {}, { kind: 'asset', file: 'avatar.json' });
run('flat dll', [['manifest.json', '{}'], ['SomeMod.dll', 'dll']], {}, { kind: 'code', file: 'SomeMod.dll' });
run('loader', [['MelonLoader/net6/MelonLoader.dll', 'dll'], ['manifest.json', '{}']], { isLoader: true }, { kind: 'loader', file: 'MelonLoader.dll' });
run('asset with Mods wrapper', [['Mods/avatar.json', '{}']], {}, { kind: 'asset', file: 'avatar.json' });
run('mod.io keeps its folder', [['Caprisun.PG3D/a.bundle', 'x'], ['Caprisun.PG3D/m.pallet.json', '{}']], { preserveRoot: true, wrapFolder: 'Author.Name' }, { kind: 'asset', file: 'a.bundle' });
run('mod.io flat gets wrapper', [['a.bundle', 'x'], ['m.pallet.json', '{}']], { preserveRoot: true, wrapFolder: 'Author.Name' }, { kind: 'asset', file: 'a.bundle' });

const wrapped = analyze(['a.bundle'], { preserveRoot: true, wrapFolder: 'Author.Name' });
console.log(wrapped.mappings[0].rel === path.join('Author.Name', 'a.bundle') ? 'PASS  wrapper path' : 'FAIL  wrapper path: ' + wrapped.mappings[0].rel);
if (wrapped.mappings[0].rel !== path.join('Author.Name', 'a.bundle')) process.exitCode = 1;

fs.rmSync(tmp, { recursive: true, force: true });
