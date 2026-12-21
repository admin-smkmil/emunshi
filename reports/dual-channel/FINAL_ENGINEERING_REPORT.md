# Final Dual-Channel Engineering Report — e-Munshi Desktop 1.0.1

## A. Executive Summary

**Final status: ENGINEERING COMPLETE — EXTERNAL OWNER ACTION REQUIRED.**

The existing, mature Tauri 2 Windows x64 application was preserved, extended and
validated for two separate release channels:

1. **GitHub Releases direct distribution** — existing NSIS installer + portable ZIP
   with independent Minisign updater signatures and CA-issued Windows Authenticode
   signing. Engineering is complete; publication is blocked only on owner signing
   credentials/configuration, protected approval, a new owner-created tag and
   physical signed-installer QA.
2. **Microsoft Store** — new unsigned x64 desktop-bridge MSIX packaging using stable
   Windows SDK MakeAppx/MakePri, strict identity/manifest/block-map validation, a
   Store-channel binary that disables the GitHub/NSIS updater, a dedicated Store
   package workflow and a manual protected Store submission workflow. The
   authoritative owner-provided Partner Center identity is committed and
   fail-closed; a production-identity unsigned MSIX candidate is built and
   validated locally, and Store listing materials are prepared. Actual
   submission/certification is blocked only on Store API Entra ID credentials,
   protected environment/owner submission approval, listing/legal/rating decisions,
   WACK elevation/QA and Microsoft certification.

No merge, production tag, GitHub Release, Microsoft Store submission, or production
web/database change was performed. Existing v1.0.0 history is untouched.

## B. Architecture

- **Actual desktop framework:** Tauri 2.13.1 with Rust core + React 19/TypeScript
  frontend bundled by Vite, running in Microsoft Edge WebView2. Existing architecture
  documentation: `docs/ARCHITECTURE.md`, ADR `docs/adr/0001-tauri-2-desktop-shell.md`.
- **Window/security boundary:** local hub gives only the narrow Tauri command set to
  the bundled UI; the remote workspace opens in a separate WebView2 window with no
  Tauri IPC capability, fixed HTTPS production origin
  `https://emunshi.great-site.net`, reviewed external allowlists, CSP, prototype
  freeze and download-extension guard. Existing authentication (password, optional
  MFA, optional DELIMa/Google OIDC), RBAC, application access and data remain
  server-authoritative in the existing PHP/PDO/MySQL platform; no backend rewrite or
  database migration occurred.
- **Dual-channel separation:** Cargo feature `store-channel` is enabled only for
  Store builds. With it, the `tauri-plugin-updater` (GitHub/NSIS) is not registered;
  native `DesktopInfo.distributionChannel = "store"`. Settings disables GitHub update
  checks and shows Store-managed messaging; About shows publisher/distribution.
  Direct installs keep the Minisign-verified GitHub updater.
- **Version mapping:** application SemVer 1.0.1 → MSIX four-part 1.0.1.0 x64; revision
  override validated, first three parts must align; version consistency covers 8 app
  sources plus release/store manifest templates.
- **MSIX model:** full-trust packaged classic desktop app
  (`Windows.FullTrustApplication`, `runFullTrust` only, one app entry,
  `eMunshiDesktop` / `emunshi-desktop.exe`, x64). Identity Name/Publisher are
  injected from exact Partner Center variables; no fabricated identity is committed.
- **Tool choice:** Tauri CLI 2.13.1 supports only msi/nsis, not MSIX. Stable Windows
  SDK MakeAppx/MakePri were chosen over the public-preview WinApp CLI/Store CLI for
  deterministic unsigned Store packaging. `msstore` CLI is used only in the optional
  manual submission workflow (public preview; first publication must occur in
  Partner Center). Official references are listed in `docs/MICROSOFT_STORE.md`.

## C. Implementation

### New / changed source and packaging files

- `src-tauri/Cargo.toml` — `store-channel` feature.
- `src-tauri/src/models.rs`, `src-tauri/src/lib.rs` — `distribution_channel` metadata;
  conditional updater plugin registration.
