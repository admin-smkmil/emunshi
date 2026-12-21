# Release Process — e-Munshi Desktop

This runbook is for the repository owner and authorised release managers of
`https://github.com/admin-smkmil/emunshi`. It covers the published v1.0.1
multi-format release and the separate signed-updater and Store paths.

## 1. Current state and invariants

- **Latest published GitHub Release:** **v1.0.1** (21 December 2026),
  <https://github.com/admin-smkmil/emunshi/releases/tag/v1.0.1>, targeting merged
  `main` `171671d…`.
- **Published Releases begin at v1.0.1.** The historical `v1.0.0` tag at
  `6164b2e…` is immutable and has **no GitHub Release**; v1.0.0 and older are not
  published releases.
- **v1.0.1 provenance:** merged-main CI run `50711169238`, artifact
  `windows-release-candidate` ID `17401180042`; downloaded and revalidated before
  publication. v1.0.1 direct packages are unsigned; see
  [RELEASE_STATUS.md](RELEASE_STATUS.md).
- Never force-push, never delete/recreate/move an existing tag, never publish an
  misleading signature claim, and never bypass SmartScreen or disable Windows protections.
- The production PHP application and database are outside desktop release scope.

## 2. Required repository configuration (owner/admin)

### 2.1 Actions secrets (values never displayed or committed)

| Secret | Purpose | Required |
| --- | --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY` | Encrypted Minisign updater private key matching the public key in `src-tauri/tauri.conf.json` | Yes |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Password decrypting that updater key | Yes |
| `AUTHENTICODE_PFX_BASE64` | Base64 of a CA-issued Code Signing PFX containing one signing certificate and its private key | Yes |
| `AUTHENTICODE_PFX_PASSWORD` | Password for that PFX | Yes |

The two Minisign secret names were added on 2026-12-20; their cryptographic pairing
is verified by the release workflow before build. The two Authenticode secrets are
**not currently configured**.

### 2.2 Repository variables

| Variable | Purpose | Required |
| --- | --- | --- |
| `AUTHENTICODE_EXPECTED_PUBLISHER` | Substring of the legal publisher subject that must appear in the trusted Code Signing certificate | Yes |
| `AUTHENTICODE_TIMESTAMP_URL` | Absolute HTTP(S) RFC 3161 timestamp URL; defaults to `http://timestamp.digicert.com` if omitted | Optional |
| `RELEASE_AUTHORIZATION` | Must equal the exact release tag (for example `v1.0.1`) before publication; set only when that release is explicitly approved | Yes at publish |

The repository currently has no Actions variables.

### 2.3 Environment protection

- Create a repository environment named **`release`**.
- Add at least one **required reviewer** (owner/admin) and prevent self-review if
  the account plan supports it.
- Restrict deployment branches/tags to the intended release tags (for example
  `v*`).
- Do **not** add these reviewers to the build job; only the `publish` job uses the
  environment.

The repository currently has no environments. Until the owner configures required
reviewers, the `RELEASE_AUTHORIZATION` variable is the remaining explicit
publication gate; both should be configured before the next tag.

### 2.4 Microsoft Store MSIX channel (separate from GitHub direct releases)

The Store channel does not use Authenticode PFX or Minisign secrets. The
authoritative owner-provided Partner Center identity is committed in
`packaging/msix/store-identity.json` and checked against expected values by the
MSIX scripts; config/environment overrides must match exactly. Store Product ID
`9N2LWF9TK7SW` is read from that file only in Store submission/listing context
and is not written into the MSIX manifest. For manual updates after the owner
completes any required first Store publication/listing in Partner Center,
configure:

- Actions secrets `MSSTORE_TENANT_ID`, `MSSTORE_SELLER_ID`, `MSSTORE_CLIENT_ID`,
  `MSSTORE_CLIENT_SECRET` (Entra ID application linked to Partner Center);
- protected environment `microsoft-store` with required reviewer(s) and approved
  branch/tag restrictions.

`.github/workflows/store-package.yml` builds and validates the unsigned x64 MSIX
with MakeAppx/MakePri and uploads only the verified `store-msix` artifact. It never
uses GitHub write permission or submits to Store. Microsoft Store re-signs the
package after certification; do not upload a developer-signed MSIX.

`.github/workflows/store-submission.yml` is manual `workflow_dispatch` only,
requires typed `SUBMIT <version>` confirmation and the protected environment,
requires a successful package run at the exact current commit, revalidates the
downloaded artifact, uploads a draft with `--noCommit`, commits the submission and
polls status. First publication and all legal agreements/listing/privacy fields
remain owner actions in Partner Center. A tag push never submits to Store.

