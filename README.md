<h1 align="center">⚡ MOD TERMINAL</h1>

<p align="center">
  <b>A mod manager for BONELAB and other games — Thunderstore + mod.io in one catalog.</b><br/>
  <i>One-click mod installs. No manual file layouts or dependency hunting.</i>
</p>

<p align="center">
  <a href="https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.4">
    <img alt="Version" src="https://img.shields.io/badge/version-1.3.4-6C5CE7?style=for-the-badge&logo=github&logoColor=white">
  </a>
  <a href="https://github.com/Pumsam/Mod-Terminal/releases/latest">
    <img alt="Latest release" src="https://img.shields.io/github/v/release/Pumsam/Mod-Terminal?style=for-the-badge&label=latest&color=00B894">
  </a>
  <a href="https://github.com/Pumsam/Mod-Terminal/releases">
    <img alt="Downloads" src="https://img.shields.io/github/downloads/Pumsam/Mod-Terminal/total?style=for-the-badge&color=0984E3">
  </a>
</p>

<p align="center">
  <img alt="Platform Windows" src="https://img.shields.io/badge/platform-Windows-0078D6?style=for-the-badge&logo=windows&logoColor=white">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-45-47848F?style=for-the-badge&logo=electron&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black">
  <img alt="Telemetry: none" src="https://img.shields.io/badge/telemetry-none-00B894?style=for-the-badge&logo=shield&logoColor=white">
</p>

<p align="center">
  <a href="https://dalink.to/pumsamm">
    <img alt="Support the project" src="https://img.shields.io/badge/❤️_поддержать-проект-E84393?style=for-the-badge">
  </a>
  <a href="#-english">
    <img alt="English" src="https://img.shields.io/badge/🇬🇧-English-0984E3?style=for-the-badge">
  </a>
  <a href="#-русский">
    <img alt="Русский" src="https://img.shields.io/badge/🇷🇺-Русский-6C5CE7?style=for-the-badge">
  </a>
</p>

---

## 📑 Table of contents / Содержание

