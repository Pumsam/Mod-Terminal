## 1.3.8 — genuinely smooth again, lower RAM, new default fonts visible immediately

### English
- **Smoothness fixed:** removed the root cause of the 1.3.7 slowdown — per-card `will-change` compositing layers, animated `box-shadow`/`filter` on hover, full-screen `backdrop-filter` blurs and continuous idle background animations (orbs, beams, breathing dots, hero zoom). Hover and scrolling are now transform-only; measured 0 infinite animations and only +1 layout / +1 style recalc during continuous feed scrolling.
- **Lower memory again:** with the lean compositor profile plus smaller V8 heap/nursery and disabled background Chromium services, working set dropped to ~715 MB and private commit to ~451 MB (3 processes), down from ~1 031 MB / ~647 MB in 1.3.7 and ~818 MB / ~839 MB in 1.3.6.
- **New fonts visible right away:** the default preset is now **Neo** (Play headings + Rubik body + JetBrains Mono), a clear visual change from the old Unbounded/Manrope. Seven distinct local presets with full Cyrillic: Neo, Inter, Russo, Rubik, Monospace, System, Classic (the previous look). Font cards in Settings now preview the actual heading font with Cyrillic «Аа Бб 123».
- **Installer art refreshed for 1.3.8** and release page keeps the minimal 6-asset layout.

### Русский
- **Плавность вернулась:** устранена причина тормозов 1.3.7 — `will-change` на каждой карточке, анимированные `box-shadow`/`filter` при наведении, полноэкранные `backdrop-filter`-размытия и бесконечные фоновые анимации (орбиты, лучи, пульсация, зум баннера). Наведение и прокрутка теперь работают только через `transform`: замеры показали 0 бесконечных анимаций и +1 layout / +1 recalc style при непрерывной прокрутке ленты.
- **Оперативной памяти стало ещё меньше:** лёгкий композитинг + уменьшенная куча V8 и отключённые фоновые сервисы Chromium — рабочий набор ~715 МБ, приватная память ~451 МБ (3 процесса) против ~1031 / ~647 МБ в 1.3.7 и ~818 / ~839 МБ в 1.3.6.
- **Новые шрифты видно сразу:** пресеты по умолчанию теперь **Нео** (заголовки Play + текст Rubik + JetBrains Mono) — заметное отличие от прежнего Unbounded/Manrope. Семь разных локальных наборов с полной кириллицей: Нео, Inter, Russo, Rubik, Моноширинный, Системный, Классика (прежний вид). В настройках карточки шрифтов показывают именно заголовочный шрифт на «Аа Бб 123».
- **Арт установщика обновлён под 1.3.8**, страница релиза остаётся компактной — 6 файлов.

---

## 1.3.7 — mod.io sync fixed, one clean installer, crash recovery, fonts/motion polish

### English
- **mod.io sync fixed (new mods load again):** mod.io now rejects `X-API-KEY` with 401 (`error_ref 11000`) and only accepts `?api_key=`; the client remembers that per host for the session, so each page costs one request instead of two. The per-game `g-<id>.modapi.io` host is unreliable, so catalogue reads go to `api.mod.io` with the per-game host only as fallback. Sync is now **incremental**: the newest pages (plus a few recently updated pages) are merged into the cached/bundled catalogue instead of re-downloading all ~18 000 mods (which hit HTTP 429 and left the app on a stale snapshot from Dec 8). New BONELAB mods from today now appear within seconds.
- **Installed mods open details:** clicking any card in «Installed» opens the same detail sheet as in the catalogue; action buttons keep working and no longer trigger the sheet.
- **No more silent black window:** React `ErrorBoundary` shows a readable recovery screen with a reload button, `window.onerror`/`unhandledrejection` and render errors go to a local `renderer-errors.log`, and Electron automatically reloads the renderer after a crash, failed load or hang. Software compositing also avoids GPU-driver black screens.
- **Lower RAM:** GPU and network service run in-process with software compositing and a smaller V8 young generation — private memory across processes dropped from ~840 MB to ~500 MB on Windows, and one Chromium process is gone.
- **Fonts that really differ:** six local preset families with Cyrillic + Latin — Terminal (Unbounded/Manrope), Inter, Russo One (tech headings), Play + Rubik (futuristic), Monospace (JetBrains Mono), System. New OFL fonts are bundled locally; nothing is fetched from the network.
- **New motion layer:** refined hero/title reveal, view transitions, staggered card entrance, softer hover lifts, button press feedback, tab pop, sheet/toast animations — all transform/opacity, with Full / Calm / Off levels and reduced-motion support.
- **Redesigned installer & uninstaller art:** new sidebar, uninstaller sidebar (warm farewell theme), header and icon; dark NSIS theme with localized welcome/finish pages.
- **Cleaner release page:** one Windows installer `Mod-Terminal-Setup-1.3.7.exe` (also the legacy-trusted name for auto-update from 1.3.1–1.3.6, no duplicate renamed copy), Linux AppImage + `.deb`, `latest.json`, `SHA256SUMS`, `VERIFICATION.md` — six files instead of fourteen.
- **Linux parity:** the `.deb` and `.AppImage` are rebuilt from the same 1.3.7 Electron build with working self-update (AppImage replaces `$APPIMAGE`, `.deb` uses `pkexec`/`sudo -n`/`xdg-open`).

