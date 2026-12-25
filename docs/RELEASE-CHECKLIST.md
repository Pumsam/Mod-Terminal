# Mod Terminal 1.3.4 release checklist

## Source and version
- [ ] Working tree contains only intentional source changes; no secrets, logs, `node_modules`, generated release output, or private keys.
- [ ] `package.json` and `package-lock.json` version are `1.3.4`.
- [ ] `README`, `CHANGELOG`, installer metadata and update manifest say `1.3.4`.
- [ ] No `1.4.0`, `1.3.0-beta`, incomplete release links, or obsolete claims remain in public release documentation.
- [ ] Public repository `Pumsam/Mod-Terminal`, branch `main`, matching tag `v1.3.4`, contains exactly this source revision.
- [ ] No GitHub release for an unfinished `1.4.0` is created; publish only this verified `1.3.4` release.
- [ ] `build/`, `electron/`, `src/`, `scripts/`, `package.json`, `package-lock.json`, Vite config, licenses, icons, bundled resources and `app-dist` reproducibility requirements needed by the packaged app are covered. `app-dist` itself need not be committed if `npm run build` regenerates it.

## Checks
- [ ] `npm ci`
- [ ] `npm test`
- [ ] `npm run build`
- [ ] `node --check electron/main.cjs`, `electron/preload.cjs`, `electron/store.cjs`, `electron/installer.cjs`, `electron/net.cjs`, `electron/catalog.cjs`, `electron/modio.cjs`, `electron/modio-device.cjs`, `scripts/*.cjs` (at least changed scripts).
- [ ] `npm audit`; run `npm audit --omit=dev`; record remaining advisories honestly; do not silently claim zero risk. `adm-zip` must be `0.6.1`; app ships no known `adm-zip` advisory. Investigate/fix other reachable production vulnerabilities; separately document dev-only tooling advisories with reasoning if any remain.
- [ ] Regression tests: archive traversal/duplicate/symlink/resource limits; invalid archive leaves old files untouched; partial bad member cannot replace old version; extraction output stays inside game/asset roots; disabled files; update/replace; install + unsubscribe; already-subscribed races; expired OAuth read-only fallback; secrets at rest; no secrets returned; no plaintext fallback; per-user DPAPI; no automatic translation; IPC sender + frame + URL; CSP; sandbox; navigation; renderer window denial; external URL; minimal IPC; update signature/tampering; checksum; URL pinning; version comparison; source matching.
- [ ] Build Windows NSIS `x64`, `Mod-Terminal-Setup-1.3.4.exe`, with no embedded API key/personal data.
- [ ] Inspect packaged app: sandbox/CSP/navigation/IPC active in packaged build; app version is `1.3.4`; production renderer loads local assets; no `VITE_DEV_SERVER_URL`; no test secrets.
- [ ] Smoke test clean per-user install/start; catalog; install/update/disable/enable/remove; mod.io read-only; Device Login; subscribe/unsubscribe; installed unsubscribe; profiles; translation only after explicit click; settings persistence; logout; update check; offline errors; uninstall preserves user data.
- [ ] `sha256sum` / PowerShell `Get-FileHash` artifact checksum; record `SHA256SUMS`.
- [ ] Generate `release/latest.json` for version `1.3.4`, exact artifact name `Mod-Terminal-Setup-1.3.4.exe`, version-pinned `https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.4/...`, required SHA-256.
- [ ] Sign `latest.json` with `MOD_TERMINAL_UPDATE_PRIVATE_KEY_FILE`; `MOD_TERMINAL_REQUIRE_SIGNED_UPDATE=1`; verify Ed25519 against embedded public key; verify canonical payload `version`, `installerUrl`, `sha256`. Keep private key outside repo, logs, notes and releases.
- [ ] Verify update manifest cannot be tampered; checksum cannot be omitted; renderer cannot override URL/checksum; trusted source + redirects + version + signature are enforced.
- [ ] **OS code signing separately:** provision a trusted Windows Authenticode certificate (`CSC_LINK`, `CSC_KEY_PASSWORD`, `CSC_NAME`, or `WIN_CSC_*`) and rebuild; verify `Get-AuthenticodeSignature` returns `Valid`, expected publisher, trusted chain, timestamp; verify SmartScreen posture. Without this, do not claim Authenticode or full Windows publisher trust. App-level Ed25519 + SHA-256 + trusted source is not a substitute.
- [ ] Publish GitHub Release matching `package.json` version, non-draft, non-prerelease, matching source tag, installer, `latest.json`, checksums, verification report, release notes; attach no private keys or secrets.
- [ ] Fetch back release assets; verify SHA-256; verify `latest.json` signature; verify `latest.json` URL points to this release; verify installer hash equals `latest.json`; verify source tag tree equals published source; verify `latest.json` on `main` matches release manifest; verify GitHub release is public.
- [ ] Check latest release + update check from an older per-user install; verify update downloads only trusted artifact; verify SHA-256/signature; verify successful update restart; verify no update is offered for `1.3.4` once installed; verify renderer cannot invoke arbitrary update URL.
- [ ] Re-run `git status`, `git diff --check`, full tests after release; verify no generated output or secret leaked in Git history for this release commit.
- [ ] Final honesty check: claim only checks actually run; list missing external certificate, unavailable hardware testing, remaining advisories, and any checklist item not completed. Do not call it “perfectly safe”; claim version `1.3.4`, tested scope, and verified artifacts.
