# Changelog

## 1.3.1 — visual upgrade + reliability

### Interface
- Full visual upgrade: deeper layered surfaces, gradient accents, refined masthead/hero/toolbar, richer card/live states, library + game sheets, settings + detail panels, toasts + transfers + lightbox, confirm/update/welcome dialogs, filters + profiles + summaries; smoother micro-animations; improved scrollbars, focus-visible, typography and spacing; responsive refinements; `prefers-reduced-motion`.
- README rewritten: badges, icons, tables, bilingual RU/EN, troubleshooting, security notes, screenshot placeholders, release links for `v1.3.1` / `Mod-Terminal-Setup-1.3.1.exe`; repository topics + homepage metadata on GitHub.
- App version bumped to `1.3.1`.

### Reliability / bug fixes
- `fetchJson` now retries transient `429` / `502` / `503` / `504` and network failures for idempotent `GET`/`HEAD` requests with exponential backoff, jitter, `Retry-After`, clamped waits and per-attempt timeouts. `POST` requests (login, subscribe, etc.) are never retried automatically to avoid duplicate side effects.
- `cachedJson` serves the last good cached snapshot when a refresh fails (e.g. mod.io rate limiting / network error) instead of emptying the catalog; cache write failures are tolerated, malformed cache is recovered.
- Added regression test `scripts/test-net-retry.cjs` (wired into `npm test`).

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
