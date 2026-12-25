<h1 align="center">⚡ MOD TERMINAL</h1>

<p align="center">
  <b>A mod manager for BONELAB and other games — Thunderstore + mod.io in one catalog.</b><br/>
  <i>One-click mod installs. No manual file layouts or dependency hunting.</i>
</p>

<p align="center">
  <a href="https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.5">
    <img alt="Version" src="https://img.shields.io/badge/version-1.3.5-6C5CE7?style=for-the-badge&logo=github&logoColor=white">
  </a>
  <a href="https://github.com/Pumsam/Mod-Terminal/releases/latest">
    <img alt="Latest release" src="https://img.shields.io/github/v/release/Pumsam/Mod-Terminal?style=for-the-badge&label=latest&color=00B894">
  </a>
  <a href="https://github.com/Pumsam/Mod-Terminal/releases">
    <img alt="Downloads" src="https://img.shields.io/github/downloads/Pumsam/Mod-Terminal/total?style=for-the-badge&color=0984E3">
  </a>
  <a href="https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.5">
    <img alt="Platform" src="https://img.shields.io/badge/platform-Windows_|_Linux-0078D6?style=for-the-badge&logo=windows&logoColor=white">
  </a>
  <a href="https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.5">
    <img alt="Electron" src="https://img.shields.io/badge/Electron-45-47848F?style=for-the-badge&logo=electron&logoColor=white">
  </a>
  <a href="https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.5">
    <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black">
  </a>
  <a href="https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.5">
    <img alt="Telemetry" src="https://img.shields.io/badge/telemetry-none-00B894?style=for-the-badge&logo=shield&logoColor=white">
  </a>
</p>

<p align="center">
  <a href="https://dalink.to/pumsamm">
    <img alt="Support the project" src="https://img.shields.io/badge/❤_support-❤-E84393?style=for-the-badge">
  </a>
  <a href="#-english">
    <img alt="English" src="https://img.shields.io/badge/🇬🇧-English-0984E3?style=for-the-badge">
  </a>
  <a href="#-русский">
    <img alt="Русский" src="https://img.shields.io/badge/🇷🇺-Русский-6C5CE7?style=for-the-badge">
  </a>
</p>

---

## 📑 Contents / Содержание

- [🇬🇧 English](#-english)
  - [🚀 Getting started](#-getting-started)
  - [✨ Features](#-features)
  - [🔑 mod.io: key and login](#-modio-key-and-login)
  - [🛠 Troubleshooting](#-troubleshooting)
  - [🔒 Security](#-security)
- [🇷🇺 Русский](#-русский)
  - [🚀 Установка](#-установка)
  - [✨ Возможности](#-возможности)
  - [🔑 mod.io: ключ и вход](#-modio-ключ-и-вход)
  - [🛠 Решение проблем](#-решение-проблем)
  - [🔒 Безопасность](#-безопасность)

---

## 🇬🇧 English

> **Download the installer → run it → pick a game → install a mod.**
> Nothing to build, install or configure.

### 🚀 Getting started

| Step | Action |
|:---:|---|
| **1** | Download **[`MOD-Terminal-1.3.5-Windows.exe`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.5/MOD-Terminal-1.3.5-Windows.exe)** from [Releases](https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.5). |
| **2** | Run the installer — pick a **language** and a **folder**. A desktop shortcut appears. |
| **3** | Open **MOD TERMINAL**, choose your game in the **Games** tab, find a mod and press **Install**. |

**Linux:** [`MOD-Terminal-1.3.5-Linux.AppImage`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.5/MOD-Terminal-1.3.5-Linux.AppImage) or [`MOD-Terminal-1.3.5-Linux.deb`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.5/MOD-Terminal-1.3.5-Linux.deb) (native WebKitGTK, lightweight).

> 💡 **Done.** Your existing mods are detected automatically — manage them in the **Installed** tab.
> Updating? The **Update** button in the app downloads a signed installer and launches it; your settings and mods stay untouched.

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
| 🔄 | **Self-update** | One button on Windows and Linux; detects OS and package type (`.exe`, `.deb`, AppImage), verified with Ed25519 signature and SHA-256. |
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

---

## 🇷🇺 Русский

> **Скачай установщик → запусти → выбери игру → поставь мод.**
> Ничего собирать, устанавливать и настраивать не нужно.

### 🚀 Установка

| Шаг | Действие |
|:---:|---|
| **1** | Скачай **[`MOD-Terminal-1.3.5-Windows.exe`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.5/MOD-Terminal-1.3.5-Windows.exe)** из [Releases](https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.5). |
| **2** | Запусти установщик — выбери **язык** и **папку**. Дальше он сделает всё сам, ярлык появится на рабочем столе. |
| **3** | Открой **MOD TERMINAL**, на вкладке **«Игры»** выбери свою игру, найди мод и нажми **«Установить»**. |

**Linux:** [`MOD-Terminal-1.3.5-Linux.AppImage`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.5/MOD-Terminal-1.3.5-Linux.AppImage) или [`MOD-Terminal-1.3.5-Linux.deb`](https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.5/MOD-Terminal-1.3.5-Linux.deb) (системный WebKitGTK — легче).

> 💡 **Готово.** Уже установленные моды приложение найдёт само — их можно включать, выключать и удалять во вкладке **«Установлено»**.
> Обновляешься? Кнопка **«Обновить»** в приложении скачает подписанный установщик и запустит его; настройки и моды останутся на месте.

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
| 🔄 | **Автообновление** | Одна кнопка на Windows и Linux: определяет ОС и тип пакета (`.exe`, `.deb`, AppImage), проверяет подпись Ed25519 и SHA-256. |
| 🖱 | **Гибкие панели** | Тяните край левой панели и низ верхнего баннера прямо в приложении; оба размера запоминаются между запусками. |

> Тяните край левой панели или низ верхнего баннера — либо используйте ползунки в **Настройки → Интерфейс и размеры**. Размеры сохраняются автоматически.

### 🔑 mod.io: ключ и вход

Каталог mod.io читается с **API-ключа**. Это не «вход в аккаунт», а просто разрешение читать моды.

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
