# Release Status — e-Munshi Desktop

**Current as of:** 22 December 2026 (Asia/Singapore)

**Latest published GitHub Release:** **e-Munshi Desktop v1.0.1**

**Release URL:** <https://github.com/admin-smkmil/emunshi/releases/tag/v1.0.1>

## Published GitHub Releases

| Release | Tag | Target commit | Status |
| --- | --- | --- | --- |
| **e-Munshi Desktop v1.0.1** | `v1.0.1` | merged `main` `171671d88207c028e5fecfa3040482a7cb2c4401` | **Published**, latest, 7 verified assets |
| — | `v1.0.0` (historical tag only) | `6164b2e…` | **No GitHub Release**; tag remains immutable |
| — | Below v1.0.0 | — | No published GitHub Release |

Published GitHub Releases **begin at v1.0.1**. The historical `v1.0.0` tag is not
attached to a GitHub Release and is never moved, deleted or recreated. There are
no GitHub Releases for v1.0.0 or any older version.

## v1.0.1 release assets

| Asset | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| `e-Munshi-Desktop-Setup-v1.0.1.exe` | 4,553,729 | `1a68cd583a03b7a5a113f11b2dc4bf0fe127163c98d2ea89571c7bbd09b52e18` |
| `e-Munshi-Desktop-Portable-v1.0.1.zip` | 3,178,684 | `12f85b0e3eea2f9c2f6ec272cb9c895c3d0e113961733d5fe4c936d2f5b1833b` |
| `e-Munshi-Desktop-x64-v1.0.1.msi` | 5,947,392 | `488bafe817210dc54e3ee0642a071bae9c94aae3daa25fdee9c3336bfe9ca3e4` |
| `e-Munshi-Desktop-Store-v1.0.1.msix` | 2,880,921 | `e571340ff9781f472b50cad26858d00e23552f623cadf8a4a738b9eda0a57a1b` |
| `SHA256SUMS.txt` | 573 | `530237085b7f7b096a6dfd2f8eb72a8f6b79874a685f2161382c4f7b37e4a8aa` |
| `release-manifest.json` | 3,246 | `8e3ce09e55f43bcf0adca4a9401eb1a8319c79ab6219797e8aac5e6ab007833a` |
| `RELEASE_NOTES.md` | 10,579 | `c59151ba134b549b7a9c6fe4db4e62b1bc164ce4d3bbc51389e78b74e97bf40b` |

## Provenance and verification

- **Merged `main` commit:** `171671d88207c028e5fecfa3040482a7cb2c4401`
  (PR #11 merge, tree `ca1a6813d0fdf271438132b218d0a9acc264ea13`).
- **Merged-main CI run:** [`50711169238`](https://github.com/admin-smkmil/emunshi/actions/runs/50711169238) — **success**.
- **Downloaded artifact:** `windows-release-candidate`, ID `17401180042`,
  ZIP SHA-256 `e4908b83855113b9701773c0cab850c00dc3bf0778d521d9e1ce058fc7b525c3`;
  digest matched GitHub's artifact digest.
- **CI validation:** 69/69 checks passed (including SMKMIL installer icon match,
  portable launch smoke test, MSI property/admin-extraction checks and Store MSIX
  identity/block-map validation).
- **Independent revalidation of downloaded files:** 68/68 checks passed, 0 failures.
- **Local installation QA:** NSIS silent install and uninstall passed; installed
  files and uninstall registry entry were created and removed; MSI administrative
  extraction passed; portable executable launch smoke test passed.
- **Signing status:** direct NSIS/portable/MSI packages are **unsigned** (no trusted
  CA-issued Authenticode credential configured); `Get-AuthenticodeSignature`
  reports `NotSigned`. Checksums establish integrity, not publisher identity.
- **Store MSIX:** preserved verified unsigned Store-ingestion package from original
  Store workflow run [`50654856329`](https://github.com/admin-smkmil/emunshi/actions/runs/50654856329);
  package identity `GYTechDigitalServicesSolu.e-MunshiDesktop`, publisher
  `CN=D2C9AE3F-0891-4B86-8DAB-2B57B876A9A9`, Store Product ID `9N2LWF9TK7SW`.
  It was not rebuilt or replaced.

## Microsoft Store status

**e-Munshi Desktop is publicly listed on the Microsoft Store** at
<https://apps.microsoft.com/detail/9N2LWF9TK7SW> (Store Product ID
`9N2LWF9TK7SW`). The listing URL was verified on 22 December 2026: HTTP 200 and
page title “e-Munshi Desktop - Free download and install on Windows | Microsoft
Store”. The store-installed edition is signed and serviced by Microsoft Store; its
badge links from the README and the Store page is the authoritative availability
listing.

The v1.0.1 GitHub Release also preserves the verified unsigned Store-ingestion
MSIX (`e-Munshi-Desktop-Store-v1.0.1.msix`) and its provenance for Partner Center
ingestion traceability. Store certification/Partner Center metadata is managed by
the account holder and is not independently asserted beyond the live public Store
listing.

## Signing and updater notes

- Direct downloads in v1.0.1 are unsigned and may trigger Windows SmartScreen
  "Unknown publisher". Do not bypass SmartScreen or Windows security protections.
- The unsigned multi-format release does not publish `latest.json` or a Minisign
  `.sig`; in-app signed updater delivery remains governed by the separate
  Authenticode + Minisign `release.yml` gate.
- See [Windows release guide](WINDOWS_RELEASE.md), [release notes](releases/v1.0.1.md)
  and [installation guide](INSTALLATION.md).