### Русский
- **Починена синхронизация mod.io (новые моды снова загружаются):** mod.io теперь отклоняет `X-API-KEY` с 401 (`error_ref 11000`) и принимает только `?api_key=`; клиент запоминает это для хоста на сессию, поэтому каждая страница стоит один запрос вместо двух. Домены `g-<id>.modapi.io` нестабильны — каталог читается с `api.mod.io`, а per-game домен остался только запасным. Синхронизация стала **инкрементальной**: новые страницы (и несколько недавно обновлённых) вливаются в кэш/встроенный каталог вместо повторной загрузки всех ~18 000 модов (она ловила HTTP 429 и оставляла приложение на снимке от 8 декабря). Свежие моды BONELAB за сегодня появляются за секунды.
- **Установленные моды открывают детали:** клик по карточке в «Установлено» открывает ту же карточку с деталями, что и в каталоге; кнопки действий работают и больше не открывают окно.
- **Больше никакого тихого чёрного окна:** React `ErrorBoundary` показывает понятный экран восстановления с кнопкой перезапуска, ошибки `window.onerror`/`unhandledrejection` и рендера пишутся в локальный `renderer-errors.log`, а Electron автоматически перезагружает интерфейс после падения, ошибки загрузки или зависания. Software-композитинг заодно исключает чёрные экраны из-за GPU-драйверов.
- **Меньше RAM:** GPU и сетевой сервис работают внутри основного процесса, включён software-композитинг и уменьшено молодое поколение V8 — private-память всех процессов снизилась с ~840 МБ до ~500 МБ на Windows, а один процесс Chromium исчез.
- **Шрифты, которые реально отличаются:** шесть локальных наборов с кириллицей и латиницей — Терминал (Unbounded/Manrope), Inter, Russo One (техно-заголовки), Play + Rubik (футуристичный), Моноширинный (JetBrains Mono), Системный. Новые OFL-шрифты встроены локально, из сети ничего не загружается.
- **Новый слой анимаций:** аккуратное появление шапки и заголовка, смена вкладок, каскадное появление карточек, мягкий подъём при наведении, отклик кнопок, «поп» вкладок, анимации окон и уведомлений — только transform/opacity, с уровнями Full / Calm / Off и поддержкой уменьшенного движения.
- **Перерисован установщик и удалёнщик:** новый сайдбар, отдельный сайдбар удалёнщика (тёплая прощальная тема), шапка и иконка; тёмная тема NSIS с локализованными страницами приветствия и завершения.
- **Чистая страница релиза:** один Windows-установщик `Mod-Terminal-Setup-1.3.7.exe` (он же доверенное имя для автообновления с 1.3.1–1.3.6, без дубликата-переименовки), Linux AppImage + `.deb`, `latest.json`, `SHA256SUMS`, `VERIFICATION.md` — шесть файлов вместо четырнадцати.
- **Полный паритет с Linux:** `.deb` и `.AppImage` пересобраны из той же Electron-сборки 1.3.7 с рабочим автообновлением (AppImage заменяет `$APPIMAGE`, `.deb` использует `pkexec`/`sudo -n`/`xdg-open`).

---

## 1.3.6 — comfortable interface, real Linux Electron builds, updates fixed for every old version

