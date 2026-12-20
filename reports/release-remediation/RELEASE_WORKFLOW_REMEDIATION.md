# Release Workflow Remediation Report

**Branch:** `release/emergency-pipeline-remediation`

**Candidate:** `1.0.1` (no new tag, no release)

**Current stable tag:** `v1.0.0` at `6164b2e…` — preserved

**Final candidate status:** **BLOCKED** (external signing credential and approvals missing)

## 1. Root cause analysis

The v1.0.0 release pipeline was blocked for several independent reasons, not a
single failed build:

1. **Missing updater secrets at the original tag run.** Release run
   `50618958789` stopped at `Require updater signing secrets`; the two Minisign
   secret names now exist, but the old request collected only the key presence and
   never proved the key/password pair matched the committed public key.
2. **No Authenticode trust at all.** The original workflow only invoked Tauri's
   Minisign updater signing. It had no certificate validation, no `signtool`
   signing/timestamp step, no Authenticode verification and no release-artifact
   publisher check. The local 1.0.0 candidate was `NotSigned` for Windows.
3. **No human publication gate.** A successful tag build would flow directly into a
   publish job with `contents: write`; there was no protected environment or
   explicit tag authorization variable.
4. **Stale helper ignore rule.** `.gitignore` used unanchored `release/`, which also
   ignored the new `scripts/release/` helper directory. A pipeline relying on those
   scripts would fail on a clean checkout because they were never committed.
5. **Signing order hazard.** Authenticode rewrites PE bytes and Minisign signs the
   whole installer. Producing a Minisign signature before the final Authenticode
   write would invalidate it. The old build only used Tauri's bundled updater
   artifact creation, with no separation of the two signing systems.
6. **Missing negative-path coverage.** There were no automated tests for missing
   credentials, tampered signatures, untrusted certificates, missing artifacts or
   bad release metadata.
7. **Incomplete candidate scripts.** The imported in-progress helpers had:
   a catalog-signed PowerShell sample that failed embedded `signtool verify`
   (and a later Node.exe sample whose vendor certificate had expired), a PATH bug
   in the Minisign test, and `$LASTEXITCODE` checks after in-process PowerShell
   script calls (which rejected valid updater credentials and could reject valid
   staging metadata). These were corrected and retested.

The v1.0.0 tag itself remains at its original commit. A new remediation release
must use a new SemVer tag only after owner review and approval.

## 2. Changes implemented

### 2.1 `.github/workflows/release.yml`

The workflow now has three jobs with the following gates:

| Gate | Stage | Control |
| --- | --- | --- |
| 1 | `validate` | Tag/version cross-check across 8 sources; tag commit must be ancestor of `main` |
| 2a | `build` before install | Both `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` must exist and key must be recognized encrypted Minisign key (values never printed) |
| 3 | `build` before install | Validate CA-issued Authenticode PFX, exactly one Code Signing certificate with private key/EKU, current validity, expected publisher and trusted chain; missing/invalid credentials fail before build |
| 4 | `build` | `npm ci`, workflow contract lint, version check, lint, typecheck, Vitest + release-gate tests, web build, Playwright, secret scan, npm audit, Rust fmt/clippy/tests, cargo audit, Minisign positive/negative tests |
| 2b | `build` before compilation | Sign a random temporary probe with the actual workflow updater secrets and verify it against the committed public key; delete probe afterward |
| — | `build` | Live production reachability probe |
| 5 | `build` | Build real application binary (`npx tauri build --no-bundle`) |
| 6 | `build` | Authenticode-sign application binary, SHA-256 digest, RFC 3161 SHA-256 timestamp |
| 7a | `build` | Independently verify signed application binary (`Get-AuthenticodeSignature`, timestamp, publisher, trusted chain, `signtool verify /pa /all`) |
| 7b | `build` | Build NSIS installer from signed binary with `--no-binary-patching` and Tauri updater artifacts **off** |
| 7c | `build` | Re-verify signed application binary survived bundling |
| 7d | `build` | Authenticode-sign final NSIS installer with the same validated credential; verify exactly one installer has the validated version in its name |
| 8 | `build` | Apply Minisign signature to the **final** Authenticode-signed installer using both updater secrets |
| 9–11 | `build` | Stage final assets, decode signature into `latest.json`, regenerate `SHA256SUMS.txt` **after all signing**, validate PE versions, verify Authenticode on installer and portable executable, verify metadata/URL/signature/checksum |
| 12 | `build` | Independent final artifact verification, then upload only verified `release/*` as short-lived `release-assets` artifact |
| 13 | `publish` | Requires protected environment `release` (human review) and `RELEASE_AUTHORIZATION` variable equal to exact tag |
| 14 | `publish` | Re-verify downloaded artifact (Authenticode, Minisign, metadata, checksums), then `gh release create` with `contents: write` only in this job |

Permissions remain least privilege: top-level/release build `contents: read`; only
`publish` has `contents: write`, is protected by the `release` environment and
requires the exact tag variable. No `continue-on-error`, `|| true`, unsigned
fallback or secret-printing step exists. Missing credentials stop the build before
compilation. There is no `release`/tag creation inside this remediation.

### 2.2 `.github/workflows/ci.yml`

Added the release workflow static contract check to the frontend job and
`npm run test:release-signatures` to the Rust job so PR validation covers the new
gates and Minisign probes, in addition to existing frontend/Rust/security/build
checks.

### 2.3 New/resolved files

