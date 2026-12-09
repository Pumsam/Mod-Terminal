# Security policy

## Trust boundaries
- Mod Terminal processes untrusted third-party mods, catalog metadata, archives, downloaded images, web pages opened by the user, and errors returned by remote services.
- Installing a mod does not sandbox the mod itself. Installed code runs inside BONELAB with that user's permissions; only install mods from sources you trust. Mod Terminal can prevent unsafe archive extraction but cannot make untrusted mod code safe.
- The renderer has no Node access, runs sandboxed with context isolation, has restrictive CSP/navigation restrictions, and receives no API key, OAuth access token, OAuth refresh token, or arbitrary renderer-provided update URL/checksum.
- Secrets are kept in per-Windows-user app data and encrypted at rest with Electron `safeStorage` (Windows DPAPI when available, which it is on supported Windows). Saving secrets fails if secure encryption is unavailable. Secrets are not written as silent plaintext fallbacks and are not returned to renderer code. This does not protect against malware already running as the same Windows user or a compromised renderer before it sends a user-entered key to main.
- mod.io API key scope is user-selected. Request **read** scope when only reading. **Device Login** authorizes OAuth operations exposed by this app: read profile/subscriptions, subscribe/unsubscribe, logout. The app does not expose uploads, payments, moderation, or other writes. Whether a token can perform more on mod.io server-side is controlled by mod.io and the user's authorization; verify scope on mod.io. Do not grant unnecessary access.
- Nothing is translation-processed automatically. One mod description is sent to third-party translation services only after an explicit Translate click. Translation providers receive that description; read their privacy policy. Cached translations remain in per-user app data.
- Updates require trusted version-pinned GitHub release URLs, matching version, SHA-256, trusted HTTPS redirects, and a valid Ed25519 signature over version + URL + checksum. Published releases must match source and artifacts. OS-level Windows Authenticode requires separate trusted signing; app-level update signature verification does not itself prove Windows publisher identity. Do not claim it unless checked.

## Release verification
Run `npm ci`, `npm test`, `npm run build`, `npm run dist`, `node scripts/verify-release.cjs`, `npm audit`, `npm audit --omit=dev`. Check `docs/RELEASE-CHECKLIST.md`. `scripts/verify-release.cjs --require-authenticode` checks Windows `Get-AuthenticodeSignature`; `scripts/verify-release.cjs --github` checks the published GitHub release and tag. Use `--require-authenticode` only when an external trusted certificate is provisioned.

## Reporting
Report vulnerabilities privately to the repository owner; do not post secrets, private keys, personal data, or exploit artifacts in public issues. Revoke/rotate any exposed API key or OAuth token.
