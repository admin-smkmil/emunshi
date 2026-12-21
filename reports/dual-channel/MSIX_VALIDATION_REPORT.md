# MSIX Validation Report — e-Munshi Desktop 1.0.1

**Status:** production-identity unsigned MSIX candidate **built and validated**;
Store submission/certification **NOT PERFORMED — OWNER ACTION REQUIRED**; WACK
**NOT EXECUTED (requires elevation)**; Store install/launch QA **NOT EXECUTED**.

**Date:** 2026-12-20 (Asia/Singapore)

## 1. Result summary

| Item | Result | Status |
| --- | --- | --- |
| Authoritative Partner Center identity | Committed in `packaging/msix/store-identity.json`, matched by hardcoded expected values; mismatched config/env rejected | **PASS** |
| Framework / packaging model | Tauri 2 desktop-bridge MSIX, x64 full-trust packaged classic app | **PASS** |
| Tauri native MSIX target | Not available in pinned Tauri CLI 2.13.1 (msi/nsis only) | NOT AVAILABLE |
| Selected packaging tools | Stable Windows SDK MakeAppx.exe + MakePri.exe | **PASS** |
| Store-channel binary build | `npx tauri build --no-bundle --features store-channel`, 3m44s | **PASS** |
| Store-channel update behavior | GitHub/NSIS updater not registered in Store feature; Store-managed Settings/About; regression test passes | **PASS** |
| Official-identity MSIX tests | `npm run test:store`: 4 passed, 0 failed | **PASS** |
| Production-identity unsigned MSIX | Built in ignored `store-msix/`; 2,880,391 bytes; x64; version 1.0.1.0; 10 block-map files verified; SHA-256 `82740514d637ed2c16ff864af64ccc1f0815687e96f6af7e9e25cf52de667271` | **PASS** |
| Manifest package validation | MakeAppx unpack + independent manifest/identity/capability/icon/executable/block-map validator passed | **PASS** |
| Windows App Certification Kit | `appcert.exe` failed to start: `The requested operation requires elevation`; no elevation bypass used | **NOT EXECUTED** |
| Store-signed clean install / launch / upgrade / uninstall | No Store-certified package/flight; package is unsigned for Store ingestion; not installed | **NOT EXECUTED** |
| Microsoft Store submission | Store API secrets and protected `microsoft-store` environment are configured; no owner submission/certification approval executed yet; not submitted | **NOT PERFORMED / OWNER ACTION REQUIRED** |
| Public Store listing | Store URL returned HTTP 410 / ProductNotFound at last check; listing materials prepared but not published | **NOT PUBLICLY LISTED** |

The candidate package is a real identity package, not a test fixture. Nothing was
submitted to Microsoft Store and no certification/approval is claimed.

## 2. Authoritative identity validation

| Field | Committed authoritative value |
| --- | --- |
| Application display name | `e-Munshi Desktop` |
| Package/Identity/Name | `GYTechDigitalServicesSolu.e-MunshiDesktop` |
| Package/Identity/Publisher | `CN=D2C9AE3F-0891-4B86-8DAB-2B57B876A9A9` |
| PublisherDisplayName | `GYTech | Digital Services Solutions` |
| Store Product ID (Store context only) | `9N2LWF9TK7SW` |
| Package Family Name (reference) | `GYTechDigitalServicesSolu.e-MunshiDesktop_r3g84y9ehfmmt` |
| Store URL | `https://apps.microsoft.com/detail/9N2LWF9TK7SW` |

`scripts/store/MsixTools.ps1` holds the expected values and compares the committed
`store-identity.json`, `store-package.json` display/publisher fields and any
environment overrides. Any difference fails before packaging. The validator reads
the expected identity from this authoritative source; a mismatched expected identity
and a tampered package are rejected by tests. Store Product ID is never written into
AppxManifest; it is used only by the Store submission workflow/listing.

## 3. Actual validation checks

`scripts/store/validate-msix.ps1` unpacks with MakeAppx and checks:

- `.msix` extension; `AppxManifest.xml`, `resources.pri`, `AppxBlockMap.xml`,
  configured resource files and executable present.
- No `AppxSignature.p7x` — the package must stay unsigned for Microsoft Store
  re-signing after certification.
- Identity Name, Publisher, Version, ProcessorArchitecture=x64 against authoritative
  expected values; DisplayName, PublisherDisplayName, Description, Logo; language;
  Windows.Desktop target/version range; exactly `runFullTrust`; one Application with
  `Id=eMunshiDesktop`, `Executable=emunshi-desktop.exe`, EntryPoint
  `Windows.FullTrustApplication`, no extra extensions; VisualElements/background.
