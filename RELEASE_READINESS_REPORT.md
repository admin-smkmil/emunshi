# Release Readiness Report — e-Munshi Desktop v1.0.0

**Final status: BLOCKED**

Audit time: 2026-12-20 19:52:59 +08:00 (`2026-12-20T11:52:59Z`)  
Repository: <https://github.com/admin-smkmil/emunshi>  
Audited `main`: `3efc66844e5df132e3db41e11edc6570391d4296`  
Audited `v1.0.0` tag: annotated tag object `6ab7162069c90a63c65bb06421e1a2f8dfa2a569`, peeling to
commit `6164b2e79ad16a3b3b72f3313f5d00d6cdd095c0`  
Auditor: automated release-readiness audit using the repository, its local build
outputs and authenticated read-only GitHub API queries

This report supersedes the earlier “release gate pending” note for readiness
purposes. It does not change the tag, workflow, signing gate, source code, production
PHP or database.

## 1. Executive summary

The source repository and CI gates are healthy, and the locally generated signing
material and local release candidate are internally consistent. However, the
release is **not ready** and the GitHub Release must remain unpublished:

1. **Repository-admin permission is unavailable.** The authenticated collaborator
   (`gytech2026`) has `push`, `triage` and `pull`, but **`admin=false`**. Adding
   Actions secrets requires owner/admin access.
