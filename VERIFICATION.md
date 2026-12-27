# Release verification — MOD TERMINAL 1.3.8

Repository: https://github.com/Pumsam/Mod-Terminal
Release: https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.8
Source revision: 7af967aea9f35dc7b152a7088b63e498101cd032

## What to download

| Platform | File |
|---|---|
| Windows (x64 installer) | `Mod-Terminal-Setup-1.3.8.exe` |
| Linux (any distro) | `MOD-Terminal-1.3.8-Linux.AppImage` — `chmod +x` and run |
| Linux (Debian/Ubuntu) | `MOD-Terminal-1.3.8-Linux.deb` — `sudo dpkg -i` |

`latest.json` is the signed update manifest read by the in-app updater from
`https://raw.githubusercontent.com/Pumsam/Mod-Terminal/main/latest.json`.

## Public key (Ed25519)

```
-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAw7b6KJCd/gUQ5neogSKbZCvYQUsXpMRXAub4YRCMvuY=
-----END PUBLIC KEY-----
```

## SHA-256 and Ed25519 signatures (over raw file bytes)

| File | Bytes | SHA-256 | Ed25519 (base64, truncated) |
|---|---:|---|---|
| `Mod-Terminal-Setup-1.3.8.exe` | 125,178,833 | `6bd118507bf92ba053a722ea7edd1d9e7ab4885182c7be55f880ed98e4cfbded` | `+bVYDErQKlcRMweIUJSAF8bp…` |
| `MOD-Terminal-1.3.8-Linux.deb` | 131,145,182 | `f827810514ea11b6322495f36830a386d55eb3696e9c0fc30b84cb377806574e` | `D1sX+1yLCQ2oWDvvFO+Wd61z…` |
| `MOD-Terminal-1.3.8-Linux.AppImage` | 127,312,402 | `9f12b5298c406f3f08ef52bbf1fdddb1e522ba923c46e629756a836a383a5330` | `tW9ggLUXb8a3ek1auE6lgyAH…` |
| `latest.json` | 1,804 | `d4c7c22c54bb6e0f8e7d865d51b88f86e6dbab431f4c1e474c6758df4e26f9e0` | `7P/AdFHkJWn7UgOY1dh45S9p…` |

`SHA256SUMS` lists the four payloads above. Full base64 signatures for every file
are stored in the repository as `<file>.sig` (next to `latest.json` and `SHA256SUMS`),
and the updater verifies the per-asset `signature` fields inside `latest.json`.

Verify from a repository checkout:

```
node scripts/verify-release-signatures.cjs release/Mod-Terminal-Setup-1.3.8.exe release/MOD-Terminal-1.3.8-Linux.deb release/MOD-Terminal-1.3.8-Linux.AppImage release/latest.json
```

## Signed update manifest

```json
{
  "version": "1.3.8",
  "installer": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.8/Mod-Terminal-Setup-1.3.8.exe",
  "installerUrl": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.8/Mod-Terminal-Setup-1.3.8.exe",
  "assetName": "Mod-Terminal-Setup-1.3.8.exe",
  "sha256": "6bd118507bf92ba053a722ea7edd1d9e7ab4885182c7be55f880ed98e4cfbded",
  "signature": "BpiiTyUJLJEK9ikoDF4JVsIkuNK4qUmMFJpVU0/lYEF2WK/Yy8ztAdaO2JWk6XFvQw1rDkeNj7mk5N5wZXkMDg==",
  "notes": "Neo fonts by default, smooth compositor-only UI, ~451MB private RAM, 7 Cyrillic font presets, mod.io incremental sync, single clean installer",
  "assets": {
    "windows-electron": {
      "name": "Mod-Terminal-Setup-1.3.8.exe",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.8/Mod-Terminal-Setup-1.3.8.exe",
      "sha256": "6bd118507bf92ba053a722ea7edd1d9e7ab4885182c7be55f880ed98e4cfbded",
      "signature": "BpiiTyUJLJEK9ikoDF4JVsIkuNK4qUmMFJpVU0/lYEF2WK/Yy8ztAdaO2JWk6XFvQw1rDkeNj7mk5N5wZXkMDg=="
    },
    "linux-deb": {
      "name": "MOD-Terminal-1.3.8-Linux.deb",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.8/MOD-Terminal-1.3.8-Linux.deb",
      "sha256": "f827810514ea11b6322495f36830a386d55eb3696e9c0fc30b84cb377806574e",
      "signature": "7lABE4qERLg0r2hn5xfTU4Kcb/sitnLMNXXSw1HFuHOlsXZvlft7Aif1eU6pKRgp9cEGDKkrjmOooSxzgX16Ag=="
    },
    "linux-appimage": {
      "name": "MOD-Terminal-1.3.8-Linux.AppImage",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.8/MOD-Terminal-1.3.8-Linux.AppImage",
      "sha256": "9f12b5298c406f3f08ef52bbf1fdddb1e522ba923c46e629756a836a383a5330",
      "signature": "cZbZ9XHYdMBKmx4v/UZ9j2m9x0dzmDChsJaU9UxGv9hxf09zig6rDQu2l7BXPpFVlSnwVMhxMqf2gpcSUwOaCQ=="
    }
  }
}
```

## Compatibility

- `Mod-Terminal-Setup-1.3.8.exe` is the single Windows installer: the clearly named file for new users
  and the legacy-trusted name for clients 1.3.1–1.3.4 at the same time.
- Top-level `installerUrl`/`sha256`/`signature` in `latest.json` match it, so clients
  1.3.1–1.3.5 verify and install the update directly; `assets` carry signed entries
  for Windows Electron, Linux `.deb` and Linux AppImage (clients 1.3.5+).
- Client 1.3.0 used a different signing key whose private key is unavailable;
  upgrade it manually with `Mod-Terminal-Setup-1.3.8.exe`.

Notes: app-level Ed25519 + SHA-256 + pinned GitHub release URLs; no Authenticode/SmartScreen
claim without a trusted certificate. Windows/Linux = Electron 45. Linux packages are built
from the official Electron distribution with `scripts/build-linux-packages.cjs`.
