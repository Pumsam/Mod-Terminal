# MOD TERMINAL

Менеджер модов для **BONELAB** и других игр: Thunderstore и mod.io в одном каталоге. Ставит моды в игру в один клик.

**Скачай установщик → запусти → выбери игру → поставь мод.** Ничего собирать, устанавливать и настраивать не нужно.

[English below ↓](#english)

---

## Русский

### Как начать за 3 шага

1. Скачай **`MOD-Terminal-1.3.6-Windows.exe`** из [Releases](https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.6) (для Linux — `MOD-Terminal-1.3.6-Linux.AppImage` или `.deb`, полноценный Electron).
2. Запусти установщик, выбери язык и папку — дальше он сделает всё сам. Ярлык появится на рабочем столе.
3. Открой **MOD TERMINAL**, на вкладке **«Игры»** выбери свою игру, найди мод и нажми **«Установить»**.

Готово. Уже установленные моды приложение найдёт само: их можно включать, выключать и удалять во вкладке **«Установлено»**.

### Что умеет

- Удобный интерфейс: читаемые шрифты 12–15 px, компактная игровая шапка 144 px (тянется мышью), панель инструментов в одну строку — моды занимают почти весь экран. Окно открывается развёрнутым, **F11** — полный экран.
- Экран «Игры» открывается мгновенно: офлайн-список показывается сразу, а Thunderstore и mod.io догружаются в фоне.
- Единый каталог Thunderstore + mod.io: поиск, фильтры, теги, скриншоты, версии, обновления модов.
- Установка в один клик: DLL и зависимости попадают в нужные папки, внутриигровой контент — в LocalLow (в Linux — включая префикс Proton).
- Быстрые игры: до 15 игр в ленте, крестиком можно убрать любую игру из списка.
- Профили, запуск игры, проверка обновлений самих модов и менеджера.
- 13 языков интерфейса. Перевод описания мода — только по кнопке, автоматически ничего не отправляется.
- Автообновление приложения: ставится кнопкой, файл проверяется подписью и контрольной суммой.

### mod.io: ключ и вход

Каталог mod.io читается с **API-ключа**. Это не «вход в аккаунт», а просто разрешение читать моды:

1. **Настройки → mod.io → Где взять ключ** — откроется страница [mod.io/me/access](https://mod.io/me/access).
2. Создай ключ с правом **READ**, скопируй и вставь в поле, нажми **«Сохранить»**.
3. Нажми **«Проверить ключ»** — приложение сразу скажет, работает он для выбранной игры или нет.

**Важно:** ключ mod.io привязан к игре. Если в другой игре моды не отображаются, создай для неё отдельный ключ в своём кабинете mod.io.

Для **подписок** (кнопки «Подписаться/Отписаться») нужен вход в аккаунт:

1. Нажми **«Войти в mod.io»**.
2. Появится **большой код** — он также копируется кнопкой. Открой [mod.io/connect](https://mod.io/connect) и введи код **в течение 2 минут**.
3. Если сайт пишет *«Failed to connect device»* или *«too many requests»* — это ограничение mod.io после частых попыток. Подожди 2–5 минут и нажми «Войти» снова.

Ключ и токен хранятся только на твоём ПК, зашифрованными через `safeStorage` (Windows DPAPI; на Linux — keyring или basic password store). Приложению они нужны только для запросов к mod.io; телеметрии нет.

### Если что-то не работает

| Симптом | Что делать |
|---|---|
| В mod.io «0 модов» | Проверь ключ кнопкой «Проверить ключ». Скорее всего, ключ выдан для другой игры — создай ключ для этой игры. |
| Код входа не видно | Код показывается крупными цифрами прямо под кнопкой «Войти в mod.io»; его можно скопировать. |
| «Failed to connect device» / 11008 | Подожди 2–5 минут, затем повтори вход. Это лимит mod.io, не ошибка приложения. |
| Код-моды не запускаются | Установи MelonLoader для BONELAB — он есть в каталоге приложения. |

### Безопасность коротко

- Секреты зашифрованы через `safeStorage` (Windows DPAPI; на Linux — keyring или базовый password store); в конфиге и в интерфейсе они не показываются.
- Обновления проверяются подписью Ed25519, HTTPS-ссылкой на этот репозиторий и SHA-256.
- Архивы модов проверяются перед распаковкой: выход за папку, symlink, дубликаты, zip-бомбы.
- Никакой телеметрии и скрытой отправки данных. Перевод описания — только по твоей кнопке.
- Приложение не может гарантировать безопасность самих сторонних модов; Windows Authenticode не используется при отсутствии доверенного сертификата. Подробности — [SECURITY.md](SECURITY.md).

### Для разработчиков

Исходники и инструкции по сборке и публикации — в [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md). Обычным пользователям это не нужно: используй установщик.

---

## English

### Get started in 3 steps

1. Download **`MOD-Terminal-1.3.6-Windows.exe`** from [Releases](https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.6) (Linux: `MOD-Terminal-1.3.6-Linux.AppImage` or `.deb`, full Electron build).
2. Run the installer, pick a language and a folder. A desktop shortcut appears.
3. Open **MOD TERMINAL**, choose your game in the **Games** tab, find a mod and press **Install**.

Your existing mods are detected automatically; manage them in the **Installed** tab.

### Features

- One catalog for Thunderstore + mod.io: search, filters, tags, screenshots, versions, mod update checks.
- One-click install with correct folders and automatic Thunderstore dependencies.
- Quick game list: up to 15 games, each removable with the × button.
- Profiles, launch game, manager self-update with signature + SHA-256 verification.
- 13 interface languages. Descriptions are translated only when you press Translate.
- No telemetry.

### mod.io key and login

The mod.io catalog needs an **API key** (read-only, not a login):

1. **Settings → mod.io → Where is the key** opens [mod.io/me/access](https://mod.io/me/access).
2. Create a **READ** key, paste it in, press **Save**, then **Check key**.
3. A key is tied to one game. If another game shows no mods, create a separate key for that game.

For **subscriptions**, press **Log in with mod.io**: a large code appears; enter it at [mod.io/connect](https://mod.io/connect) within 2 minutes. If mod.io says *Failed to connect device* / *too many requests*, wait 2–5 minutes — that is a mod.io rate limit.

Your key and token stay on your PC, encrypted with Electron `safeStorage` (Windows DPAPI / Linux keyring or basic password store).

### Troubleshooting

| Symptom | Fix |
|---|---|
| No mod.io mods | Press Check key; create a key for that specific game. |
| Login code not visible | It is shown in large digits under the Login button and can be copied. |
| Failed to connect device / 11008 | Wait 2–5 minutes, then try logging in again. |
| Code mods do not load | Install MelonLoader for BONELAB (available in the catalog). |

### Security

Secrets stay encrypted via Electron `safeStorage` (Windows DPAPI; Linux keyring or basic password store) and are never shown in the UI; updates require an Ed25519 signature, a pinned GitHub release URL and SHA-256; archives are validated before extraction; no telemetry. Third-party mods are not sandboxed. See [SECURITY.md](SECURITY.md).

### For developers

Build and release instructions live in [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md) — end users do not need them.
