# MOD TERMINAL 1.3.6 release checklist

## Source and version
- [ ] Working tree contains only intentional source changes; no secrets, logs, `node_modules`, release binaries or private keys.
- [ ] `package.json`, `package-lock.json`, `README.md`, `README.repo.md`, `CHANGELOG.md`, installer metadata and update manifest say `1.3.6`.
- [ ] No unfinished `1.4.0` or broken download links remain in public docs.
- [ ] Public repository `Pumsam/Mod-Terminal`, branch `main`, matching tag `v1.3.6`, contains this source revision.

## Code checks
- [ ] `npm test` — 22 regression suites pass (archive safety, installer, net retry, mod.io key/login/subscriptions, settings, secret storage, renderer security, cross-platform updater, legacy update compatibility, locales).
- [ ] `npm run build`; `node --check` for `electron/*.cjs` and changed `scripts/*.cjs`.
- [ ] `npm audit --omit=dev`; `adm-zip` is `0.6.1`.

## Windows build
- [ ] `npx electron-builder --win --x64 --publish never` produces `release/MOD-Terminal-1.3.6-Windows.exe` (NSIS, x64, no embedded API key or personal data).
- [ ] Copy it to `release/Mod-Terminal-Setup-1.3.6.exe` — byte-identical, the legacy name trusted by clients 1.3.1–1.3.4.
- [ ] Smoke test: app opens maximized, F11 toggles fullscreen, catalogue loads, Games screen opens instantly, settings/Detail/tray work, no renderer errors in DevTools.

## Linux build (real Electron packages)
- [ ] `npx electron-builder --linux dir --x64 --publish never` produces `release/linux-unpacked` with `mod-terminal`, `resources/app.asar`, `resources.pak`, locales.
- [ ] `node scripts/build-linux-packages.cjs --runtime <type-2 appimage runtime x86_64>` produces:
  - `release/MOD-Terminal-1.3.6-Linux.deb` — `usr/lib/mod-terminal/` Electron app, `usr/bin/mod-terminal` wrapper, `.desktop`, 256×256 icon, `chrome-sandbox` mode 4755, valid control/md5sums.
  - `release/MOD-Terminal-1.3.6-Linux.AppImage` — standard type-2 runtime + zstd SquashFS with `AppRun`, `.desktop`, icon and the full Electron app.
- [ ] Validation: parse the AppImage SquashFS with an independent reader (`PySquashfsImage`), confirm `resources/app.asar` and the Electron binary hashes equal `release/linux-unpacked`; parse the `.deb` with `ar` + `tarfile`, confirm control fields, md5sums and file modes.
- [ ] No Linux-specific private test machine is available in this environment; the packages are verified structurally and byte-for-byte against the unpacked build. Report this honestly.

## Manifest and signatures
- [ ] `MOD_TERMINAL_REQUIRE_SIGNED_UPDATE=1 MOD_TERMINAL_UPDATE_PRIVATE_KEY_FILE=<outside repo> node scripts/make-update-manifest.cjs "<notes>"`.
- [ ] `release/latest.json`: top-level `version`, `installerUrl`, `sha256`, `signature` use `Mod-Terminal-Setup-1.3.6.exe`; `assets` contain signed `windows-electron`, `linux-deb`, `linux-appimage`.
- [ ] `node scripts/prepare-release-assets.cjs` fills `release/publish/` with the 5 payloads, their `.sig`, `SHA256SUMS(.sig)` and `VERIFICATION.md(.sig)`, and updates root `latest.json` + `latest.json.sig`.
- [ ] `node scripts/verify-release-signatures.cjs ...` reports `OK` for every artifact.
- [ ] `npm test` passes again with the 1.3.6 `latest.json` in place.

## GitHub release
- [ ] Commit source + docs + root `latest.json`, `latest.json.sig`, `SHA256SUMS`, `SHA256SUMS.sig`, `VERIFICATION.md`, `VERIFICATION.md.sig`; push `main`; tag `v1.3.6` and push the tag.
- [ ] Create non-draft, non-prerelease release `v1.3.6` with EN+RU notes and upload everything in `release/publish/` (plus `latest.yml` if present).
- [ ] Verify remote assets: names, sizes, SHA-256 digests, raw `main/latest.json` == release `latest.json`, release is public and marked Latest.
- [ ] Update repository description/topics and confirm README/SECURITY/CHANGELOG render on GitHub.

## Honest limits
- App-level Ed25519 + SHA-256 + pinned GitHub URLs are verified; Windows Authenticode / SmartScreen publisher trust is not available without a trusted certificate.
- Linux binaries are cross-built from the official Electron distribution and packaged on Windows; a live Linux desktop smoke test was not possible in this environment.
- Client 1.3.0 used a different Ed25519 key; there is no private key for it, so 1.3.0 requires manual installation of 1.3.6.
