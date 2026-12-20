# Windows Authenticode Signing Report

**Candidate:** e-Munshi Desktop 1.0.1 (not tagged, not released)

**Status:** **BLOCKED** — no CA-issued Authenticode credential is provisioned; no production-signed Windows artifact exists yet

**Report date:** 2026-12-20

## 1. Summary

A fail-closed Authenticode signing and verification process has been implemented in
the remediation branch. It is independent of the Tauri/Minisign updater signing
system and signs the two applicable Windows deliverables:

1. `src-tauri\target\release\emunshi-desktop.exe` (which is also copied into the
   portable ZIP as `e-Munshi-Desktop.exe`);
2. the final NSIS installer
   (`src-tauri\target\release\bundle\nsis\e-Munshi Desktop_1.0.1_x64-setup.exe`).

The process uses a legitimate CA-issued Code Signing PFX supplied only through
GitHub Actions Secrets, SHA-256 file digest, RFC 3161 SHA-256 timestamping,
publisher-subject matching and certificate chain validation. It refuses to sign or
stage an unsigned build.

**No production signing was executed in this remediation because no eligible
certificate exists in the audited environment or GitHub configuration.** The
pipeline is ready to enforce or fail on that credential; the release itself is not
ready.

## 2. Current credential findings

| Check | Evidence | Result |
| --- | --- | --- |
| Actions secret `AUTHENTICODE_PFX_BASE64` | GitHub Actions secrets listing has only `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | **Missing** |
| Actions secret `AUTHENTICODE_PFX_PASSWORD` | Same listing | **Missing** |
| Actions variable `AUTHENTICODE_EXPECTED_PUBLISHER` | Actions variables API `total_count=0` | **Missing** |
| Actions variable `AUTHENTICODE_TIMESTAMP_URL` | Actions variables API `total_count=0` (script has DigiCert default, but approved TSA is not recorded) | **Missing / not configured** |
| Local process env `AUTHENTICODE_*` | Checked for presence only; absent | **Not available** |
| Local certificate stores | No certificate with Code Signing EKU in `Cert:\CurrentUser\My` or `Cert:\LocalMachine\My`; other local certificates are unrelated dev/uuid certificates | **No eligible signing certificate** |
| Existing local v1.0.0 candidate | `Get-AuthenticodeSignature` reported **NotSigned** for installer and portable executable | **Not eligible / legacy candidate** |
| GitHub Releases | 0 Releases; no signed release asset exists | **None** |

The repository credential is `gytech2026` with `admin=false`; it cannot add the
required secrets/variables or configure the protected release environment.

## 3. Implemented Authenticode control plane

| File | Function |
| --- | --- |
| `scripts/release/AuthenticodeTools.ps1` | Shared fail-closed helpers: locate `signtool.exe`, validate Code Signing EKU, current validity and expected publisher subject, build an online certificate chain with revocation checking, decode/import PFX with ephemeral key storage, validate configuration presence and timestamp URL |
| `scripts/release/validate-authenticode-credential.ps1` | Pre-install/pre-build Gate 3: verifies PFX opens, contains exactly one signing certificate with private key and EKU, is valid and chains to a trusted CA, and publisher matches. Prints only public metadata |
| `scripts/release/sign-authenticode.ps1` | Writes PFX bytes to an ACL-restricted temp directory, runs `signtool.exe sign /fd SHA256 /td SHA256 /tr <RFC3161 URL>`, always removes the temp directory in `finally` |
| `scripts/release/verify-authenticode.ps1` | Independent verifier: `Get-AuthenticodeSignature` must be `Valid`, a signer certificate and timestamp countersignature must exist, signer subject/chain/EKU/validity must pass, then `signtool.exe verify /pa /all /v` must succeed |
| `scripts/release/verify-release-artifacts.ps1` | Re-verifies installer Authenticode, embedded portable executable Authenticode, PE versions, Minisign signature, updater metadata and checksums |
| `scripts/release/tests/New-TestCodeSigningPfx.ps1` | **Test-only** helper generating an ephemeral self-signed untrusted certificate to prove rejection; never used for distributable artifacts |
| `scripts/release/tests/release.test.mjs` | Negative/positive tests for credential gate, trusted signed sample, tampering, unsigned files, publisher mismatch, metadata and workflow contract |

### Signing parameters

- Digest: **SHA-256** (`/fd SHA256`).
- Timestamp: **RFC 3161** (`/tr <AUTHENTICODE_TIMESTAMP_URL>`), timestamp digest
  **SHA-256** (`/td SHA256`); HTTP(S) URL required, DigiCert
  `http://timestamp.digicert.com` default if no URL is configured.
