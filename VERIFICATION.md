# Release verification — MOD TERMINAL 1.3.6

Repository: https://github.com/Pumsam/Mod-Terminal
Release: https://github.com/Pumsam/Mod-Terminal/releases/tag/v1.3.6
Source revision: f729b2badc23f030835e7f65dac3b82a7e9e6221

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
004a183d5463f6a88d29ae306305f551f795297837fa2c4b04ea279f2d44c8a4  MOD-Terminal-1.3.6-Windows.exe
004a183d5463f6a88d29ae306305f551f795297837fa2c4b04ea279f2d44c8a4  Mod-Terminal-Setup-1.3.6.exe
2531f079faf6f8ea1d4f3167021211768c7a3b0fa48aceb1c9fe299c74082bda  MOD-Terminal-1.3.6-Linux.deb
6a283912d5c397f447c5a99bf69d2448fb4d6c3773c5571337154b08c409ec9b  MOD-Terminal-1.3.6-Linux.AppImage
bea2965219c3e94cb23bdfbba5ef53d3fad2877685b65123ee848a66cbd83ff9  latest.json
```

## Signed update manifest

```json
{
  "version": "1.3.6",
  "installer": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.6/Mod-Terminal-Setup-1.3.6.exe",
  "installerUrl": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.6/Mod-Terminal-Setup-1.3.6.exe",
  "assetName": "Mod-Terminal-Setup-1.3.6.exe",
  "sha256": "004a183d5463f6a88d29ae306305f551f795297837fa2c4b04ea279f2d44c8a4",
  "signature": "fqZdFO7NIXA6eQvAh1Oz07plrWMpFqK8xLsVjUppJfeS3S5VYMYJHjZoPjDJ/NQZaqbM4SntSAJn5vZG2zubAA==",
  "notes": "Comfortable readable interface, compact 144px banner, maximized window + F11, real Linux Electron .deb/.AppImage, fixed 1.3.5 startup crash, instant Games screen, legacy-compatible self-update",
  "assets": {
    "windows-electron": {
      "name": "MOD-Terminal-1.3.6-Windows.exe",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.6/MOD-Terminal-1.3.6-Windows.exe",
      "sha256": "004a183d5463f6a88d29ae306305f551f795297837fa2c4b04ea279f2d44c8a4",
      "signature": "5VnDy5El/5qz7WuevmL5UGvaJCXDAxIx8vu+moOG6q+YKeVZQM3OqXB2k837lNKp0Awt421SUaxraIF9eO3HCw=="
    },
    "linux-deb": {
      "name": "MOD-Terminal-1.3.6-Linux.deb",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.6/MOD-Terminal-1.3.6-Linux.deb",
      "sha256": "2531f079faf6f8ea1d4f3167021211768c7a3b0fa48aceb1c9fe299c74082bda",
      "signature": "htxoN2mshrNjz7Oe4SGf3t1KM7pl5QLmoTx9zS4VL5xZKQJPUjFgPILlSzT4QLuzSiKNDjF2qYxPTaql7tIlAA=="
    },
    "linux-appimage": {
      "name": "MOD-Terminal-1.3.6-Linux.AppImage",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.6/MOD-Terminal-1.3.6-Linux.AppImage",
      "sha256": "6a283912d5c397f447c5a99bf69d2448fb4d6c3773c5571337154b08c409ec9b",
      "signature": "0B4Uz9VNSOHBVBM4oxvxvet9HcENleQGSbOt3D9ae9PtC4pa+R8npxSVRJuXw3XyIvfb8WResENVeoBVlAQECg=="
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
