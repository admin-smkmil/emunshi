# Owner Actions — Dual-Channel Release Engineering

**Date:** 2026-12-20

**Candidate:** e-Munshi Desktop 1.0.1 on PR #9 (`release/emergency-pipeline-remediation`)

**Current stable history:** `v1.0.0` at `6164b2e…` — untouched

**Final status after engineering:** **ENGINEERING COMPLETE — EXTERNAL OWNER ACTION REQUIRED**

All independent engineering, builds, tests, documentation and fixture validation
are complete. The remaining items are genuinely owner/admin/Partner Center actions.
The audited GitHub credential `gytech2026` has `push=true`, `admin=false`,
`maintain=false` and cannot set repository secrets/variables/environments or
Partner Center identity. No tag, Release, merge or Store submission was performed.

## 1. Common repository actions

| # | Action / exact setting | Permission | Why | Verification | Blocks? |
| --- | --- | --- | --- | --- | --- |
| C1 | Review and merge PR #9 after CI is green. Do not merge Dependabot PRs. | Owner/authorised reviewer | Code/docs/pipelines must reach `main`; PR itself publishes nothing. | PR merged; main CI green. | **YES** for production release |
| C2 | Create protected environment(s) and required reviewers. Direct: `release`; Store updates: `microsoft-store`. Restrict branches/tags. | Repository owner/admin | Human approval gates for direct Release and Store submission. Currently environments API count = 0. | `Settings → Environments` shows required reviewers/protection; jobs pause for approval. | **YES** |
| C3 | After merge, create a **new** SemVer tag (e.g. `v1.0.1`) on approved `main` only when signing prerequisites are ready. Never move/recreate/delete `v1.0.0` or any published tag. | Owner/release manager with tag push rights | Tag workflows validate/sign/build candidate; `v1.0.0` must remain immutable. | New tag points to merged main; v1.0.0 object unchanged. | **YES** for publication |

## 2. GitHub Releases direct NSIS channel (Authenticode + Minisign)

| # | Action / exact setting | Permission | Why | Verification | Blocks? |
| --- | --- | --- | --- | --- | --- |
| G1 | Provide a legitimate CA-issued Windows Code Signing certificate (one Code Signing EKU certificate with private key + trusted chain) in approved secret storage. Never use self-signed/unsolicited cert. | Owner / certificate custodian | Direct channel refuses unsigned/self-signed installers; no eligible certificate exists in local stores or Actions. | `Get-AuthenticodeSignature` on built installer reports Valid, trusted chain, timestamp; Gate 3 passes. | **YES** |
| G2 | Add Actions secret `AUTHENTICODE_PFX_BASE64` (base64 PFX). | Repository owner/admin | Gate 3 and `sign-authenticode.ps1` need PFX to sign binary + installer. | Secret listed by name only; Gate 3 validates. | **YES** |
| G3 | Add Actions secret `AUTHENTICODE_PFX_PASSWORD`. | Repository owner/admin | Decrypts PFX on ephemeral runner. | Secret listed; Gate 3 opens PFX. | **YES** |
| G4 | Add Actions variable `AUTHENTICODE_EXPECTED_PUBLISHER` = exact legal publisher subject text from certificate. | Repository owner/admin | Publisher identity must match trusted signer. | Gate 3 + verification steps pass with that identity. | **YES** |
| G5 | Add Actions variable `AUTHENTICODE_TIMESTAMP_URL` = approved RFC 3161 TSA (default DigiCert if absent). | Repository owner/admin | Trusted timestamping; ensure endpoint matches policy. | Variable set; signing/timestamp verify passes. | **YES** (set approved TSA) |
| G6 | Add/verify `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` Actions secrets using existing protected updater key/password; do not auto-generate replacement. | Repository owner/admin | Minisign updater signature and pairing proof. Secret names already exist (created 2026-12-20T12:18Z); local key matches committed public key; remote Gate 2b still requires tag workflow run. | Gate 2a + Gate 2b passes on tag run. If Gate 2b fails, replace both secret values with matching protected key/password. | **YES** |
| G7 | Keep `RELEASE_AUTHORIZATION` unset or not equal to candidate tag until signed installer passes QA; then set exactly to approved tag. | Repository owner/admin | Gate 13 prevents automatic publication after successful build. | Publish job requires exact match + environment approval. | **YES** |
| G8 | Complete physical signed-installer QA: fresh install, launch/smoke, upgrade from v1.0.0 baseline, user-data preservation, uninstall, reinstall, Windows 10 x64 where claimed, authenticated acceptance. No SmartScreen bypass. | Owner/QA on Windows 11 x64 (and Win10 x64) | Required before claiming signed direct release; currently **NOT PERFORMED** (no signed candidate). | Completed `reports/release-remediation/WINDOWS_QA_REPORT.md` with dates, artifact SHA-256, signer/chain/timestamp, Windows build, evidence. | **YES** |
| G9 | Independently verify downloaded GitHub Release assets after publication (SHA-256, Authenticode, Minisign, metadata). | Owner/QA | Verify published bytes, not only CI logs. | Evidence matches all signatures/hashes. | Final publication verification |

## 3. Microsoft Store MSIX channel

