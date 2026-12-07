# BONELAB Mod Terminal

Desktop mod manager for **BONELAB** (Windows) that brings **Thunderstore** and **mod.io** into one feed and installs mods into the game with one click.

[Р СѓСЃСЃРєР°СЏ РІРµСЂСЃРёСЏ РЅРёР¶Рµ в†“](#СЂСѓСЃСЃРєРёР№)

---

## English

### Features
- **Unified catalog**: ~1,000 Thunderstore packages and all mod.io projects (game ID `3809`, 17,000+ mods).
- **One-click install**: the app inspects each archive and puts files where BONELAB expects them:
  - `Mods`, `Plugins`, `UserLibs`, `BepInEx`, `UserData` в†’ the game folder (MelonLoader mods);
  - avatars, spawnables, levels в†’ `%USERPROFILE%\AppData\LocalLow\Stress Level Zero\BONELAB\Mods`.
- **Dependencies** from Thunderstore are resolved and installed automatically.
- **Finds mods you already have** (Thunderstore DLLs and mod.io folders) with icons, versions and sizes.
- **13 interface languages**, English by default: English, Р СѓСЃСЃРєРёР№, РЈРєСЂР°С—РЅСЃСЊРєР°, Deutsch, FranГ§ais, EspaГ±ol, PortuguГЄs, Italiano, Polski, TГјrkГ§e, дё­ж–‡пј€з®ЂдЅ“пј‰, ж—Ґжњ¬иЄћ, н•њкµ­м–ґ.
- **Auto-update**: the manager checks for new versions on startup and installs the update with one button.
- Enable/disable/remove mods, launch the game, screenshots gallery, mod description translation, filters by mod.io tags.

### Installation
1. Download `BONELAB-Mod-Terminal-Setup-<version>.exe` from [Releases](https://github.com/Pumsam/bonelab-mod-terminal/releases/latest).
2. Run it and choose your language and install folder.
3. Start **BONELAB Mod Terminal** from the desktop shortcut.
4. Open **Settings в†’ mod.io** and paste your own API key from <https://mod.io/me/access> (read scope is enough). The key is stored on your PC only, encrypted with Windows DPAPI.

To install code mods, BONELAB must already have MelonLoader installed. The loader itself is available in the app's catalog.

### Auto-update
The app reads the update manifest from this repository and offers new versions automatically. The downloaded installer is verified with SHA-256 before it runs.

### Security
- The release executable contains no API keys or personal data.
- Mod archives are extracted with path traversal protection.
- External links open only `http`/`https` addresses.
- The mod.io key never leaves your computer except in direct requests to mod.io.

---

## Р СѓСЃСЃРєРёР№

### Р§С‚Рѕ СѓРјРµРµС‚
- **Р•РґРёРЅС‹Р№ РєР°С‚Р°Р»РѕРі**: ~1000 РїР°РєРµС‚РѕРІ Thunderstore Рё РІСЃРµ РїСЂРѕРµРєС‚С‹ mod.io (ID РёРіСЂС‹ `3809`, 17 000+ РјРѕРґРѕРІ).
- **РЈСЃС‚Р°РЅРѕРІРєР° РІ РѕРґРёРЅ РєР»РёРє**: РїСЂРёР»РѕР¶РµРЅРёРµ СЃР°РјРѕ РѕРїСЂРµРґРµР»СЏРµС‚ СЃРѕРґРµСЂР¶РёРјРѕРµ Р°СЂС…РёРІР° Рё РєР»Р°РґС‘С‚ С„Р°Р№Р»С‹ С‚СѓРґР°, РіРґРµ BONELAB РёС… Р¶РґС‘С‚:
  - `Mods`, `Plugins`, `UserLibs`, `BepInEx`, `UserData` в†’ РїР°РїРєР° РёРіСЂС‹ (MelonLoader-РјРѕРґС‹);
  - Р°РІР°С‚Р°СЂС‹, СЃРїР°РІРЅС‹, СѓСЂРѕРІРЅРё в†’ `%USERPROFILE%\AppData\LocalLow\Stress Level Zero\BONELAB\Mods`.
- **Р—Р°РІРёСЃРёРјРѕСЃС‚Рё** Thunderstore СЃС‚Р°РІСЏС‚СЃСЏ Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё.
- **РќР°С…РѕРґРёС‚ СѓР¶Рµ СѓСЃС‚Р°РЅРѕРІР»РµРЅРЅС‹Рµ РјРѕРґС‹** (DLL РёР· Thunderstore Рё РїР°РїРєРё mod.io) СЃ РёРєРѕРЅРєР°РјРё, РІРµСЂСЃРёСЏРјРё Рё СЂР°Р·РјРµСЂР°РјРё.
- **13 СЏР·С‹РєРѕРІ РёРЅС‚РµСЂС„РµР№СЃР°**, РїРѕ СѓРјРѕР»С‡Р°РЅРёСЋ Р°РЅРіР»РёР№СЃРєРёР№: English, Р СѓСЃСЃРєРёР№, РЈРєСЂР°С—РЅСЃСЊРєР°, Deutsch, FranГ§ais, EspaГ±ol, PortuguГЄs, Italiano, Polski, TГјrkГ§e, дё­ж–‡пј€з®ЂдЅ“пј‰, ж—Ґжњ¬иЄћ, н•њкµ­м–ґ.
- **РђРІС‚РѕРѕР±РЅРѕРІР»РµРЅРёРµ**: РјРµРЅРµРґР¶РµСЂ СЃР°Рј РїСЂРѕРІРµСЂСЏРµС‚ РЅРѕРІС‹Рµ РІРµСЂСЃРёРё РїСЂРё Р·Р°РїСѓСЃРєРµ Рё РѕР±РЅРѕРІР»СЏРµС‚СЃСЏ РѕРґРЅРѕР№ РєРЅРѕРїРєРѕР№.
- Р’РєР»СЋС‡РµРЅРёРµ/РІС‹РєР»СЋС‡РµРЅРёРµ/СѓРґР°Р»РµРЅРёРµ РјРѕРґРѕРІ, Р·Р°РїСѓСЃРє РёРіСЂС‹, РіР°Р»РµСЂРµСЏ СЃРєСЂРёРЅС€РѕС‚РѕРІ, РїРµСЂРµРІРѕРґ РѕРїРёСЃР°РЅРёР№, С„РёР»СЊС‚СЂС‹ РїРѕ С‚РµРіР°Рј mod.io.

### РЈСЃС‚Р°РЅРѕРІРєР°
1. РЎРєР°С‡Р°Р№С‚Рµ `BONELAB-Mod-Terminal-Setup-<РІРµСЂСЃРёСЏ>.exe` РёР· [Releases](https://github.com/Pumsam/bonelab-mod-terminal/releases/latest).
2. Р—Р°РїСѓСЃС‚РёС‚Рµ, РІС‹Р±РµСЂРёС‚Рµ СЏР·С‹Рє Рё РїР°РїРєСѓ СѓСЃС‚Р°РЅРѕРІРєРё.
3. РћС‚РєСЂРѕР№С‚Рµ **BONELAB Mod Terminal** СЃ СЏСЂР»С‹РєР° РЅР° СЂР°Р±РѕС‡РµРј СЃС‚РѕР»Рµ.
4. Р’ **РќР°СЃС‚СЂРѕР№РєР°С… в†’ mod.io** РІСЃС‚Р°РІСЊС‚Рµ СЃРІРѕР№ API-РєР»СЋС‡ СЃ <https://mod.io/me/access> (РґРѕСЃС‚Р°С‚РѕС‡РЅРѕ РїСЂР°РІ РЅР° С‡С‚РµРЅРёРµ). РљР»СЋС‡ С…СЂР°РЅРёС‚СЃСЏ С‚РѕР»СЊРєРѕ РЅР° РІР°С€РµРј РџРљ, Р·Р°С€РёС„СЂРѕРІР°РЅРЅС‹Рј СЃСЂРµРґСЃС‚РІР°РјРё Windows DPAPI.

Р”Р»СЏ РєРѕРґ-РјРѕРґРѕРІ РІ BONELAB РґРѕР»Р¶РµРЅ Р±С‹С‚СЊ СѓСЃС‚Р°РЅРѕРІР»РµРЅ MelonLoader. РЎР°Рј Р·Р°РіСЂСѓР·С‡РёРє РµСЃС‚СЊ РІ РєР°С‚Р°Р»РѕРіРµ РїСЂРёР»РѕР¶РµРЅРёСЏ.

### РђРІС‚РѕРѕР±РЅРѕРІР»РµРЅРёРµ
РџСЂРёР»РѕР¶РµРЅРёРµ С‡РёС‚Р°РµС‚ РјР°РЅРёС„РµСЃС‚ РѕР±РЅРѕРІР»РµРЅРёР№ РёР· СЌС‚РѕРіРѕ СЂРµРїРѕР·РёС‚РѕСЂРёСЏ Рё СЃР°РјРѕ РїСЂРµРґР»Р°РіР°РµС‚ РЅРѕРІС‹Рµ РІРµСЂСЃРёРё. РЎРєР°С‡Р°РЅРЅС‹Р№ СѓСЃС‚Р°РЅРѕРІС‰РёРє РїСЂРѕРІРµСЂСЏРµС‚СЃСЏ РїРѕ SHA-256 РїРµСЂРµРґ Р·Р°РїСѓСЃРєРѕРј.

### Р‘РµР·РѕРїР°СЃРЅРѕСЃС‚СЊ
- Р’ exe РЅРµС‚ API-РєР»СЋС‡РµР№ Рё Р»РёС‡РЅС‹С… РґР°РЅРЅС‹С….
- РђСЂС…РёРІС‹ РјРѕРґРѕРІ СЂР°СЃРїР°РєРѕРІС‹РІР°СЋС‚СЃСЏ СЃ Р·Р°С‰РёС‚РѕР№ РѕС‚ РІС‹С…РѕРґР° Р·Р° РїСЂРµРґРµР»С‹ РїР°РїРєРё.
- Р’РЅРµС€РЅРёРµ СЃСЃС‹Р»РєРё РѕС‚РєСЂС‹РІР°СЋС‚СЃСЏ С‚РѕР»СЊРєРѕ РїРѕ `http`/`https`.
- РљР»СЋС‡ mod.io РЅРµ РїРѕРєРёРґР°РµС‚ РІР°С€ РєРѕРјРїСЊСЋС‚РµСЂ, РєСЂРѕРјРµ РїСЂСЏРјС‹С… Р·Р°РїСЂРѕСЃРѕРІ Рє mod.io.
