# MSIX Validation Report — e-Munshi Desktop 1.0.1

**Status:** MSIX engineering complete and fixture-validated; real-identity Store
package **OWNER INPUT REQUIRED**; Store submission **NOT PERFORMED**

**Date:** 2026-12-20 (Asia/Singapore)

## 1. Result summary

| Item | Result |
| --- | --- |
| Framework / packaging model | Tauri 2 desktop-bridge MSIX (x64, full-trust packaged classic app) |
| Tauri native MSIX target | Not available in pinned Tauri CLI 2.13.1 (only msi/nsis) |
| Selected packaging tools | Microsoft Windows SDK **MakeAppx.exe** + **MakePri.exe** (stable, in-box) |
| Store-channel binary build | **PASS** — `npx tauri build --no-bundle --features store-channel`, 3m44s |
| Store-channel updater behavior | **PASS by implementation/test** — GitHub/NSIS updater plugin not registered with `store-channel`; UI reports Store-managed updates |
| MSIX fixture build + validation | **PASS** — 4/4 Store tests using a synthetic temporary identity and the real Store-channel binary |
| Fixture validator file/integrity check | **PASS** — 10 block-map file hashes verified; unsigned package; 2,880,356 bytes; SHA-256 `74075f148d7fa3b6d0d1838c8b84c8556e10da95897b3eead68cc9b18f5cb280` |
| Real Partner Center identity | **ABSENT / OWNER INPUT REQUIRED** |
| Real-identity MSIX package | **NOT PRODUCED** — build fails closed at Store identity preflight |
| Microsoft Store submission | **NOT PERFORMED** — owner identity, Store product ID/Entra secrets and protected environment absent |
| Windows Store package installation QA | **NOT PERFORMED** — no real-identity Store package exists |
| Windows App Certification Kit (WACK) | **NOT RUN** — appcert.exe exists on host but no real Store package to test |

The synthetic fixture identity is `TestFixture.eMunshiDesktop` /
`CN=Test Fixture Publisher (Synthetic Validation Only)`. It is not a Store identity
and cannot be submitted. The fixture package was written only under the Windows
temporary directory; it was not placed in `release/`, `store-msix/`, Git or any
GitHub Release.

## 2. Package design validation

The validator (`scripts/store/validate-msix.ps1`) unpacks the package with
MakeAppx and independently checks:

- `.msix` extension; presence of `AppxManifest.xml`, `resources.pri`,
  `AppxBlockMap.xml`, all configured resource files and the application executable.
- No `AppxSignature.p7x` — Store submissions must be unsigned so Microsoft Store can
  re-sign after certification.
- Identity `Name`, `Publisher`, `Version`, `ProcessorArchitecture=x64` against the
  expected Partner Center/version values (or fixture values in tests).
- Properties DisplayName, PublisherDisplayName
  (`GYTech | Digital Services Solutions`), Description and Logo.
- Resource language (`en-us`), single `Windows.Desktop` target device family,
  version range `10.0.17763.0`–`10.0.26100.0`.
- Exactly one capability: `runFullTrust` (minimal necessary for full-trust desktop
  app); no extra protocol/file/deep-link extensions.
- Exactly one Application `eMunshiDesktop` with executable `emunshi-desktop.exe`
  and `Windows.FullTrustApplication` entry point.
- Icons: `StoreLogo.png` 50×50, `Square150x150Logo.png` 150×150,
  `Square44x44Logo.png` 44×44 (existing project icons).
- Executable PE FileVersion/ProductVersion = application version (1.0.1).
- AppxBlockMap full-file SHA-256 for every listed file (b4:FileHash for
  multi-block/compressed files; single block digest for single-block files).
- Package SHA-256 and size recorded in `msix-validation.json`; no unresolved manifest
  placeholders.

## 3. Actual test evidence

Command (with `EMUNSHI_TEST_BINARY_PATH` pointing to the Store-channel built exe):

```powershell
npm run test:store
```

Result: **4 passed, 0 failed** (13.7s):