### English
- **Fixed a startup crash in 1.3.5:** with mod.io connected, the renderer referenced an undefined `store` object and the window stayed empty. Subscriptions are now resolved from the app config.
- **Comfortable, readable interface:** labels are 12–15 px instead of 7–10 px, buttons are 34–48 px tall, and mod cards have larger titles, two-line descriptions and readable tags.
- **Compact top, mods first:** the banner is now a 144 px game header (drag to resize 112–240 px), the toolbar is one row (search + sort + sources), and the mod grid starts at ~340 px instead of ~500 px — so the catalogue gets the screen. Saved 84 px rails / huge banners are migrated once automatically.
- **Window opens maximized:** the app fills the desktop on any Full HD/2K/4K monitor; **F11** toggles true fullscreen.
- **Instant Games screen:** the game picker returns the offline catalogue immediately and refreshes Thunderstore + mod.io in parallel in the background (cached for 24 h), instead of blocking on 10 s + 8 s network timeouts.
- **Linux is now a real Electron app:** `.deb` and `.AppImage` ship the full Electron runtime, `app.asar`, renderer and local fonts (previous Linux packages were broken Tauri-sidecar artifacts without the application UI). Both packages are built by `scripts/build-linux-packages.cjs` with a verified zstd SquashFS writer and a complete Debian control tree.
- **Linux Steam/Proton integration:** automatic game folder detection in Steam libraries, Proton prefix LocalLow detection for mod.io content, automatic AppID lookup and launch via `steam -applaunch` instead of spawning a Windows `.exe`; `safeStorage` works on minimal desktops via Chromium's basic password store; AppImage uses Chromium's no-sandbox mode (SquashFS is `nosuid`), while `.deb` keeps the 4755 SUID sandbox helper; first-launch language from the system locale.
- **In-app Update fixed for older versions:** the top-level `latest.json` fields use the legacy-trusted `Mod-Terminal-Setup-1.3.6.exe` URL with a valid Ed25519 signature and matching SHA-256, while `assets` cover Windows Electron, Linux `.deb` and Linux AppImage. Clients 1.3.1–1.3.5 update cleanly (1.3.0 used a different signing key and requires manual installation).
- **Linux updater hardened:** `.deb` tries `pkexec` → `sudo -n` → `xdg-open`; AppImage replaces the running `$APPIMAGE` in place when writable, with a fallback to launching the downloaded copy.
- **GitHub fully refreshed:** new EN+RU README, changelog, security notes, verified release manifest, signatures and checksums for every artifact.

### Русский
- **Исправлено падение при запуске из 1.3.5:** при подключённом mod.io интерфейс обращался к несуществующему `store`, и окно оставалось пустым. Подписки теперь берутся из конфигурации приложения.
- **Удобный и читаемый интерфейс:** подписи 12–15 px вместо 7–10 px, кнопки высотой 34–48 px, у карточек крупнее названия, описание в две строки и читаемые теги.
- **Компактный верх — модам больше места:** баннер стал игровой шапкой высотой 144 px (тянется мышью в диапазоне 112–240 px), панель инструментов умещается в одну строку (поиск + сортировка + источники), а сетка модов начинается примерно с 340 px вместо ~500 px. Старые значения 84 px / огромный баннер один раз автоматически заменяются.
- **Окно открывается развёрнутым:** приложение занимает весь экран на любом Full HD/2K/4K мониторе; **F11** включает настоящий полноэкранный режим.
- **Мгновенный экран «Игры»:** список игр сразу отдаёт офлайн-каталог, а Thunderstore и mod.io обновляются параллельно в фоне (кэш на 24 ч), без ожидания таймаутов 10 с + 8 с.
- **Linux — теперь полноценное Electron-приложение:** в `.deb` и `.AppImage` входят Electron, `app.asar`, интерфейс и локальные шрифты (прошлые Linux-пакеты были сломанной сборкой Tauri-sidecar без интерфейса). Оба пакета собираются скриптом `scripts/build-linux-packages.cjs` с проверенной записью zstd SquashFS и полным control-деревом Debian.
- **Интеграция со Steam/Proton на Linux:** автоопределение папки игры в библиотеках Steam, поиск LocalLow внутри префикса Proton для модов mod.io, автоматический поиск AppID и запуск через `steam -applaunch` вместо прямого запуска Windows `.exe`; `safeStorage` работает и без keyring; AppImage использует режим no-sandbox Chromium (SquashFS смонтирован с `nosuid`), а `.deb` сохраняет SUID-помощник песочницы 4755; язык при первом запуске берётся из системной локали.
- **Автообновление починено для старых версий:** верхнеуровневые поля `latest.json` используют доверенное старыми клиентами имя `Mod-Terminal-Setup-1.3.6.exe` с валидной подписью Ed25519 и SHA-256, а `assets` содержат подписанные пакеты для Windows Electron, Linux `.deb` и Linux AppImage. Клиенты 1.3.1–1.3.5 обновляются без ошибок (1.3.0 подписывался другим ключом, требуется ручная установка).
- **Усилен обновлятор Linux:** `.deb` последовательно пробует `pkexec` → `sudo -n` → `xdg-open`; AppImage при возможности заменяет текущий `$APPIMAGE` на месте, иначе запускает скачанную копию.
- **GitHub полностью обновлён:** новый README (EN+RU), список изменений, заметки по безопасности, проверенный манифест обновлений, подписи и контрольные суммы для каждого файла.

