# Release verification — MOD TERMINAL 1.3.7

Repository: https://github.com/Pumsam/Mod-Terminal
Release: https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.7
Source revision: e417bb3297196479986f809a3586c90f09177a8d

## What to download

| Platform | File |
|---|---|
| Windows (x64 installer) | `Mod-Terminal-Setup-1.3.7.exe` |
| Linux (any distro) | `MOD-Terminal-1.3.7-Linux.AppImage` — `chmod +x` and run |
| Linux (Debian/Ubuntu) | `MOD-Terminal-1.3.7-Linux.deb` — `sudo dpkg -i` |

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
| `Mod-Terminal-Setup-1.3.7.exe` | 125,179,170 | `68219001a42d4de10e967ba6a5d8cef6dc6f7e9271e42deb4f665ea59c41b75e` | `5MQuGcJDuzldKFuAVDIcumm0…` |
| `MOD-Terminal-1.3.7-Linux.deb` | 131,145,196 | `367b6864bafc945c4af20e6b5032cafd391b5a8378acdba2bb6663208e88a5e1` | `HhxH9vEBCB1ZJx817/6iupsz…` |
| `MOD-Terminal-1.3.7-Linux.AppImage` | 127,312,493 | `d93eb824f00896f1ce42f86a9022151d1f266b0404b60816ec24c62803647058` | `QfSdbsLlIUh0m6dimawrDQ5A…` |
| `latest.json` | 1,850 | `2b19ffc798f5c9523e31854ffda7a8de54d13c07df16913fb8232a86a40f06fe` | `l+Vr0Q8zZE2MIW90cUS3wbk+…` |

`SHA256SUMS` lists the four payloads above. Full base64 signatures for every file
are stored in the repository as `<file>.sig` (next to `latest.json` and `SHA256SUMS`),
and the updater verifies the per-asset `signature` fields inside `latest.json`.

Verify from a repository checkout:

```
node scripts/verify-release-signatures.cjs release/Mod-Terminal-Setup-1.3.7.exe release/MOD-Terminal-1.3.7-Linux.deb release/MOD-Terminal-1.3.7-Linux.AppImage release/latest.json
```

## Signed update manifest

```json
{
  "version": "1.3.7",
  "installer": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.7/Mod-Terminal-Setup-1.3.7.exe",
  "installerUrl": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.7/Mod-Terminal-Setup-1.3.7.exe",
  "assetName": "Mod-Terminal-Setup-1.3.7.exe",
  "sha256": "68219001a42d4de10e967ba6a5d8cef6dc6f7e9271e42deb4f665ea59c41b75e",
  "signature": "e1ZIvNBPDw3KpIHBQzmXc8g2Iz2hrhb9qMaYMxRuBvx1NeLNZYJpPi6Y1VrWkrEVTiJK+SdPTMpoWaMPO6hvAA==",
  "notes": "Comfortable UI, 6 Cyrillic font presets, smooth animations, mod.io incremental sync (new mods load again), one clean installer, lower RAM, crash recovery, redesigned installer/uninstaller",
  "assets": {
    "windows-electron": {
      "name": "Mod-Terminal-Setup-1.3.7.exe",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.7/Mod-Terminal-Setup-1.3.7.exe",
      "sha256": "68219001a42d4de10e967ba6a5d8cef6dc6f7e9271e42deb4f665ea59c41b75e",
      "signature": "e1ZIvNBPDw3KpIHBQzmXc8g2Iz2hrhb9qMaYMxRuBvx1NeLNZYJpPi6Y1VrWkrEVTiJK+SdPTMpoWaMPO6hvAA=="
    },
    "linux-deb": {
      "name": "MOD-Terminal-1.3.7-Linux.deb",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.7/MOD-Terminal-1.3.7-Linux.deb",
      "sha256": "367b6864bafc945c4af20e6b5032cafd391b5a8378acdba2bb6663208e88a5e1",
      "signature": "L7F9tVZu3b/CHg7FUmLO36SaKNoIUy0/Rpmq+60a0i8nmTyZoFK92ydHhLzaIm/x9rU6nqdc/SK2sUAIBwa3CA=="
    },
    "linux-appimage": {
      "name": "MOD-Terminal-1.3.7-Linux.AppImage",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.7/MOD-Terminal-1.3.7-Linux.AppImage",
      "sha256": "d93eb824f00896f1ce42f86a9022151d1f266b0404b60816ec24c62803647058",
      "signature": "c87BPHA1tpyu5myFcGpNR2+PjjoUzQyngqpNh2I1ve+wa24sYqyoqSbEh08PUz6LAyWg/NIfOGDEWNcnJ65LBQ=="
    }
  }
}
```

## Compatibility

- `Mod-Terminal-Setup-1.3.7.exe` is the single Windows installer: the clearly named file for new users
  and the legacy-trusted name for clients 1.3.1–1.3.4 at the same time.
- Top-level `installerUrl`/`sha256`/`signature` in `latest.json` match it, so clients
  1.3.1–1.3.5 verify and install the update directly; `assets` carry signed entries
  for Windows Electron, Linux `.deb` and Linux AppImage (clients 1.3.5+).
- Client 1.3.0 used a different signing key whose private key is unavailable;
  upgrade it manually with `Mod-Terminal-Setup-1.3.7.exe`.

Notes: app-level Ed25519 + SHA-256 + pinned GitHub release URLs; no Authenticode/SmartScreen
claim without a trusted certificate. Windows/Linux = Electron 45. Linux packages are built
from the official Electron distribution with `scripts/build-linux-packages.cjs`.
