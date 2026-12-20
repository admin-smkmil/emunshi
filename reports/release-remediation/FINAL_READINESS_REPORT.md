# Final Readiness Report — e-Munshi Desktop Release Pipeline Remediation

**Report date:** 2026-12-20 (Asia/Singapore), prepared for the 2026-12-21 target  
**Repository:** `admin-smkmil/emunshi`  
**Base:** `main` `a2bb296beefe233e61f75f1935c94e6bbd13624c`; `v1.0.0` annotated tag object `6ab7162069c90a63c65bb06421e1a2f8dfa2a569` unchanged  
**Remediation branch:** `release/authenticode-pipeline-remediation`  
**Implementation history:** `a3bf82f` initial fail-closed pipeline; subsequent commits on the same PR add manual-only production dispatch, the non-publishing unsigned preflight candidate workflow, evidence reports and CI portability fixes  
**Pull request:** [#10](https://github.com/admin-smkmil/emunshi/pull/10) — OPEN against `main`, **not merged**

## FINAL STATUS

# `CONDITIONALLY READY`

Pipeline remediation is complete and the applicable automated/security checks
passed. The distinctions required for an honest release decision are:

| Dimension | State |
| --- | --- |
| **Pipeline remediation complete** | **YES** — manual production dispatch, approval/authorization gates, separate Authenticode integration, fail-closed verification, independent CI, non-publishing unsigned candidate workflow and version `1.0.1` preparation are implemented and locally validated |
| **Candidate build verified** | **YES, unsigned preflight only** — a real local `UNSIGNED-CANDIDATE` build was checked for Minisign updater integrity, SHA-256 manifest, PE metadata and updater metadata; its Authenticode status is explicitly `NotSigned` and it is non-publishable. See [CANDIDATE_BUILD_VERIFICATION_REPORT.md](CANDIDATE_BUILD_VERIFICATION_REPORT.md) |
| **Authenticode certificate unavailable** | **YES** — `CERTIFICATE_NOT_AVAILABLE` in both in-scope stores; no trusted signed candidate exists |
| **Production release blocked** | **YES** — no trusted signed candidate, no physical signed QA, protected environment/expected publisher not yet owner-configured; do not tag or publish |

This is **not** a release approval and not a trusted signed artifact. External
owner prerequisites remain as listed in
[AUTHENTICODE_EXTERNAL_DEPENDENCY.md](AUTHENTICODE_EXTERNAL_DEPENDENCY.md).

## 1. Certificate discovery

`CERTIFICATE_NOT_AVAILABLE`.

Final observation at 2026-12-20 20:55:51 (Asia/Singapore): `Cert:\CurrentUser\My`
contained 16 certificates, 0 with Code Signing EKU `1.3.6.1.5.5.7.3.3`;
`Cert:\LocalMachine\My` contained 0 certificates. No certificate private keys were
exported/printed, no passwords read/printed, no certificates uploaded or committed,
no arbitrary drive scan performed. Full evidence:
[CERTIFICATE_DISCOVERY_REPORT.md](CERTIFICATE_DISCOVERY_REPORT.md).

## 2. What was delivered

| Area | Result | Evidence |
| --- | --- | --- |
| Dedicated branch from main | Done | `release/authenticode-pipeline-remediation`, base `a2bb296`; PR #10 opened open/not merged |
| Release history preserved | Done | local/remote `v1.0.0` tag object unchanged; no `v1.0.1` tag; no GitHub Release; no production release workflow run |
| Minisign public trust anchor preserved | Done | committed key unchanged; ID `7F25DE8E65D97E32`; existing encrypted local key/password probe verified against committed public key |
| Both updater secrets checked independently | Done | `check-updater-secrets.ps1` plus cryptographic probe; references use exact repository secret names |
| Authenticode CA-issued PFX design/implementation | Done in code; real credential not available | validation, SHA-256 + RFC 3161 `signtool`, Tauri `signCommand` hook, independent verification, cleanup; [AUTHENTICODE_IMPLEMENTATION.md](AUTHENTICODE_IMPLEMENTATION.md) |
| Minisign separate final signing | Done in code and locally tested with disposable key | explicit `sign-updater-artifact.ps1`, final-byte verification; [MINISIGN_AUDIT.md](MINISIGN_AUDIT.md) |
| Release workflow gates and least privilege | Done | manual `workflow_dispatch` only from `main` with exact `release_tag` (tag push never publishes), protected `release` environment, exact-tag `RELEASE_AUTHORIZATION`, publish re-verification; [RELEASE_WORKFLOW_AUDIT.md](RELEASE_WORKFLOW_AUDIT.md) |
| Manual preflight candidate workflow | Done in code; local build/verification passed; remote dispatch only after merge to default branch | read-only `.github/workflows/candidate-build.yml` has no publication path or write token; explicit `UNSIGNED-CANDIDATE` scripts/build/verify; [CANDIDATE_BUILD_VERIFICATION_REPORT.md](CANDIDATE_BUILD_VERIFICATION_REPORT.md) |
| External certificate dependency register | Done | required trust/publisher/CI integration and exact owner actions in [AUTHENTICODE_EXTERNAL_DEPENDENCY.md](AUTHENTICODE_EXTERNAL_DEPENDENCY.md) |
| Version preparation | Done | candidate `1.0.1` consistent across 8 sources; changelog/template/docs updated; no tag |
| Negative/contract/cryptographic tests | Done and passing locally | frontend 12 Vitest, release 7 negative/contract tests, Minisign cryptographic probe test |
| Windows physical QA of trusted signed candidate | **NOT RUN — blocked by missing certificate** | [WINDOWS_QA_PLAN.md](WINDOWS_QA_PLAN.md) prepared; no simulated install claimed |

## 3. Version consistency audit

Candidate version **`1.0.1`** (no `v1.0.1` tag created).

| Reference | Observed value |
| --- | --- |
| `package.json` | `1.0.1` |
| `package-lock.json` root and `packages[""]` | `1.0.1` both |
| `src-tauri/tauri.conf.json` | `1.0.1` |
| `src-tauri/Cargo.toml` package version | `1.0.1` |
| `src-tauri/Cargo.lock` `emunshi-desktop` package block | `1.0.1` |
| `src/App.tsx` default `appVersion` fallback | `1.0.1` |
| `CHANGELOG.md` newest version heading | `[1.0.1] - 2026-12-21` |
| Release notes template | required placeholders present, rendered from validated version; no hardcoded stale version claim in output |

`npm run version:check` output:

```text
Version 1.0.1 is consistent across 8 sources.
Release class: stable.
```

Installer/updater metadata evidence:

- Local **unsigned preflight** v1.0.1 application build metadata: `FileVersion=1.0.1`,
  `ProductVersion=1.0.1`, `CompanyName=SMK Munshi Ibrahim`,
  `ProductName=e-Munshi Desktop`; `Get-AuthenticodeSignature` = `NotSigned`.
  This is a build-verification output only, not a release candidate or QA subject.
- Local unsigned NSIS verification bundle generated
  `e-Munshi Desktop_1.0.1_x64-setup.exe`; `FileVersion=1.0.1`,
  `ProductVersion=1.0.1`; `NotSigned`.
- `scripts/stage-release.ps1` was run with the local unsigned/incomplete candidate
  and an isolated probe output directory; it exited non-zero and did not create
  the output directory. Its fail-closed refusal is expected.
- The local unsigned preflight candidate was then signed for updater integrity
  with the existing Minisign key only and staged as explicitly marked
  `UNSIGNED-CANDIDATE` files. Independent Rust verification passed; installer and
  extracted portable exe remained `NotSigned`; SHA-256 manifest and metadata
  matched. It is not production-release eligible. Exact file hashes/evidence:
  [CANDIDATE_BUILD_VERIFICATION_REPORT.md](CANDIDATE_BUILD_VERIFICATION_REPORT.md).
- updater metadata consistency is enforced by `verify-release-metadata.ps1` and
  `verify-release-artifacts.ps1` (version/tag/URL/signature equality/PE metadata/
  SHA-256 manifest); fixture positive and mismatch negatives pass. A production
  `latest.json` was not produced because no trusted signed candidate exists. The
  unsigned preflight uses a separate `latest.unsigned-candidate.json` that is
  explicitly non-publishable.

The historical `v1.0.0` release notes/docs snapshots were not edited; the old
ignored local v1.0.0 release staging files were not modified.

## 4. Automated check evidence (local Windows build machine, 2026-12-20)

Tooling observed: Windows PowerShell 5.1.26100.10248, Node v24.22.1, npm 11.12.1,
Cargo/Rust 1.100.1, `@tauri-apps/cli` 2.13.1, cargo-audit 0.23.0.

| Required check | Observed result |
| --- | --- |
| `npm ci` | exit 0; added 235 packages from lockfile |
| `npm run version:check` | exit 0; `1.0.1` consistent across 8 sources |
| `npm run lint` | exit 0, eslint max-warnings 0 |
| `npm run typecheck` | exit 0 |
| `npm test` | exit 0; Vitest 2 files / 12 tests passed; then release negative/contract tests 7 passed |
| `npm run build:web` | exit 0; Vite production build succeeded (dist assets generated) |
| `npm run test:ui` | exit 0; Playwright 6 passed, 1 skipped (documentation screenshot capture spec intentionally skipped; not a release-signing test) |
| `npm run security:scan` | exit 0 after final scripts and reports added: passed across 121 text files |
| `npm audit --audit-level=high` | exit 0; found 0 vulnerabilities |
| `cargo fmt --manifest-path src-tauri/Cargo.toml --check` | exit 0 |
| `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` | exit 0 |
| `cargo test --manifest-path src-tauri/Cargo.toml` | exit 0; 15 passed, 0 failed, 1 ignored (`live_probe_reaches_production`, requires live network; covered separately by workflow probe not run here) |
| `cargo audit --file src-tauri/Cargo.lock` | exit 0; 500 dependencies scanned, 0 vulnerabilities; 4 warning-only unmaintained advisories (`chrono`, `zbus_names`, `zvariant`, `zvariant_derive`) with no fixed upgrade, treated as allowed warnings |
| Release workflow syntax/static validation (`npm run release:lint-workflows`) | exit 0 after update; 3 YAML files parse strict; manual production dispatch, non-publishing unsigned candidate boundary, gate order, permissions, fail-closed signing and approval contract verified |
| Release negative tests `node --test scripts/release/tests/release.test.mjs` | exit 0; 7/7 passed (missing updater secrets, version drift/tag mismatch, metadata/signature/checksum mismatches, missing/malformed/untrusted/wrong-EKU Authenticode credentials, unsigned/tampered/wrong-publisher verification, hook fail-closed/third-party isolation, workflow contract) |
| `npm run test:release-signatures` | exit 0; disposable test-only key generated; valid probe verified; tampered bytes, malformed signature, different public key and wrong password rejected |
| Local updater key/password probe `verify-updater-secret-pairing.ps1 -Version 1.0.1` | exit 0; probe signature verified against committed public key |
| Local unsigned preflight candidate build and verification | `build-unsigned-candidate.ps1 -Version 1.0.1` exit 0; `sign-updater-artifact.ps1` exit 0; `stage-unsigned-candidate.ps1` and `verify-unsigned-candidate.ps1` exit 0; Minisign verified against committed public key, checksums/metadata verified, Authenticode `NotSigned`; **not publishable, not trusted-signed, not physically installed** |
| Authorized real Authenticode-signed Windows build | **NOT RUN / BLOCKED — no CA credential** |
| Production GitHub Release workflow / real signed Actions proof | **NOT RUN / BLOCKED — manual-only production workflow was not dispatched; no tag exists, no Authenticode credential, task prohibits production publication** |

The CI run on PR #10 executes the committed automated suite again on clean hosted
runners. Local evidence above is retained as actual observed commands; a green CI
run alone is never sufficient for READY.

## 5. Release blockers and owner actions

Detailed commands/checklist: [OWNER_ACTION_REQUIRED.md](OWNER_ACTION_REQUIRED.md).

1. **Trusted Authenticode identity** — none exists locally. Obtain a legitimate
   CA-issued Code Signing certificate/PFX (or an approved cloud-signing provider
   with a separately reviewed implementation). Configure repository secrets
   `AUTHENTICODE_PFX_BASE64`, `AUTHENTICODE_PFX_PASSWORD`; variable
   `AUTHENTICODE_EXPECTED_PUBLISHER` must match the certificate legal subject;
   optional `AUTHENTICODE_TIMESTAMP_URL` defaults to DigiCert RFC 3161.
2. **Protected deployment environment** — create `release` environment with
   required reviewers and appropriate branch/tag restrictions. The workflow
   targets it but repository settings cannot be encoded in YAML alone.
3. **Explicit release authorization** — keep `RELEASE_AUTHORIZATION` unset now;
   only after signed QA approval set it to exactly `v1.0.1`. Publication also
   requires human environment approval.
4. **Review/merge PR #10** — CI must be green; agent did not merge. After merge,
   the optional manual unsigned candidate workflow becomes dispatchable from the
   default branch; it never publishes. The owner may create `v1.0.1` from approved
   main only when ready; do not touch `v1.0.0`.
5. **Manually dispatch and verify the CA-signed production candidate in Actions** —
   production Release requires manual `workflow_dispatch` from `main` with
   `release_tag=v1.0.1`; a tag push does not start it. Real
   `signtool` signing with RFC 3161 timestamp and real Minisign signature over
   final bytes must succeed. No real signed candidate exists yet.
6. **Execute Windows QA** — fresh install, launch, installed functionality,
   upgrade from previous supported baseline if consumable without bypassing
   SmartScreen, user-data preservation, uninstall, reinstall, updater validation,
   Authenticode checks. Record real PASS evidence; never bypass SmartScreen or
   report a simulation as installation. All QA items are currently NOT RUN.
7. **Publish only after all above** — set authorization, approve environment,
   observe publish-job re-verification and attach six verified assets. Until then
   do not publish any GitHub Release.

## 6. Explicitly not done / constraints observed

- No `v1.0.0` tag delete/recreate/move/force-update; annotated tag object unchanged.
- No Git history rewrite; remediation is additive branch commits and an open PR.
- No `v1.0.1` tag created, no GitHub Release published, no merge.
- No production Release workflow dispatch/run; no production PHP or database file
  modified.
- No self-signed certificate used as release identity; no placeholder/fake
  credential; no `continue-on-error`, `|| true`, unsigned skip or signature bypass.
- No secret value, private-key material or certificate password printed, committed
  or placed in reports. The only generated temporary test key/certificate are
  clearly test-only and removed.
- No claim of READY: external trusted credential, real signed candidate and
  physical QA remain mandatory. Final status is exactly **`CONDITIONALLY READY`**.