---

## 1.3.5 - motion, memory, Linux polish and working self-update

### English
- Motion levels now match their names: **Full** is fast and responsive (0.11 / 0.18 / 0.28s), **Calm** is gentler and slower (0.22 / 0.36 / 0.58s), **Off** disables animations. Animations pause automatically while the window is hidden.
- Memory cut by ~47% (≈589 MB → ≈312 MB at launch): replaced animated `blur()` spheres with radial gradients and removed heavy `backdrop-filter` layers without removing any UI effects.
- Settings icon is now a proper sliders/gear icon instead of a sun.
- Added a back-to-top button for long catalogs and `lastView` persistence (last opened tab is restored on launch); added `common.top` to all 13 locales.
- Silent launcher (`launch.vbs`) no longer flashes a console window.
- **Linux (Tauri) fully polished:** cached icons are converted to `data:` URLs so all game/card art displays under WebKitGTK; `games:sources` has a hard timeout plus an offline fallback game list so the Games screen never sticks on skeletons; bundled Node heap raised to 256 MB; version metadata and `package.json` staged correctly; proper settings icon.
- **Cross-platform in-app Update button:** detects the running OS and package type (Windows Electron / Windows Tauri / Linux `.deb` / Linux AppImage), picks the matching Ed25519-signed asset from `latest.json`, verifies SHA-256 and installs it properly (NSIS, `dpkg`, or launching the new AppImage).
- All previous fixes retained: mod.io 401 fallback, panel resizing, per-game disk size, duplicate button removal, archive validation, encrypted secrets.

### Русский
- Анимации наконец соответствуют названиям: **Полные** — быстрые и отзывчивые (0.11 / 0.18 / 0.28 с), **Спокойные** — мягче и медленнее (0.22 / 0.36 / 0.58 с), **Выключенные** — без анимаций. При свёрнутом окне анимации ставятся на паузу.
- Память снижена на ~47% (≈589 МБ → ≈312 МБ при запуске): анимированные слои с `blur()` заменены на радиальные градиенты, тяжёлый `backdrop-filter` убран без потери эффектов.
- Иконка настроек заменена с «солнца» на нормальные ползунки.
- Добавлена кнопка «наверх» для длинного каталога и запоминание последней вкладки (`lastView`); ключ `common.top` добавлен во все 13 языков.
- Тихий запуск через `launch.vbs` больше не мигает консолью.
- **Linux (Tauri) полностью доработан:** кэшированные иконки конвертируются в `data:` URL, поэтому все обложки и иконки видны в WebKitGTK; `games:sources` получил жёсткий таймаут и резервный список игр, чтобы экран «Игры» не застревал на заглушках; лимит памяти sidecar повышен до 256 МБ; версия и `package.json` корректно попадают в сборку; правильная иконка настроек.
- **Кнопка «Обновить» работает на Windows и Linux:** приложение определяет ОС и тип пакета (Electron / Tauri / `.deb` / AppImage), выбирает соответствующий подписанный Ed25519 ассет из `latest.json`, проверяет SHA-256 и корректно устанавливает (NSIS, `dpkg` или запуск нового AppImage).
- Все прежние исправления сохранены: mod.io 401, ресайз панелей, размер по игре, удаление дублей, проверка архивов, шифрование секретов.

---

## 1.3.4 re-release - Tauri edition (experimental cross-platform build)

### English
- Added a full Tauri v2 shell (src-tauri/) alongside Electron: Rust backend + system WebView2/WebKitGTK, ~30 MB installer instead of ~125 MB.
- The React frontend is untouched: src/lib/tauri-bridge.js recreates the exact window.terminal API, and all 44 commands run through a single Rust proxy command.
- A thin Electron shim in sidecar.cjs reuses the original main-process handlers without rewriting 14k lines; secrets use AES-256-GCM with a legacy DPAPI fallback.
- Added Windows + Linux CI (.github/workflows/tauri.yml) producing NSIS, .deb and .AppImage packages, plus scripts/test-tauri-bridge.cjs parity test.
- Honest result: Tauri is smaller on disk and cross-platform, but WebView2 uses more runtime memory than Electron in our measurements. No RAM reduction is claimed for this build.
- The mod.io X-API-KEY/api_key fallback and all previous memory trims remain in the shared code.