Detailed instructions: [MICROSOFT_STORE.md](MICROSOFT_STORE.md),
[RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) and
[reports/dual-channel/OWNER_ACTION_REQUIRED.md](../reports/dual-channel/OWNER_ACTION_REQUIRED.md).

### 2.5 Multi-format unsigned Windows release (EXE + MSI + portable ZIP + preserved Store MSIX)

`.github/workflows/windows-release.yml` is manual `workflow_dispatch` only. With
`publish_release=false` (default) it builds and validates:
`e-Munshi-Desktop-Setup-v1.0.1.exe`, `e-Munshi-Desktop-Portable-v1.0.1.zip`,
`e-Munshi-Desktop-x64-v1.0.1.msi`, `e-Munshi-Desktop-Store-v1.0.1.msix`,
`SHA256SUMS.txt`, `release-manifest.json` and `RELEASE_NOTES.md`. It downloads the
pinned verified Store artifact from run `50654856329` rather than rebuilding it.
These direct packages are **unsigned** and the workflow does not publish
`latest.json`/Minisign `.sig`; the separate tag-triggered signed `release.yml`
remains the Authenticode + Minisign updater gate.

**Published:** **v1.0.1** is the first and currently only GitHub Release; it was
published on 21 December 2026 from the verified merged-main CI artifact after the
account holder's instruction. The release is non-draft, non-prerelease and latest,
with 7 assets. The historical `v1.0.0` tag has no Release. See
[RELEASE_STATUS.md](RELEASE_STATUS.md).

With `publish_release=true`, an existing matching `release_tag` and approval of
the protected `release` environment, the workflow publish job downloads the
validated artifact, re-verifies it and uploads only verified assets with
`gh release create --verify-tag --latest`. It refuses to overwrite an existing
release. For future workflow-driven publication, owner/admin must configure and
protect the `release` environment first. See
[WINDOWS_RELEASE.md](WINDOWS_RELEASE.md) for exact asset names, validation,
signing disclosure and release governance.

## 3. Certificate and secret handling rules

- Only a legitimate CA-issued Code Signing certificate may sign Windows
  deliverables. Self-signed certificates are rejected by chain verification;
  self-signed test certificates may exist only in temporary test fixtures.
- A PFX must contain exactly one Code Signing certificate with a private key and
  the Code Signing EKU, must be currently valid, and must chain to a trusted root.
- The existing protected local updater key/password must not be replaced
  automatically. If unavailable, stop and ask the owner for the exact secret.
- Import PFX bytes using an ephemeral key set. The signing script writes the PFX to
  an ACL-restricted temporary directory on the runner and removes it in `finally`.
- Secret values and passwords are never printed, committed or passed to a new
  workflow action input. The password is passed to `signtool` only as a process
  argument on the ephemeral runner and must not be logged.
- Use a trusted RFC 3161 timestamp URL and SHA-256 for both file digest and
  timestamp digest.

## 4. Prepare and merge a release change

1. Work on a dedicated branch (for the emergency remediation:
   `release/emergency-pipeline-remediation`).
2. Keep version values consistent across `package.json`, `package-lock.json`,
   `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`,
   `CHANGELOG.md`, `src/App.tsx` fallback `appVersion`, and the release-notes
   placeholders. `npm run version:check` enforces these.
3. Run the local gates:
   ```powershell
   npm ci
   npm run validate
   npm run check:secrets
   npm run test:ui
   npm audit --audit-level=high
   cargo fmt --manifest-path src-tauri/Cargo.toml --check
   cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
   cargo test --manifest-path src-tauri/Cargo.toml
   cargo audit --file src-tauri/Cargo.lock
   ```
4. Have the PR reviewed, including `.github/workflows/release.yml`,
   `scripts/release/**`, `scripts/stage-release.ps1`, release tests and the
   remediation reports. Wait for all PR CI jobs to pass.
5. Merge through a pull request only. The repository rules require pull requests,
   linear history and no force pushes. Record the merge commit SHA.

## 5. Owner-only tag and release execution

After merge to `main` and only when the signing credential, variables,
environment approval and QA plan are in place:

1. Configure the Authenticode secrets, variables and protected `release`
   environment.
2. Ensure `RELEASE_AUTHORIZATION` is absent or does **not** equal the new tag yet
   (publish must remain closed).
