# Mod Terminal

**Version 1.3.0** — a desktop mod manager for **BONELAB** on Windows. It brings **Thunderstore** and **mod.io** into one feed and installs mods into the game with one click.

[Русская версия ниже ↓](#русский)

---

## English

### Features
- Unified Thunderstore + mod.io catalog with pagination, local cache, search, filters, screenshots, tags, versions, sizes and update checks.
- One-click installation with content-based placement and automatic Thunderstore dependencies.
- Safe archive validation: path traversal, absolute paths, duplicate entries, symlinks, encrypted/unsupported entries and zip-bomb/resource-limit checks; output is staged before an old version is replaced.
- Finds existing Thunderstore DLLs and mod.io folders; enable/disable/remove; launch the game; profiles; quick game switching.
- mod.io **Device Login**; subscribe/unsubscribe in catalog and installed views; installing a mod.io mod best-effort auto-subscribes when OAuth login is connected. A read-only API key works for reading when login is not connected.
- **Installed mod.io unsubscribe:** every locally installed mod.io mod that is currently subscribed has an unsubscribe button; unsubscribe does not uninstall local files.
- 13 interface languages. English is the default.
- Optional translation of one mod description. **Nothing is translated automatically.** Pressing **Translate** sends only that description to third-party translation services (Google translation endpoints / MyMemory fallback), subject to their policies; original remains available; results are cached locally. No other app text or account data is sent for translation.
- **Auto-update:** checks a signed version-pinned manifest on startup; requires an Ed25519 signature, trusted `github.com/Pumsam/Mod-Terminal` release URL, required SHA-256, trusted HTTPS redirects, and verified artifact bytes. The renderer cannot choose update URL/checksum or invoke an arbitrary installer. Apply the update with one button.

### Security
- Electron renderer has `sandbox`, `contextIsolation`, disabled Node integration; no remote renderer code.
- Restrictive Content Security Policy; denied renderer-created windows and untrusted navigation/redirects; HTTP(S) external links only; no webviews or renderer permissions.
- Every IPC invoke checks the trusted main frame and renderer URL; only a small renderer bridge is exposed; renderer receives no API key, OAuth access token, refresh token or plaintext secret; legacy token/email login IPC is not exposed.
- Per-Windows-user app data. Secrets at rest use Electron `safeStorage` (Windows DPAPI) in encrypted form. If secure encryption is unavailable, saving secrets fails; there is no silent plaintext fallback. Encrypted legacy secrets are migrated when possible; unreadable secrets are cleared.
- Release hygiene: tests cover archive attacks/limits, renderer isolation, IPC, secret storage, mod.io subscription state, Device Login, updater verification, all 13 locales, build output; dependency audit is part of release checks.
- **Not claimed:** full safety for untrusted third-party mods, or OS-level Windows Authenticode signing unless a trusted certificate is separately provisioned. App-level update authentication does not replace SmartScreen/code-signing. A published release must include matching source, artifacts, checksums, signatures, verified version metadata and audit results.

### Installation
1. Download `Mod-Terminal-Setup-1.3.0.exe` from [Releases](https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.0).
2. Run it and choose your language and installation folder.
3. Start **Mod Terminal** from the desktop shortcut.
4. Open **Settings → mod.io** and enter your own API key from <https://mod.io/me/access>. Request **read** scope; subscriptions use **Log in with mod.io**. The key remains on your PC, encrypted with Windows DPAPI; it is not embedded in the app or sent to any server except mod.io.

For code mods, BONELAB must already have MelonLoader installed. The loader is also available in the app catalog.

### Build from source
Requires Node.js 20+, npm, Windows, and Git.

```bat
npm ci
npm test
npm run build
npm run dist
```

The installer is written to `release\Mod-Terminal-Setup-1.3.0.exe`. `npm run dist` creates `release\latest.json`; set `MOD_TERMINAL_UPDATE_PRIVATE_KEY_FILE` to the release Ed25519 private key and `MOD_TERMINAL_REQUIRE_SIGNED_UPDATE=1` to produce a signed update manifest. Never commit or log that private key. Publish matching source, the installer, `latest.json`, SHA-256 and verification results to `v1.3.0`; push `latest.json` to `main`.

Windows Authenticode is separate: provide `CSC_LINK` / `CSC_KEY_PASSWORD` or `WIN_CSC_LINK` / `WIN_CSC_KEY_PASSWORD`, or a trusted `CSC_NAME` / `WIN_CSC_NAME`, before building if OS-level code signing is required. Do not claim Authenticode without checking `Get-AuthenticodeSignature`.

---

## Русский

**Mod Terminal 1.3.0** — десктопный менеджер модов для **BONELAB** на Windows. Он объединяет **Thunderstore** и **mod.io** в одну ленту и ставит моды в игру в один клик.

### Что умеет
- Единый каталог Thunderstore + mod.io: поиск, фильтры, теги, скриншоты, версии, размеры, локальный кэш, проверка обновлений.
- Установка в один клик по содержимому архива; автоматические зависимости Thunderstore.
- Проверка архивов: защита от выхода за папку, абсолютных путей, дубликатов, symlink, зашифрованных и неподдерживаемых записей, zip-бомб и превышения лимитов; новая версия сначала полностью проверяется и распаковывается во временное место.
- Поиск уже установленных модов; включение/выключение/удаление; запуск игры; профили; быстрое переключение игр.
- **mod.io Device Login**; подписка/отписка в каталоге и во вкладке установленных; автоматическая подписка при установке mod.io по возможности, если выполнен OAuth-вход. Режим только API key позволяет читать без входа.
- **Отписка установленных:** для каждого установленного мода mod.io, на который есть подписка, доступна кнопка отписки. Отписка не удаляет файлы мода.
- 13 языков интерфейса; по умолчанию английский.
- Необязательный перевод одного описания мода. **Ничего не переводится автоматически.** Кнопка «Перевести» отправляет только это описание сторонним сервисам перевода (Google translation endpoints / MyMemory fallback) с учётом их правил; оригинал сохраняется; результат кэшируется локально. Остальной текст приложения и данные аккаунта для перевода не отправляются.
- **Автообновление:** при запуске проверяется подписанный манифест для точной версии. Обязательны подпись Ed25519, доверенный адрес `github.com/Pumsam/Mod-Terminal`, SHA-256, доверенные HTTPS-редиректы и сверка байтов. Renderer не может выбрать URL/checksum или запустить произвольный installer. Обновление ставится одной кнопкой.

### Безопасность
- Electron renderer: `sandbox`, `contextIsolation`, отключён Node; внешний код renderer не загружается.
- Строгая Content Security Policy; запрет renderer-created windows, недоверенных navigation/redirect; только HTTP(S) external links; без webviews и permissions renderer.
- Каждый IPC invoke проверяет доверенный main frame и URL renderer; минимальный renderer bridge; renderer не получает API key, OAuth access token, refresh token или plaintext secrets; legacy token/email login не exposed.
- Данные приложения хранятся отдельно для каждой учётной записи Windows. Секреты at rest зашифрованы Electron `safeStorage` (Windows DPAPI); если secure encryption недоступна, сохранение секрета завершается ошибкой, silent plaintext fallback нет. Старые зашифрованные секреты мигрируются; нечитаемые очищаются.
- Проверяются архивы, renderer, IPC, secrets, mod.io, Device Login, updater, 13 локали и production build; `npm audit` включён в release checks.
- **Не заявляется:** полная безопасность при запуске любых сторонних модов или OS-level Windows Authenticode без отдельно выданного доверенного сертификата. App-level update authentication не заменяет SmartScreen/code-signing. Публичный релиз должен содержать matching source, artifacts, checksums, signatures, verified version metadata и audit results.

### Установка
1. Скачайте `Mod-Terminal-Setup-1.3.0.exe` из [Releases](https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.0).
2. Запустите, выберите язык и папку установки.
3. Откройте **Mod Terminal** с ярлыка.
4. В **Настройках → mod.io** введите свой API key с <https://mod.io/me/access>. Достаточно прав на чтение (**READ**); для подписок нажмите **Войти в mod.io**. Ключ остаётся на вашем ПК, зашифрованным Windows DPAPI; он не встроен в приложение и никому, кроме mod.io, не отправляется.

Для код-модов в BONELAB должен быть установлен MelonLoader. Сам загрузчик есть в каталоге.

### Сборка
Нужны Node.js 20+, npm, Windows, Git.

```bat
npm ci
npm test
npm run build
npm run dist
```

Installer: `release\Mod-Terminal-Setup-1.3.0.exe`. Для подписанного update manifest задайте `MOD_TERMINAL_UPDATE_PRIVATE_KEY_FILE` (Ed25519 private key) и `MOD_TERMINAL_REQUIRE_SIGNED_UPDATE=1`. Не коммитьте и не логируйте private key. Публикуйте matching source, installer, `latest.json`, SHA-256 и verification results в `v1.3.0`; `latest.json` должен быть в `main`. OS-level Windows Authenticode требует отдельного `CSC_LINK` / `CSC_KEY_PASSWORD`, `WIN_CSC_LINK` / `WIN_CSC_KEY_PASSWORD` или `CSC_NAME` / `WIN_CSC_NAME`; не заявляйте его без проверки `Get-AuthenticodeSignature`.