1. Store MSIX build requires real Partner Center identity inputs — missing
   `MSIX_PACKAGE_IDENTITY_NAME`/`MSIX_IDENTITY_PUBLISHER` produces
   `OWNER INPUT REQUIRED` and names Partner Center; no package.
2. Store MSIX build refuses to package the direct-updater channel — missing
   `-StoreChannelBinary` fails with instruction to build
   `--features store-channel`; no `.msix`.
3. Store MSIX build produces a validated unsigned x64 package with consistent
   metadata and hashes — full build with synthetic fixture, `validation=passed`,
   version 1.0.1.0, identity/publisher/display name match fixture/config, one
   `runFullTrust`, >=5 block-map files, SHA-256 equals file bytes, metadata and
   `SHA256SUMS.txt` consistent.
4. Store MSIX validator rejects identity mismatch and package tampering — wrong
   identity rejected; flipping a byte in the `.msix` rejected.

Captured fixture validation record:
[MSIX_SYNTHETIC_FIXTURE_VALIDATION.json](MSIX_SYNTHETIC_FIXTURE_VALIDATION.json).

Related checks:

- `cargo test --features store-channel` — 15 passed, 0 failed, 1 ignored (same as
  default feature tests); live probe passed.
- `cargo clippy --all-targets --all-features -- -D warnings` — passed.
- Vitest 13 passed, including "keeps Microsoft Store packages on the Store update
  channel" (no GitHub update check; Settings toggle disabled; Store-managed message
  shown).
- `npm run release:lint-workflows` — 4 workflows contract-validated; `actionlint`
  exit 0.

## 4. Workflows implemented

| Workflow | Trigger | Behavior |
| --- | --- | --- |
| `.github/workflows/store-package.yml` (`Microsoft Store MSIX Package`) | `workflow_dispatch`, `v*` tag push | Read-only; preflight exact Store identity; validate/test; build `--features store-channel`; build/validate unsigned MSIX; upload `store-msix` artifact. **No submission, no GitHub Release, no signing secrets, no write permissions.** |
| `.github/workflows/store-submission.yml` (`Microsoft Store Submission (Manual Approval)`) | `workflow_dispatch` only | Protected environment `microsoft-store`; typed `SUBMIT <version>`; requires successful Store package run on exact current commit; downloads/revalidates artifact; configures Entra ID for official Store CLI; uploads draft `--noCommit`, commits submission, polls status. Never triggered by tags; no GitHub write permission. |

`store-package.yml` is already committed/validated; remote CI will run the Store
tests after the Store-channel build. The manual submission workflow has not been
executed because Partner Center identity/API configuration and the protected
`microsoft-store` environment do not exist.

## 5. Store readiness and owner blockers

1. **Package identity values absent.** No `MSIX_PACKAGE_IDENTITY_NAME` or
   `MSIX_IDENTITY_PUBLISHER` in repository, environment variables, GitHub Actions
   variables, local `.msstore`/`.winapp` configuration. The values must be copied
   from Partner Center **Workspaces → Apps and games → app → Product management →
   Product identity** (`Package/Identity/Name`, `Package/Identity/Publisher`).
2. **Store product/credentials absent.** No `STORE_PRODUCT_ID`, no
   `MSSTORE_TENANT_ID`/`MSSTORE_SELLER_ID`/`MSSTORE_CLIENT_ID`/
   `MSSTORE_CLIENT_SECRET`. These are owner/Entra ID configuration; never paste into
   source.
3. **Protected `microsoft-store` environment absent.** Owner/admin must create it
   with required reviewer(s) and branch/tag restrictions.
4. **First publication not done.** The `msstore` CLI cannot create the first app or
   first submission; the owner must complete the first publication/legal agreements
   in Partner Center. The manual workflow is for subsequent updates.
5. **Real package QA not performed.** Install/launch on a clean Windows 11 x64
   machine through a Store flight/test-signed copy and WACK remain necessary after
   real identity is available.

**No publisher Authenticode certificate is required for this MSIX channel.**
Microsoft Store re-signs the package after certification; this is distinct from the
GitHub direct NSIS installer/portable Authenticode requirement. A store package
signed by a self-signed/development certificate is rejected by the validator and
must not be submitted.