3. Create and push a **new** tag on the approved `main` commit, for example:
   ```powershell
   git tag -a v1.0.1 -m "e-Munshi Desktop v1.0.1"
   git push origin v1.0.1
   ```
   Never move, delete or recreate `v1.0.0`.
4. The tag triggers `.github/workflows/release.yml`:
   - `validate`: tag on `main`, SemVer consistency.
   - `build`: secret/credential gates, quality/audit/signature tests, updater
     pairing probe, application build, Authenticode binary signing, NSIS bundle
     without binary patching, binary signature survival check, Authenticode
     installer signing, Minisign signature over the final installer, staging,
     checksums/metadata generation and independent verification. Only verified
     files are uploaded as the short-lived `release-assets` artifact.
   - `publish`: gated by the protected `release` environment and
     `RELEASE_AUTHORIZATION` equal to the exact tag; it re-verifies downloaded
     Authenticode signatures, Minisign signature, updater metadata and checksums
     before `gh release create`.
5. A red build or signature step stops the run. Do not bypass, re-tag, or upload
   unsigned artifacts. Read the failing gate and correct the credential or source
   issue.

## 6. Signing order (do not reverse)

1. Build the application binary.
2. Authenticode-sign the binary (SHA-256, RFC 3161 timestamp).
3. Verify it (`Get-AuthenticodeSignature` Valid, timestamp present, publisher
   match, trusted chain, `signtool verify /pa /all`).
4. Bundle NSIS with binary patching disabled so the embedded binary stays signed.
5. Re-verify the binary signature inside the release output.
6. Authenticode-sign the final NSIS installer and verify it.
7. Apply the Minisign updater signature to the **final installer bytes**.
8. Stage assets; generate `latest.json` and `SHA256SUMS.txt`; independently verify
   Minisign, Authenticode, metadata, versions and checksums.

Why: Authenticode modifies PE bytes. Minisign signs whole-file bytes. Signing
Minisign first and then Authenticode would invalidate the updater signature.

## 7. Post-publication verification and QA

1. Download all six assets from the GitHub Release page into a clean folder.
2. Recompute SHA-256 and compare with `SHA256SUMS.txt` and `RELEASE_NOTES.md`.
3. Verify Authenticode status, timestamp, publisher subject and certificate chain
   on the installer and on `e-Munshi-Desktop.exe` inside the portable ZIP.
4. Verify the Minisign updater signature independently against the committed
   public key; verify `latest.json` version, tag URL, installer asset name and
   signature field.
5. Complete the physical Windows QA in
   [WINDOWS_QA_REPORT.md](../reports/release-remediation/WINDOWS_QA_REPORT.md):
   fresh install, launch, smoke test, upgrade from v1.0.0, user-data preservation,
   uninstall, reinstall and updater verification. Record actual evidence; do not
   substitute simulated/mocked tests for physical installation.
6. Publish the evidence and any remaining limitations. Never mark READY from green
   CI alone.

## 8. Upgrade, rollback and withdrawal

- **Upgrade:** publish a higher SemVer version through the same pipeline. Existing
  users keep settings and WebView2 session state unless explicitly cleared.
- **Failed pre-publication build:** fix or withdraw the candidate before any tag is
  published; do not modify a published release's assets.
- **Bad published release:** withdraw it from Latest, publish a fixed higher
  version and document the issue. Do not force-push or rewrite tags.
- **Compromised signing credential:** revoke/rotate through the approved secret
  manager, investigate, and publish a fixed version. Rotating the Minisign key
  requires a migration plan because existing clients trust the embedded public key.
- **Unauthorised publication suspicion:** disable Actions or remove environment
  approval access, revoke credentials, preserve logs and notify the owner.

## 9. References

- [INITIAL_AUDIT.md](../reports/release-remediation/INITIAL_AUDIT.md)
- [AUTHENTICODE_SIGNING_REPORT.md](../reports/release-remediation/AUTHENTICODE_SIGNING_REPORT.md)
- [MINISIGN_SIGNING_REPORT.md](../reports/release-remediation/MINISIGN_SIGNING_REPORT.md)
- [RELEASE_WORKFLOW_REMEDIATION.md](../reports/release-remediation/RELEASE_WORKFLOW_REMEDIATION.md)
- [WINDOWS_QA_REPORT.md](../reports/release-remediation/WINDOWS_QA_REPORT.md)
- [OWNER_ACTION_REQUIRED.md](../reports/release-remediation/OWNER_ACTION_REQUIRED.md)
- [FINAL_RELEASE_READINESS_REPORT.md](../reports/release-remediation/FINAL_RELEASE_READINESS_REPORT.md)
