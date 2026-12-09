; Оформление установщика MOD TERMINAL: тёмная тема и фирменные тексты.
!define MUI_BGCOLOR "090B0F"
!define MUI_TEXTCOLOR "F1F0EB"
!define MUI_INSTFILESPAGE_COLORS "F1F0EB 090B0F"
!define MUI_HEADER_TRANSPARENT_TEXT

!define MUI_WELCOMEPAGE_TITLE "MOD TERMINAL"
!define MUI_WELCOMEPAGE_TEXT "One place for mods from Thunderstore and mod.io.$\r$\n$\r$\nProfiles, optional translation, verified updates and 13 languages — ready to go.$\r$\n$\r$\nPress Next to install."
!define MUI_FINISHPAGE_TITLE "Installation complete"
!define MUI_FINISHPAGE_TEXT "MOD TERMINAL is ready. Open it from the desktop shortcut or the Start menu."
!define MUI_FINISHPAGE_RUN_TEXT "Launch MOD TERMINAL"

; Выбор языка показываем и при установке, и при удалении.
!define MUI_LANGDLL_REGISTRY_ROOT "HKCU"
!define MUI_LANGDLL_REGISTRY_KEY "Software\BONELABModTerminal"
!define MUI_LANGDLL_REGISTRY_VALUENAME "Installer Language"
!define MUI_LANGDLL_ALWAYSSHOW

!macro customWelcomePage
  !insertmacro MUI_PAGE_WELCOME
!macroend

!macro customUnInit
  !insertmacro MUI_UNGETLANGUAGE
!macroend

; Если установку запустил апдейтер, открываем приложение снова.
!macro customInstall
  ${If} ${FileExists} "$APPDATA\BONE-LAB-MOD-TERMINAL\downloads\relaunch.flag"
    Delete "$APPDATA\BONE-LAB-MOD-TERMINAL\downloads\relaunch.flag"
    Exec '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
  ${EndIf}
!macroend
