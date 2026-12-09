'use strict';

// Заменяет русские системные сообщения main-процесса на двуязычные через tr(en, ru).
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'electron', 'main.cjs');
let src = fs.readFileSync(file, 'utf8');

const pairs = [
  [`line('ПРОГРАММА ЗАПУЩЕНА — ЖДЁМ ОБНОВЛЕНИЯ КАТАЛОГА', 'good');`,
   `line(tr('APP STARTED - WAITING FOR CATALOG', 'ПРОГРАММА ЗАПУЩЕНА — ЖДЁМ ОБНОВЛЕНИЯ КАТАЛОГА'), 'good');`],
  [`'Ищем файл мода'`, `tr('Resolving mod file', 'Ищем файл мода')`],
  [`'Нет ссылки для скачивания'`, `tr('No download URL available', 'Нет ссылки для скачивания')`],
  [`isTs ? 'Скачиваем с Thunderstore' : 'Скачиваем с mod.io'`,
   `isTs ? tr('Downloading from Thunderstore', 'Скачиваем с Thunderstore') : tr('Downloading from mod.io', 'Скачиваем с mod.io')`],
  ['`ЗАГРУЗКА  ${mod.name}`', '`${tr(\'DOWNLOADING\', \'ЗАГРУЗКА\')}  ${mod.name}`'],
  [`'Определяем содержимое архива'`, `tr('Reading archive', 'Определяем содержимое архива')`],
  [`'Папка игры не выбрана'`, `tr('Game folder is not set', 'Папка игры не выбрана')`],
  [`'Папка модов не выбрана'`, `tr('Mods folder is not set', 'Папка модов не выбрана')`],
  ['`ЗАМЕНА  ${mod.name} — старые файлы удалены`',
   '`${tr(\'REPLACING\', \'ЗАМЕНА\')}  ${mod.name}${tr(\' - old files removed\', \' — старые файлы удалены\')}`'],
  ['`MODINFO  ${mod.name} — файл учёта создан`',
   '`MODINFO  ${mod.name}${tr(\' - metadata file created\', \' — файл учёта создан\')}`'],
  ["`${options.replace ? 'ОБНОВЛЕНО' : 'ГОТОВО'}  ${mod.name} → ${result.kind === 'asset' ? 'папка модов игры' : 'папка BONELAB'}`",
   "`${options.replace ? tr('UPDATED', 'ОБНОВЛЕНО') : tr('DONE', 'ГОТОВО')}  ${mod.name} → ${result.kind === 'asset' ? tr('game mods folder', 'папка модов игры') : tr('BONELAB folder', 'папка BONELAB')}`"],
  ['`Файлов: ${result.files.length}`', '`${tr(\'Files\', \'Файлов\')}: ${result.files.length}`'],
  [`notify(options.replace ? 'Мод обновлён' : 'Мод установлен', mod.name)`,
   `notify(options.replace ? tr('Mod updated', 'Мод обновлён') : tr('Mod installed', 'Мод установлен'), mod.name)`],
  [`return n + ' Б';`, `return n + ' B';`],
  [`return (n / 1024).toFixed(0) + ' КБ';`, `return (n / 1024).toFixed(0) + ' KB';`],
  [`return (n / 1024 / 1024).toFixed(1) + ' МБ';`, `return (n / 1024 / 1024).toFixed(1) + ' MB';`],
  [`'Уже в очереди'`, `tr('Already in queue', 'Уже в очереди')`],
  ['`ЗАВИСИМОСТЬ  ${dep} — нет в каталоге`', '`DEPENDENCY  ${dep}${tr(\' - not in catalog\', \' — нет в каталоге\')}`'],
  [`'ЗАВИСИМОСТЬ  MelonLoader уже установлен — пропускаем'`,
   `tr('DEPENDENCY  MelonLoader already installed - skipped', 'ЗАВИСИМОСТЬ  MelonLoader уже установлен — пропускаем')`],
  ['`ЗАВИСИМОСТЬ  ${dep.name} не установилась: ${e.message}`',
   '`DEPENDENCY  ${dep.name}${tr(\' failed: \', \' не установилась: \')}${e.message}`'],
  ['`ОШИБКА  ${mod.name}: ${e.message}`', '`${tr(\'FAIL\', \'ОШИБКА\')}  ${mod.name}: ${e.message}`'],
  [`'Нет ссылки на установщик'`, `tr('No installer URL', 'Нет ссылки на установщик')`],
  [`'Некорректная ссылка'`, `tr('Invalid URL', 'Некорректная ссылка')`],
  [`'Ссылка должна использовать HTTPS'`, `tr('The URL must use HTTPS', 'Ссылка должна использовать HTTPS')`],
  [`'Контрольная сумма не совпала — файл не запущен'`, `tr('Checksum mismatch - file not started', 'Контрольная сумма не совпала — файл не запущен')`],
  [`line('ОБНОВЛЕНИЕ  контрольная сумма совпала', 'good');`, `line(tr('UPDATE  checksum verified', 'ОБНОВЛЕНИЕ  контрольная сумма совпала'), 'good');`],
  [`line('ОБНОВЛЕНИЕ  манифест без контрольной суммы', 'warn');`, `line(tr('UPDATE  manifest has no checksum', 'ОБНОВЛЕНИЕ  манифест без контрольной суммы'), 'warn');`],
  ['line(`ОБНОВЛЕНИЕ  загружено, запускаем установщик`, \'good\');', 'line(tr(\'UPDATE  downloaded, starting installer\', \'ОБНОВЛЕНИЕ  загружено, запускаем установщик\'), \'good\');'],
  [`line('НАСТРОЙКИ  сохранены', 'info');`, `line(tr('SETTINGS  saved', 'НАСТРОЙКИ  сохранены'), 'info');`],
  ["line(found ? `НАСТРОЙКИ  папка игры найдена: ${found}` : 'НАСТРОЙКИ  папку игры найти не удалось', found ? 'good' : 'warn');",
   "line(found ? `SETTINGS  game folder found: ${found}` : tr('SETTINGS  game folder not found', 'НАСТРОЙКИ  папку игры найти не удалось'), found ? 'good' : 'warn');"],
  [`'BONELAB.exe не найден в этой папке'`, `tr('BONELAB.exe not found in that folder', 'BONELAB.exe не найден в этой папке')`],
  ['line(`ЗАПУСК  ${full}`, \'good\');', 'line(`${tr(\'LAUNCH\', \'ЗАПУСК\')}  ${full}`, \'good\');'],
  ['line(`СИНХРОНИЗАЦИЯ  Thunderstore: ${r.items.length} модов`, \'good\');', 'line(`SYNC  Thunderstore: ${r.items.length} ${tr(\'mods\', \'модов\')}`, \'good\');'],
  ['line(`СИНХРОНИЗАЦИЯ  Thunderstore не ответил: ${e.message}`, \'bad\');', 'line(`${tr(\'SYNC\', \'СИНХРОНИЗАЦИЯ\')}  Thunderstore: ${e.message}`, \'bad\');'],
  [`line('СИНХРОНИЗАЦИЯ  mod.io пропущена — нет API-ключа', 'warn');`, `line(tr('SYNC  mod.io skipped - no API key', 'СИНХРОНИЗАЦИЯ  mod.io пропущена — нет API-ключа'), 'warn');`],
  ['line(`СИНХРОНИЗАЦИЯ  mod.io: получено ${count}…`, \'info\');', 'line(`SYNC  mod.io: ${count}…`, \'info\');'],
  ['line(`СИНХРОНИЗАЦИЯ  mod.io: ${r.items.length} модов`, \'good\');', 'line(`SYNC  mod.io: ${r.items.length} ${tr(\'mods\', \'модов\')}`, \'good\');'],
  ['line(`СИНХРОНИЗАЦИЯ  mod.io не ответил: ${e.message}`, \'bad\');', 'line(`${tr(\'SYNC\', \'СИНХРОНИЗАЦИЯ\')}  mod.io: ${e.message}`, \'bad\');'],
  [`'Мод не найден в каталоге. Обновите список.'`, `tr('Mod not found in catalog. Refresh the list.', 'Мод не найден в каталоге. Обновите список.')`],
  [`'Мод не установлен'`, `tr('Mod is not installed', 'Мод не установлен')`],
  ['line(`УДАЛЕНИЕ  ${rec.name}`, \'warn\');', 'line(`${tr(\'DELETED\', \'УДАЛЕНИЕ\')}  ${rec.name}`, \'warn\');'],
  ['line(`УДАЛЕНИЕ  ${removed} модов mod.io`, \'warn\');', 'line(`${tr(\'DELETED\', \'УДАЛЕНИЕ\')}  ${removed} mod.io ${tr(\'mods\', \'модов\')}`, \'warn\');'],
  ["line(`${rec.disabled ? 'ВКЛЮЧЕН  ' : 'ВЫКЛЮЧЕН  '} ${rec.name}`, 'info');", "line(`${rec.disabled ? tr('ENABLED  ', 'ВКЛЮЧЕН  ') : tr('DISABLED  ', 'ВЫКЛЮЧЕН  ')} ${rec.name}`, 'info');"],
];

let missing = 0;
for (const [from, to] of pairs) {
  if (!src.includes(from)) {
    console.log('NOT FOUND:', from.slice(0, 90));
    missing++;
    continue;
  }
  src = src.split(from).join(to);
}

// Помощник перевода по текущему языку интерфейса.
const helper = `function tr(en, ru) {
  return store.get('language') === 'ru' ? ru : en;
}

function send(channel, payload) {`;
src = src.replace('function send(channel, payload) {', helper);

fs.writeFileSync(file, src);
console.log('Applied. Missing:', missing);