### Русский
- Добавлена полноценная оболочка Tauri v2 (src-tauri/) рядом с Electron: Rust-бэкенд + системный WebView2/WebKitGTK, установщик ~30 МБ вместо ~125 МБ.
- React-фронтенд не менялся: src/lib/tauri-bridge.js воссоздаёт точный API window.terminal, а все 44 команды идут через одну Rust-команду proxy.
- Тонкая Electron-эмуляция в sidecar.cjs переиспользует исходные обработчики без переписки 14k строк; секреты хранятся в AES-256-GCM с фолбэком на DPAPI.
- Добавлен CI для Windows + Linux (.github/workflows/tauri.yml), собирающий NSIS, .deb и .AppImage, и тест паритета scripts/test-tauri-bridge.cjs.
- Честный результат: Tauri меньше на диске и кроссплатформен, но WebView2 в наших замерах потребляет больше памяти, чем Electron. Снижения RAM для этой сборки не заявляется.
- Fallback X-API-KEY/api_key для mod.io и все предыдущие оптимизации памяти остались в общем коде.

# Changelog

## 1.3.4 — audited, safer, lighter, more consistent

### Interface rework
- New left command rail with icon+label navigation and launch/downloads/settings; masthead becomes a compact command bar on desktop (fallback nav retained for narrow windows).
- Redesigned hero, toolbar, cards, summary, filters and notices: rounder surfaces, layered gradients, animated rail accents; all previous animations retained.
- Fixed installed search clipping/padding and made rail labels readable; removed duplicate launch button from the rail (top-right launch remains).
- Desktop rail and masthead no longer duplicate Downloads/Settings: one set per layout.
- In-app panel resizing: drag the left rail edge (84–300px) or the top hero bottom edge (220–620px); sizes are persisted and configurable with sliders in Settings → Interface layout.

### Bugs fixed
- Launch/folder/detail UI no longer hardcodes `BONELAB`: selected game name is used in launch toast, folder pickers and mod detail paths; all 13 locales updated.
- Catalog/installed pagination now resets on every filter change (including Hide NSFW) and clamps stale pages; page transitions re-trigger card entrance animations.
- Search filtering is deferred (`useDeferredValue`) so typing stays responsive on an 18k-item catalog.
- Cache/image state is cleared on game switch; per-game icon caches released.
- `findMod()` now respects the active game, preventing a stale catalog from installing/updating a same-id mod into the wrong game.
- Empty extraction plans are treated as errors instead of false successful installs.
- Installed-mods disk usage is now scoped to the selected game: switching games recalculates that game's total instead of showing the same all-games number.
- mod.io catalog/key check no longer fails with `401 malformed/missing api_key` on setups that require the query key form: requests send `X-API-KEY` first and fall back to `api_key` only when mod.io explicitly rejects the key format; redirect secret stripping also covers query secrets.
- Lower memory footprint: 36 items per page, 64-entry bounded image/caption caches, 400-key `firstSeen` cap, smaller logs/queues and translation/asset-failure caches; trimmed stored catalog descriptions to 240 chars (full text loaded on demand), in-place catalog key normalization, reduced heavy blur radii, 8 MB asset cap, and startup cleanup of stale downloaded update installers.

### Security audit fixes
- Download allowlist + manual redirect handling: every hop is checked against trusted hosts; `X-API-KEY` / `Authorization` are dropped on cross-origin redirects. Covers mod archives, icon cache and update installer.
- mod.io API keys always sent via `X-API-KEY` header, never in URLs (no proxy/server-log leaks).
- `asset:data` rejects symlinks and real paths outside the icon cache.
- `asset:batch` capped at 100 URLs; cached images limited to 20 MB / 30 s.
- Device-login URL pinned to `https://mod.io/connect`.
- `install:cancel` no longer grows `cancellationRequests` for unknown keys.
- `app:set-config` writes folders/settings atomically via one `store.setMany()`.
- Preload `on()` only accepts known IPC event channels.
- Dev index.html now has a CSP; production build replaces it with the strict CSP.
- `games:sources` timeout is cleared after use.
- `verify-release --github` now downloads the actual GitHub asset and compares its SHA-256 with the local artifact.
- Bundled catalog files are included in packaged app.
- Second instance quits immediately at module load (no duplicate initialization).
- Existing protections retained: Ed25519 + SHA-256 + pinned URL, sandbox/CSP, checked IPC, DPAPI secrets, archive validation, redaction.