- `src/lib/types.ts`, `src/App.tsx`, `src/pages/SettingsPage.tsx`,
  `src/pages/AboutPage.tsx` — Store-channel update suppression, Store-managed
  settings/feedback, publisher/distribution information and GYTech footer brand.
- `src/test/App.test.tsx`, `tests/helpers/tauriMock.ts` — Store-channel fixture and
  regression test; distribution-aware mock.
- `src-tauri/tauri.conf.json` — bundle publisher brand `GYTech | Digital Services Solutions`
  (copyright/licence ownership remains SMK Munshi Ibrahim).
- `packaging/msix/store-identity.json`, `packaging/msix/store-package.json`,
  `packaging/msix/Package.appxmanifest.template.xml`, `packaging/msix/README.md` —
  authoritative owner-provided Partner Center identity and MSIX manifest/config
  inputs; config/environment/manifest identity mismatches fail closed.
- `scripts/store/MsixTools.ps1` — SDK tool discovery, identity/config validation,
  MSIX version mapping, manifest rendering, icon validation and shared helpers.
- `scripts/store/validate-store-identity.ps1` — fail-closed Partner Center identity
  preflight with exact owner guidance.
- `scripts/store/build-msix.ps1` — Store-channel binary check, isolated layout,
  MakePri resources, MakeAppx pack, independent validation, metadata/checksums.
- `scripts/store/validate-msix.ps1` — unpack validation, manifest/identity/capability/
  icon/executable/resource/block-map checks and unsigned Store state.
- `scripts/store/tests/store.test.mjs` — 4 official-identity MSIX build/negative tests
  in temporary directories.
- `.github/workflows/store-package.yml` — dedicated Store MSIX build workflow.
- `.github/workflows/store-submission.yml` — manual protected Store submission workflow.
- `.github/workflows/ci.yml` — Store feature tests/build and official-identity MSIX
  tests in CI.
- `scripts/release/validate-workflows.mjs` — 4-workflow strict contract validation.
- `scripts/verify-version.mjs` — store manifest template placeholder validation.
- `scripts/generate-sbom.mjs` — CycloneDX 1.5 SBOM generator.
- `package.json` — Store build/validate/test and SBOM scripts.
- `.gitignore` — ignores root `/store-msix/` and `/store-submission/` outputs.
- `store-listing/` — Store listing copy (listing.json/README.md), 300×300 icon, four
  1366×768 screenshots, privacy questionnaire and age-rating preparation notes.
- `docs/*`, `README.md`, `CHANGELOG.md`, PRIVACY/SECURITY/SUPPORT/third-party docs —
  see section I.
- `scripts/release/tests/release.test.mjs` — version fixture updated for Store
  manifest template (existing release gates retained).
- `tests/store-listing.spec.ts` — capture Store listing screenshots on demand.
- `reports/dual-channel/*` — this report, owner actions, MSIX validation report,
  production-identity candidate validation/metadata JSON and SBOM; Store listing
  materials including listing copy, screenshots, icon and privacy/age-rating notes.
- `reports/release-remediation/*` — prior direct-channel audit/signing/workflow/QA
  reports remain in place and accurate for the GitHub direct channel.

### Preserved

- All existing PHP/PDO/MySQL production application code, authentication/RBAC/
  attendance/application registry/integrations/public site — not modified.
- Existing v1.0.0 tag/history and release-remediation commits.
- Existing Tauri desktop hub/workspace architecture, current CI/release security
  gates and prior direct-channel reports.
- Existing test suites and their coverage; no tests deleted or weakened.

## D. GitHub