| File | Change |
| --- | --- |
| `.gitignore` | Anchor generated staging to `/release/` and `/artifacts/`, so `scripts/release/**` is tracked |
| `scripts/release/AuthenticodeTools.ps1` | Shared certificate/PFX/signtool validation helpers |
| `scripts/release/validate-authenticode-credential.ps1` | Gate 3 |
| `scripts/release/sign-authenticode.ps1` | Authenticode signing with SHA-256/RFC 3161, restricted temp PFX cleanup |
| `scripts/release/verify-authenticode.ps1` | Independent trust/publisher/timestamp/chain/signtool verification |
| `scripts/release/check-updater-secrets.ps1` | Gate 2a secret presence/shape |
| `scripts/release/verify-updater-secret-pairing.ps1` | Gate 2b cryptographic proof |
| `scripts/release/sign-updater-artifact.ps1` | Final-byte Minisign signing with `--app-version` |
| `scripts/release/verify-release-metadata.ps1` | Strict metadata/asset/checksum checks |
| `scripts/release/verify-release-artifacts.ps1` | Full staged/artifact verification |
| `scripts/release/validate-workflows.mjs` | Strict YAML + release contract checks |
| `scripts/release/tests/release.test.mjs` | Negative/positive release-gate tests (8 tests) |
| `scripts/release/tests/minisign.test.mjs` | Disposable-key Minisign positive/negative tests |
| `scripts/release/tests/New-TestCodeSigningPfx.ps1` | Ephemeral untrusted test-only PFX; never for release |
| `scripts/stage-release.ps1` | Requires Authenticode publisher, verifies signed inputs, sets up/verifies metadata, no unsigned staging |
| `scripts/verify-version.mjs` | Adds app fallback version and release-template placeholder consistency |
| `package.json` / `package-lock.json` | Candidate version 1.0.1; `validate` / `check:secrets`; release test scripts; dev `yaml` dependency for workflow parser |

### 2.4 Security impact

- Signing identity and certificate material are never committed or printed; only
  public certificate metadata is emitted.
- A valid CA-issued publisher identity is required for both binary and final
  installer; self-signed credentials are rejected by chain validation (test-only
  self-signed PFX proves the rejection).
- Artifacts are signed in an order that preserves both signatures, then hashed and
  verified independently before upload and again after download.
- Publisher approval is explicit and human-gated; build success alone is not
  publication.
- No production application PHP, database or runtime behavior is changed by this
  release pipeline remediation. The only app-side change is the candidate fallback
  version string and test/mock version alignment.

## 3. Validation evidence (local)

| Check | Result |
| --- | --- |
| `npm ci` | Passed; 0 vulnerabilities reported |
| `npm run validate` | Passed end-to-end (see `FINAL_RELEASE_READINESS_REPORT.md` for final run details) |
| Vitest | 12 passed |
| Release gate tests (`npm run test:release`) | 8 passed, 0 failed |
| Minisign positive/negative tests (`npm run test:release-signatures`) | Passed |
| Release workflow static contract | Passed |
| Auth secret gate / missing credential failure | Missing Authenticode config fails closed (exit 1) before build; stage refuses missing publisher; missing updater secrets each rejected separately |
| Local updater pairing gate with protected local key | Passed (probe verified against committed public key) |
| Cargo fmt / check / clippy `-D warnings` | Passed |
| Cargo tests | 15 passed, 0 failed, 1 ignored; live probe 1 passed |
| `cargo audit` | Exit 0; 0 vulnerabilities, same 4 existing unmaintained-crate warnings |
| Candidate Tauri build validation | **PASS** — `npx tauri build --no-bundle` produced a 1.0.1 binary (6m11s); it is **NotSigned** by design because this was an unsigned compile check only, not a release candidate |
| Actual signed 1.0.1 candidate/staging | **NOT PERFORMED** — Authenticode credential missing; Gate 3 fails closed |
| Real signed installer installation QA | **NOT PERFORMED** — no signed installer; see `WINDOWS_QA_REPORT.md` |

## 4. CI and PR evidence

- Branch `release/emergency-pipeline-remediation` is pushed; PR **#9**
  (<https://github.com/admin-smkmil/emunshi/pull/9>) is open against `main` and was
  not merged by the remediation agent.
- First PR CI run
  [`50627978604`](https://github.com/admin-smkmil/emunshi/actions/runs/50627978604)
  failed in the Frontend job at `npm test` because PowerShell 7's inherited
  `PSModulePath` prevented Windows PowerShell 5.1 child processes from autoloading
  `Get-FileHash` / `Get-AuthenticodeSignature`. Rust and security jobs passed;
  Windows build verification was skipped.
- Fixed by isolating `PSModulePath` in both release test harnesses (commit
  `4cfc44a89d3dbeeda96a780f39b4aecb7be8432f`), with local reproduction using a
  deliberately polluted module path. PR CI run
  [`50628518136`](https://github.com/admin-smkmil/emunshi/actions/runs/50628518136)
  on that commit: **SUCCESS** — Frontend quality and UI tests, Rust formatting/lint/
  unit tests, Dependency and secret scanning, and Windows release build verification
  all passed.
- A final documentation-only report commit follows; its CI outcome is linked on
  PR #9. Local tests do not replace remote CI or physical signed-installer QA.

## 5. Remaining blockers / owner actions

The complete action/verification matrix is in
[OWNER_ACTION_REQUIRED.md](OWNER_ACTION_REQUIRED.md). The immediate blockers are the
two Authenticode secrets, the two Authenticode repository variables, the protected
`release` environment and its required reviewer, a new owner-created tag after
merge, physical QA on the signed installer, and explicit `RELEASE_AUTHORIZATION`
approval after QA is complete. None of these may be bypassed, and no GitHub Release
may be published by this remediation task.