### Memory / animations
- Previous memory work retained: single instance, paged DOM, bounded caches, compact `firstSeen`.
- All signature animations and `Full / Calm / Off` + reduced-motion retained.

### Verification
Full tests incl. new host-allowlist + audit regression tests, locale parity (340 keys × 13), build, runtime CSP/console check, packaged smoke, audit 0 vulnerabilities, `verify-release` / `--github`, downloaded artifacts SHA-256 + Ed25519.

## Earlier 1.3.4 patch — memory reduction with everything retained

- **Single instance:** second app launches focus the existing window instead of creating another full Electron process.
- **Bounded rendering:** catalog + installed lists are paginated in fixed 48-item pages instead of appending unlimited DOM cards. All filters, sort, search, animations, actions and existing lists still work; **Prev / Next + page count** added in 13 languages.
- **Bounded caches:** capped renderer screenshots, mod-icon + cached-image LRU caches, job history, image failures; preserved translation cache bound.
- **Smaller `firstSeen`:** no longer writes a timestamp for every catalog key. Only recently new mods are tracked, expired entries are pruned, max 1,000. First-run “new” logic no longer floods.
- **Reclaim-ready:** offscreen cards are no longer kept mounted; page changes swap DOM. No animation sacrifices.
- Regression test `scripts/test-memory-bounds.cjs`.
- Verified full tests, build, runtime + memory sampling + second-launch test, `npm audit` / `npm audit --omit=dev`, packaged release.

## 1.3.3 — correct launch game + clearer mod.io + launch theatre

- Fixed launch toast: no longer hardcoded `BONELAB`; it now shows the **selected game name** in all 13 languages (`Launched: {game}`).
- Added a short cinematic **Launch Overlay** with the selected game name, animated glyph/rings/progress; respects motion level and reduced-motion.
- Fixed duplicated/incorrect mod.io notice: catalog errors are now classified (rate limit / invalid key / unavailable) and show **one** accurate message instead of a generic “invalid key for this game” text combined with a login rate-limit message.
- Extra polish: animated brand wordmark, launch button beam, section underlines, notice-label pulse, card title hover, install-button sheen.
- Full tests, build, runtime check, packaged smoke verified.

## 1.3.2 — signature motion + type systems

- **Full interface refresh:** new layered atmosphere (aurora ambients, drifting grid, scan sweep), spring-eased hover/focus/active states, hero gradient title + orbit animations, staggered card entrance, richer mod/library/game cards, animated progress bars, spring toasts/transfers, blur-in sheets/dialogs, icon pops, pulsing live badges and badges with animated gradient accents.
- **Type system selection** in Settings → Interface: six curated presets (Terminal, Inter, Grotesk, Orbitron, Monospace, System). All fonts are bundled locally (`Inter`, `Space Grotesk`, `Orbitron` woff2 + licenses) — no runtime CDN requests. Interface/display/mono CSS variables update globally and persist in config.
- **Motion level** setting: Full / Calm / Off; system `prefers-reduced-motion` always wins. Animations are transform/opacity-based with reduced-motion and calm/off safeguards.
- Real screenshots re-captured from the updated build; README + release notes updated.
- Verification: full tests, new font-preset test, locale parity (337 keys × 13), build, package, runtime CSP/console check, packaged smoke.

## 1.3.1 — visual upgrade + reliability

### Interface
- Full visual upgrade: deeper layered surfaces, gradient accents, refined masthead/hero/toolbar, richer card/live states, library + game sheets, settings + detail panels, toasts + transfers + lightbox, confirm/update/welcome dialogs, filters + profiles + summaries; smoother micro-animations; improved scrollbars, focus-visible, typography and spacing; responsive refinements; `prefers-reduced-motion`.
- README rewritten: badges, icons, tables, bilingual RU/EN, troubleshooting, security notes, real screenshots, release links for `v1.3.1` / `Mod-Terminal-Setup-1.3.1.exe`; repository topics + homepage metadata on GitHub.
- App version bumped to `1.3.1`.