- [🇬🇧 English](#-english)
  - [🚀 Getting started](#-getting-started)
  - [✨ Features](#-features)
  - [🔑 mod.io: key and login](#-modio-key-and-login)
  - [🛠 Troubleshooting](#-troubleshooting)
  - [🔒 Security](#-security)
  - [👨‍💻 For developers](#-for-developers)
- [🇷🇺 Русский](#-русский)
  - [🚀 Установка](#-установка)
  - [✨ Возможности](#-возможности)
  - [🔑 mod.io: ключ и вход](#-modio-ключ-и-вход)
  - [🛠 Решение проблем](#-решение-проблем)
  - [🔒 Безопасность](#-безопасность)
  - [👨‍💻 Для разработчиков](#-для-разработчиков)

---
## 🇬🇧 English

> **Download the installer → run it → pick a game → install a mod.**
> Nothing to build, install or configure.

### 🚀 Getting started

| Step | Action |
|:---:|---|
| **1** | Download **[`Mod-Terminal-Setup-1.3.4.exe`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/Mod-Terminal-Setup-1.3.4.exe)** from [Releases](https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.4). |
| **2** | Run the installer — pick a **language** and a **folder**. A desktop shortcut appears. |
| **3** | Open **MOD TERMINAL**, choose your game in the **Games** tab, find a mod and press **Install**. |

> 💡 **Done.** Your existing mods are detected automatically — manage them in the **Installed** tab.

### ✨ Features

| | Feature | Description |
|:---:|---|---|
| 📚 | **One catalog** | Thunderstore + mod.io: search, filters, tags, screenshots, versions and mod update checks. |
| ⚡ | **One-click install** | DLLs and dependencies land in the correct folders, in-game content goes to LocalLow. |
| 🎮 | **Quick games** | Up to 15 games in the list, each removable with the × button. |
| 👤 | **Profiles & launch** | Profiles, launching the game, update checks for both mods and the manager. |
| 🌍 | **13 languages** | Descriptions are translated **only when you press Translate** — nothing is sent automatically. |
| 🎨 | **Fonts + motion** | Six bundled local type systems; Full / Calm / Off motion levels; cinematic launch overlay; reduced-motion aware. |
| 🧠 | **Memory smart** | Paged catalog, bounded caches, single app instance; everything else retained. |
| 🔄 | **Self-update** | Installed with a button; the file is verified with a signature and SHA-256 checksum. |
| 🖱 | **Flexible panels** | Drag the left rail edge wider/narrower and the top banner lower/higher inside the app; both sizes are remembered between launches. |

> Grab the edge of the left rail or the bottom of the top banner — or use **Settings → Interface layout**. Both sizes are saved automatically.

### 🔑 mod.io: key and login

The mod.io catalog needs an **API key** (read-only — not a login):

1. **Settings → mod.io → Where is the key** opens [mod.io/me/access](https://mod.io/me/access).
2. Create a **READ** key, paste it in, press **Save**.
3. Press **Check key** — the app tells you right away whether it works for the selected game.

> ⚠️ **Note:** a mod.io key is tied to one game. If another game shows no mods, create a separate key for that game in your mod.io account.

**Login for subscriptions** (**Subscribe / Unsubscribe** buttons):

1. Press **Log in with mod.io**.
2. A **large code** appears (it can be copied with a button). Enter it at [mod.io/connect](https://mod.io/connect) **within 2 minutes**.
3. If mod.io says *Failed to connect device* or *too many requests*, that is a mod.io rate limit. Wait **2–5 minutes** and press Log in again.

> 🔐 Your key and token stay on your PC, encrypted with Windows DPAPI. They are only used for mod.io requests; there is no telemetry.

### 🛠 Troubleshooting

| Symptom | Fix |
|---|---|
| No mod.io mods | Press **Check key**; most likely the key belongs to another game — create a key for this one. |
| Login code not visible | It is shown in **large digits** under the Log in button and can be copied. |
| Failed to connect device / 11008 | Wait **2–5 minutes**, then try logging in again. It's a mod.io rate limit, not an app error. |
| Code mods do not load | Install **MelonLoader** for BONELAB (available in the catalog). |

### 🔒 Security

- 🗝️ Secrets are **DPAPI**-encrypted; not stored in plaintext; the PC owner can reveal a saved API key with **Show**.
- ✅ Updates require an **Ed25519 signature**, a pinned GitHub release URL and **SHA-256**.
- 📦 Archives are validated before extraction (path traversal, symlink, duplicates, zip bombs).
- 🚫 No telemetry or hidden data collection. Translation happens only when you press Translate.
- 🧩 The app **cannot guarantee the safety of third-party mods**; Windows Authenticode is not used without a trusted certificate.

> 📄 See [SECURITY.md](SECURITY.md) for details.

### 👨‍💻 For developers

Build and release instructions live in [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md) — end users do not need them.

---

<p align="center">
  <sub>Сделано с ❤️ для сообщества BONELAB · Made with ❤️ for the BONELAB community</sub>
</p>

## 🇷🇺 Русский

> **Скачай установщик → запусти → выбери игру → поставь мод.**
> Ничего собирать, устанавливать и настраивать не нужно.

### 🚀 Установка

| Шаг | Действие |
|:---:|---|
| **1** | Скачай **[`Mod-Terminal-Setup-1.3.4.exe`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/Mod-Terminal-Setup-1.3.4.exe)** из [Releases](https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.4). |
| **2** | Запусти установщик — выбери **язык** и **папку**. Дальше он сделает всё сам, ярлык появится на рабочем столе. |
| **3** | Открой **MOD TERMINAL**, на вкладке **«Игры»** выбери свою игру, найди мод и нажми **«Установить»**. |

> 💡 **Готово.** Уже установленные моды приложение найдёт само — их можно включать, выключать и удалять во вкладке **«Установлено»**.

### ✨ Возможности

| | Возможность | Описание |
|:---:|---|---|
| 📚 | **Единый каталог** | Thunderstore + mod.io: поиск, фильтры, теги, скриншоты, версии и обновления модов. |
| ⚡ | **Установка в один клик** | DLL и зависимости попадают в нужные папки, внутриигровой контент — в LocalLow. |
| 🎮 | **Быстрые игры** | До 15 игр в ленте; любую игру можно убрать крестиком. |
| 👤 | **Профили и запуск** | Профили, запуск игры, проверка обновлений самих модов и менеджера. |
| 🌍 | **13 языков** | Перевод описания мода — **только по кнопке**, автоматически ничего не отправляется. |
| 🎨 | **Шрифты + анимации** | 6 локальных шрифтовых наборов; уровни анимации Full / Calm / Off; кинематографичный запуск игры; поддержка уменьшенного движения. |
| 🧠 | **Экономия памяти** | постраничный каталог, ограниченные кэши, один экземпляр приложения; всё остальное сохранено. |
| 🔄 | **Автообновление** | Ставится кнопкой; файл проверяется подписью и контрольной суммой (SHA-256). |
| 🖱 | **Гибкие панели** | Тяните край левой панели и низ верхнего баннера прямо в приложении; оба размера запоминаются между запусками. |

> Тяните край левой панели или низ верхнего баннера — либо используйте ползунки в **Настройки → Интерфейс и размеры**. Размеры сохраняются автоматически.

### 🔑 mod.io: ключ и вход

Каталог mod.io читается с **API-ключа**. Это не «вход в аккаунт», а просто разрешение читать моды.

**Шаги для ключа:**

1. **Настройки → mod.io → Где взять ключ** — откроется страница [mod.io/me/access](https://mod.io/me/access).
2. Создай ключ с правом **READ**, скопируй, вставь в поле и нажми **«Сохранить»**.
3. Нажми **«Проверить ключ»** — приложение сразу скажет, работает ли он для выбранной игры.

> ⚠️ **Важно:** ключ mod.io привязан к игре. Если в другой игре моды не отображаются — создай для неё отдельный ключ в своём кабинете mod.io.

**Вход для подписок** (кнопки «Подписаться/Отписаться»):

1. Нажми **«Войти в mod.io»**.
2. Появится **большой код** (его можно скопировать кнопкой). Открой [mod.io/connect](https://mod.io/connect) и введи код **в течение 2 минут**.
3. Если сайт пишет *«Failed to connect device»* или *«too many requests»* — это ограничение mod.io после частых попыток. Подожди **2–5 минут** и нажми «Войти» снова.

> 🔐 Ключ и токен хранятся **только на твоём ПК**, зашифрованными через Windows DPAPI. Приложению они нужны только для запросов к mod.io; телеметрии нет.

### 🛠 Решение проблем

| Симптом | Что делать |
|---|---|
| В mod.io «0 модов» | Проверь ключ кнопкой **«Проверить ключ»**. Скорее всего, ключ выдан для другой игры — создай ключ для этой игры. |
| Код входа не видно | Код показывается **крупными цифрами** прямо под кнопкой «Войти в mod.io»; его можно скопировать. |
| «Failed to connect device» / 11008 | Подожди **2–5 минут**, затем повтори вход. Это лимит mod.io, а не ошибка приложения. |
| Код-моды не запускаются | Установи **MelonLoader** для BONELAB — он есть в каталоге приложения. |

### 🔒 Безопасность

- 🗝️ Секреты зашифрованы **DPAPI**; в конфиге они не лежат открыто; по кнопке **«Показать»** владелец ПК может увидеть сохранённый API-ключ.
- ✅ Обновления проверяются **подписью Ed25519**, HTTPS-ссылкой на этот репозиторий и **SHA-256**.
- 📦 Архивы модов проверяются перед распаковкой: выход за папку (path traversal), symlink, дубликаты, zip-бомбы.
- 🚫 Никакой телеметрии и скрытой отправки данных. Перевод описания — только по твоей кнопке.
- 🧩 Приложение **не может гарантировать безопасность самих сторонних модов**; Windows Authenticode не используется при отсутствии доверенного сертификата.

> 📄 Подробности — в [SECURITY.md](SECURITY.md).

### 👨‍💻 Для разработчиков

Исходники и инструкции по сборке и публикации — в [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md). Обычным пользователям это не нужно: используй установщик.

---


---

## Tauri build (Windows + Linux) - new in this re-release

MOD TERMINAL now ships in two flavours from the same source tree:

| Build | Engine | Installer size | Notes |
|---|---|---:|---|
| **Classic (Electron)** | Bundled Chromium | ~125 MB | Lowest webview memory; the signed auto-updater targets this build. |
| **Tauri** | System WebView2 (Windows) / WebKitGTK (Linux) | ~30 MB | Rust shell, cross-platform, same React UI and every animation. |

Both builds call the **same 44 commands** and use the **same business modules**. The Tauri shell keeps the React frontend intact and forwards commands to a small Node sidecar through JSON-RPC; Rust owns the clipboard, folder picker, shell, notifications and process launch. Linux packages (.deb / .AppImage) are produced by GitHub Actions.

Honest memory note: WebView2 is still Chromium under the hood. In our measurements the Tauri build used **more** working-set memory than Electron (~740 MB across all processes, versus ~350-400 MB for Electron) even though its renderer heap stayed at ~25 MB and the installer is four times smaller. If your priority is the absolute lowest RAM use, stay on the Electron build - the Tauri build is about cross-platform support, updateability and distribution size. A truly low-memory native GUI would require rewriting the entire animated UI, which would break the look and motion you asked to keep.

Build it yourself:

```bash
npm ci
npm run tauri:resources     # stage the sidecar, modules, catalog and Node runtime
npm run tauri:build         # or: npm run tauri:build:nsis
```

On Linux install libwebkit2gtk-4.1-dev, libgtk-3-dev, libayatana-appindicator3-dev, librsvg2-dev, libxdo-dev and patchelf first. The CI workflow in .github/workflows/tauri.yml does this automatically and publishes the packages on every v* tag.

---

## Сборка Tauri (Windows + Linux) - новое в этом переиздании

MOD TERMINAL теперь собирается в двух вариантах из одного исходного дерева:

| Сборка | Движок | Размер установщика | Особенности |
|---|---|---:|---|
| **Классическая (Electron)** | Встроенный Chromium | ~125 МБ | Меньше памяти вебвью; подписанный автообновщик ориентирован на неё. |
| **Tauri** | Системный WebView2 (Windows) / WebKitGTK (Linux) | ~30 МБ | Rust-оболочка, кроссплатформенность, тот же React UI и все анимации. |

Обе сборки вызывают **одни и те же 44 команды** и используют **одни и те же бизнес-модули**. Rust-оболочка Tauri сохраняет React-интерфейс без изменений и передаёт команды небольшому Node-сайдкару через JSON-RPC; Rust отвечает за буфер обмена, выбор папки, оболочку, уведомления и запуск процессов. Linux-пакеты (.deb / .AppImage) собираются через GitHub Actions.

Честно о памяти: WebView2 всё равно основан на Chromium. В наших замерах сборка Tauri потребляла **больше** рабочей памяти, чем Electron (~740 МБ по всем процессам против ~350–400 МБ), хотя heap рендерера оставался ~25 МБ, а установщик был в четыре раза меньше. Если приоритет — минимальный RAM, оставайтесь на Electron-сборке; Tauri нужен ради кроссплатформенности, обновляемости и размера дистрибутива. По-настоящему лёгкий нативный GUI потребовал бы переписать весь анимированный интерфейс, что разрушило бы внешний вид и анимации, которые вы просили сохранить.

Собрать самостоятельно:

```bash
npm ci
npm run tauri:resources
npm run tauri:build
```

На Linux сначала установите libwebkit2gtk-4.1-dev, libgtk-3-dev, libayatana-appindicator3-dev, librsvg2-dev, libxdo-dev и patchelf. CI-процесс в .github/workflows/tauri.yml делает это автоматически и публикует пакеты по каждому тегу v*.

---

## Download all builds / Скачать все сборки

| Platform | File | Ed25519 signature |
|---|---|---|
| Windows (classic Electron, signed updater) | [Mod-Terminal-Setup-1.3.4.exe](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/Mod-Terminal-Setup-1.3.4.exe) | [.sig](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/Mod-Terminal-Setup-1.3.4.exe.sig) |
| Windows (Tauri, Rust + WebView2) | [MOD-Terminal-Tauri-1.3.4-x64-setup.exe](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/MOD-Terminal-Tauri-1.3.4-x64-setup.exe) | [.sig](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/MOD-Terminal-Tauri-1.3.4-x64-setup.exe.sig) |
| Linux (Debian/Ubuntu) | [MOD-Terminal-1.3.4-amd64.deb](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/MOD-Terminal-1.3.4-amd64.deb) | [.sig](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/MOD-Terminal-1.3.4-amd64.deb.sig) |
| Linux (universal) | [MOD-Terminal-1.3.4-x86_64.AppImage](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/MOD-Terminal-1.3.4-x86_64.AppImage) | [.sig](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/MOD-Terminal-1.3.4-x86_64.AppImage.sig) |
| Checksums / Контрольные суммы | [SHA256SUMS](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/SHA256SUMS) | [.sig](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/SHA256SUMS.sig) |
| Verification / Проверка | [VERIFICATION.md](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/VERIFICATION.md) | see file / см. файл |

Every release file above (Windows, Linux, Tauri) has a detached Ed25519 `.sig` signature. The public key is in `electron/main.cjs` (`UPDATE_PUBLIC_KEY`) and in `VERIFICATION.md`. Verify with: `node scripts/verify-release-signatures.cjs <file>...`  
Каждый файл релиза выше (Windows, Linux, Tauri) имеет отдельную Ed25519-подпись `.sig`. Публичный ключ — в `electron/main.cjs` (`UPDATE_PUBLIC_KEY`) и в `VERIFICATION.md`. Проверка: `node scripts/verify-release-signatures.cjs <file>...`

### Linux — install / запуск (copy-paste)

**Option A: .deb (Debian/Ubuntu/Mint/Pop!_OS) — recommended**
```bash
cd ~/Downloads
wget https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/MOD-Terminal-1.3.4-amd64.deb
wget https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/MOD-Terminal-1.3.4-amd64.deb.sig
wget https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/SHA256SUMS

# (optional) verify checksum
sha256sum --ignore-missing -c SHA256SUMS

# install
sudo apt install ./MOD-Terminal-1.3.4-amd64.deb

# run
mod-terminal
```
After install it also appears in the applications menu as **MOD TERMINAL**.

**Option B: AppImage (any Linux distro)**
```bash
cd ~/Downloads
wget https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/MOD-Terminal-1.3.4-x86_64.AppImage
chmod +x ./MOD-Terminal-1.3.4-x86_64.AppImage

# run
./MOD-Terminal-1.3.4-x86_64.AppImage
```
If AppImage does not start (missing FUSE on Ubuntu 22.04+):
```bash
sudo apt install libfuse2
# or extract and run without FUSE:
./MOD-Terminal-1.3.4-x86_64.AppImage --appimage-extract
./squashfs-root/AppRun
```

**Verify Ed25519 signature (optional, from repo checkout):**
```bash
node scripts/verify-release-signatures.cjs MOD-Terminal-1.3.4-amd64.deb
# or
node scripts/verify-release-signatures.cjs MOD-Terminal-1.3.4-x86_64.AppImage
```

### Linux — установка / запуск (по шагам)

**Вариант A: .deb (Debian/Ubuntu/Mint/Pop!_OS) — рекомендуется**
```bash
cd ~/Загрузки
wget https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/MOD-Terminal-1.3.4-amd64.deb
wget https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/MOD-Terminal-1.3.4-amd64.deb.sig
wget https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/SHA256SUMS

# (необязательно) проверка контрольной суммы
sha256sum --ignore-missing -c SHA256SUMS

# установка
sudo apt install ./MOD-Terminal-1.3.4-amd64.deb

# запуск
mod-terminal
```
После установки приложение также появится в меню приложений как **MOD TERMINAL**.

**Вариант B: AppImage (любой Linux)**
```bash
cd ~/Загрузки
wget https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/MOD-Terminal-1.3.4-x86_64.AppImage
chmod +x ./MOD-Terminal-1.3.4-x86_64.AppImage

# запуск
./MOD-Terminal-1.3.4-x86_64.AppImage
```
Если AppImage не запускается (нет FUSE, часто на Ubuntu 22.04+):
```bash
sudo apt install libfuse2
# или распаковать и запустить без FUSE:
./MOD-Terminal-1.3.4-x86_64.AppImage --appimage-extract
./squashfs-root/AppRun
```


## Why the app may not appear in the applications menu / Почему приложения нет в меню

- The AppImage is a single portable file; it does **not** register itself in the system application menu. Use the `.deb` package if you want a menu entry, or create a `.desktop` file yourself.
- After installing `.deb`, the menu entry appears as **MOD TERMINAL**. If the desktop environment has not refreshed its cache yet, log out and back in, or run `update-desktop-database ~/.local/share/applications` (or as root for `/usr/share/applications`).
- AppImage — это один переносимый файл, он **не** добавляется в меню приложений. Для пункта в меню ставьте `.deb` или создайте `.desktop` вручную.
- После установки `.deb` пункт меню называется **MOD TERMINAL**. Если окружение не обновило кэш — перелогиньтесь или выполните `update-desktop-database ~/.local/share/applications`.

## Fixed in this build / Исправлено в этой сборке

The Tauri sidecar previously did not bundle `resources/electron/main.cjs`. The window rendered but all 44 IPC commands failed, so the app did nothing. The file is now bundled; verified by booting the packaged sidecar and inspecting the `.deb`. Regression test: `npm test` (Tauri bridge parity + packaged sidecar bootstrap).

Tauri-sidecar ранее не включал `resources/electron/main.cjs`: окно открывалось, но все 44 IPC-команды не работали. Файл теперь включён; проверено запуском упакованного sidecar'а и содержимым `.deb`. Регресс-тест: `npm test`.
