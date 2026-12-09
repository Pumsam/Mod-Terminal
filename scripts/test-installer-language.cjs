'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const installer = read('build/installer.nsh');
const pkg = JSON.parse(read('package.json'));

// The selected NSIS language, not hard-coded English, drives every custom page.
for (const name of ['MT_WELCOME', 'MT_FINISH_TITLE', 'MT_FINISH', 'MT_RUN']) {
  assert.match(installer, new RegExp(`LangString ${name} 1033 `), `${name}: English fallback`);
  assert.match(installer, new RegExp(`LangString ${name} 1049 `), `${name}: Russian`);
  // Other shipped languages receive their own localization as well.
  assert.match(installer, new RegExp(`LangString ${name} 1058 `), `${name}: Ukrainian`);
  assert.match(installer, new RegExp(`LangString ${name} 1031 `), `${name}: German`);
  assert.match(installer, new RegExp(`LangString ${name} 1036 `), `${name}: French`);
}

assert.ok(!installer.includes('!define MUI_WELCOMEPAGE_TEXT "One place'));
assert.ok(!installer.includes('!define MUI_FINISHPAGE_TITLE "Installation complete"'));
assert.ok(!installer.includes('!define MUI_FINISHPAGE_TEXT "MOD TERMINAL is ready.'));
assert.ok(!installer.includes('!define MUI_FINISHPAGE_RUN_TEXT "Launch MOD TERMINAL"'));

assert.match(installer, /!define MUI_WELCOMEPAGE_TEXT "\$\(MT_WELCOME\)"/);
assert.match(installer, /!define MUI_FINISHPAGE_TITLE "\$\(MT_FINISH_TITLE\)"/);
assert.match(installer, /!define MUI_FINISHPAGE_TEXT "\$\(MT_FINISH\)"/);
assert.match(installer, /!define MUI_FINISHPAGE_RUN_TEXT "\$\(MT_RUN\)"/);
assert.match(installer, /!define MUI_LANGDLL_REGISTRY_ROOT/);
assert.match(installer, /!define MUI_LANGDLL_REGISTRY_KEY/);
assert.match(installer, /!define MUI_LANGDLL_REGISTRY_VALUENAME/);
assert.match(installer, /!define MUI_LANGDLL_ALWAYSSHOW/);
assert.match(installer, /!macro customUnInit[\s\S]*MUI_UNGETLANGUAGE[\s\S]*!macroend/);
// Updates launched by older versions must close a still-running copy reliably.
assert.match(installer, /!macro customInit[\s\S]*\$\{isUpdated\}[\s\S]*taskkill[\s\S]*\/F \/T \/IM[\s\S]*APP_EXECUTABLE_FILENAME[\s\S]*!macroend/);

// Installer-only customization must not leak hard-coded installer text into uninstaller pages.
const uninstallerScope = /!ifndef BUILD_UNINSTALLER[\s\S]*!define MUI_WELCOMEPAGE_TITLE[\s\S]*!define MUI_FINISHPAGE_RUN_TEXT[\s\S]*!endif/;
assert.match(installer, uninstallerScope);

// Keep a clearly rendered checked/unchecked checkbox while retaining NSIS's checked run action.
assert.match(installer, /!define MUI_FINISHPAGE_RUN\b/);
assert.match(installer, /!define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"/);
assert.match(installer, /!define MUI_PAGE_CUSTOMFUNCTION_SHOW mtFinishShow/);
assert.match(installer, /!insertmacro MUI_PAGE_FINISH/);
assert.match(installer, /ShowWindow\(p\$mui\.FinishPage\.Run, i0\)/);
assert.match(installer, /\$\{NSD_CreateButton\}.*\[x\] \$\(MT_RUN\)/);
assert.match(installer, /\$\{NSD_SetText\} \$mtRunCheckbox "\[ \] \$\(MT_RUN\)"/);
assert.match(installer, /\$\{NSD_SetText\} \$mtRunCheckbox "\[x\] \$\(MT_RUN\)"/);
assert.match(installer, /SetCtlColors \$mtRunCheckbox "\$\{MUI_TEXTCOLOR\}" "\$\{MUI_BGCOLOR\}"/);
assert.match(installer, /SendMessage \$mui\.FinishPage\.Run 0x00F0/);
assert.match(installer, /SendMessage \$mui\.FinishPage\.Run 0x00F1 0/);
assert.match(installer, /SendMessage \$mui\.FinishPage\.Run 0x00F1 1/);
assert.match(installer, /\$\{NSD_OnClick\} \$mtRunCheckbox mtRunToggle/);
assert.match(installer, /Function StartApp/);
assert.match(installer, /\$INSTDIR\\Mod Terminal\.exe/);

assert.strictEqual(pkg.build.nsis.multiLanguageInstaller, true);
assert.strictEqual(pkg.build.nsis.displayLanguageSelector, true);
assert.strictEqual(pkg.build.nsis.runAfterFinish, true);
assert.ok(pkg.build.nsis.installerLanguages.includes('en_US'));
assert.ok(pkg.build.nsis.installerLanguages.includes('ru_RU'));
assert.ok(pkg.build.nsis.installerLanguages.includes('uk_UA'));
assert.ok(pkg.build.nsis.installerLanguages.includes('de_DE'));
assert.ok(pkg.build.nsis.installerLanguages.includes('fr_FR'));
assert.ok(pkg.build.nsis.installerLanguages.includes('es_ES'));
assert.ok(pkg.build.nsis.installerLanguages.includes('pt_BR'));
assert.ok(pkg.build.nsis.installerLanguages.includes('it_IT'));
assert.ok(pkg.build.nsis.installerLanguages.includes('pl_PL'));
assert.ok(pkg.build.nsis.installerLanguages.includes('tr_TR'));
assert.ok(pkg.build.nsis.installerLanguages.includes('zh_CN'));
assert.ok(pkg.build.nsis.installerLanguages.includes('ja_JP'));
assert.ok(pkg.build.nsis.installerLanguages.includes('ko_KR'));

console.log('PASS  installer + uninstaller language setup; visible localized checked checkbox');
