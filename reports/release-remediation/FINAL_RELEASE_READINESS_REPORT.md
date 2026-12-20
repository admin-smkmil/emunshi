# Final Release Readiness Report — e-Munshi Desktop v1.0.1 Remediation

## FINAL STATUS: BLOCKED

**Deadline:** 21 December 2026

**Assessment date:** 2026-12-20 (Asia/Singapore)

**Current stable tag:** `v1.0.0` → annotated tag `6ab7162069c90a63c65bb06421e1a2f8dfa2a569` → commit `6164b2e79ad16a3b3b72f3313f5d00d6cdd095c0`

**Remediation base `main`:** `a2bb296beefe233e61f75f1935c94e6bbd13624c`

**Dedicated branch:** `release/emergency-pipeline-remediation`

**Candidate version:** `1.0.1` — **not tagged, not released**

**GitHub Releases:** 0

The implementation is substantially complete and locally verified, but mandatory
release gates remain unresolved: a trusted CA-issued Authenticode credential and
its GitHub configuration are absent, a real signed candidate has not been built,
Windows signed-installer QA has not been performed, and the new tag/release require
explicit owner authorization. Under the required decision scale this is **BLOCKED**,
not READY or CONDITIONALLY READY.

## 1. Gate results

| # | Release gate | Result | Evidence |
| --- | --- | --- | --- |
| G-01 | Current stable tag preserved; no history rewrite | **PASS** | `v1.0.0` unchanged; branch created from `main` |
| G-02 | Version consistency for candidate 1.0.1 | **PASS** | `npm run version:check`: 8 sources consistent |
| G-03 | Release workflow static contract and test coverage | **PASS** | Release-gate tests 8/8; Minisign tests pass; workflow validation pass |
| G-04 | Minisign local private key ↔ committed public key | **PASS** | Fresh random probe signed with protected local key verified by independent Rust verifier; public key id `7F25DE8E65D97E32` |
| G-05 | Minisign Actions secrets present by name | **PASS (names only)** | `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` exist; values not read |
| G-06 | Remote Minisign secret-pairing proof in Actions | **PENDING** | Gate 2b will run on the first authorized tag workflow; cannot read secret values via API |
| G-07 | CA-issued Authenticode signing credential | **BLOCKED** | No `AUTHENTICODE_*` secrets/variables; no Code Signing EKU certificate in local cert stores; no signed Windows artifact |
| G-08 | Signed application binary and NSIS installer in Actions | **NOT RUN** | Gate 3 would stop the build before compiling; no signed 1.0.1 assets exist |
| G-09 | Staged asset Minisign/Authenticode/metadata/SHA-256 verification | **PASS for synthetic tests; NOT RUN on real candidate** | Negative/positive release tests pass; real signed candidate absent |
| G-10 | Protected release environment + explicit publication authorization | **BLOCKED** | Environments API count 0; variables count 0, including no `RELEASE_AUTHORIZATION` |
| G-11 | New SemVer tag / owner review / merge | **NOT DONE BY DESIGN** | Task forbids creating a tag or merging the PR; owner must review/merge and later create a new tag |
| G-12 | Fresh install, launch, smoke, upgrade, user-data, uninstall, reinstall QA on signed installer | **NOT PERFORMED** | No trusted signed candidate exists; see `WINDOWS_QA_REPORT.md` |
| G-13 | Windows 10 x64 and authenticated production acceptance | **NOT PERFORMED** | No Windows 10 host or authorised production test account used |
| G-14 | GitHub Release publication | **NOT AUTHORIZED / NOT DONE** | 0 releases; must wait for all gates and explicit owner approval |

## 2. Implemented remediation

- **Independent signing systems:** Tauri/Minisign updater signing and Windows
  Authenticode signing are separate gates. Authenticode is applied to the binary,
  the binary is preserved while bundling NSIS, the final installer is
  Authenticode-signed, and Minisign is applied only after the final Authenticode
  write. (Minisign here refers to the Tauri updater signature; see
  `MINISIGN_SIGNING_REPORT.md`.)
- **Fail-closed release workflow:** `.github/workflows/release.yml` now validates
  the tag/version, both updater secrets and their cryptographic pairing, CA-issued
  Authenticode credentials/publisher identity, quality/security/signature tests,
  binary and installer Authenticode signing/verification, final updater signing,
  staged artifact/metadata/checksum verification, and an explicitly approved,
  protected publish job. `continue-on-error`, `|| true` and unsigned fallback are
  rejected by contract tests.
- **Cryptographic and negative tests:** `scripts/release/tests/release.test.mjs`
  (8 tests) and `scripts/release/tests/minisign.test.mjs` cover missing updater
  secrets, invalid/tampered signatures, missing/untrusted Authenticode credentials,
  wrong publisher, unsigned sample, wrong tag/version, missing release assets,
  incorrect checksums and inconsistent updater metadata. Tests use disposable
  self-signed/minisign fixtures only and never treat self-signed keys as trusted
  publisher identity.
- **Fixed `.gitignore`:** generated `/release/` is root-anchored so
  `scripts/release/**` is committed; previously the entire helper directory was
  silently ignored.
- **CI updates:** release workflow static checks and Minisign tests are now run on
  PR CI in addition to local `npm run validate` / `npm run check:secrets`.
- **Documentation:** README, CHANGELOG, release-note template, installation,
  security, privacy, third-party notices and release process describe the two
  signing systems, candidate limitations and owner gates. All required remediation
  reports are under `reports/release-remediation/`.

## 3. Local validation evidence actually executed