2. **The required Actions signing secrets are missing.** The Actions secrets endpoint
   reports `total_count=0`; independently, the tag-triggered Release run
   [50618958789](https://github.com/admin-smkmil/emunshi/actions/runs/50618958789)
   failed at **“Require updater signing secrets”**, before tests or build started.
   The publish job was skipped.
3. **No GitHub Release exists.** The Releases API reports zero releases, and the
   release run produced zero artifacts. The updater endpoint
   `releases/latest/download/latest.json` therefore currently has nothing to serve.
4. **No CA-issued Authenticode signature is present.** Both the local NSIS installer
   and the portable executable report `NotSigned`. The tagged Release workflow has
   no Authenticode signing step. Per the assignment rules, installation, launch,
   upgrade and uninstall validation was **not** performed in this readiness audit and
   remains blocked until the installer is appropriately signed and verified.
5. The **Minisign updater key pair does match**: a probe signed by the locally held
   private key verified successfully against the public key committed in
   `src-tauri/tauri.conf.json`. The local installer’s updater signature and release
   manifest also verify. This does not substitute for GitHub Secrets or Authenticode.

**Required outcome: owner/admin action. Do not publish the Release until all gates
below are satisfied.**

## 2. Release workflow prerequisite audit

Audited workflow: [`.github/workflows/release.yml`](.github/workflows/release.yml) at
`main`/`v1.0.0` target (release-critical files are identical between the two refs).

| ID | Prerequisite | Evidence | Status |
| --- | --- | --- | --- |
| R-01 | `v1.0.0` tag exists and points to intended commit | Local and remote tag dereference to `6164b2e79ad16a3b3b72f3313f5d00d6cdd095c0`; object type `tag` | **PASS** |
| R-02 | Tag commit is on `main` | Release run validation job succeeded at `Require the tag to be on main` | **PASS** |
| R-03 | Version is SemVer-consistent across manifests and changelog | `node scripts/verify-version.mjs`: `1.0.0` consistent across 7 sources | **PASS** |
| R-04 | Main CI is green | [Run 50619618931](https://github.com/admin-smkmil/emunshi/actions/runs/50619618931) on `3efc668`: all four jobs successful | **PASS** |
| R-05 | Actions runners and tagged workflow are executable | Release run started; validation job completed successfully | **PASS** |
| R-06 | Repository-admin access to configure Actions secrets | Authenticated identity `gytech2026`; repository permissions: `admin=false`, `maintain=false`, `push=true`, `triage=true`, `pull=true` | **BLOCKED — owner/admin required** |
| R-07 | `TAURI_SIGNING_PRIVATE_KEY` repository Actions secret | Secrets API returns `total_count=0`; Release run step `Require updater signing secrets` failed | **MISSING** |
| R-08 | `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` repository Actions secret | Secrets API returns `total_count=0`; both required secret names are absent | **MISSING** |
| R-09 | Signing key corresponds to committed Minisign public key | Local private-key probe verified against embedded public key; local `.pub` equals embedded key; local installer `.sig` verified | **PASS (local material)** |
| R-10 | Signed build, staging and independent signature verification execute in GitHub Actions | All steps after secret gate were skipped in run 50618958789; no signed GitHub-built assets exist | **NOT RUN — blocked by R-07** |
| R-11 | Release workflow artifact produced | GitHub API reports `0` artifacts for run 50618958789 | **NOT PRODUCED** |
| R-12 | Publish job creates the GitHub Release and attaches checksum-verified assets | Publish job conclusion is `skipped`; Releases API reports `0` releases | **NOT RUN — blocked** |
| R-13 | CA-issued Authenticode signature on installer/executable | `Get-AuthenticodeSignature`: `NotSigned` for installer and portable exe; workflow has no `signtool`/Authenticode/certificate step | **MISSING** |
| R-14 | Installation, launch, upgrade and uninstall validation on an appropriately signed installer | Not performed in this readiness audit; no signed installer exists; prior SmartScreen-blocked attempt was not bypassed | **BLOCKED — not verified** |
| R-15 | Updater manifest endpoint resolves to a published asset | `latest.json` is valid locally but points to a GitHub Release download URL that does not exist because no Release is published | **NOT AVAILABLE REMOTELY** |

Additional observations:

- Repository rules on `main` include `deletion`, `non_fast_forward`,
  `required_linear_history`, `pull_request` and `copilot_code_review`. The
  collaborator’s push permission is therefore not sufficient to update `main`
  directly; PR #7 was required for the prior docs update.
- The legacy branch-protection endpoint returned HTTP 404; protection is implemented
  through the five repository rules listed above.
- Six Dependabot PRs remained open and unmerged at audit time. They are not release
  prerequisites and were not modified or merged.

## 3. Signing verification results

### 3.1 Minisign updater key correspondence — PASS

- Committed updater public key: `plugins.updater.pubkey` in
  [`src-tauri/tauri.conf.json`](src-tauri/tauri.conf.json), 152 base64 characters,
  Minisign public-key identifier **`7F25DE8E65D97E32`** (public metadata only).
- The public key stored alongside the local encrypted private key
  (`%USERPROFILE%\.emunshi-desktop\signing\emunshi-updater.key.pub`) is
  byte-for-byte identical to the committed public key. The saved `public-key.txt`
  copy also matches.
- The tag-commit public key equals the `main` HEAD public key.
- **Cryptographic correspondence test:** a unique temporary probe file was signed
  with the local encrypted private key via `npx tauri signer sign`, then verified
  using the repository’s `verify-updater-signature` example with the committed public
  key. Result: **PASS — signature verified against the configured public key.**
- The temporary probe and its signature were removed after the test. Private-key
  contents and key password were never printed, logged in this report, or committed.

### 3.2 Local release candidate signatures and metadata — PASS

- The local installer `e-Munshi-Desktop-1.0.0-windows-x64-setup.exe` verifies against
  the local `.sig` file and the committed public key using
  [`src-tauri/examples/verify-updater-signature.rs`](src-tauri/examples/verify-updater-signature.rs).
  Result: **PASS**.
- `latest.json.platforms["windows-x86_64"].signature` is identical to the installer
  `.sig` content. Result: **MATCH**.
- `latest.json` reports `version: "1.0.0"`, valid `pub_date`
  `2026-12-20T11:02:48Z`, and URL
  `https://github.com/admin-smkmil/emunshi/releases/download/v1.0.0/e-Munshi-Desktop-1.0.0-windows-x64-setup.exe`.
  The URL tag and asset filename match the staged asset. Result: **PASS (manifest
  structure)**; the URL itself is not live because no Release exists.
- The release workflow includes an independent signature-verification step after
  staging. It was skipped only because the prior secret-gate step failed.
- **Important:** Minisign is the **updater** signature. It does not provide Windows
  Authenticode publisher trust and is not a substitute for R-13.

### 3.3 Windows Authenticode signature — FAIL / missing

| Artifact checked | Authenticode status | Signer certificate | CA chain validity |
| --- | --- | --- | --- |
| Local NSIS installer `e-Munshi-Desktop-1.0.0-windows-x64-setup.exe` | **`NotSigned`** | None | Not applicable — no signature |
| `e-Munshi-Desktop.exe` extracted from local portable ZIP | **`NotSigned`** | None | Not applicable — no signature |

- `Get-AuthenticodeSignature` returned `Status=NotSigned`; `SignerSubject` and
  `SignerCertificate` are empty.
- The release workflow contains no Authenticode/code-signing step and no certificate
  secret/configuration.
- The portable binary metadata is otherwise correct: `ProductName=e-Munshi Desktop`,
  `ProductVersion=1.0.0`, `FileVersion=1.0.0`, `CompanyName=SMK Munshi Ibrahim`.
- Therefore there is **no valid CA-issued Authenticode signature to verify** on the
  current artifacts. This is a missing release and installation-validation gate.

## 4. GitHub Actions secrets and permissions

Read-only evidence collected with the existing Git Credential Manager credential:

| Item | Observed value |
| --- | --- |
| Authenticated GitHub login | `gytech2026` |
| OAuth scopes | `gist`, `repo`, `workflow` |
| Repository | `admin-smkmil/emunshi` (public, default branch `main`) |
| Repository permissions | `admin=false`, `maintain=false`, `push=true`, `triage=true`, `pull=true` |
| `GET /repos/admin-smkmil/emunshi/actions/secrets` | HTTP 200, `total_count=0`, no secret names returned |
| Last tag Release run | Failure at `Require updater signing secrets`; no build executed |
| Tags/Releases API | `v1.0.0` tag exists; Releases count `0` |

No secret values were requested, decrypted, displayed, or written. The repository
admin gate cannot be satisfied by the current credential. Attempting to alter
secrets, rerun the release with a fake value, or work around the gate would violate
the task constraints and was not attempted.

## 5. Verified release asset manifest

### 5.1 Remote GitHub Release manifest

**Not available — no GitHub Release exists (Releases API count = 0).** There are no
remote release asset URLs, sizes or hashes to verify. The tag URL
<https://github.com/admin-smkmil/emunshi/releases/tag/v1.0.0> identifies the tag/commit,
not a published Release with downloadable assets.

### 5.2 Local signed candidate manifest (not a GitHub Release)

Location: ignored local `release/` directory. These are the locally built and staged
candidate files, not GitHub Release assets. They must not be represented as published
assets and must not be replaced with unsigned rebuilds.

| Asset | Bytes | SHA-256 | Verification |
| --- | ---: | --- | --- |
| `e-Munshi-Desktop-1.0.0-windows-x64-setup.exe` | 4,479,056 | `d8894c7574e4baa5a268123d7e7523b47838a4c910f1f09c01dd11e5468bac03` | SHA-256 matches `SHA256SUMS.txt`; updater (`Minisign`) signature verified; Authenticode **NotSigned** |
| `e-Munshi-Desktop-1.0.0-windows-x64-setup.exe.sig` | 448 | `67995272b2214488127191c6912b7eb81462d78caa8cd447323a5da94a7283e5` | SHA-256 matches manifest; equals manifest signature |
| `e-Munshi-Desktop-1.0.0-windows-x64-portable.zip` | 3,110,789 | `7b008034abbe718d2db7d48bfcf55728b242d8c5083be2560b4bf8ffd0c2d91e` | SHA-256 matches manifest; contains unsigned portable exe and notices |
| `latest.json` | 956 | `a0f76547876248b7df5c380816c5338625a9d606977b42faad19ab64cc25e6bb` | SHA-256 matches manifest; structure/signature/URL checks pass; remote URL not live |
| `RELEASE_NOTES.md` | 7,559 | `1390d70998fb4ed62284f37a8674bd2fccf54baa355de22dfcdc981991305207` | SHA-256 matches manifest; checksum table matches assets; no unresolved template tokens |
| `SHA256SUMS.txt` | 501 | manifest (not self-hashed) | All five listed file hashes recalculated and matched |

Additional facts:

- Portable ZIP contents: `e-Munshi-Desktop.exe` (6,528,000 bytes,
  SHA-256 `e1e73b7f2c77a939da4e33effc58b582fa897ee503a66b29b1b598c3bb051548`),
  `PORTABLE-README.txt`, `LICENSE.txt`, `NOTICE.txt`, `README.md`,
  `THIRD_PARTY_NOTICES.md`.
- Local release notes reference the correct installer, portable ZIP and manifest
  checksums.
- Because no GitHub Release exists, the only verified manifest is this local
  candidate manifest; remote verification remains pending.

## 6. Workflow run evidence

| Run | Ref/event | Result | Relevant detail |
| --- | --- | --- | --- |
| [CI 50619618931](https://github.com/admin-smkmil/emunshi/actions/runs/50619618931) | `push` `main` `3efc668` | **success** | Frontend, Rust, security and Windows build verification all successful |
| [CI 50617440852](https://github.com/admin-smkmil/emunshi/actions/runs/50617440852) | `push` tagged commit `6164b2e` | **success** | Same four jobs successful |
| [CI 50619107602](https://github.com/admin-smkmil/emunshi/actions/runs/50619107602) | `pull_request` PR #7 | **success** | Docs validation before PR merge |
| [Release 50618958789](https://github.com/admin-smkmil/emunshi/actions/runs/50618958789) | `v1.0.0` tag push | **failure** | `Validate release tag and version`: success. `Test, build and stage signed release`: failure at step `Require updater signing secrets`; remaining steps skipped. `Publish GitHub Release`: skipped. Artifacts: 0. |

The Release workflow was not rerun during this audit, and no fake, empty or borrowed
secret was supplied.

## 7. Installation validation results

| Validation | Status | Reason |
| --- | --- | --- |
| Verify Authenticode signature | **FAILED — NotSigned** | No CA-issued Authenticode certificate/signature on installer or portable exe |
| Installer installation | **NOT PERFORMED — BLOCKED** | No appropriately Authenticode-signed installer exists; requirement prohibits installation validation until signed and verified |
| Launch from installed location | **NOT PERFORMED — BLOCKED** | Depends on installation |
| Upgrade over an installed version | **NOT PERFORMED — BLOCKED** | No signed installed baseline |
| Uninstall | **NOT PERFORMED — BLOCKED** | Depends on installation |

No installation, upgrade, uninstall or SmartScreen action was attempted in this
audit. An earlier readiness cycle observed a portable instance launching and an
unsigned installer attempt hit SmartScreen; the SmartScreen prompt was not bypassed.
That earlier portable observation does not satisfy the signed-installer validation
required here. The pending local prompt from the earlier test is unrelated to this
audit and must not be bypassed.

## 8. Missing prerequisites and exact owner actions

The following actions require the repository owner (`admin-smkmil`) or a collaborator
with repository **admin** rights. They cannot be completed with the current
`gytech2026` credential.

### 8.1 Add the two required Actions secrets

1. Sign in as the repository owner or an authorised repository admin.
2. Open **Repository → Settings → Secrets and variables → Actions → New repository
   secret**.
3. Add exactly these repository secret names:
   - `TAURI_SIGNING_PRIVATE_KEY` — the encrypted Minisign private-key contents that
     correspond to the committed public key, held in the protected local signing
     store described in [docs/TEST_REPORT.md](docs/TEST_REPORT.md) §6.3. Do not paste
     the key into an issue, PR, chat, report or commit.
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — the matching key password from the same
     protected store.
4. Confirm both secrets exist by name only. **Do not regenerate the key or change the
   committed public key unless an approved key-rotation plan is in place.** The local
   private key already verified against the embedded public key; a different key
   would fail the workflow’s independent signature-verification step and would not be
   trusted by installed clients.
5. Do not use a non-matching test key, placeholder value, unsigned artifact, or
   temporary bypass. The workflow correctly requires the real matching key and
   password.

### 8.2 Resolve the missing Authenticode signature

The current installer and portable executable have no Authenticode signature, and the
workflow at tag `v1.0.0` has no Authenticode signing step. Because the constraint
prohibits moving/recreating `v1.0.0` without explicit authorization, the owner must
choose one of these reviewed paths:

- **Option A:** Obtain or designate an appropriate CA-issued code-signing certificate
  and authorise a reviewed PR that adds Authenticode signing to the release pipeline
  and the necessary certificate/secrets handling. Because this changes the workflow
  at the tagged commit, the owner must explicitly authorise retagging/recreating
  `v1.0.0` (or choose Option B) before a signed installer can be produced through the
  tag workflow.
- **Option B (recommended if the tag must remain immutable):** Leave `v1.0.0` exactly
  where it is; merge the Authenticode-signing change through a PR and publish the
  signed installer under a new SemVer tag/version (for example `v1.0.1`) using the
  same release process.
- A decision to release without CA-issued Authenticode signing would conflict with the
  current requirement to validate installation only after appropriate signing and
  requires explicit owner/governance risk acceptance; it cannot be assumed by this
  audit. Do not bypass SmartScreen or disable Windows protections under any option.

### 8.3 Re-run and verify the Release workflow

After 8.1 (and the chosen signing path) are complete:

1. For an unchanged `v1.0.0` tag with secrets only, open
   **Actions → Release → run 50618958789 → Re-run all jobs**.
2. Confirm the build job passes all quality/UI/Rust/live-probe checks, builds and
   Minisign-signs the installer, stages the assets, independently verifies the
   signature, and uploads the `release-assets` artifact.
3. Confirm the publish job verifies `SHA256SUMS.txt` and creates the GitHub Release
   with all six assets attached. Do not publish a partial release or replace signed
   assets with unsigned ones.
4. Verify the Release asset manifest directly from the published Release: download
   every asset, verify SHA-256 values, verify the installer updater signature against
   the committed public key, check `latest.json` URL/tag/version/signature, and
   confirm Authenticode status and certificate chain on the downloaded installer.
5. Only after that, install, launch, test sign-in with an authorised test account,
   upgrade and uninstall the signed package; record actual results and any remaining
   limitations in a follow-up readiness/QA report.
6. Do not update this report to READY until remote assets and installation validation
   are actually verified.

### 8.4 Optional follow-up (not release-blocking)

- Merge or close Dependabot PRs under normal review; none are part of this release.
- Enable secret scanning, Dependabot alerts and strong account MFA if not already in
  place.
- Keep the signing private key/password in the protected store and a documented
  backup; never commit them.

## 9. Constraints observed

- No production PHP, database, route, migration or asset was modified.
- No Git history was rewritten; no force-push occurred.
- The `v1.0.0` tag was not moved, deleted, recreated or re-pushed.
- The signing-secret gate was not bypassed.
- No signed updater package was replaced with an unsigned package.
- No Windows SmartScreen or Windows security protection was bypassed or disabled.
- No GitHub Release was created or published.
- No private key, password or Actions secret value was printed or committed.
- The worktree change for this report is documentation only; it does not alter the
  tagged release commit.

## 10. Readiness decision

| Gate | Result |
| --- | --- |
| Tag/main/version integrity | PASS |
| Main CI and tagged-source CI | PASS |
| Minisign public key ↔ local private key correspondence | PASS |
| Local candidate asset hashes, updater signature and metadata | PASS (local candidate only) |
| Repository-admin access | **BLOCKED** |
| Required GitHub Actions secrets | **MISSING** |
| GitHub-built signed assets | **NOT RUN** |
| GitHub Release published | **NO** |
| CA-issued Authenticode signature | **MISSING (`NotSigned`)** |
| Installation/launch/upgrade/uninstall validation | **NOT COMPLETED — BLOCKED** |

**FINAL STATUS: BLOCKED.**

The owner must complete the actions in section 8 before this can be re-audited for a
controlled GitHub Release. Until then, do not publish the GitHub Release.
