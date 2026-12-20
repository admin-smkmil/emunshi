# Minisign Updater Signing Report

**Candidate:** e-Munshi Desktop 1.0.1 (not tagged, not released)

**Status:** Updater key correspondence **verified locally**; GitHub secret names now
present; remote secret-pair verification and signed release build remain pending

**Report date:** 2026-12-20

## 1. Scope and separation from Authenticode

The Tauri updater uses **Minisign** signatures, which are entirely separate from
Windows Authenticode publisher signatures.

- **Minisign updater signature:** protects updater packages against tampering for the
  Tauri updater; the public key is embedded in `src-tauri/tauri.conf.json`, and the
  updater checks `latest.json` from GitHub Releases.
- **Windows Authenticode:** asserts publisher identity/trust for Windows and is
  required separately for the binary and installer. Minisign does not satisfy
  Authenticode or SmartScreen publisher trust.
- **Order:** Authenticode is applied first. The Minisign signature is applied over
  the **final** Authenticode-signed installer bytes. It is never applied before the
  last Authenticode write.

## 2. Provisioned secrets (names/timestamps only)

The repository Actions secrets API now returns exactly these two secret names; no
secret values were read or printed:

| Secret | Observed | Value exposed? |
| --- | --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY` | Present; created `2026-12-20T12:18:26Z` | Never |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Present; created `2026-12-20T12:18:43Z` | Never |

No other Actions secrets exist. The private key and password are required to remain
in the protected local signing store / GitHub Secrets; they are never committed,
printed or passed to a third-party action.

## 3. Key correspondence

- Committed public key: `plugins.updater.pubkey` in
  `src-tauri/tauri.conf.json`, 152 base64 characters, Minisign public-key identifier
  **`7F25DE8E65D97E32`**.
- A fresh random probe signed with the local encrypted updater key and its password
  verified against that committed public key using
  `src-tauri/examples/verify-updater-signature.rs` (independent Rust verifier).
  Local public-key file equals the committed key. The protected key/password were
  not exposed.
- This proves the local key material matches the repository public key. It does not
  reveal or directly prove the remote GitHub secret values; the release workflow’s
  Gate 2b performs an equivalent cryptographic probe with the actual Actions
  secrets on the next authorised workflow run.

## 4. Implemented updater gates

| Gate / file | Control |
| --- | --- |
| `scripts/release/check-updater-secrets.ps1` | Fails before build if either `TAURI_SIGNING_PRIVATE_KEY` or `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` is missing; validates the key is an encrypted Minisign private key, never displaying values |
| `scripts/release/verify-updater-secret-pairing.ps1` | After dependencies/test setup, signs a random temporary probe with `tauri signer sign --app-version <version>` using the actual workflow secrets, then verifies the signature against the committed public key with the Rust example; cleans up the probe in `finally` |
| `scripts/release/sign-updater-artifact.ps1` | Signs the **final** Authenticode-signed installer with `tauri signer sign --app-version <version>`; requires non-empty updater secrets; requires a non-trivial `.sig` output and removes stale signature files first |
| `scripts/release/verify-release-artifacts.ps1` | Verifies the staged installer signature against the committed public key using the independent Rust verifier; re-run again in the publish job after artifact download |
| `scripts/release/verify-release-metadata.ps1` | Requires exactly `windows-x86_64`; `latest.json.version == Version`; expected tag/installer URL; signature field equals `<installer>.sig`; pub_date parses; notes version/tag match; checksum manifest covers all required assets and matches bytes |
| `scripts/stage-release.ps1` | Writes `latest.json` from the final installer signature, expected GitHub tag URL and current UTC publication timestamp; generates SHA-256 manifest after signing; runs metadata verification before success |

Required release metadata shape:

```json
{
  "version": "1.0.1",
  "notes": "See the GitHub Release notes for e-Munshi Desktop 1.0.1.",
  "pub_date": "<UTC RFC3339 timestamp>",
  "platforms": {
    "windows-x86_64": {
      "signature": "<FINAL installer .sig>",
      "url": "https://github.com/admin-smkmil/emunshi/releases/download/<tag>/e-Munshi-Desktop-<version>-windows-x64-setup.exe"
    }
  }
}
```

## 5. Tests actually executed

| Test / check | Result |
| --- | --- |
| `npm run test:release-signatures` — generates disposable test-only Minisign keys, signs a random probe with `sign-updater-artifact.ps1`, verifies with the independent Rust verifier | **Passed** |
| One-byte tampered artifact | **Rejected** — signature does not match artifact/key |
| Malformed/wrong signature bytes | **Rejected** |
| Valid signature verified with a different public key | **Rejected** |
| Wrong password when signing | **Failed** — no valid signature produced; no secret printed |
| Missing updater secrets (`check-updater-secrets.ps1`) | **Rejected** independently per secret; no secret value printed |
| `scripts/release/tests/release.test.mjs` metadata tests | **Passed** — version/signature/checksum/asset-name inconsistency cases rejected |
| Local key ↔ committed public key probe | **Passed** (local protected key); remote Gate 2b still needs an authorised workflow run |
| Existing legacy v1.0.0 local candidate | Updater signature was independently verified in the prior readiness audit; the legacy installer is **NotSigned for Authenticode** and is not eligible for this remediation release |
| New 1.0.1 signed updater artifact/latest.json | **NOT PRODUCED** — Authenticode gate prevents building/staging until certificate is provisioned; no signed release candidate exists |

Test keys are generated in temporary directories, are clearly unit-test-only, and
are deleted after tests. No replacement updater key was generated for production.

## 6. Remaining external verification

1. The owner/authorised release run must execute Gate 2b with the **actual**
   repository secrets and confirm it passes against the committed public key.
2. After the Authenticode certificate is provisioned, the signed tag workflow must
   produce the final installer, apply Minisign, generate `latest.json`, and pass
   independent verification. Until then no new remote artifact exists.
3. Do not move `v1.0.0` or create a replacement key automatically. If Gate 2b fails,
   the owner must replace both Minisign secrets with the matching already-backed-up
   protected key/password, or follow a documented key-rotation plan.

See [OWNER_ACTION_REQUIRED.md](OWNER_ACTION_REQUIRED.md) and
[RELEASE_WORKFLOW_REMEDIATION.md](RELEASE_WORKFLOW_REMEDIATION.md).
