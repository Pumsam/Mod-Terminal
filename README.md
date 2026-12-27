<h1 align="center">⚡ MOD TERMINAL</h1>

<p align="center">
  <b>One mod manager for BONELAB and other games — Thunderstore + mod.io in one catalog.</b><br/>
  <i>Install in one click. No manual folders, no dependency hunting. Windows &amp; Linux, Electron everywhere.</i>
</p>

<p align="center">
  <a href="https://github.com/Pumsam/Mod-Terminal/releases/latest"><img alt="Version" src="https://img.shields.io/github/v/release/Pumsam/Mod-Terminal?style=for-the-badge&label=version&color=6C5CE7"></a>
  <a href="https://github.com/Pumsam/Mod-Terminal/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/Pumsam/Mod-Terminal/total?style=for-the-badge&color=0984E3"></a>
  <a href="https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.8"><img alt="Platforms" src="https://img.shields.io/badge/platform-Windows_%7C_Linux-0078D6?style=for-the-badge&logo=windows&logoColor=white"></a>
  <a href="https://github.com/Pumsam/Mod-Terminal/blob/main/SECURITY.md"><img alt="Telemetry" src="https://img.shields.io/badge/telemetry-none-00B894?style=for-the-badge&logo=shield&logoColor=white"></a>
</p>

<p align="center">
  <a href="#-english"><img alt="English" src="https://img.shields.io/badge/%F0%9F%87%AC%F0%9F%87%A7-English-0984E3?style=for-the-badge"></a>
  <a href="#-русский"><img alt="Русский" src="https://img.shields.io/badge/%F0%9F%87%B7%F0%9F%87%B8-%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-6C5CE7?style=for-the-badge"></a>
  <a href="https://dalink.to/pumsamm"><img alt="Support" src="https://img.shields.io/badge/%E2%9D%A4_support-%E2%9D%A4-E84393?style=for-the-badge"></a>
</p>

---

## 📑 Contents / Содержание

