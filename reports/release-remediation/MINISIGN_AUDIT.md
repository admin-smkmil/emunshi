# Minisign Updater Signing Audit — e-Munshi Desktop

**Audit date:** 2026-12-20 (Asia/Singapore)  
**Updater key:** existing project key, not regenerated  
**Public key ID:** `7F25DE8E65D97E32`  
**Verdict:** existing Minisign material and remediation flow are consistent and verified locally; the production tag workflow was not run.

## 1. Public trust anchor preserved

The committed updater public key remains in `src-tauri/tauri.conf.json` under
`plugins.updater.pubkey`. Only the application `version` field changed in that file
for v1.0.1. The decoded public key comment identifies:

```text
untrusted comment: minisign public key: 7F25DE8E65D97E32
RWQyftlljt4lf/hoSLwvN/X08VZRWxAhp7L2AiCEam66721jxs9/8ONm
```

This is public key metadata, not secret material. No new keypair was generated and
the existing updater key was not replaced.

## 2. Local protected signing store

The previously validated store at `%USERPROFILE%\.emunshi-desktop\signing\` was
used in place; its contents were never printed:

| File | Observation |
| --- | --- |
| `emunshi-updater.key` | 348-byte encrypted Minisign private-key file; content not displayed |
| `emunshi-updater.key.pub` | 152-byte public key; equals the committed `plugins.updater.pubkey` |
| `password.txt` | 43-byte key password; content not displayed |
| `public-key.txt` | 152-byte public key copy; equals the committed value |

No password or private-key material was written to a report, commit, command
output captured in this evidence, or chat message. The local key file was read only
to process-scoped environment variables for the verification commands below.

## 3. Workflow secret references

The release workflow references the existing repository secrets exactly as named:

| Repository secret | Where used | Fail-closed behavior |
| --- | --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY` | presence gate, key/password probe, explicit updater signing step | missing/empty value throws before dependency install/build |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | presence gate, key/password probe, explicit updater signing step | missing/empty value throws independently; never inferred or defaulted |

`scripts/release/check-updater-secrets.ps1` checks both names independently and
then checks that the key decodes to a recognized encrypted Minisign key. It never
echoes values. The release administrator previously confirmed both repository
secrets were added and the settings page listed both after reload. Secret values
cannot be read back and were not requested.

## 4. Cryptographic key/password correspondence

**Local result: PASS.**

`scripts/release/verify-updater-secret-pairing.ps1 -Version 1.0.1` was run with the
protected local key and password in process environment variables. It:

1. passed the presence/shape gate for both secrets;
2. generated a random temporary 128-byte probe and signed it with
   `tauri signer sign --app-version 1.0.1`;
3. verified the resulting signature using the independent Rust example
   `src-tauri/examples/verify-updater-signature.rs` against the committed public
   key in `src-tauri/tauri.conf.json`;
4. removed the probe directory in a `finally` block.

Observed result:

```text
Updater signature verified against the configured public key.
Updater private key + password decrypted a probe and the signature verified against the committed public key.
```

This proves the encrypted key decrypts with the supplied password, is the existing
project key corresponding to the committed public key, and is not a borrowed or
regenerated key. The real installer and the protected store were not modified.
The public signature printed by the Tauri CLI for the random probe is not a
credential and is intentionally omitted from this report.

In GitHub Actions the same probe is a mandatory step before the Windows release
build. A non-zero status stops the build job; there is no `continue-on-error`,
`|| true` or unsigned fallback.

## 5. Signing order and final-byte integrity

Minisign signs whole-file bytes. Applying Authenticode after Minisign would change
the installer and invalidate the updater signature. The remediated order is
therefore cryptographically required:

1. Tauri builds the v1.0.1 application binary and NSIS installer with
   `createUpdaterArtifacts = false`; the custom `signCommand` hook Authenticode-signs
   the application binary before it is embedded and Authenticode-signs the final
   installer.
2. After that build finishes, `scripts/release/sign-updater-artifact.ps1` removes any
   stale `.sig`, invokes `tauri signer sign --app-version <validated version>` over
   the final Authenticode-signed installer, and requires a non-trivial signature
   file.
3. `scripts/stage-release.ps1` copies the final installer/signature, builds the
   portable ZIP, writes `latest.json` and `SHA256SUMS.txt`, and then validates
   metadata consistency.
4. `scripts/release/verify-release-artifacts.ps1` independently runs the Rust
   verifier over the staged installer and configured public key in both the build
   and publish jobs.

This changes the literal ordering in the original request (which listed Minisign
before Authenticode). It is not a weakening: it is the only order in which both
signatures cover the published installer bytes.

## 6. `latest.json`, checksums and tests

`scripts/release/verify-release-metadata.ps1` requires:

- `latest.json.version` equals the validated version and tag equals `v<version>`;
- exactly the `windows-x86_64` platform is present;
- the updater URL uses the expected tag and installer filename;
- `latest.json.platforms.windows-x86_64.signature` exactly equals the `.sig` file;
- release notes carry the matching version/tag and no unresolved template token;
- every `SHA256SUMS.txt` entry matches the file's actual SHA-256, and the manifest
  covers exactly the required installer, signature, portable ZIP, updater manifest
  and release notes.

`scripts/release/verify-release-artifacts.ps1` additionally requires the staged
installer and the executable extracted from the portable ZIP to pass Authenticode
verification, and runs the independent Rust Minisign verifier on the staged
installer.

Automated evidence:

- `npm run test:release-signatures` passed with a disposable test-only key. Positive
  probe verified. A one-byte tampered artifact, malformed signature bytes, a
  different public key, and a wrong password were all rejected.
- The metadata negative tests rejected a mismatched `latest.json` version or tag,
  a mismatched manifest signature, and a modified installer causing a checksum
  mismatch.
- `npm run security:scan` passed across 121 text files after the new scripts and reports were
  added; no private key/password appears in tracked text.

Local unsigned preflight evidence: `sign-updater-artifact.ps1 -Version 1.0.1`
successfully produced a 448-byte Minisign signature over the real final unsigned
installer using the existing protected project key/password, and
`verify-unsigned-candidate.ps1` ran the independent Rust verifier against the
committed public key successfully. The non-publishing manual candidate workflow
also references both updater secrets and runs this same sign/verify path; it does
not reference any Authenticode secret. Details/hashes are in
[CANDIDATE_BUILD_VERIFICATION_REPORT.md](CANDIDATE_BUILD_VERIFICATION_REPORT.md).
This verifies updater integrity for an explicitly `NotSigned` non-production
preflight only; it is not evidence of Authenticode signing.

## 7. Residual prerequisites

Running the manual production workflow with real GitHub repository secrets was
deliberately not performed. The updater pairing has been proven locally; a future
authorized production dispatch must prove the same in the runner. The existing key must not be
regenerated to work around a missing secret: a replacement key would not match
installed clients' committed trust anchor.
