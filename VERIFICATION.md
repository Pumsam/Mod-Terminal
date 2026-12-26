# Release verification — MOD TERMINAL 1.3.5

## Public key (Ed25519)
```
-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAw7b6KJCd/gUQ5neogSKbZCvYQUsXpMRXAub4YRCMvuY=
-----END PUBLIC KEY-----
```

Every file below has a detached .sig (Ed25519). Verify from a repo checkout:
```
node scripts/verify-release-signatures.cjs MOD-Terminal-1.3.5-Windows.exe MOD-Terminal-1.3.5-Linux.deb MOD-Terminal-1.3.5-Linux.AppImage MOD-Terminal-1.3.5-Windows-Tauri.exe latest.json SHA256SUMS
```

## SHA-256
```
c13b72d4e75de49a063d348453f2deddbd456643209b175410fa7f8bccd7f7ff  MOD-Terminal-1.3.5-Windows.exe
cc4ca2da16cf45d14feaca9108f7db9d151aa8ae84e3f296c911bdeae538fc5a  MOD-Terminal-1.3.5-Linux.deb
0ec3caac4fcf25ffb0bb9dd4b1982e23257e1fe644fb91ab40781546962c2563  MOD-Terminal-1.3.5-Linux.AppImage
f3291d4c961ff7c3ffce48ca03bd2aa51e695069ab1b50d6db098c4e56b59824  MOD-Terminal-1.3.5-Windows-Tauri.exe
1b0e41bd1a8f97864b4a2049f885781c97dba35cc0c774746e29d2f6f34e773b  latest.json
```

## Signed update manifest
```json
{
  "version": "1.3.5",
  "installer": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.5/MOD-Terminal-1.3.5-Windows.exe",
  "installerUrl": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.5/MOD-Terminal-1.3.5-Windows.exe",
  "assetName": "MOD-Terminal-1.3.5-Windows.exe",
  "sha256": "c13b72d4e75de49a063d348453f2deddbd456643209b175410fa7f8bccd7f7ff",
  "signature": "tdNRFDfMag3RjLCcm/OM8Ths6LtQCdFicFTgN4k0TkcmAGgnpgp5pJ4H1nSwjy34KEWaSfPcJ58Pk+LZH9gJCQ==",
  "notes": "Full/Calm/Off motion fixed, ~47% less RAM, Linux icons/games fixed, cross-platform signed self-update",
  "assets": {
    "windows-electron": {
      "name": "MOD-Terminal-1.3.5-Windows.exe",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.5/MOD-Terminal-1.3.5-Windows.exe",
      "sha256": "c13b72d4e75de49a063d348453f2deddbd456643209b175410fa7f8bccd7f7ff",
      "signature": "tdNRFDfMag3RjLCcm/OM8Ths6LtQCdFicFTgN4k0TkcmAGgnpgp5pJ4H1nSwjy34KEWaSfPcJ58Pk+LZH9gJCQ=="
    },
    "windows-tauri": {
      "name": "MOD-Terminal-1.3.5-Windows-Tauri.exe",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.5/MOD-Terminal-1.3.5-Windows-Tauri.exe",
      "sha256": "f3291d4c961ff7c3ffce48ca03bd2aa51e695069ab1b50d6db098c4e56b59824",
      "signature": "Np5+e5yvI5cKNHVRrtEmPeHr/LVy38KW4JG86uH+FDmncAYdKIuI0Aa5+BYXN6cIrt/y9oFBQtduyvgMSnuxDw=="
    },
    "linux-deb": {
      "name": "MOD-Terminal-1.3.5-Linux.deb",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.5/MOD-Terminal-1.3.5-Linux.deb",
      "sha256": "cc4ca2da16cf45d14feaca9108f7db9d151aa8ae84e3f296c911bdeae538fc5a",
      "signature": "nznoAwEqm4vpFKhcTLKUxygNz+ez3OEeD7hEvM8WjizbqGUsX5pOhaAT/4lRRu5OPNikyCgmeioD4bUAIJ+DAg=="
    },
    "linux-appimage": {
      "name": "MOD-Terminal-1.3.5-Linux.AppImage",
      "url": "https://github.com/Pumsam/Mod-Terminal/releases/download/v1.3.5/MOD-Terminal-1.3.5-Linux.AppImage",
      "sha256": "0ec3caac4fcf25ffb0bb9dd4b1982e23257e1fe644fb91ab40781546962c2563",
      "signature": "78ZV1+WB7AkqC2pjrtwy1EgsZUuegwbxKueHjqetLak++FY+9mkxhZYl4vuaCEarFd40KiMU8iFj9NVr7Ue2CQ=="
    }
  }
}
```

Notes: Ed25519 for all artifacts; SHA-256 checksums; no Authenticode/SmartScreen claim.
Windows (Electron, lowest RAM) = MOD-Terminal-1.3.5-Windows.exe; Windows (Tauri, smaller) = MOD-Terminal-1.3.5-Windows-Tauri.exe.
Linux .deb = app-menu install; Linux AppImage = any distro (FUSE or --appimage-extract).
In-app Update button detects OS and package type, uses signed per-platform assets from latest.json and verifies Ed25519 + SHA-256 before installing.
