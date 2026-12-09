; Оформление установщика MOD TERMINAL: тёмная тема и фирменные тексты.
!include "nsDialogs.nsh"
!define MUI_BGCOLOR "090B0F"
!define MUI_TEXTCOLOR "F1F0EB"
!define MUI_INSTFILESPAGE_COLORS "F1F0EB 090B0F"
!define MUI_HEADER_TRANSPARENT_TEXT

; Тексты страниц берутся из LangString по выбранному языку — иначе при
; русском языке в установщике оставался английский текст.
LangString MT_WELCOME 1033 "One place for mods from Thunderstore and mod.io.$\r$\n$\r$\nProfiles, optional translation, verified updates and 13 languages — ready to go.$\r$\n$\r$\nPress Next to install."
LangString MT_WELCOME 1049 "Всё в одном месте: моды Thunderstore и mod.io.$\r$\n$\r$\nПрофили, перевод по кнопке, проверенные обновления и 13 языков — готово к работе.$\r$\n$\r$\nНажмите «Далее» для установки."
LangString MT_WELCOME 1058 "Усе в одному місці: моди Thunderstore та mod.io.$\r$\n$\r$\nПрофілі, переклад за кнопкою, перевірені оновлення та 13 мов — готово.$\r$\n$\r$\nНатисніть «Далі» для встановлення."
LangString MT_WELCOME 1031 "Alles an einem Ort: Mods von Thunderstore und mod.io.$\r$\n$\r$\nProfile, Übersetzung auf Knopfdruck, geprüfte Updates und 13 Sprachen — bereit.$\r$\n$\r$\nWeiter klicken, um zu installieren."
LangString MT_WELCOME 1036 "Tout au même endroit : les mods Thunderstore et mod.io.$\r$\n$\r$\nProfils, traduction à la demande, mises à jour vérifiées et 13 langues — prêt.$\r$\n$\r$\nCliquez sur Suivant pour installer."
LangString MT_WELCOME 3082 "Todo en un lugar: mods de Thunderstore y mod.io.$\r$\n$\r$\nPerfiles, traducción bajo demanda, actualizaciones verificadas y 13 idiomas — listo.$\r$\n$\r$\nPulsa Siguiente para instalar."
LangString MT_WELCOME 1046 "Tudo em um só lugar: mods do Thunderstore e mod.io.$\r$\n$\r$\nPerfis, tradução sob demanda, atualizações verificadas e 13 idiomas — pronto.$\r$\n$\r$\nClique em Avançar para instalar."
LangString MT_WELCOME 1040 "Tutto in un posto: mod di Thunderstore e mod.io.$\r$\n$\r$\nProfili, traduzione su richiesta, aggiornamenti verificati e 13 lingue — pronto.$\r$\n$\r$\nPremi Avanti per installare."
LangString MT_WELCOME 1045 "Wszystko w jednym miejscu: mody Thunderstore i mod.io.$\r$\n$\r$\nProfile, tłumaczenie na żądanie, sprawdzone aktualizacje i 13 języków — gotowe.$\r$\n$\r$\nKliknij Dalej, aby zainstalować."
LangString MT_WELCOME 1055 "Her şey bir arada: Thunderstore ve mod.io modları.$\r$\n$\r$\nProfiller, isteğe bağlı çeviri, doğrulanmış güncellemeler ve 13 dil — hazır.$\r$\n$\r$\nKurulum için İleri'ye basın."
LangString MT_WELCOME 2052 "一站式管理：Thunderstore 与 mod.io 模组。$\r$\n$\r$\n配置文件、按需翻译、经过验证的更新和 13 种语言——准备就绪。$\r$\n$\r$\n点击“下一步”开始安装。"
LangString MT_WELCOME 1041 "Thunderstore と mod.io の MOD を一か所で管理。$\r$\n$\r$\nプロファイル、必要な時だけ翻訳、検証済みアップデート、13 言語に対応。$\r$\n$\r$\n「次へ」を押してインストールしてください。"
LangString MT_WELCOME 1042 "한 곳에서 Thunderstore와 mod.io 모드를 관리하세요.$\r$\n$\r$\n프로필, 필요할 때만 번역, 검증된 업데이트, 13개 언어 — 준비 완료.$\r$\n$\r$\n설치를 위해 다음을 누르세요."

LangString MT_FINISH_TITLE 1033 "Installation complete"
LangString MT_FINISH_TITLE 1049 "Установка завершена"
LangString MT_FINISH_TITLE 1058 "Встановлення завершено"
LangString MT_FINISH_TITLE 1031 "Installation abgeschlossen"
LangString MT_FINISH_TITLE 1036 "Installation terminée"
LangString MT_FINISH_TITLE 3082 "Instalación completada"
LangString MT_FINISH_TITLE 1046 "Instalação concluída"
LangString MT_FINISH_TITLE 1040 "Installazione completata"
LangString MT_FINISH_TITLE 1045 "Instalacja zakończona"
LangString MT_FINISH_TITLE 1055 "Kurulum tamamlandı"
LangString MT_FINISH_TITLE 2052 "安装完成"
LangString MT_FINISH_TITLE 1041 "インストールが完了しました"
LangString MT_FINISH_TITLE 1042 "설치가 완료되었습니다"

