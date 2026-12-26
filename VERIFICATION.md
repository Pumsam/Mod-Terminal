# Release verification — MOD TERMINAL 1.3.6

Repository: https://github.com/Pumsam/Mod-Terminal
Release: https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.6
Source revision: 95047ed20abae0d50180205c3a17e8c8000d8be7

## Public key (Ed25519)

```
-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAw7b6KJCd/gUQ5neogSKbZCvYQUsXpMRXAub4YRCMvuY=
-----END PUBLIC KEY-----
```

Every artifact below has a detached `.sig` (Ed25519 over raw file bytes).
Verify from a repo checkout:

```
node scripts/verify-release-signatures.cjs MOD-Terminal-1.3.6-Windows.exe Mod-Terminal-Setup-1.3.6.exe MOD-Terminal-1.3.6-Linux.deb MOD-Terminal-1.3.6-Linux.AppImage latest.json SHA256SUMS
```

## SHA-256

```
dae72456de5724535511b02faddeefa08c9a85d4e7b48c82620d09c005d9b562  MOD-Terminal-1.3.6-Windows.exe
dae72456de5724535511b02faddeefa08c9a85d4e7b48c82620d09c005d9b562  Mod-Terminal-Setup-1.3.6.exe
ab9b6c0ef36ae0b54534a843b8cb56f6dd93d68758d650a3c653e6ddcc0773ca  MOD-Terminal-1.3.6-Linux.deb
55555808e72a8b7e876e17c748636caccbfe0717cf9bc783e088adeacc7bcad6  MOD-Terminal-1.3.6-Linux.AppImage
99c9b4c71fd99b35f1ae52e0334c9e42483a91f69bc58236940883344f5e7b93  latest.json
```

## Signed update manifest

```json
{
  "version": "1.3.6",
  "installer": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.6/Mod-Terminal-Setup-1.3.6.exe",
  "installerUrl": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.6/Mod-Terminal-Setup-1.3.6.exe",
  "assetName": "Mod-Terminal-Setup-1.3.6.exe",
  "sha256": "dae72456de5724535511b02faddeefa08c9a85d4e7b48c82620d09c005d9b562",
  "signature": "nbgckX0K4M+1P1obaSdE6HYUJ6V1m+CryOrgP+fI6e/mFcmnXyRe1+rqH8GiNjHdQWZtAMcolXOs+EBFFYUGAQ==",
  "notes": "Comfortable readable interface, compact 144px banner, maximized window + F11, real Linux Electron .deb/.AppImage, fixed 1.3.5 startup crash, instant Games screen, legacy-compatible self-update",
  "assets": {
    "windows-electron": {
      "name": "MOD-Terminal-1.3.6-Windows.exe",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.6/MOD-Terminal-1.3.6-Windows.exe",
      "sha256": "dae72456de5724535511b02faddeefa08c9a85d4e7b48c82620d09c005d9b562",
      "signature": "1uRy72UanEup32m8bIcEiPZhwdDbdduI2Rvtv/rOVWDka4JIrGHWVr1NfdkGQ+/HXjbJz7C8UDRWOYsPWYvFAA=="
    },
    "linux-deb": {
      "name": "MOD-Terminal-1.3.6-Linux.deb",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.6/MOD-Terminal-1.3.6-Linux.deb",
      "sha256": "ab9b6c0ef36ae0b54534a843b8cb56f6dd93d68758d650a3c653e6ddcc0773ca",
      "signature": "9mQ5jSbc3IqjBuQRF9IR0IuSEXAAUvh3i4qf8mB2+ob+/GHOBsMnPWTERyKVFfghL76jGd4nUYLtOw5uXvC4Dw=="
    },
    "linux-appimage": {
      "name": "MOD-Terminal-1.3.6-Linux.AppImage",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.6/MOD-Terminal-1.3.6-Linux.AppImage",
      "sha256": "55555808e72a8b7e876e17c748636caccbfe0717cf9bc783e088adeacc7bcad6",
      "signature": "5u8EwiNXgeh93swbTJqfJOhER4RSua8uG2vr2A6VhTQ8cjpCScOiCopM3z5ZxozO6/zcDF4pL7rvoahZaKwbCg=="
    }
  }
}
```

## Compatibility

- `Mod-Terminal-Setup-1.3.6.exe` is byte-identical to `MOD-Terminal-1.3.6-Windows.exe` and is the top-level `installerUrl` in `latest.json`, so clients 1.3.1–1.3.4 (which pin the legacy name) can verify and update.
- `assets` in `latest.json` carry Ed25519 + SHA-256 for Windows Electron, Linux `.deb` and Linux AppImage (clients 1.3.5+).
- Client 1.3.0 used a different signing key whose private key is unavailable; upgrade manually.

Notes: app-level Ed25519 + SHA-256 + trusted GitHub release URL; no Authenticode/SmartScreen claim.
Windows = Electron NSIS; Linux = Electron `.deb` (Debian/Ubuntu) and AppImage (any distro, `chmod +x` or `--appimage-extract`).