| # | Action / exact setting | Permission | Why | Verification | Blocks? |
| --- | --- | --- | --- | --- | --- |
| S1 | Create/reserve the app in Partner Center and complete the **first Store publication** (listing, age rating, pricing/availability, privacy/support URLs, legal agreements) as authorised account holder. | Partner Center account owner | `msstore` CLI cannot create first publication; no product exists yet. | Partner Center shows published app/product; Store ID known. | **YES** |
| S2 | Copy exact Partner Center `Package/Identity/Name` into Actions variable `MSIX_PACKAGE_IDENTITY_NAME`. Do not fabricate. | Repository owner/admin | Store package identity must match Partner Center reserved identity; scripts fail closed without it. | Store identity preflight passes; manifest Identity Name matches. | **YES** |
| S3 | Copy exact Partner Center `Package/Identity/Publisher` (X.500 DN, normally `CN=...`) into Actions variable `MSIX_IDENTITY_PUBLISHER`. Do not use display name here. | Repository owner/admin | Store package identity Publisher must match Partner Center; no real value currently available. | Preflight passes; validator identity Publisher matches. | **YES** |
| S4 | Confirm `MSIX_PUBLISHER_DISPLAY_NAME`; known brand is `GYTech | Digital Services Solutions`. Set repository variable only if Partner Center's exact value differs. | Repository owner/admin | Display name in package/list should match Partner Center product properties. | Package metadata/validation DisplayName matches. | Only if override needed; confirm before build |
| S5 | Add Actions variable `STORE_PRODUCT_ID` (Partner Center Store ID). | Repository owner/admin | Required by manual Store submission workflow. | Variable set; submission preflight passes. | **YES for Store submission** |
| S6 | Configure Entra ID application linked to Partner Center; add Actions secrets `MSSTORE_TENANT_ID`, `MSSTORE_SELLER_ID`, `MSSTORE_CLIENT_ID`, `MSSTORE_CLIENT_SECRET`. Use Entra ID, not MSA; never put in source/logs. | Owner + Entra/Partner Center admin | Official Store Developer CLI authentication for subsequent updates. No secrets currently configured (only two TAURI secrets exist). | Submission preflight secrets present; `msstore reconfigure` succeeds without printing secrets. | **YES for Store submission** |
| S7 | Create protected environment `microsoft-store` with required reviewer(s), branch/tag restrictions, prevent self-review where available. | Repository owner/admin | Manual approval gate for every Store submission; workflow is manual-only. | Environment API shows protection; manual job waits. | **YES for Store submission** |
| S8 | After S1–S7, run `Microsoft Store MSIX Package` workflow on the approved commit; review artifact `store-msix` and `msix-validation.json`; confirm unsigned package (Microsoft Store re-signs). | Owner / release manager | Real-identity Store package. Workflow fails closed until identity exists. | Successful package workflow; manifest identity matches; validation passed; artifact hash/checksums reviewed. | **YES** |
| S9 | Run manual `Microsoft Store Submission (Manual Approval)` workflow with package run ID, exact version, typed `SUBMIT <version>` and approve protected environment. | Required reviewer/owner | Explicit human submission approval; no tag-triggered submission. | Workflow revalidates downloaded artifact, uploads draft `--noCommit`, commits and polls; certification status recorded. | **YES** |
| S10 | Complete Store package install/launch QA (clean Windows 11 x64; Windows 10 if claimed), Windows App Certification Kit where available; record Store listing updates. | Owner/QA on clean Windows | No real-identity Store package tested yet; Store-installed update path must be verified. | QA evidence recorded; WACK results attached; Store listing accessible. | **YES** |

## 4. Completed by engineering (no owner action unless failure occurs)

- Microsoft Store MSIX builder/validator tested with synthetic temporary identity:
  4/4 Store tests passed; fixture validation 10 block-map files verified, unsigned,
  version 1.0.1.0, SHA-256
  `74075f148d7fa3b6d0d1838c8b84c8556e10da95897b3eead68cc9b18f5cb280`.
- Store-channel Windows binary built with `--features store-channel`; GitHub
  updater plugin disabled in that feature.
- Dedicated Store package and manual submission workflows implemented and
  statically validated (4 workflows total), actionlint passed.
- Release gate tests, Minisign tests, Rust default/Store tests, Clippy, fmt,
  audit, SBOM generation, fixture MSIX tests, docs and reports completed.
- No merge, tag, GitHub Release or Store submission performed.

## 5. Commands/verification the owner can use

```powershell
# GitHub direct path verification
npm run validate
npm run check:secrets
npm run test:store    # with EMUNSHI_TEST_BINARY_PATH set to Store-channel binary

# Store preflight (set the public Partner Center variables first; never fake them)
npm run store:validate-identity
npm run build:store
npm run store:build
```

Exact Partner Center navigation: **Workspaces → Apps and games → your app → Product
management → Product identity** (also called App identity in some Microsoft docs).
Copy `Package/Identity/Name` and `Package/Identity/Publisher` exactly.

See [docs/MICROSOFT_STORE.md](../../docs/MICROSOFT_STORE.md),
[docs/RELEASE_CHECKLIST.md](../../docs/RELEASE_CHECKLIST.md) and prior direct-channel
actions in [reports/release-remediation/OWNER_ACTION_REQUIRED.md](../release-remediation/OWNER_ACTION_REQUIRED.md).