### Reliability / bug fixes
- `fetchJson` now retries transient `429` / `502` / `503` / `504` and network failures for idempotent `GET`/`HEAD` requests with exponential backoff, jitter, `Retry-After`, clamped waits and per-attempt timeouts. `POST` requests (login, subscribe, etc.) are never retried automatically to avoid duplicate side effects.
- `cachedJson` serves the last good cached snapshot when a refresh fails (e.g. mod.io rate limiting / network error) instead of emptying the catalog; cache write failures are tolerated, malformed cache is recovered.
- Added regression test `scripts/test-net-retry.cjs` (wired into `npm test`).
- `downloadFile` (actual mod archive downloads) retries transient `429` / `502` / `503` / `504` with backoff + `Retry-After`; per-download cancellation is honored; failed partial files are removed; retryable transient failures don't become permanent for one call.
- **Per-mod cancellation:** every active mod in **Downloads** has its own visible **Cancel**; cancel aborts only that key; `DOWNLOAD_CANCELED` + `canceled` phase; partial temp archives are cleaned; already-installed files are not removed; dependencies aren't blamed on unrelated mods; cancelled jobs don't report success.
- **`updateAll` correctness:** checks `ok`, reports `done` / `failed` / `canceled`, no false `updatesDone`, catches per-mod errors; `doInstall`, `doToggle`, `doUninstall`, `toggleAllMods`, `saveApiKey`, reset, reveal all hardened.
- **mod.io account:** explicit **Show** can reveal a saved API key to the PC owner; no automatic exposure; secrets remain encrypted at rest and out of logs/telemetry; **remove login button when already connected**; `check-key` checks actual `/games/<id>/mods` read access, not just game metadata; transient `MODIO_GAME_UNAVAILABLE` shows `mioDetail`; `MODIO_LOGIN_REQUIRED` etc. preserved.
- **mod.io Subscriptions** sub-tab under **Mods + mod.io**: lists active subscribed mods, counts, search/sort, unsubscribe; per-installed-mod **Unsubscribe / Subscribe** toggle restores accidental unsubscribe; optimistic state rolls back on failure; last-known subscriptions are not wiped on transient `429`; per-game scope; actual `modio.setSubscribed` subscribe/unsubscribe payload + already-subscribed races tested. Live mod.io verification attempted; external `429` can block it.
- **Renderer artwork / images:** no remote renderer CSP artwork; cached `file:`/data artwork; library artwork rendered through local cache; `CachedImage`, `ModIcon`, hero/game artwork verified; failed image caches can retry; screenshot fetch has bounded concurrency.
- **Renderer error safety:** catch rejected async actions in install/update/toggle/remove; canceled terminal states; no false completion.
- **Repo:** security + docs updated; no CSP/IPC/secrets regressions (README screenshot block was later removed).

### Release verification
- Full test suite, production build, packaged Windows release `Mod-Terminal-Setup-1.3.1.exe`, SHA-256 checksums `SHA256SUMS`, `VERIFICATION.md`, Ed25519-signed `latest.json`, public GitHub release `v1.3.1`, version checks.

### Notes
- Update signing key was re-created for this release because no previous private key was available; already-installed `1.3.0` users need a one-time manual install of `1.3.1`. After that, signed auto-updates continue.
- Known limitation: OS-level Windows Authenticode requires an external trusted certificate; app-level Ed25519 + SHA-256 + trusted-source verification is not a claim of SmartScreen trust. No telemetry.

## 1.3.0 — ready release