- [🇬🇧 English](#-english) — [Get started](#-getting-started) · [Features](#-features) · [mod.io](#-modio-key-and-login) · [Troubleshooting](#-troubleshooting) · [Security](#-security)
- [🇷🇺 Русский](#-русский) — [Установка](#-установка) · [Возможности](#-возможности) · [mod.io](#-modio-ключ-и-вход) · [Решение проблем](#-решение-проблем) · [Безопасность](#-безопасность)

---

## 🇬🇧 English

> **Download → install → pick a game → install a mod.** Nothing to build or configure.

### 🚀 Getting started

| | Windows | Linux |
|---|---|---|
| **Installer** | [`Mod-Terminal-Setup-1.3.8.exe`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.8/Mod-Terminal-Setup-1.3.8.exe) | [`MOD-Terminal-1.3.8-Linux.AppImage`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.8/MOD-Terminal-1.3.8-Linux.AppImage) · [`MOD-Terminal-1.3.8-Linux.deb`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.8/MOD-Terminal-1.3.8-Linux.deb) |
| **How** | Pick a language and folder; a desktop shortcut is created | `chmod +x *.AppImage && ./MOD-Terminal-1.3.8-Linux.AppImage`, or `sudo dpkg -i MOD-Terminal-1.3.8-Linux.deb` |

Then open **MOD TERMINAL**, choose your game in **Games**, find a mod and press **Install**.
Existing mods are detected automatically in **Installed**. Both packages are the **same Electron app** — full UI, icons, and 13 languages.

> 💡 **Updating from 1.3.1–1.3.6?** The **Update** button in the app works on every version: it verifies an Ed25519 signature and SHA-256 before installing. Version **1.3.0** used a different signing key — please install 1.3.8 manually.

### ✨ Features

| | Feature | Details |
|:---:|---|---|
| 📚 | **One catalog** | Thunderstore + mod.io: search, filters, tags, screenshots, versions, update checks. **New in 1.3.8:** mod.io sync is incremental (newest + recently updated pages merged into the cached catalogue), so new mods appear again within seconds instead of failing on a rate limit. |
| ⚡ | **One-click install** | DLLs and dependencies to the right folders; in-game content to LocalLow (including Steam/Proton prefixes on Linux). |
| 🎮 | **Quick games** | Up to 15 games in the strip, removable with ×. Installed mods open the same detail sheet as catalogue mods. |
| 🚀 | **Launch** | Windows: direct launch. Linux: launches via Steam / Proton (`-applaunch`), with automatic app-ID detection. |
| 🧩 | **Profiles** | Save and apply mod sets, toggle individual mods or all at once. |
| 🌍 | **13 languages** | Mod descriptions are translated **only when you press Translate** — nothing is sent automatically. |
| 🎨 | **Fonts + motion** | Seven genuinely different local type systems with Cyrillic — **Neo** (Play + Rubik, default), Inter, Russo One, Rubik, Monospace, System, Classic; crisp compositor-only Full / Calm / Off motion. |
| 🧠 | **Comfortable & compact** | Readable 12–15 px interface, a 144 px game banner (drag 112–240 px), one-row toolbar, rail width 96–280 px, saved automatically. The window opens maximized; **F11** toggles fullscreen. The Games screen opens instantly. |
| 🛡 | **Stable & light** | Lean software compositing (no idle animations, no backdrop blurs, ~451 MB private RAM / 3 processes), an error boundary with a recovery screen, and automatic renderer reload if Chromium crashes or hangs — no more silent black window. |
| 🔄 | **Signed self-update** | Detects OS and package type (`.exe`, `.deb`, AppImage), verifies Ed25519 + SHA-256, installs with NSIS / `dpkg` / AppImage replacement. One clearly named Windows installer (`Mod-Terminal-Setup-1.3.8.exe`) works for new users and for legacy auto-update from 1.3.1–1.3.6. |

### 🔑 mod.io: key and login

The catalog needs a **READ API key** (not a login): **Settings → mod.io → Where is the key** → [mod.io/me/access](https://mod.io/me/access) → create a **READ** key → paste and **Save** → **Check key**.
A key is tied to **one game**; create a separate key for each game.

For **Subscribe / Unsubscribe**, press **Log in with mod.io**: a large code appears (copyable); enter it at [mod.io/connect](https://mod.io/connect) within 2 minutes. If mod.io says *Failed to connect device* / *too many requests*, wait 2–5 minutes (mod.io rate limit).

### 🛠 Troubleshooting

| Symptom | Fix |
|---|---|
| No mod.io mods | Press **Check key** — create a key for the selected game. |
| Login code not visible | Shown in large digits under the Log in button; copyable. |
| Failed to connect device / 11008 | Wait 2–5 minutes, then retry. |
| Code mods do not load | Install **MelonLoader** for BONELAB from the catalog. |
| Linux: game does not launch | Start the game once from Steam so Proton creates its prefix, then use **Launch**. |
| Linux: secrets not saved | Requires a keyring or Chromium's basic password store (used automatically); no plaintext fallback. |

### 🔒 Security

- 🗝️ Secrets encrypted at rest via Electron `safeStorage` (**Windows DPAPI**; on Linux, keyring or basic password store with restricted file permissions); no silent plaintext fallback.
- ✅ Updates require an **Ed25519 signature**, version-pinned GitHub release URL and **SHA-256**.
- 📦 Archives are validated before extraction (traversal, symlinks, duplicates, zip bombs).
- 🚫 No telemetry. Translation is explicit only.
- 🧩 Third-party mods are not sandboxed; Windows Authenticode requires a separate trusted certificate. Details: [SECURITY.md](SECURITY.md).

### 🧑‍💻 For developers / Для разработчиков

```bash
npm ci
npm test                 # 22 regression suites
npm run build            # renderer -> app-dist/
npx electron-builder --win --x64 --publish never          # Windows NSIS installer
npx electron-builder --linux dir --x64 --publish never    # release/linux-unpacked
node scripts/build-linux-packages.cjs --runtime <appimage-runtime-x86_64>   # .deb + .AppImage
```

`scripts/build-linux-packages.cjs` creates a genuine Debian package and AppImage from `release/linux-unpacked` on any host (including Windows) — see [CHANGELOG.md](CHANGELOG.md) and [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md).

---

## 🇷🇺 Русский

> **Скачай → установи → выбери игру → поставь мод.** Ничего собирать и настраивать не нужно.

### 🚀 Установка

| | Windows | Linux |
|---|---|---|
| **Установщик** | [`Mod-Terminal-Setup-1.3.8.exe`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.8/Mod-Terminal-Setup-1.3.8.exe) | [`MOD-Terminal-1.3.8-Linux.AppImage`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.8/MOD-Terminal-1.3.8-Linux.AppImage) · [`MOD-Terminal-1.3.8-Linux.deb`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.8/MOD-Terminal-1.3.8-Linux.deb) |
| **Как ставить** | Выбери язык и папку, появится ярлык | `chmod +x *.AppImage && ./MOD-Terminal-1.3.8-Linux.AppImage` или `sudo dpkg -i MOD-Terminal-1.3.8-Linux.deb` |

Открой **MOD TERMINAL**, на вкладке **«Игры»** выбери игру, найди мод и нажми **«Установить»**. Уже установленные моды находятся во вкладке **«Установлено»**. Оба Linux-пакета — это **то же Electron-приложение** со всем интерфейсом, иконками и 13 языками.

> 💡 **Обновляешься с 1.3.1–1.3.6?** Кнопка **«Обновить»** теперь работает на всех этих версиях: проверяется подпись Ed25519 и SHA-256. Версия **1.3.0** подписывалась другим ключом — для неё нужна ручная установка 1.3.8.

### ✨ Возможности

| | Возможность | Подробности |
|:---:|---|---|
| 📚 | **Единый каталог** | Thunderstore + mod.io: поиск, фильтры, теги, скриншоты, версии, проверка обновлений. **Новое в 1.3.8:** синхронизация mod.io стала инкрементальной (новые + недавно обновлённые страницы вливаются в кэш) — новые моды снова появляются за секунды, без упора в лимит запросов. |
| ⚡ | **Установка в один клик** | DLL и зависимости в нужные папки, внутриигровой контент — в LocalLow (на Linux — включая префикс Proton). |
| 🎮 | **Быстрые игры** | До 15 игр в ленте, любую можно убрать крестиком. Установленные моды открывают ту же карточку с деталями, что и в каталоге. |
| 🚀 | **Запуск игры** | Windows напрямую; Linux — через Steam/Proton (`-applaunch`) с автоопределением AppID. |
| 🧩 | **Профили** | Сохранение и применение наборов модов, включение/выключение по одному или сразу всех. |
| 🌍 | **13 языков** | Перевод описания мода — **только по кнопке**, автоматически ничего не отправляется. |
| 🎨 | **Шрифты + анимации** | 7 реально разных локальных наборов с кириллицей: **Нео** (Play + Rubik, по умолчанию), Inter, Russo, Rubik, Моноширинный, Системный, Классика; плавные анимации только на transform/opacity, Full / Calm / Off. |
| 🧠 | **Удобно и компактно** | Читаемый интерфейс 12–15 px, игровая шапка 144 px (тянется 112–240 px), панель инструментов в одну строку, ширина панели 96–280 px — всё сохраняется. Окно открывается развёрнутым, **F11** — полный экран. Экран «Игры» открывается мгновенно. |
| 🛡 | **Стабильно и легко** | Лёгкий software-композитинг (без фоновых анимаций и размытий, ~451 МБ приватной памяти / 3 процесса), ErrorBoundary с экраном восстановления и автоперезапуск интерфейса при падении/зависании Chromium — вместо тихого чёрного окна. |
| 🔄 | **Подписанное обновление** | Определяет ОС и тип пакета (`.exe`, `.deb`, AppImage), проверяет Ed25519 + SHA-256 и устанавливает (NSIS / `dpkg` / замена AppImage). Один понятный установщик `Mod-Terminal-Setup-1.3.8.exe` — и для новых пользователей, и для автообновления с 1.3.1–1.3.6. |

### 🔑 mod.io: ключ и вход

Для каталога нужен **READ API-ключ** (это не вход в аккаунт): **Настройки → mod.io → Где взять ключ** → [mod.io/me/access](https://mod.io/me/access) → создай ключ с правом **READ** → вставь, **Сохранить** → **Проверить ключ**.
Ключ привязан к **одной игре** — для другой игры создай отдельный ключ.

Для **подписок** («Подписаться / Отписаться») нажми **«Войти в mod.io»**: появится большой код (копируется кнопкой), введи его на [mod.io/connect](https://mod.io/connect) в течение 2 минут. Если сайт пишет *Failed to connect device* / *too many requests* — подожди 2–5 минут (лимит mod.io).

### 🛠 Решение проблем

| Симптом | Что делать |
|---|---|
| В mod.io «0 модов» | Нажми **«Проверить ключ»** — создай ключ именно для этой игры. |
| Код входа не видно | Код показывается крупными цифрами под кнопкой «Войти в mod.io» и копируется. |
| «Failed to connect device» / 11008 | Подожди 2–5 минут, затем повтори. |
| Код-моды не запускаются | Установи **MelonLoader** для BONELAB — он есть в каталоге. |
| Linux: игра не запускается | Запусти игру один раз через Steam, чтобы Proton создал префикс, затем нажми «Запустить». |
| Linux: ключ не сохраняется | Нужен keyring либо базовый password store Chromium (включается автоматически); открытого текста не бывает. |

### 🔒 Безопасность

- 🗝️ Секреты шифруются через Electron `safeStorage` (**Windows DPAPI**; на Linux — keyring или basic password store с ограниченными правами файла); открытого текста и тихого фолбэка нет.
- ✅ Обновления проверяются **подписью Ed25519**, HTTPS-ссылкой на этот репозиторий и **SHA-256**.
- 📦 Архивы модов проверяются перед распаковкой: выход за папку, symlink, дубликаты, zip-бомбы.
- 🚫 Никакой телеметрии. Перевод описания — только по твоей кнопке.
- 🧩 Приложение не изолирует сторонние моды; Windows Authenticode требует отдельный доверенный сертификат. Подробности — [SECURITY.md](SECURITY.md).
