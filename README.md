# Mod Terminal

Desktop mod manager for **BONELAB** (Windows) that brings **Thunderstore** and **mod.io** into one feed and installs mods into the game with one click.

[Русская версия ниже ↓](#русский)

---

## English

### Features
- **Unified catalog**: ~1,000 Thunderstore packages and all mod.io projects (game ID `3809`, 17,000+ mods).
- **One-click install**: the app inspects each archive and puts files where BONELAB expects them:
  - `Mods`, `Plugins`, `UserLibs`, `BepInEx`, `UserData` → the game folder (MelonLoader mods);
  - avatars, spawnables, levels → `%USERPROFILE%\AppData\LocalLow\Stress Level Zero\BONELAB\Mods`.
- **Dependencies** from Thunderstore are resolved and installed automatically.
- **mod.io accounts**: one-button Device Login; prominent subscribe/unsubscribe; installing a mod.io mod auto-subscribes when OAuth is connected. API key read-only mode works without login.
- **Finds mods you already have** (Thunderstore DLLs and mod.io folders) with icons, versions and sizes.
- **13 interface languages**, English by default: English, Русский, Українська, Deutsch, Français, Español, Português, Italiano, Polski, Türkçe, 中文（简体）, 日本語, 한국어.
- **Auto-update**: the manager checks for new versions on startup and installs the update with one button.
- Enable/disable/remove mods, launch the game, screenshots gallery, mod description translation, filters by mod.io tags.

### Installation
1. Download `Mod-Terminal-Setup-<version>.exe` from [Releases](https://github.com/Pumsam/Mod-Terminal/releases/latest).
2. Run it and choose your language and install folder.
3. Start **Mod Terminal** from the desktop shortcut.
4. Open **Settings → mod.io** and paste your own API key from <https://mod.io/me/access> (read scope is enough for reading). The key is stored on your PC only, encrypted with Windows DPAPI. For subscriptions, use **Log in with mod.io** or connect read + write OAuth2.

To install code mods, BONELAB must already have MelonLoader installed. The loader itself is available in the app's catalog.

### Auto-update
The app reads the update manifest from this repository and offers new versions automatically. The downloaded installer is verified with SHA-256 before it runs.

### Security
- The release executable contains no API keys or personal data.
- Mod archives are extracted with path traversal protection.
- External links open only `http`/`https` addresses.
- The mod.io key never leaves your computer except in direct requests to mod.io.

---

## Русский

### Что умеет
- **Единый каталог**: ~1000 пакетов Thunderstore и все проекты mod.io (ID игры `3809`, 17 000+ модов).
- **Установка в один клик**: приложение само определяет содержимое архива и кладёт файлы туда, где BONELAB их ждёт:
  - `Mods`, `Plugins`, `UserLibs`, `BepInEx`, `UserData` → папка игры (MelonLoader-моды);
  - аватары, спавны, уровни → `%USERPROFILE%\AppData\LocalLow\Stress Level Zero\BONELAB\Mods`.
- **Зависимости** Thunderstore ставятся автоматически.
- **Аккаунты mod.io**: вход одной кнопкой через Device Login; видимые подписки и отписки; автоподписка при установке модов mod.io. Режим только API key работает без входа.
- **Находит уже установленные моды** (DLL из Thunderstore и папки mod.io) с иконками, версиями и размерами.
- **13 языков интерфейса**, по умолчанию английский: English, Русский, Українська, Deutsch, Français, Español, Português, Italiano, Polski, Türkçe, 中文（简体）, 日本語, 한국어.
- **Автообновление**: менеджер сам проверяет новые версии при запуске и обновляется одной кнопкой.
- Включение/выключение/удаление модов, запуск игры, галерея скриншотов, перевод описаний, фильтры по тегам mod.io.

### Установка
1. Скачайте `Mod-Terminal-Setup-<версия>.exe` из [Releases](https://github.com/Pumsam/Mod-Terminal/releases/latest).
2. Запустите, выберите язык и папку установки.
3. Откройте **Mod Terminal** с ярлыка на рабочем столе.
4. В **Настройках → mod.io** вставьте свой API-ключ с <https://mod.io/me/access> (для чтения достаточно прав на чтение). Ключ хранится только на вашем ПК, зашифрованным средствами Windows DPAPI. Для подписок нажмите **Войти в mod.io** или подключите OAuth2 read + write.

Для код-модов в BONELAB должен быть установлен MelonLoader. Сам загрузчик есть в каталоге приложения.

### Автообновление
Приложение читает манифест обновлений из этого репозитория и само предлагает новые версии. Скачанный установщик проверяется по SHA-256 перед запуском.

### Безопасность
- В exe нет API-ключей и личных данных.
- Архивы модов распаковываются с защитой от выхода за пределы папки.
- Внешние ссылки открываются только по `http`/`https`.
- Ключ mod.io не покидает ваш компьютер, кроме прямых запросов к mod.io.
