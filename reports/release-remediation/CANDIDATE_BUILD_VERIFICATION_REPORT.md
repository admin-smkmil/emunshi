# Candidate Build Verification Report — UNSIGNED Preproduction Preflight

**Build/verification date:** 2026-12-20 21:18 (Asia/Singapore)  
**Application version:** `1.0.1`  
**Artifact classification:** **`UNSIGNED-CANDIDATE-NOT-FOR-RELEASE`**  
**Production release eligible:** **FALSE**  
**GitHub Release published:** **NO**

This report covers a real local Windows x64 build of e-Munshi Desktop 1.0.1 that
was deliberately **not Authenticode signed**. It is engineering preflight evidence
only. It must not be distributed, installed as a trusted release, or represented as
an Authenticode-signed candidate. No self-signed/dummy certificate was used.

## 1. Why this candidate exists

Certificate discovery returned `CERTIFICATE_NOT_AVAILABLE`. Engineering work that
does not require the external production certificate can still be verified: build,
Minisign updater signing over final installer bytes, independent Rust signature
verification, checksums, PE/updater metadata and fail-closed unsigned labeling.
This candidate exists only to prove those paths now, without falsely claiming
trusted publisher identity or physical QA.

The production Release workflow remains fail-closed and cannot stage, upload or
publish these unsigned candidate files. Its stage script requires a valid
CA-issued Authenticode signature on both the installer and application binary.

## 2. Commands actually executed locally