### Security and correctness
- Upgrade `adm-zip` to exactly `0.6.1`.
- Hardened archive extraction: reject traversal, absolute/drive-letter paths, NULs, reserved Windows names, duplicate/case-duplicate entries, symlinks, encrypted/unsupported members; validate complete archives before replacing old files; stage output; check output containment and destination symlinks.
- Added archive resource limits: archive size, entry count, per-entry size, total expanded size, compression ratio, path length/depth. Added archive attack and regression tests.
- Added download size/time limits for mod archives.
- Electron renderer hardening: `sandbox`, `contextIsolation`, disabled Node, restrictive CSP, window/navigation/redirect/webview restrictions, permission denial, external URL checks.
- Checked IPC wrapper verifying trusted sender/frame/URL; renderer no longer receives API keys or OAuth secrets; renderer cannot set arbitrary config keys; removed unused IPC; restricted open-path to configured roots; restored documented fallback sign-in (OAuth access token / email code) through the same checked IPC wrapper; removed unused demo APIs; API key entry saves only after explicit Save/Enter, not partial keystrokes.
- Secrets at rest require OS-encrypted `safeStorage` (Windows DPAPI); no silent plaintext fallback; legacy plaintext migration; per-Windows-user app data; secrets not returned to renderer.
- Auto-update hardened: trusted repository + version-pinned GitHub URL; required SHA-256; Ed25519-signed manifest; trusted HTTPS redirects; renderer cannot supply URL/checksum; re-fetch trusted manifest; verify downloaded artifact; safe spawn. Added update-signing support to release manifest generator.
- Translation is explicitly opt-in per description; removed automatic catalog/detail translation; third-party scope/disclosure documented; translation cache bounded.
- mod.io read-only API key + Device Login, with OAuth access-token and email-code fallbacks; subscription/unsubscribe state synchronized; every installed mod.io mod always exposes an unsubscribe action; account login no longer waits on optional catalog/subscription refresh; auto-subscribe remains best-effort; invalid OAuth falls back to read-only where appropriate.
- Fixed installed-mods / subscription state issues from the previous development version; corrected app version to `1.3.0`.
- Fixed account sign-in reliability: Device Login, manual OAuth token and email-code paths all validate and persist credentials atomically; a reconnect action stays available for stale tokens; subscribe/unsubscribe failures report actionable errors.
- Fixed the real mod.io Device Login handshake: mod.io returns the access token with operation `login_success`, not `device_login`; the token is now accepted. Added a 20-second WebSocket heartbeat so the code stays valid while the user signs in on mod.io.
- Fixed oversized mod downloads: allowed archives up to 2 GB and single files up to 1 GB, with a 10-minute download timeout; zip-bomb limits (entry count, total size, compression ratio) remain in place.

### Installer + updater repair
- Localized all custom installer welcome/finish pages from the selected NSIS language; removed hard-coded English titles, body text and run-action text; verified installer and uninstaller in Russian; installer-only text no longer leaks into uninstaller pages.
- Replaced the invisible native checkbox rendering with a clearly rendered, high-contrast `[x]` / `[ ]` checked/unchecked checkbox. It uses `MUI_TEXTCOLOR`, retains `runAfterFinish`, synchronizes NSIS `BM_SETCHECK`, and launches MOD TERMINAL when checked. Uninstaller language selection + Russian pages were checked.
- Fixed silent auto-update in apps launching this corrected installer: hand off through detached `cmd.exe` + PowerShell `-EncodedCommand`; wait for the app PID to exit; run `Start-Process -PassThru`, `WaitForExit()`, `/S`, `--updated`, inspect `ExitCode`, not `$LASTEXITCODE`; rely on `relaunch.flag` app relaunch; remove `relaunch.flag` on NSIS failure, PowerShell/CMD spawn failure, or nonzero exit. No new release version is required; re-release `v1.3.0` artifacts.
- On `--updated`, the corrected installer also force-closes any remaining `Mod Terminal.exe` process (`taskkill /F /T /IM`) before NSIS checks files. Fresh installs are not affected.
- Fixed-source builds were tested from `1.3.0`, `1.3.0-beta.20`, and other older version numbers to test targets; patched updater verifies signature + SHA-256, downloads trusted artifact, silently installs, removes `relaunch.flag`, launches app, failure cleanup, installer + uninstaller; full test/build/dist/audit checks. An already-installed, unmodified `v1.3.0-beta.20` has its original broken handoff and cannot launch this corrected installer by itself; a one-time manual reinstall of corrected `v1.3.0` is needed, after which the fixed updater applies. No new version was created.
- Regression tests added for installer localization, checkbox state/rendering, language lists, update handoff, process waiting, exit checks, relaunch and failure cleanup.

### Final 1.3.0 polish
- mod.io now uses each game's own `g-<id>.modapi.io` API domain. Keys and catalogs work for games that return 404 on the deprecated shared `api.mod.io` host; added a "Check key" button so the result is visible immediately.
- Device Login shows the short code in a large, copyable panel with direct `mod.io/connect` link and 2-minute instruction; rate limits (11008/11009), domain errors and timeouts produce clear, actionable messages.
- Game artwork upgraded everywhere to 1280x720 (mod.io) / 1920x620 (Thunderstore); removed the last hidden `demoNewUser` switch and demo locale strings.
- Asset downloads restricted to trusted image hosts; `asset:data` may only read files from the local icon cache.
- README rewritten for end users: download → install → choose a game → install a mod. Build instructions moved to the developer checklist.

### Release verification
- Full test suite, production build, packaged Windows release, matching source, checksums, update signature, public GitHub release, version checks.
- Known limitation: OS-level Windows Authenticode requires an external trusted certificate; app-level update authentication alone is not a claim of SmartScreen trust. See `docs/RELEASE-CHECKLIST.md` for final verification.