- Dedicated branch: `release/emergency-pipeline-remediation` (continues existing PR #9).
- PR: **#9** — <https://github.com/admin-smkmil/emunshi/pull/9> — open against
  `main`; **not merged**.
- Workflows: `CI`, `Release`, `Microsoft Store MSIX Package`,
  `Microsoft Store Submission (Manual Approval)`.
- Dual-channel implementation commit: `9e9e7568b12d21bc2dd8a41d08e63af604859db2`.
  PR CI run [`50632890412`](https://github.com/admin-smkmil/emunshi/actions/runs/50632890412)
  on that commit: **SUCCESS** — all four jobs passed (Frontend quality and UI
  tests; Rust formatting, lint and unit tests; Dependency and secret scanning;
  Windows release build verification, including Store-channel build and MSIX
  tests).
- Authoritative Partner Center identity, production-identity MSIX candidate and
  Store listing commit: `8395103798e16838476bdc2a193bb2e0156804c6`.
  PR CI run [`50635591935`](https://github.com/admin-smkmil/emunshi/actions/runs/50635591935)
  on that commit: **SUCCESS** — all four jobs passed, including Store-channel
  build and official-identity MSIX tests.
- Prior head `bdec992811f8fc04d920dbf6b629b77c264e8295` had successful CI run
  [`50629336708`](https://github.com/admin-smkmil/emunshi/actions/runs/50629336708)
  before this dual-channel increment.
- This final report-update commit is documentation-only; its CI outcome is linked
  on PR #9.
- Remote `main` remains `a2bb296…`; `v1.0.0` remains annotated tag object
  `6ab716…` → commit `6164b2e…`; GitHub Releases count remains 0.
- GitHub Actions configuration at audit: only two secret names
  (`TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`), 0 variables,
  0 environments; no Authenticode or Store credentials configured. Authenticated
  credential has `admin=false`, so these remain owner/admin actions.

## E. Windows Build

- Store-channel build command executed successfully:
  `npx tauri build --no-bundle --features store-channel` with
  `CARGO_TARGET_DIR=D:\emunshi-emergency-target` → release build in 3m44s,
  `D:\emunshi-emergency-target\release\emunshi-desktop.exe`, PE version 1.0.1.
- Direct-channel release build verification from prior candidate: `npx tauri build --no-bundle`
  succeeded; binary unsigned and therefore **not** staged/released. The direct
  signed NSIS candidate cannot be produced until Authenticode credentials exist;
  this report makes no claim of a signed direct installer.
- Production-identity MSIX candidate (ignored staging `store-msix/`, not committed
  to Git, not submitted): `e-Munshi-Desktop-1.0.1-windows-x64-store-unsigned.msix`,
  2,880,391 bytes, SHA-256
  `82740514d637ed2c16ff864af64ccc1f0815687e96f6af7e9e25cf52de667271`,
  version 1.0.1.0 x64, 10 block-map files verified, unsigned by publisher for
  Microsoft Store re-signing. Identity:
  `GYTechDigitalServicesSolu.e-MunshiDesktop` /
  `CN=D2C9AE3F-0891-4B86-8DAB-2B57B876A9A9` /
  `GYTech | Digital Services Solutions`.
- Real signed direct installer/portable ZIP: **NOT PRODUCED** (Authenticode missing).

## F. Microsoft Store

- **MSIX status:** engineering complete; production-identity unsigned candidate
  built and validated; no submission/certification.
- **Manifest validation:** validator checks identity/publisher/version/x64,
  DisplayName/PublisherDisplayName/Description/Logo, language, Windows.Desktop
  dependency range, exactly `runFullTrust`, one application/entry point/exe, icons
  and dimensions, resources, executable PE version, full-file block-map SHA-256 and
  absence of `AppxSignature.p7x`.
- **Package identity status:** **PASS** — authoritative owner-provided values are
  committed in `packaging/msix/store-identity.json` and enforced against expected
  values (`GYTechDigitalServicesSolu.e-MunshiDesktop`,
  `CN=D2C9AE3F-0891-4B86-8DAB-2B57B876A9A9`, `GYTech | Digital Services Solutions`,
  Store Product ID `9N2LWF9TK7SW`, PFN `..._r3g84y9ehfmmt`). Config, environment
  or manifest identity mismatches fail closed.
- **Store product/credentials:** Store product identity is reserved; verified
  Store artifact run `50654856329` produced the production-identity MSIX. Store
  API secrets (`MSSTORE_*`) and protected `microsoft-store` environment are now
  configured by the owner; Store listing/legal/rating/pricing fields, manual
  submission and Microsoft certification remain outstanding.
- **Store workflows:** package workflow builds unsigned Store candidate only;
  submission workflow is manual-only, protected, typed-confirmation and artifact
  exact-commit revalidated. Tag push never submits.
- **Store QA/WACK:** **NOT EXECUTED** — `appcert.exe` failed to start with
  `The requested operation requires elevation`; no elevation bypass used. Store-
  signed clean install/launch/upgrade/uninstall QA not executed (unsigned ingestion
  package; no Store-certified package or flight yet). Store-channel build and MSIX
  fixture/real-identity candidate validation passed.
- **Store listing:** materials prepared in `store-listing/` (copy, 300×300 icon,
  four 1366×768 screenshots, privacy/age-rating notes); not submitted. Privacy and
  support URLs returned HTTP 200 at last check.
- Detailed evidence: `reports/dual-channel/MSIX_VALIDATION_REPORT.md` and
  `docs/MICROSOFT_STORE.md`.

## G. Security

- HTTPS-only fixed production origin; restricted WebView isolation/no IPC capability;
  CSP/prototype freeze; external allowlist; download guard; secure session handling;
  no hardcoded credentials or production API secrets; no offline claims.
- Direct channel: fail-closed Minisign and CA-issued Authenticode gates,
  SHA-256/RFC 3161, trusted chain/publisher checks, independent verification, exact
  tag authorization, protected release environment and least privilege.
- Store channel: GitHub/NSIS updater is not registered in `store-channel` binary;
  Store MSIX is unsigned for Microsoft Store re-signing (not a weakened direct
  installer); only `runFullTrust`; strict identity validation; no Authenticode PFX
  needed for Store; no Store submission on tag push; no write permissions in Store
  workflows; submission requires typed confirmation, protected environment, exact
  commit artifact revalidation and owner-configured Entra secrets.
- Dependency audits: `npm audit --audit-level=high` — 0 vulnerabilities; `cargo audit`
  exit 0 with 4 existing unmaintained warnings (`chrono`, `zbus_names`, `zvariant`,
  `zvariant_derive`); SBOM generated with 770 components (271 npm, 499 cargo).
- Secret scan passed across 140 project text files in the final pre-push validation
  run. No credentials/keys/PFX added.
- Outstanding risks/blockers: owner Authenticode credentials/approvals and Store
  API credentials/approvals; real signed direct installer QA and Store-signed
  install/launch/WACK QA not executed; Store listing privacy/legal/age-rating/
  pricing fields owner-confirmed; Microsoft Store submission/certification not
  performed; GitHub direct release remains blocked independent of Store success.

## H. Testing

Actual executed results (final full validation run recorded after docs freeze; see
PR CI for final commit):

- `npm run validate` — **passed** (version, 4-workflow contract, ESLint, TypeScript,
  13 Vitest, 8 release-gate tests, Minisign cryptographic tests, Vite build, secret
  scan).
- `npm test` — 13 Vitest passed, 0 failed (incl. Store update channel test); 8
  release-gate tests passed.
- `npm run test:store` (with Store-channel binary path) — **4 passed, 0 failed**
  (authoritative identity gate/mismatched override rejection, direct-channel
  refusal, production-identity build/validate/hashes in temp dirs, identity
  mismatch + package tampering).
- `npx tauri build --no-bundle --features store-channel` — passed (3m44s).
- `cargo fmt --check`, `cargo clippy --all-targets --all-features -- -D warnings` —
  passed.
- `cargo test` — 15 passed, 0 failed, 1 ignored; `cargo test --features store-channel`
  — 15 passed, 0 failed, 1 ignored; live production probe — 1 passed.
- `npm run test:ui` — 6 passed, 2 skipped (manual README and Store screenshot capture specs).
- `npm run release:lint-workflows` — passed; `actionlint` across 4 workflows — exit 0.
- `npm run check:secrets` — passed; `npm audit` — 0 vulnerabilities.
- `npm run sbom` — passed, 770 components; CycloneDX 1.5.
- Production-identity unsigned MSIX candidate built/validated locally (2,880,391
  bytes; SHA-256 `82740514d637ed2c16ff864af64ccc1f0815687e96f6af7e9e25cf52de667271`);
  Store submission/certification — **NOT PERFORMED**; WACK and Store-signed
  install/launch/upgrade/uninstall QA — **NOT EXECUTED** (WACK requires elevation;
  no Store-certified package/flight).
- Real signed direct installer physical QA — **NOT PERFORMED** (no trusted
  Authenticode candidate). Existing unsigned candidate QA not claimed.

## I. Documentation

Completed/updated: `README.md`, `CHANGELOG.md`, `docs/MICROSOFT_STORE.md`,
`docs/RELEASE_CHECKLIST.md`, `docs/SBOM.md`, `docs/RELEASE_PROCESS.md`,
`docs/BUILDING.md`, `docs/ARCHITECTURE.md`, `docs/INSTALLATION.md`,
`docs/RELEASE_NOTES_TEMPLATE.md`, `docs/SECURITY.md`, `docs/PRIVACY.md`,
`docs/README.md`, `SECURITY.md`, `SUPPORT.md`, `PRIVACY.md`,
`THIRD_PARTY_NOTICES.md`, `.env.example`; existing LICENSE/NOTICE preserved;
existing CODE_OF_CONDUCT/CONTRIBUTING retained. Reports:
`reports/dual-channel/FINAL_ENGINEERING_REPORT.md`,
`OWNER_ACTION_REQUIRED.md`, `MSIX_VALIDATION_REPORT.md`,
`MSIX_PRODUCTION_CANDIDATE_VALIDATION.json`,
`MSIX_PRODUCTION_CANDIDATE_METADATA.json`, `SBOM.cdx.json`; Store listing materials
in `store-listing/` (listing.json, README.md, privacy/age-rating notes, 300×300
icon and four 1366×768 screenshots).
SBOM describes generated dependency/licence inventory; `THIRD_PARTY_NOTICES.md` and
`LICENSE` remain legal source of truth.

## J. Outstanding Owner Actions

Only genuine owner-dependent actions remain; full matrix with exact variable names,
permissions, verification and why each blocks is in
`reports/dual-channel/OWNER_ACTION_REQUIRED.md`.

- **GitHub direct channel:** provision legitimate CA-issued Code Signing
  certificate and configure `AUTHENTICODE_PFX_BASE64`, `AUTHENTICODE_PFX_PASSWORD`,
  `AUTHENTICODE_EXPECTED_PUBLISHER`, `AUTHENTICODE_TIMESTAMP_URL`; verify existing
  `TAURI_SIGNING_*` secrets via Gate 2b; protect `release` environment; set
  `RELEASE_AUTHORIZATION` only after QA; merge PR, create new tag, run signed build
  and complete signed-installer QA.
- **Microsoft Store channel:** the authoritative identity is already committed and
  fail-closed; no identity variables or Store Product ID variable are needed.
  Configure Entra ID `MSSTORE_*` secrets; create protected `microsoft-store`
  environment; complete/confirm Partner Center listing, legal/age-rating/pricing
  fields and first publication where required; run the Store package workflow on
  the approved commit, review the production-identity artifact/validation, run the
  manual approved submission workflow, and complete elevated WACK plus Store-signed
  install/launch/QA and certification polling.
- **Common:** owner/admin merges PR #9; no auto-merge; no tag/release/submission by
  this agent. `gytech2026` has `admin=false` and cannot configure secrets/variables/
  environments or Partner Center identity.

## K. Final Status

**ENGINEERING COMPLETE — EXTERNAL OWNER ACTION REQUIRED.**

All technically executable engineering, builds, tests, documentation, production-
identity MSIX candidate validation and Store listing preparation are complete.
Remaining work is owner-controlled Authenticode signing material, Store API
credentials/listing/legal/rating decisions, protected approvals, new tag,
elevated WACK/Store-signed QA and Microsoft Store certification. Nothing in this
report should be read as a claim that an Authenticode-signed installer, a
Store-certified/published package, GitHub Release, or Store submission exists.
