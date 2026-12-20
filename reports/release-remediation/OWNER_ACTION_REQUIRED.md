# Owner / Admin Action Required — e-Munshi Desktop v1.0.1 Remediation

**Deadline:** 21 December 2026

**Current readiness:** **BLOCKED**

**Current stable tag:** `v1.0.0` (must remain untouched)

**Candidate:** `1.0.1` on `release/emergency-pipeline-remediation` — **not tagged, not released**

The audited credential (`gytech2026`) has `push=true` but **`admin=false`**
and cannot add Actions secrets, repository variables, environments or protection
rules. Do not attempt to bypass those permissions. Complete the actions below in
order; each is written so completion can be verified without printing secrets.

## Required before 21 December publication

| # | Exact setting / action | Permission required | Why it is needed | How to verify completion | Blocks release? |
| --- | --- | --- | --- | --- | --- |
| 1 | Provision a **legitimate CA-issued Windows Code Signing certificate** as a PFX with exactly one Code Signing certificate (EKU `1.3.6.1.5.5.7.3.3`), private key and trusted chain. Keep the PFX and password in an approved secret vault. | Owner/certificate custodian | The pipeline rejects unsigned and self-signed artifacts. No eligible certificate exists in the repository, local cert stores, Actions secrets or Actions variables. | `Get-AuthenticodeSignature` on the eventual installer reports `Valid` with a trusted chain and timestamp; Gate 3 (`validate-authenticode-credential.ps1`) passes and prints only public certificate metadata. | **YES** |
| 2 | Add repository **Actions secret** `AUTHENTICODE_PFX_BASE64` = base64 of that PFX. | Repository owner/admin | Gate 3 and `sign-authenticode.ps1` require the PFX to sign the binary and final installer. | Actions **Settings → Secrets and variables → Actions** lists the secret by name; Gate 3 passes using the real credential. API currently returns only the two `TAURI_SIGNING_*` secret names. | **YES** |
| 3 | Add repository **Actions secret** `AUTHENTICODE_PFX_PASSWORD` = password for that PFX. | Repository owner/admin | Decrypts the PFX only on the ephemeral Windows runner. | Secret is listed by name (never value); Gate 3 opens the PFX and passes. | **YES** |
| 4 | Add repository **Actions variable** `AUTHENTICODE_EXPECTED_PUBLISHER` = legal publisher subject text from the certificate (for example the certificate's `O=`/`CN=` organization name). | Repository owner/admin | `verify-authenticode.ps1` and stage/publish checks require the signer subject to match this exact publisher identity. | Variable API shows the value; Gate 3 and both Authenticode verification steps pass. | **YES** |
| 5 | Add repository **Actions variable** `AUTHENTICODE_TIMESTAMP_URL` = approved absolute RFC 3161 timestamp URL (for example `http://timestamp.digicert.com`). | Repository owner/admin | Required for a trusted timestamp over the Authenticode signature; if omitted the script falls back to DigiCert, which may or may not be your approved TSA. | Variable shows the URL; Gate 3 prints only the URL; signing and `signtool verify` pass. | **YES** (set the approved TSA; default exists but must be accepted by policy) |
| 6 | Create repository **environment** named exactly `release`; add at least one required reviewer (owner/admin; prevent self-review where available); restrict deployment branches/tags to the approved release tag pattern. | Repository owner/admin | The publish job must wait for human release approval and must not auto-publish merely because build succeeded. Environments API currently reports 0 environments. | GitHub **Settings → Environments → release** shows required reviewers/branch-tag restrictions; a tag run pauses at the publish job until approval. | **YES** |
| 7 | Leave repository **Actions variable** `RELEASE_AUTHORIZATION` unset or not equal to the new tag until the signed candidate has passed QA and publication is explicitly approved. Then set it to exactly the approved tag (for example `v1.0.1`). | Repository owner/admin | Gate 13 rejects publication unless this value matches the exact tag. Setting it early or loosely risks accidental publication; a tag run alone must not publish. | Variable API shows exact value; publish job Gate 13 passes only when equal; remove/reset after the release window. | **YES** |
| 8 | Review and merge the dedicated remediation PR into `main` through the required PR workflow. Do not merge the six Dependabot PRs as part of this release. | Owner/authorised reviewer | The signed pipeline, tests, scripts and reports are not on `main` until reviewed and merged. The PR itself does not publish anything. | PR is merged; `main` contains the remediation commit; branch CI is green. | **YES** |
| 9 | After merge and all prerequisites, create a **new** SemVer tag (for example `v1.0.1`) on the approved `main` commit and push that tag. **Never move, delete or recreate `v1.0.0`.** | Owner/authorised release manager (tag push rights) | The workflow only triggers on `v*` tags; existing `v1.0.0` is immutable and still points to `6164b2e…`. This task was forbidden from creating the tag. | Remote refs show new tag target on merged `main`; `v1.0.0` still points to its original commit/tag object. | **YES** |
| 10 | Watch the tag workflow. If it pauses at environment `release`, review the verified candidate artifact/checksums and approve deployment only when satisfied. If any gate fails, stop and correct credentials/source; never bypass. | Environment required reviewer / owner | Human publication approval is a mandatory gate. | Actions run shows build success, publish job waiting, then approval; GitHub Release assets match verified checksums/signatures. | **YES** |
| 11 | Complete physical signed-installer QA: fresh install, launch, smoke test, upgrade from installed v1.0.0 baseline, user-data preservation, uninstall, reinstall and updater verification on Windows 11 x64 (and Windows 10 x64 where supported). | Owner/QA tester on a physical Windows machine with the signed artifact | The required QA cannot be truthfully performed without a trusted signed candidate; current report records all eight as **NOT PERFORMED**. | Completed [WINDOWS_QA_REPORT.md](WINDOWS_QA_REPORT.md) with actual dates, artifact SHA-256, signer publisher, Windows version and pass/fail evidence; no SmartScreen bypass. | **YES** |
| 12 | After QA and publication, download every GitHub Release asset from the Release page and verify `SHA256SUMS.txt`, Authenticode chain/publisher/timestamp, Minisign updater signature and `latest.json` fields. Attach evidence to the release governance record. | Owner/QA | Release must be verified from the published bytes, not only CI logs. | Independent verification record matches Release asset hashes and signatures. | **YES** (pre-publication QA / publication verification) |

## Already completed (no owner action unless verification fails)

| Item | Current state | Verification |
| --- | --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY` secret | **Present by name** (created 2026-12-20T12:18Z) | Secret listing + Gate 2a/Gate 2b once a workflow run uses it |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` secret | **Present by name** (created 2026-12-20T12:18Z) | Secret listing + Gate 2a/Gate 2b |
| Local Minisign key ↔ embedded public key | **Verified locally** with a fresh random probe; public key identifier `7F25DE8E65D97E32` | Independent Rust verifier `verify-updater-signature` returned success |
| Default `v1.0.0` tag/history | Preserved | Tag object `6ab716…` → commit `6164b2e…` |

The remote Minisign secret **values** cannot be read through the GitHub API. The
candidate workflow’s Gate 2b (`verify-updater-secret-pairing.ps1`) cryptographically
proves the remote key/password pair against the committed public key on the next
authorised tag run. If Gate 2b fails, the owner must replace both Minisign secrets
with the matching protected local key and password; do not regenerate a key
automatically.

## Exact completion check sequence

1. Secrets/variables listing (names/values as appropriate) and `release` environment
   protection confirmed.
2. Remediation PR merged; CI green.
3. New `v1.0.1` tag pushed by owner; tag workflow validates, signs and verifies.
4. Build job passes; publish job waits for environment approval.
5. `RELEASE_AUTHORIZATION=v1.0.1` set only after approval; publish job completes.
6. Eight physical signed-installer QA results recorded; Release assets independently
   reverified from the downloaded files.

If any item above cannot be completed by 21 December 2026, the release remains
**BLOCKED**. Do not publish a partial/unsigned release or bypass SmartScreen or the
signing/approval gates.
