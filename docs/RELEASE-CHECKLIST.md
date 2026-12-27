# MOD TERMINAL 1.3.7 release checklist

## Source and version
- [ ] Working tree contains only intentional source changes; no secrets, logs, `node_modules`, release binaries or private keys.
- [ ] `package.json`, `package-lock.json`, `README.md`, `README.repo.md`, `CHANGELOG.md`, installer metadata and update manifest say `1.3.7`.
- [ ] Public repository `Pumsam/Mod-Terminal`, branch `main`, matching tag `v1.3.7`, contains this source revision.

## Code checks
- [ ] `npm test` — all regression suites pass, including `test-modio-incremental.cjs` (newest+updated merge, query-key memory, bounded requests, per-game fallback), `test-modio.cjs`, `test-cross-platform-updater.cjs`, `test-update-compat.cjs`, `check-locales.cjs`.
- [ ] `npm run build`; `node --check` for `electron/*.cjs` and changed `scripts/*.cjs`.
- [ ] UI smoke test: feed/library/installed/settings/detail, clicking an installed card opens its detail sheet, no renderer errors; all six font presets render Cyrillic; animations respect Full/Calm/Off.

## Installer art
- [ ] `node scripts/make-installer-art.cjs` regenerates `build/installer-sidebar.bmp`, `build/uninstaller-sidebar.bmp`, `build/installer-header.bmp`, `build/icon.ico`.
- [ ] `package.json` NSIS config points to the new art (`installerSidebar`, `uninstallerSidebar`, `installerHeader`).

## Windows build
- [ ] `npx electron-builder --win --x64 --publish never` produces exactly one installer: `release/Mod-Terminal-Setup-1.3.7.exe` (`artifactName` = `Mod-Terminal-Setup-${version}.${ext}`), NSIS x64, no embedded API key or personal data.
- [ ] Smoke test the installed app: opens maximized, F11 fullscreen, mod.io refreshes incrementally and shows today's mods, renderer-errors.log stays empty, memory profile (3 processes, software compositing) active.

## Linux build (real Electron packages)
- [ ] `npx electron-builder --linux dir --x64 --publish never` produces `release/linux-unpacked`.
- [ ] `node scripts/build-linux-packages.cjs --runtime <type-2 AppImage runtime x86_64>` produces `release/MOD-Terminal-1.3.7-Linux.deb` and `release/MOD-Terminal-1.3.7-Linux.AppImage`.
- [ ] Validate AppImage SquashFS with an independent reader (`PySquashfsImage`) and `.deb` with `ar` + `tarfile`: app.asar and Electron binary hashes equal `linux-unpacked`, md5sums match, modes right (`chrome-sandbox` 4755, wrapper 755).
- [ ] Linux desktop smoke test is not possible in this Windows environment — report that honestly (packages are cross-built from official Electron and validated structurally/byte-for-byte).

## Manifest and signatures
- [ ] `MOD_TERMINAL_REQUIRE_SIGNED_UPDATE=1 MOD_TERMINAL_UPDATE_PRIVATE_KEY_FILE=<outside repo> node scripts/make-update-manifest.cjs "<notes>"`.
- [ ] `release/latest.json`: top-level `installerUrl`/`sha256`/`signature` and `assets['windows-electron']` all point to the single `Mod-Terminal-Setup-1.3.7.exe`; `assets` include `linux-deb` and `linux-appimage`.
- [ ] `node scripts/prepare-release-assets.cjs` fills `release/publish/` with exactly **six** upload files: `Mod-Terminal-Setup-1.3.7.exe`, `MOD-Terminal-1.3.7-Linux.AppImage`, `MOD-Terminal-1.3.7-Linux.deb`, `latest.json`, `SHA256SUMS`, `VERIFICATION.md`; updates root `latest.json`, `.sig` files and `VERIFICATION.md`.
- [ ] `node scripts/verify-release-signatures.cjs release/<each payload> release/latest.json` — `OK` for all.
- [ ] `npm test` passes again with the 1.3.7 `latest.json`.

## GitHub release
- [ ] Commit source + docs + root `latest.json`, `latest.json.sig`, `SHA256SUMS`, `SHA256SUMS.sig`, `VERIFICATION.md`, `VERIFICATION.md.sig`; push `main`; tag `v1.3.7` and push the tag.
- [ ] Create non-draft, non-prerelease release `v1.3.7` (Latest) with EN+RU notes and upload exactly the six files from `release/publish/`.
- [ ] Verify remote assets: count = 6, digests match local, raw `main/latest.json` identical to release manifest, all Ed25519 signatures valid for clients 1.3.1–1.3.6, GitHub marks v1.3.7 as Latest.
- [ ] Update repository description/topics and confirm README/SECURITY/CHANGELOG render on GitHub.

## Honest limits
- App-level Ed25519 + SHA-256 + pinned GitHub URLs are verified; Windows Authenticode / SmartScreen publisher trust requires a separate trusted certificate.
- Client 1.3.0 used a different Ed25519 key; there is no private key for it, so 1.3.0 requires manual installation of 1.3.7.
- No live Linux desktop was available; Linux packages were built and validated on Windows.
