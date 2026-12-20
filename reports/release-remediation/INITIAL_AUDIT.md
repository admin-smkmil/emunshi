# Initial Release Pipeline Audit — Emergency Remediation

**Audit time:** 2026-12-20 20:27–20:35 +08:00 (Asia/Singapore)

**Release target:** 21 December 2026

**Repository:** `admin-smkmil/emunshi`

**Stable tag:** `v1.0.0` → commit `6164b2e79ad16a3b3b72f3313f5d00d6cdd095c0`

**`main` at audit:** `a2bb296beefe233e61f75f1935c94e6bbd13624c`

**Dedicated remediation branch:** `release/emergency-pipeline-remediation` (created from `origin/main`)

**Candidate version on this branch:** `1.0.1` (not tagged, not released)

This audit was performed before editing the dedicated remediation branch. No
production PHP or database file was read for modification. No tag or release was
changed.

## 1. Live repository and GitHub state

| Item | Observed state | Evidence |
| --- | --- | --- |
| `main` | `a2bb296beefe233e61f75f1935c94e6bbd13624c` | `git rev-parse HEAD`, GitHub API |
| `v1.0.0` tag | Annotated tag object `6ab7162069c90a63c65bb06421e1a2f8dfa2a569` → `6164b2e…` | `git ls-remote`, API |
| GitHub Releases | **0** | Releases API |
| Existing CI on main | Run `50622128581`: success | GitHub API |
| Authenticated collaborator | `gytech2026` | Git Credential Manager |
| Repository permissions of audited credential | `admin=false`, `maintain=false`, `push=true`, `triage=true`, `pull=true` | GitHub API |
| Actions secrets | **2 names only**: `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (both created 2026-12-20T12:18Z) | Actions secrets API returns names/timestamps only, never values |
| Repository Actions variables | **0** | Actions variables API |
| Repository environments | **0** | Environments API |
| Open pull requests | Six Dependabot PRs #1–#6, not merged; not part of this remediation | Pulls API |
| Shared primary worktree | Currently/externally switched to `release/authenticode-pipeline-remediation` with uncommitted changes, left untouched by this remediation | `git reflog`, `git status` |

The main worktree was audited while still on `main`; at `2026-12-20 20:24:27
+08:00` it was switched externally to a different uncommitted branch. This
remediation did not modify or discard that worktree. An in-progress Authenticode
candidate found there was copied into the dedicated emergency worktree for
independent review and correction; it is not assumed correct or complete.

## 2. Remaining blockers found

| ID | Blocker | Evidence / exact paths | Resolution owner | Blocks 21 Dec release? |
| --- | --- | --- | --- | --- |
| B-01 | **No Windows Authenticode signing credential is available** | Actions secret listing has no `AUTHENTICODE_PFX_BASE64` or `AUTHENTICODE_PFX_PASSWORD`; repository variables listing `total_count=0` (so no `AUTHENTICODE_EXPECTED_PUBLISHER` / `AUTHENTICODE_TIMESTAMP_URL`); all `AUTHENTICODE_*` process env vars absent locally; no certificate with Code Signing EKU in `Cert:\CurrentUser\My` or `Cert:\LocalMachine\My`; the local signing store has only an updater Minisign key | **Repository owner/admin + certificate custodian** | **YES** |
| B-02 | **Main's release workflow has no Authenticode gate** | `.github/workflows/release.yml` at `main`/`v1.0.0` runs Tauri build/updater signing and publishes without `signtool`, certificate validation or Authenticode verification. Existing local `v1.0.0` candidate is `NotSigned` for installer and portable exe | This remediation (implement), owner to provision credential | **YES** |
| B-03 | **No protected release environment / explicit publication authorization** | Environments API: `total_count=0`; variables API: `total_count=0`. No `RELEASE_AUTHORIZATION` variable exists. A tag build must not self-publish merely because it succeeded | **Repository owner/admin** | **YES** |
| B-04 | **Remote updater secret pairing is not yet proven by a workflow run** | Secret names now exist, but their values cannot be read/validated through the API. Local encrypted key + password do verify against the embedded public key (fresh probe, see §3). Existing Release run `50618958789` failed before secrets were added; run `Gate 2b` on a candidate tag/approved run after the fix | Candidate workflow verifies; **owner/authorized release run** must execute it | **YES (external verification)** |
| B-05 | **New release candidate is untagged and uncommitted** | `v1.0.0` must remain immutable at `6164b2e`; branch `release/emergency-pipeline-remediation` starts at `a2bb296`; candidate version `1.0.1` exists only in the working branch. Workflow triggers only on `v*` tag pushes. No new tag may be created by this task | This remediation commits/pushes PR; **owner must review/merge and later authorize/create the new tag outside this task** | **YES (owner tag/approval)** |
| B-06 | **In-progress candidate has a release-blocking ignore defect** | `.gitignore` line `release/` also ignores `scripts/release/`; `git status --ignored` shows `!! scripts/release/`. Without fixing, the new signing/testing scripts would not be committed and pipeline would fail on a clean checkout | This remediation | **YES until fixed** |
| B-07 | **In-progress candidate tests currently fail one verifier test** | `scripts/release/tests/release.test.mjs` uses `WindowsPowerShell\v1.0\powershell.exe` as a trusted signed sample. That file is catalog-signed; `signtool verify /pa /all` reports “No signature found”. Local run: 5 passed, 1 failed. Also need to add explicit missing-asset test coverage and validate new helper scripts on a clean checkout | This remediation | **YES until fixed and green** |
| B-08 | **Required scripts/reports/documentation not yet complete** | `scripts/release/` exists only as ignored local work-in-progress; required reports under `reports/release-remediation/` are absent; `package.json` lacks required `validate` and `check:secrets` command names; README/installation/security/privacy/third-party notices were not updated in the imported candidate | This remediation | **YES until completed** |
| B-09 | **No signed installer exists for Windows installation QA** | No `AUTHENTICODE_*` secrets/vars, no signed build; prior local v1.0.0 artifacts are `NotSigned`; earlier unsigned installer attempt hit SmartScreen and was not bypassed. Per instructions, fresh install, launch, upgrade, user-data preservation, uninstall and reinstall must be recorded **NOT PERFORMED** until a trusted signed candidate exists | **Owner/QA after signing credential is provisioned** | **YES** |
| B-10 | **GitHub Release publication is explicitly not authorized** | Releases API count 0; this remediation has no authorization to publish and no protected environment/authorization variable. Task requires no Release publication | **Repository owner/admin** after QA and merge | **YES** |

## 3. What is already healthy / verified

1. **`v1.0.0` history is intact:** tag object and peeled commit match the stated
   baseline; no local or remote history rewrite has occurred.
2. **Updater secrets now exist by name:** `TAURI_SIGNING_PRIVATE_KEY` and
   `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` were added to the repository on
   2026-12-20T12:18Z. Values were never requested, displayed or logged.
3. **Local Minisign correspondence was reverified:** a fresh random probe signed
   with the protected local private key verified using the public key committed in
   `src-tauri/tauri.conf.json` and the independent Rust
   `verify-updater-signature` example. Local `.pub` equals the embedded key. The
   public key identifier is `7F25DE8E65D97E32`. This proves the local key/pair, not
   the remote secret values; the candidate workflow adds a remote probe gate.
4. **Working-tree baseline is strong:** main CI (`50622128581`) is green for
   frontend, Rust, security and unsigned Windows build verification. The previous
   audit recorded baseline checks passing; release secrets are the only previously
   reported owner secret action now visibly completed.
5. **No GitHub Release exists** and the new task forbids publishing one. The only
   actions required are branch/commit/PR and fail-closed pipeline preparation.

## 4. Gaps in the in-progress candidate to address during Phase B–F

The candidate imported into the dedicated worktree (uncommitted) adds
`scripts/release/AuthenticodeTools.ps1`, signing/verification/provisioning-gate
scripts, updater secret checks, workflow contract tests, negative fixtures, a
version consistency update to 1.0.1, and a release workflow with environment
approval and `RELEASE_AUTHORIZATION`. However, it is not yet acceptable:

- `.gitignore` hides the entire helper directory (B-06).
- The positive Authenticode test uses a catalog-signed system file and fails
  `signtool verify`; replace with a genuinely embedded-signed Microsoft sample
  (for example `signtool.exe` itself, located from the Windows SDK) and ensure the
  test fails closed if no suitable sample exists (B-07).
- Additional explicit negative tests for missing release assets and release
  metadata mismatch need to be confirmed/added.
- `npm run validate` and `npm run check:secrets` command names required by the
  task are absent; add them without removing existing CI commands.
- Required owner-action and technical reports, documentation updates, and exact
  candidate/release status must be written.
- The release workflow, all signing helpers and tests need a clean-checkout run;
  the workflow must remain fail-closed and must not use `continue-on-error`, `||
  true`, or any unsigned fallback.

## 5. Explicit non-claims

- The v1.0.0 tag and existing release history are not modified.
- No trusted Authenticode signature exists yet; no certificate is fabricated,
  self-signed certificate accepted as trusted, or SmartScreen bypass attempted.
- No Windows installation, upgrade, uninstall or reinstall test is claimed from
  the unsigned v1.0.0 candidate.
- No GitHub Release was created or authorized.
- No production PHP or database content was accessed or modified.