LangString MT_FINISH 1033 "MOD TERMINAL is ready. Open it from the desktop shortcut or the Start menu."
LangString MT_FINISH 1049 "MOD TERMINAL готов. Откройте его с ярлыка на рабочем столе или через меню «Пуск»."
LangString MT_FINISH 1058 "MOD TERMINAL готовий. Відкрийте його з ярлика на робочому столі або через меню «Пуск»."
LangString MT_FINISH 1031 "MOD TERMINAL ist bereit. Öffnen Sie es über die Verknüpfung auf dem Desktop oder im Startmenü."
LangString MT_FINISH 1036 "MOD TERMINAL est prêt. Ouvrez-le depuis le raccourci du bureau ou le menu Démarrer."
LangString MT_FINISH 3082 "MOD TERMINAL está listo. Ábrelo desde el acceso directo del escritorio o el menú Inicio."
LangString MT_FINISH 1046 "O MOD TERMINAL está pronto. Abra pelo atalho na área de trabalho ou pelo menu Iniciar."
LangString MT_FINISH 1040 "MOD TERMINAL è pronto. Aprilo dalla scorciatoia sul desktop o dal menu Start."
LangString MT_FINISH 1045 "MOD TERMINAL jest gotowy. Otwórz go z skrótu na pulpicie lub z menu Start."
LangString MT_FINISH 1055 "MOD TERMINAL hazır. Masaüstü kısayolundan veya Başlat menüsünden açın."
LangString MT_FINISH 2052 "MOD TERMINAL 已准备就绪。可从桌面快捷方式或开始菜单打开。"
LangString MT_FINISH 1041 "MOD TERMINAL の準備ができました。デスクトップのショートカットまたはスタート メニューから開いてください。"
LangString MT_FINISH 1042 "MOD TERMINAL이 준비되었습니다. 바탕 화면 바로가기 또는 시작 메뉴에서 여세요."

LangString MT_RUN 1033 "Launch MOD TERMINAL"
LangString MT_RUN 1049 "Запустить MOD TERMINAL"
LangString MT_RUN 1058 "Запустити MOD TERMINAL"
LangString MT_RUN 1031 "MOD TERMINAL starten"
LangString MT_RUN 1036 "Lancer MOD TERMINAL"
LangString MT_RUN 3082 "Iniciar MOD TERMINAL"
LangString MT_RUN 1046 "Iniciar o MOD TERMINAL"
LangString MT_RUN 1040 "Avvia MOD TERMINAL"
LangString MT_RUN 1045 "Uruchom MOD TERMINAL"
LangString MT_RUN 1055 "MOD TERMINAL'i başlat"
LangString MT_RUN 2052 "启动 MOD TERMINAL"
LangString MT_RUN 1041 "MOD TERMINAL を起動"
LangString MT_RUN 1042 "MOD TERMINAL 실행"

!ifndef BUILD_UNINSTALLER
  !define MUI_WELCOMEPAGE_TITLE "MOD TERMINAL"
  !define MUI_WELCOMEPAGE_TEXT "$(MT_WELCOME)"
  !define MUI_FINISHPAGE_TITLE "$(MT_FINISH_TITLE)"
  !define MUI_FINISHPAGE_TEXT "$(MT_FINISH)"
  !define MUI_FINISHPAGE_RUN_TEXT "$(MT_RUN)"
!endif

; Выбор языка показываем и при установке, и при удалении.
!define MUI_LANGDLL_REGISTRY_ROOT "HKCU"
!define MUI_LANGDLL_REGISTRY_KEY "Software\BONELABModTerminal"
!define MUI_LANGDLL_REGISTRY_VALUENAME "Installer Language"
!define MUI_LANGDLL_ALWAYSSHOW

; Close a running copy before the app itself tries to hand off an update.
!macro customInit
  ${if} ${isUpdated}
    nsExec::Exec `"$SYSDIR\taskkill.exe" /F /T /IM "${APP_EXECUTABLE_FILENAME}"`
    Pop $0
    Sleep 800
  ${endif}
!macroend

!macro customWelcomePage
  !insertmacro MUI_PAGE_WELCOME
!macroend

!ifndef BUILD_UNINSTALLER
  Var mtRunCheckbox

  !macro customFinishPage
    !define MUI_FINISHPAGE_RUN
    !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
    !define MUI_PAGE_CUSTOMFUNCTION_SHOW mtFinishShow
    !insertmacro MUI_PAGE_FINISH

    Function mtFinishShow
      System::Call 'user32::ShowWindow(p$mui.FinishPage.Run, i0)'
      ${NSD_CreateButton} 120u 115u 195u 16u "[x] $(MT_RUN)"
      Pop $mtRunCheckbox
      SetCtlColors $mtRunCheckbox "${MUI_TEXTCOLOR}" "${MUI_BGCOLOR}"
      ${NSD_OnClick} $mtRunCheckbox mtRunToggle
      ${NSD_SetFocus} $mtRunCheckbox
    FunctionEnd

    Function mtRunToggle
      SendMessage $mui.FinishPage.Run 0x00F0 0 0 $0
      ${If} $0 == 1
        SendMessage $mui.FinishPage.Run 0x00F1 0 0
        ${NSD_SetText} $mtRunCheckbox "[ ] $(MT_RUN)"
      ${Else}
        SendMessage $mui.FinishPage.Run 0x00F1 1 0
        ${NSD_SetText} $mtRunCheckbox "[x] $(MT_RUN)"
      ${EndIf}
    FunctionEnd
  !macroend

  Function StartApp
    ExecShell "open" "$INSTDIR\Mod Terminal.exe"
  FunctionEnd
!endif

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