Working tree: `release/authenticode-pipeline-remediation` (PR #10), version `1.0.1`.
Local Cargo cache target was `D:\emunshi-target` to avoid the documented MSVC
long/space-path limitation. The target/build/candidate output directories are
ignored by Git; candidate binaries are not committed.

```powershell
# Build real unsigned Tauri NSIS installer and application binary (no Auth secrets used)
scripts\release\build-unsigned-candidate.ps1 -Version 1.0.1

# Apply existing repository Minisign updater key/password to final installer bytes
scripts\release\sign-updater-artifact.ps1 `
  -InstallerPath "D:\emunshi-target\release\bundle\nsis\e-Munshi Desktop_1.0.1_x64-setup.exe" `
  -Version 1.0.1

# Produce marked candidate names, metadata, notes, checksums and run independent verification
scripts\release\stage-unsigned-candidate.ps1 -Version 1.0.1 -Tag v1.0.1 `
  -TargetDir "D:\emunshi-target" -OutputDir "candidate-unsigned"

# Independently reverified staged candidate (stage script also calls this)
scripts\release\verify-unsigned-candidate.ps1 -ReleaseDir candidate-unsigned `
  -Version 1.0.1 -Tag v1.0.1
```

Actual local Minisign credentials were read only into process-scoped environment
variables from the protected store and removed afterward. Values were not displayed
or written into this report. No `AUTHENTICODE_*` secret/variable was set or used
for this candidate.

## 3. Observed build and Authenticode status

```text
Built UNSIGNED-CANDIDATE files for 1.0.1:
  installer: D:\emunshi-target\release\bundle\nsis\e-Munshi Desktop_1.0.1_x64-setup.exe
  binary:    D:\emunshi-target\release\emunshi-desktop.exe
Authenticode signing was intentionally NOT applied. These files are not eligible for production publication.
```

- Installer `FileVersion=1.0.1`, `ProductVersion=1.0.1`.
- `Get-AuthenticodeSignature` on the built installer: **`NotSigned`**.
- Portable executable extracted from staged ZIP: `FileVersion=1.0.1`,
  `ProductVersion=1.0.1`, `Get-AuthenticodeSignature`: **`NotSigned`**.
- No signer certificate, no timestamp certificate, no trusted publisher identity.
- Minisign signature applies only to updater integrity; it is **not** Windows
  Authenticode publisher trust.

## 4. Staged candidate files and SHA-256

Local output directory (Git-ignored, not uploaded/published automatically from
this machine): `candidate-unsigned/`.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `e-Munshi-Desktop-1.0.1-windows-x64-setup-UNSIGNED-CANDIDATE.exe` | 4,477,121 | `54912445894d1c71bc11306f857fd274013b923dfd863493af1ab54f47c27f88` |
| `e-Munshi-Desktop-1.0.1-windows-x64-setup-UNSIGNED-CANDIDATE.exe.sig` | 448 | `6853a6c55373bf30dbf008a83f3211c0f0c65656c44a4b1c3866ce792f2fe556` |
| `e-Munshi-Desktop-1.0.1-windows-x64-portable-UNSIGNED-CANDIDATE.zip` | 3,101,397 | `9c41ff44e204c6addd343aabae17895f0d1032f880f65d52fc8a4d1c86c1bb07` |
| `latest.unsigned-candidate.json` | 1,175 | `1113cd9056257773cd96b712196c477e8d7a5e70dd978bf331bb93f14319e64a` |
| `CANDIDATE_NOTES.md` | 1,083 | `9c659689b8138d555f38423510077545616b33fd5cf02d51e8f16ed0010fb1c4` |
| `CANDIDATE_STATUS.json` | 405 | `edb34b208cf7f96fe77da62beb30cddd96695a9ff454f5a8bdb5ab51297ee51e` |
| `SHA256SUMS.txt` | 667 | `b1f880b7b8d9a04d5dc22ee6e5eb3cedac55bd44f7de562b507467524f201ba2` |

The manifest covers the first six files; every row was recomputed and matched by
the verifier. `SHA256SUMS.txt` is not self-hashed.

## 5. Independent verifier observations

Observed output:

```text
Updater signature verified against the configured public key.
UNSIGNED PREPRODUCTION CANDIDATE VERIFIED for v1.0.1.
  Authenticode: NotSigned (NOT trusted-signed; NOT a production release candidate)
  Minisign updater signature: verified against committed public key
  SHA-256 manifest, metadata, PE version: verified
  Production release eligible: false; published: false
```

The verifier (`scripts/release/verify-unsigned-candidate.ps1`) enforced:

- explicit `UNSIGNED-CANDIDATE-NOT-FOR-RELEASE` marker in status and updater
  metadata; `publishable=false`, `productionReleaseEligible=false`,
  `authenticode=NotSigned`; version equals `1.0.1`;
- metadata URL uses the marker filename and intended tag `v1.0.1`, signature equals
  the attached `.sig` file, `CANDIDATE_NOTES.md` clearly states NOT A PRODUCTION
  RELEASE and NOT PRESENT Authenticode;
- exactly six required files listed in `SHA256SUMS.txt`, all hashes match and no
  unexpected/missing entry;
- installer and extracted portable exe PE metadata both `1.0.1` and both are
  explicitly `NotSigned` with no signer/timestamp certificate;
- independent Rust `verify-updater-signature` verifies the Minisign signature over
  the final installer against the unchanged committed updater public key.

`CANDIDATE_STATUS.json` observed:

```json
{
  "candidate": "UNSIGNED-CANDIDATE-NOT-FOR-RELEASE",
  "version": "1.0.1",
  "tag": "v1.0.1",
  "authenticode": "NotSigned",
  "authenticodeSigned": false,
  "productionReleaseEligible": false,
  "publishable": false,
  "updaterSignature": "Minisign",
  "note": "Built without an Authenticode certificate. Production Release workflow will reject these artifacts."
}
```

The file `latest.unsigned-candidate.json` is deliberately not named `latest.json`,
contains extra non-publishable markers and points at a marker filename that does
not exist in any published release. It is not a production updater manifest and
must not be published. This local run does not create or modify any GitHub Release.

## 6. What was not claimed or verified

- **Authenticode signature: NOT PRESENT.** This is not a trusted signed candidate.
- No CA certificate trust, publisher identity or RFC 3161 timestamp was verified
  because no production signing occurred.
- No physical installation, launch from installed location, upgrade, user-data
  preservation, uninstall, reinstall or in-app updater delivery test was performed
  with these unsigned files. QA plan remains NOT RUN for a trusted signed candidate.
- The manual candidate GitHub Actions workflow is added on the PR branch; GitHub
  only exposes `workflow_dispatch` after the workflow is on the default branch, so
  it cannot be dispatched from an unmerged PR branch. Its static safety contract is
  validated locally and by CI. The local run above proves the scripts/build path it
  invokes. It was not manually dispatched or represented as a remote Actions run.
- No production Release workflow, tag creation, merge or GitHub Release occurred.

**Conclusion:** unsigned preflight candidate build and engineering verification
passed; Authenticode is unavailable, so this is not a signed release candidate and
production publication remains blocked.