- Icons: 50×50 StoreLogo, 150×150 Square150, 44×44 Square44.
- Executable PE FileVersion/ProductVersion = 1.0.1.
- AppxBlockMap full-file SHA-256 for every file (b4:FileHash for
  multi-block/compressed; single-block digest for small files).
- Package SHA-256/size recorded in validation JSON and metadata.

## 4. Tests executed

Command with `EMUNSHI_TEST_BINARY_PATH` pointing to the Store-channel binary:

```powershell
npm run test:store
```

Result: **4 passed, 0 failed** (18.6s):

1. **Store MSIX identity gate uses the authoritative Partner Center identity and
   rejects mismatched overrides** — preflight printed exact official name/publisher/
   display name/Store Product ID; an env override `Wrong.Identity.Name` was rejected
   and no package produced.
2. **Store MSIX build refuses to package the direct-updater channel** — missing
   `-StoreChannelBinary` fails with build instruction; no `.msix`.
3. **Store MSIX build produces a validated unsigned x64 package with consistent
   metadata and hashes** — full production-identity build in a temp directory;
   validation=passed; version 1.0.1.0; official identity/publisher/display name;
   Store Product ID/PFN/URL in metadata; one runFullTrust; ≥5 block-map files;
   SHA-256, checksums, metadata all match.
4. **Store MSIX validator rejects identity mismatch and package tampering** — wrong
   expected identity rejected; one-byte package modification rejected.

Related checks: `npm run store:validate-identity` passed with official values; the
final production-identity package was built/validated locally into ignored
`store-msix/`; `npm run validate` passed; 13 Vitest tests passed including Store
update-channel behavior; `cargo test --features store-channel` passed; Clippy all
targets/all features passed; workflow contract/actionlint passed.

## 5. WACK, installation and Store QA

- **WACK:** NOT EXECUTED. `C:\Program Files (x86)\Windows Kits\10\App Certification
  Kit\appcert.exe` exists, but starting it from this non-elevated session failed:
  `Program 'appcert.exe' failed to run: The requested operation requires elevation`.
  No UAC/elevation bypass was attempted.
- **Store install/launch/upgrade/uninstall:** NOT EXECUTED. The unsigned package is
  for Store ingestion; Microsoft Store re-signs after certification. There is no
  Store-certified package or private Store flight available to install/test.
- **Store submission/certification:** NOT PERFORMED. Only owner actions remain.
- **Store listing:** materials prepared under `store-listing/`; not submitted. The
  public Store URL currently returns HTTP 410/ProductNotFound. Privacy and support
  URLs from the official repository returned HTTP 200 at last check.

## 6. Store readiness and remaining owner actions

1. Configure encrypted GitHub Actions secrets `MSSTORE_TENANT_ID`,
   `MSSTORE_SELLER_ID`, `MSSTORE_CLIENT_ID`, `MSSTORE_CLIENT_SECRET` from an Entra ID
   application linked to Partner Center. No identity variables are needed: the
   official identity is committed and fail-closed.
2. Create protected environment `microsoft-store` with required reviewer(s) and
   branch/tag restrictions.
3. Complete/confirm Partner Center listing fields: privacy/support URLs, category,
   IARC age-rating questionnaire, pricing/availability, legal agreements and first
   publication where required. Store Product ID is `9N2LWF9TK7SW`; product identity
   is reserved, but the public Store URL is not yet available.
4. Run `Microsoft Store MSIX Package` on the approved exact commit; review the
   unsigned production-identity artifact and validation.
5. Run elevated WACK and Store-signed clean install/launch/upgrade/uninstall QA via
   an approved flight/Store package; record evidence.
6. Run manual `Microsoft Store Submission (Manual Approval)` with exact package run
   ID/version, typed `SUBMIT <version>` and protected approval; poll certification.
7. GitHub direct NSIS/portable channel still needs owner CA-issued Authenticode
   credentials, protected `release` environment, `RELEASE_AUTHORIZATION`, new owner
   tag and signed-installer QA. Store success does not substitute for that.

Evidence files: [MSIX_PRODUCTION_CANDIDATE_VALIDATION.json](MSIX_PRODUCTION_CANDIDATE_VALIDATION.json),
[MSIX_PRODUCTION_CANDIDATE_METADATA.json](MSIX_PRODUCTION_CANDIDATE_METADATA.json).
Listing: [store-listing/README.md](../../store-listing/README.md).