- Publisher check: expected publisher text must occur in the trusted signer
  subject.
- Chain check: `X509Chain` uses `RevocationMode=Online`, `NoFlag`, excludes root
  from revocation checking, and requires the chain to build as trusted.
- The PFX is imported with `X509KeyStorageFlags.EphemeralKeySet` for validation;
  signing writes only the PFX bytes to an ephemeral ACL-restricted directory which
  is deleted in `finally`. Passwords/private keys are not printed by scripts.
- Verification uses Windows trust policy plus an explicit chain/EKU/publisher check
  and a second independent `signtool verify /pa /all`.

## 4. Applied signing order

The release workflow implements this order; reversing it would invalidate one of
the signatures:

1. `npx tauri build --no-bundle` → builds the application binary.
2. `sign-authenticode.ps1` → Authenticode-sign the application binary.
3. `verify-authenticode.ps1` → verify the signed binary.
4. `npx tauri build --bundles nsis --no-binary-patching --config '{"bundle":{"createUpdaterArtifacts":false}}'`
   → bundle the installer **without** silently patching the already signed binary.
5. `verify-authenticode.ps1` again on the binary after bundling.
6. `sign-authenticode.ps1` → Authenticode-sign the final NSIS installer.
7. `sign-updater-artifact.ps1` → apply the Minisign updater signature **after** the
   last Authenticode write.
8. `stage-release.ps1` / `verify-release-artifacts.ps1` → verify the final staged
   installer, portable executable inside the ZIP, checksums and updater metadata.
9. Publish job independently re-verifies the downloaded artifact before any
   `gh release create`.

All gates fail closed. `continue-on-error`, `|| true`, unsigned fallbacks and
self-signed trust are absent and statically rejected by
`scripts/release/validate-workflows.mjs`.

## 5. Tests and evidence

| Test / check | Actual result |
| --- | --- |
| `npm run test:release` (PowerShell/Node release-gate tests) | **8 passed, 0 failed** — includes updater secret gate, version/tag drift, metadata/checksum/asset-name inconsistencies, missing/invalid/untrusted Authenticode credential, trusted Microsoft-signed sample accepted, wrong publisher rejected, unsigned sample rejected, tampered signed sample rejected, missing assets and incomplete SHA-256 coverage rejected, nested full-artifact verifier failure propagation, and static workflow contract passed |
| Positive Authenticode sample | Uses the Windows SDK's own embedded-signed, timestamped `signtool.exe` (Microsoft Corporation) located dynamically; `Get-AuthenticodeSignature` and `signtool verify /pa /all` both pass in the test. Catalog-only system binaries were intentionally not used as embedded-signature controls |
| Negative Authenticode samples | Temporary self-signed test PFX / trust-rejected credentials fail Gate 3; wrong publisher fails; non-PE/unsigned file fails; one-byte tamper of a trusted signed sample fails |
| `npm run test:release-signatures` | **Passed** — Minisign positive/negative probes, independent of Authenticode |
| `npm run validate` | See final readiness report for the complete run result |
| Real CA-issued PFX signing | **NOT PERFORMED — no eligible certificate/production secret available** |
| Installer/portable Authenticode verification on a new signed candidate | **NOT PERFORMED — no signed candidate exists** |
| Installation/upgrade/uninstall QA | **NOT PERFORMED** — gated on a properly signed artifact; details in `WINDOWS_QA_REPORT.md` |

The self-signed PFX used by tests is an ephemeral negative fixture only. It is not
installed as a trusted root and is not accepted for release signing. No certificate
was fabricated or substituted for CA-issued publisher identity.

## 6. Remaining blockers and owner actions

The detailed action/verification table is in
[OWNER_ACTION_REQUIRED.md](OWNER_ACTION_REQUIRED.md). In short, the repository owner
must:

1. supply a legitimate CA-issued Code Signing PFX in repository Actions secret
   `AUTHENTICODE_PFX_BASE64` and its password in
   `AUTHENTICODE_PFX_PASSWORD`;
2. set `AUTHENTICODE_EXPECTED_PUBLISHER` to the certificate's legal publisher text
   and `AUTHENTICODE_TIMESTAMP_URL` to the approved RFC 3161 endpoint;
3. ensure the protected `release` environment requires human approval and set
   `RELEASE_AUTHORIZATION` only after QA/approval;
4. merge the remediation PR and create an approved new tag (not by moving v1.0.0)
   so the full signed pipeline can run;
5. perform the physical signed-installer QA before announcing the release.

Until these are supplied, the workflow must fail at Gate 3 (or at signing if a
credential is added later but is invalid/untrusted); publishing an unsigned
installer is prohibited.