| Check | Result |
| --- | --- |
| `npm ci` | Passed; npm audit 0 vulnerabilities |
| `npm run validate` | Passed end-to-end |
| Vitest | 12 passed, 0 failed |
| Playwright UI (`npm run test:ui`) | 6 passed, 1 skipped (manual screenshot-capture spec) |
| Release-gate tests (`npm run test:release`) | 8 passed, 0 failed |
| Minisign positive/negative tests (`npm run test:release-signatures`) | Passed |
| Workflow contract (`npm run release:lint-workflows`) | Passed |
| Rust fmt / cargo check --all-targets / Clippy `-D warnings` | Passed |
| Rust unit tests | 15 passed, 0 failed, 1 ignored |
| Live production reachability probe | 1 passed |
| `cargo audit` | Exit 0; 0 vulnerabilities; same 4 unmaintained-crate warnings (chrono, zbus_names, zvariant, zvariant_derive) |
| Local updater pairing gate with protected local key (`verify-updater-secret-pairing.ps1 -Version 1.0.1`) | Passed — probe signature verified against committed public key |
| Missing Authenticode credential gate | Exit 1 with explicit missing-configuration error before build; fail-closed confirmed |
| `npm run release:stage` without Authenticode publisher | Exit 1 as required; unsigned inputs cannot be staged |
| Candidate Tauri build validation (`npx tauri build --no-bundle`, `CARGO_TARGET_DIR=D:\emunshi-emergency-target`) | **PASS** — release profile finished in 6m11s; binary PE `FileVersion`/`ProductVersion` = `1.0.1`; `Get-AuthenticodeSignature` = **NotSigned** as expected for the unsigned build-validation-only binary; not staged, not released |
| Real signed 1.0.1 binary/installer/staging | **NOT PRODUCED** — credential gate blocks |
| Physical installation/upgrade/removal QA | **NOT PERFORMED** — see `WINDOWS_QA_REPORT.md` |

No test result above is a substitute for a production-signed artifact or physical
installation QA. No claim is made that any unsigned artifact passed Windows
publisher verification.

## 4. Repository delivery and CI

- Dedicated branch: `release/emergency-pipeline-remediation`.
- Pull request: **#9** — <https://github.com/admin-smkmil/emunshi/pull/9> — open
  against `main`; not merged, not tagged and no GitHub Release published.
- First remediation commit `f1b97570170c79b24d597ff4a30a65a6dfa2b7f9`; PR CI run
  [`50627978604`](https://github.com/admin-smkmil/emunshi/actions/runs/50627978604)
  **failed** in the Frontend job at `npm test`: GitHub-hosted `pwsh` 7 exported its
  `PSModulePath` to Windows PowerShell 5.1 test children, preventing cmdlet
  autoloading (`Get-FileHash` / `Get-AuthenticodeSignature`). Rust and security
  jobs passed; Windows build verification was skipped. This was a test-harness
  environment issue, not a signing-gate assertion.
- Fixed in commit `4cfc44a89d3dbeeda96a780f39b4aecb7be8432f` (isolate
  `PSModulePath` for test children; regression reproduced with a polluted module
  path locally). PR CI run
  [`50628518136`](https://github.com/admin-smkmil/emunshi/actions/runs/50628518136)
  on that commit: **SUCCESS** — all four jobs passed (Frontend quality and UI
  tests; Rust formatting, lint and unit tests; Dependency and secret scanning;
  Windows release build verification).
- The final documentation-only report update follows this commit; its CI outcome
  is recorded on PR #9. It does not alter code, signing or release state.
- The shared primary worktree's unrelated external branch/edits were not touched;
  all remediation commits are made only from the dedicated worktree.

## 5. Remaining blockers and exact owner actions

1. **Provision and configure the CA-issued Authenticode credential:** add repository
   secrets `AUTHENTICODE_PFX_BASE64` and `AUTHENTICODE_PFX_PASSWORD` and variables
   `AUTHENTICODE_EXPECTED_PUBLISHER` and `AUTHENTICODE_TIMESTAMP_URL`.
   `gytech2026` has `admin=false` and cannot do this.
2. **Protect publication:** create environment `release` with required reviewers and
   tag restrictions; keep `RELEASE_AUTHORIZATION` unset until the signed candidate
   has passed QA; then set it to the exact new tag.
3. **Review and merge** the remediation PR after CI is green (do not merge the six
   Dependabot PRs as part of this release).
4. **Owner creates a new tag** on the merged commit (never move/recreate `v1.0.0`)
   and watches Gate 2a/2b/3 and the full signed build. A failure at Gate 2b means the
   configured Minisign secret pair does not match the committed public key.
5. **Approve the `release` environment deployment only after reviewing the verified
   candidate**, and complete the physical signed-installer QA in
   [WINDOWS_QA_REPORT.md](WINDOWS_QA_REPORT.md) /
   [WINDOWS_QA_PLAN.md](WINDOWS_QA_PLAN.md).
6. **Independently verify published assets** from the GitHub Release (SHA-256,
   Authenticode chain/publisher/timestamp, Minisign, metadata) and record the
   evidence. Do not publish until this is done.

Full matrix with exact setting names, required permissions, verification steps and
deadline impact: [OWNER_ACTION_REQUIRED.md](OWNER_ACTION_REQUIRED.md).

## 6. Final decision

**BLOCKED.** The pipeline implementation and local validation are complete to the
extent possible without external credentials, but the mandatory Authenticode gate,
remote signed build, protected approval and signed-installer QA are unresolved.
No GitHub Release may be published until the owner completes those steps and a
fresh readiness review confirms every gate passes.
