# Release Status — e-Munshi Desktop

**Current as of:** 23 December 2026 (Asia/Kuala_Lumpur / Asia/Singapore)

**Latest published GitHub Release:** **e-Munshi Desktop v1.0.2**

**Release URL:** <https://github.com/admin-smkmil/emunshi/releases/tag/v1.0.2>

## Published GitHub Releases

| Release | Tag | Target commit | Status |
| --- | --- | --- | --- |
| **e-Munshi Desktop v1.0.2** | `v1.0.2` | merged `main` `a74bf3c9f3b0af8292996bd476b6d1d83274ec72` | **Published**, latest, 7 verified assets |
| e-Munshi Desktop v1.0.1 | `v1.0.1` | merged `main` `171671d88207c028e5fecfa3040482a7cb2c4401` | Previous published Release, 7 verified assets |
| — | `v1.0.0` (historical tag only) | `6164b2e…` | **No GitHub Release**; tag remains immutable |
| — | Below v1.0.0 | — | No published GitHub Release |

v1.0.2 is the full external-application window fix release. The historical `v1.0.0`
tag is not attached to a GitHub Release and is never moved, deleted or recreated.
There are no GitHub Releases for v1.0.0 or any older version.

## v1.0.2 release assets

| Asset | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| `e-Munshi-Desktop-Setup-v1.0.2.exe` | 4,551,837 | `a755d9d7d691b68fb6fb901980dbbf1654a694ea4a4eeae1b48bec5e1d79734b` |
| `e-Munshi-Desktop-Portable-v1.0.2.zip` | 3,180,888 | `1ce3705064ac6fa57f5cef2582b6cea31cf517f7e96010046f9be79ff5606c04` |
| `e-Munshi-Desktop-x64-v1.0.2.msi` | 5,947,392 | `632a7d80f48f4b98c0659d6d75bd64c6845f6f472120069a4d65db82e941e974` |
| `e-Munshi-Desktop-Store-v1.0.2.msix` | 2,883,476 | `12090f8a4fee300d0b728cf64e79c87e86d55b41bbabc86246c21cafbf3d9168` |
| `SHA256SUMS.txt` | 573 | `7964f6ec310e2997c60127912a1cd66acf68b29d456c629fbf3853c270a89e59` |
| `release-manifest.json` | 3,245 | `a96d0ee7a2b6fd4741fffb49ca37eb4fb53e58cc84cf63a6bdb4be3359a8c620` |
| `RELEASE_NOTES.md` | 12,767 | `7c3694bbd2f3086f6b2b030f8b0a7797f2512833114774afe2efd673eb21065c` |

## v1.0.2 provenance and verification

- **Merged `main` commit:** `a74bf3c9f3b0af8292996bd476b6d1d83274ec72` (PR #17 merge;
  includes the external-application window fix merged in PR #16).
- **Merged-main CI run:** [`51259182684`](https://github.com/admin-smkmil/emunshi/actions/runs/51259182684)
  — **success** (Rust formatting/lint/unit tests, frontend quality/UI tests,
  dependency and secret scanning, Windows release build verification).
- **Downloaded artifact:** `windows-release-candidate`, ID `17631787487`, ZIP
  SHA-256 `2fa4e264dd8241f96596c8783ac2e3e74fbf0a04a9dcf8b8af2737641aafeec4`;
  digest matched GitHub's artifact digest. Manifest `buildCommit` =
  `a74bf3c9f3b0af8292996bd476b6d1d83274ec72`, version `1.0.2`.
- **CI validation:** **69/69 checks passed, 0 failures** — staged artifacts
  include SMKMIL installer icon match, portable launch smoke test, MSI
  property/admin extraction checks and Store MSIX identity/block-map validation.
- **Signing status:** direct NSIS/portable/MSI packages are **unsigned** (no
  trusted CA-issued Authenticode credential configured); `Get-AuthenticodeSignature`
  reports `NotSigned`. Checksums establish integrity, not publisher identity.
- **Store MSIX (new v1.0.2 package):** built by Store workflow run
  [`51255243180`](https://github.com/admin-smkmil/emunshi/actions/runs/51255243180)
  (`workflow_dispatch`, ref `release/v1.0.2`, head
  `c8bb3743eea44000433940d7a3865b21a83a7daf`), artifact `store-msix` ID
  `17630986377`, ZIP digest
  `sha256:7b64f1612dcf05e8dfb58a915caa735abf1385c6b5826ad213d10bbf774525a6`.
  Package `e-Munshi-Desktop-1.0.2-windows-x64-store-unsigned.msix` v**1.0.2.0**,
  x64; identity `GYTechDigitalServicesSolu.e-MunshiDesktop`, publisher
  `CN=D2C9AE3F-0891-4B86-8DAB-2B57B876A9A9`, Store Product ID `9N2LWF9TK7SW`;
  workflow validation passed and block map verified 10 files. It is unsigned
  Store-ingestion input; Microsoft Store re-signs after certification.
- **Release publication:** v1.0.2 Release ID `494081933`, published
  23 December 2026 (non-draft, non-prerelease); 7 assets uploaded with digests
  matching the downloaded main-CI artifact.

## Microsoft Store status

**e-Munshi Desktop is publicly listed on the Microsoft Store** at
<https://apps.microsoft.com/detail/9N2LWF9TK7SW> (Store Product ID
`9N2LWF9TK7SW`). The listing URL was verified on 22 December 2026: HTTP 200 and
page title “e-Munshi Desktop - Free download and install on Windows | Microsoft
Store”. The store-installed edition is signed and serviced by Microsoft Store;
its badge links from the README and the Store page is the authoritative
availability listing.

**v1.0.2 Store update — submitted for Microsoft certification on 23 December
2026:** Partner Center Submission 2 (ID `1152921505702807048`) shows:

- **Packages — Updated / Validated:** `e-Munshi-Desktop-1.0.2-windows-x64-store-unsigned.msix`
  (v1.0.2.0, X64, Windows.Desktop min version 10.0.17763.0); the higher-versioned
  package replaces v1.0.1 for the same device family after save.
- **Store listings — Updated:** English (United States) “What's new in this
  version” describes the external-application window fix and 1.0.2 changes.
- **Age ratings — Complete**, **Pricing and availability / Properties / Submission
  Options — Unchanged**.
- **Certification status — `Update in certification`**, stage **Pre-processing**
  in progress. Partner Center notes certification usually takes a few hours but
  can take up to 3 business days. Publishing starts only after certification and
  the configured publish action. **Do not claim v1.0.2 is live in the Store until
  Partner Center shows it certified/published.** The Store presence section still
  shows Submission 1 (last modified 22 December 2026) as the live public Store
  submission while Submission 2 is in certification.

The v1.0.1 GitHub Release and its v1.0.1 Store MSIX remain preserved unchanged.
No Store API secrets or Partner Center credentials are stored in this repository.

## Signing and updater notes

- Direct downloads in v1.0.2 are unsigned and may trigger Windows SmartScreen
  "Unknown publisher". Do not bypass SmartScreen or Windows security protections.
- The unsigned multi-format release does not publish `latest.json` or a Minisign
  `.sig`; in-app signed updater delivery remains governed by the separate
  Authenticode + Minisign `release.yml` gate.
- The Store-channel build disables the GitHub/NSIS updater and uses Microsoft
  Store-managed updates.
- See [Windows release guide](WINDOWS_RELEASE.md), [v1.0.2 release notes](releases/v1.0.2.md)
  and [installation guide](INSTALLATION.md).
