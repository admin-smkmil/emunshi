# Windows Multi-Format Release Guide (v1.0.1)

## Current state

This guide covers the published unsigned multi-format **v1.0.1** GitHub Release
alongside the preserved Microsoft Store MSIX and the separate signed-updater path.

- **Latest published GitHub Release:** **v1.0.1**,
  <https://github.com/admin-smkmil/emunshi/releases/tag/v1.0.1>.
- **Release target:** merged `main` commit
  `171671d88207c028e5fecfa3040482a7cb2c4401`; **published Releases begin at
  v1.0.1**. The historical `v1.0.0` tag at `6164b2e…` has no GitHub Release and
  remains immutable.
- **Release provenance:** seven assets from merged-main CI run `50711169238`
  artifact `windows-release-candidate` (ID `17401180042`, digest
  `sha256:e4908b83855113b9701773c0cab850c00dc3bf0778d521d9e1ce058fc7b525c3`),
  downloaded and independently revalidated before publication (68 checks passed).
- Direct NSIS EXE/portable ZIP/MSI v1.0.1 packages are **unsigned** because no
  trusted CA-issued Authenticode credential is configured. They are not described
  as signed.
- The verified Store MSIX is **not rebuilt** by this workflow. It is the preserved
  artifact from run `50654856329` with SHA-256
  `e571340ff9781f472b50cad26858d00e23552f623cadf8a4a738b9eda0a57a1b`, included as
  a v1.0.1 Release asset for account-holder Partner Center upload/verification.
- Microsoft Store certification/public listing remains manual and separate and is
  not claimed by the GitHub Release.

## Release assets

[`packaging/windows-release/release-config.json`](../packaging/windows-release/release-config.json)
is the authoritative asset-name/provenance config:

| Type | Exact release asset | Notes |
| --- | --- | --- |
| NSIS setup | `e-Munshi-Desktop-Setup-v1.0.1.exe` | Tauri NSIS x64, per-user; correct product name/version/icon/publisher metadata |
| Portable | `e-Munshi-Desktop-Portable-v1.0.1.zip` | ZIP of real `e-Munshi-Desktop.exe` + `PORTABLE-README.txt` + licence/notice/readme; not a renamed installer |
| MSI | `e-Munshi-Desktop-x64-v1.0.1.msi` | Real Tauri/WiX Windows Installer database; product version `1.0.1.0`; stable Upgrade Code `d5ef2fd2-80a6-54f8-96c3-075d91cbd424` |
| Store MSIX | `e-Munshi-Desktop-Store-v1.0.1.msix` | Preserved verified unsigned MSIX from run `50654856329`; Microsoft Store re-signs after certification |
| Checksums | `SHA256SUMS.txt` | SHA-256 for all packages, manifest and release notes |
| Manifest | `release-manifest.json` | Version, asset sizes/hashes, build commit, signing state and Store provenance |
| Release notes | `RELEASE_NOTES.md` | Source: [`docs/releases/v1.0.1.md`](releases/v1.0.1.md) |

The direct NSIS/portable/MSI packages use the normal **non-Store** build; the
`store-channel` Cargo feature is not enabled. The Store MSIX remains its own
independent build.

### Installer branding

The NSIS installer EXE and uninstaller explicitly use the SMKMIL crest icon
(`src-tauri/icons/icon.ico`). Both installers use SMKMIL-branded artwork generated
from `assets/branding/app-icon.png` by
[`scripts/windows-release/generate-installer-branding.ps1`](../scripts/windows-release/generate-installer-branding.ps1):

- NSIS header/uninstaller header `src-tauri/branding/nsis-header.bmp` (150×57)
- NSIS DPI-native SMKMIL welcome/finish sidebar `src-tauri/branding/nsis-sidebar.bmp` (205×392 pixels matching the 125%-scaled 164×314 logical sidebar; default MUI pages and flow remain unchanged)
- WiX MSI banner `src-tauri/branding/wix-banner.bmp` (493×58)
- WiX MSI dialog `src-tauri/branding/wix-dialog.bmp` (493×312)

`verify-release.ps1` extracts the actual NSIS EXE icon and compares it with the
SMKMIL 32×32 crest, so a regression to the default NSIS installer icon fails
validation. The MSI's Explorer file-association icon remains the standard Windows
Installer icon; its wizard banner/dialog and the installed application's
Add/Remove Programs icon use SMKMIL branding. Regenerate with
`npm run branding:windows:installer`, review the four BMPs, then rebuild NSIS/MSI.

## Tauri configuration and build

[`src-tauri/tauri.conf.json`](../src-tauri/tauri.conf.json) declares targets
`nsis` and `msi`, with WiX version `1.0.1.0` and a fixed Upgrade Code. The direct
release config [`packaging/windows-release/tauri.direct-release.json`](../packaging/windows-release/tauri.direct-release.json)
sets `createUpdaterArtifacts=false`, so the multi-format unsigned preparation does
not require Minisign updater secrets.

```powershell
npm ci
npm run build:windows:direct     # npx tauri build --bundles nsis,msi --config packaging/windows-release/tauri.direct-release.json
npm run release:windows:stage    # stage exact names, portable ZIP, manifest and SHA256SUMS
npm run release:windows:verify   # independent checks; portable launch smoke test
```

`release:windows:stage` accepts `-TargetDir` (default `src-tauri\target`),
`-OutputDir` (default `release`), `-StoreMsixPath` and `-CommitSha`. If
`-StoreMsixPath` is omitted it uses the downloaded local handoff copy under
`store-submission/run-50654856329/downloaded/`; CI passes the artifact downloaded
from run `50654856329`. The script refuses a Store MSIX whose SHA-256/size differs
from the pinned provenance above.

On a machine with a non-default Cargo target directory, set
`CARGO_TARGET_DIR` and pass the matching `-TargetDir` to the staging script so it
finds `release\bundle\nsis`, `release\bundle\msi` and `release\emunshi-desktop.exe`.
Output `release/` is ignored by Git; artifacts are uploaded through GitHub Actions.
The portable README is generated from
[`packaging/windows-release/PORTABLE-README.txt`](../packaging/windows-release/PORTABLE-README.txt).

## GitHub Actions workflow

[`.github/workflows/windows-release.yml`](../.github/workflows/windows-release.yml)
is **manual `workflow_dispatch` only**. It deliberately has no tag/push trigger so
it cannot race or conflict with the existing tag-triggered signed `release.yml`
updated/Authenticode + Minisign updater gate.

Inputs:

- `release_tag` — optional existing authorised tag such as `v1.0.1`. Leave empty to
  build the current commit as an unsigned candidate. When present, checkout uses
  that tag and version/tag alignment is enforced.
- `publish_release` — boolean, default **false**. Publication requires `true`, an
  existing matching `release_tag`, and approval of the protected `release`
  environment.

Build job (read-only `contents`/`actions`, no secrets):

1. `npm ci`, `npm run validate`, `cargo test --manifest-path src-tauri/Cargo.toml`.
2. Verify pinned Store artifact run (`50654856329`) and download `store-msix`.
3. `npm run build:windows:direct` (NSIS + MSI, unsigned non-Store).
4. Stage exact asset names, portable ZIP, manifest and checksums; verify Store
   hash/size remains pinned.
5. Run independent validation including portable launch smoke test and MSI
   property/admin-extract checks.
6. Upload `windows-release-assets` (release files + validation evidence, 30 days).

Publish job (`if: inputs.publish_release == true`, environment `release`,
`contents: write`, `actions: read`):

1. Check out the existing `release_tag` and verify tag/version equality.
2. Download `windows-release-assets`; ensure manifest `buildCommit` equals the tag
   commit.
3. Re-run independent asset validation (launch test skipped because already run).
4. Refuse if `gh release view` shows the release already exists.
5. `gh release create <tag> release/* --title ... --notes-file release/RELEASE_NOTES.md --verify-tag --latest`.

The workflow never rebuilds/replaces the Store artifact and never calls
`msstore publish`/submission. The protected `release` environment and explicit
`publish_release=true`/existing tag are required before any GitHub Release
publication. No release has been published by this preparation work.

## Signing and trust disclosure

- No trusted CA-issued Authenticode credentials are configured. Direct packages
  produced by `windows-release.yml` are **unsigned**. The separate signed
  `release.yml` remains the gate for a trusted Authenticode + Minisign updater
  release.
- No self-signed certificate is generated or presented as trusted. Do not bypass
  SmartScreen or Windows Trust. Windows may show “Unknown publisher”.
- `SHA256SUMS.txt` and `release-manifest.json` prove integrity only, not publisher
  identity. `Get-AuthenticodeSignature` on unsigned NSIS/MSI/portable packages
  reports `NotSigned` (or equivalent), which is recorded in validation evidence.
- The Store MSIX is unsigned for Microsoft Store ingestion and will be re-signed
  by Microsoft Store after certification. It is not presented as Authenticode
  signed.
- The unsigned multi-format workflow does not produce `latest.json`/Minisign
  `.sig`; in-app updater delivery is governed by the separate signed release
  workflow. Portable updates are manual ZIP replacements.

## Validation performed by `verify-release.ps1`

- Exact seven release files exist and are non-empty; `SHA256SUMS.txt` covers
  exactly the four packages + manifest + release notes and every hash/size
  matches; manifest hashes/sizes and version/architecture/buildCommit/signing/
  Store provenance values are checked.
- **NSIS:** PE/MZ file, PE version matches 1.0.1, 7-Zip structural/NSIS
  recognition, signing status recorded. The actual installer EXE icon is extracted
  and compared against the SMKMIL crest (mean absolute RGB difference threshold),
  and all four SMKMIL installer BMP assets are checked for presence/dimensions.
- **Portable ZIP:** exact six-entry inventory (exe, README, license/notice/
  third-party/readme), extraction, x64 PE, PE version 1.0.1, executable hash
  equals source binary, README version/no placeholders, launch smoke test
  (process alive after 6s then terminated by validator).
- **MSI:** Windows Installer COM property checks (ProductName, ProductVersion
  1.0.1.0, Manufacturer, ProductCode GUID, stable UpgradeCode, x64 template),
  administrative extraction via `msiexec /a` succeeds, extracted executable hash
  matches source binary, license/notice present, no debug/secret-like files,
  signing status recorded.
- **Store MSIX:** pinned SHA-256/size equals the verified Actions artifact and
  full independent Store validator passes (official identity, version, capability,
  block-map, unsigned state).
- Release notes name all four assets and include unsigned/Store-status disclosure.

The final v1.0.1 NSIS installer passed a local silent install/uninstall QA run on
Windows 11 x64: installed files and uninstall registry data were created and then
removed successfully. The portable launch smoke test and MSI administrative
extraction also passed. Elevated MSI install/uninstall, clean Windows 10 x64 and
signed-installer field testing were not performed and are not claimed.

## Publication record and future governance

1. PR #11 was reviewed and merged as `main` commit `171671d…`; its merge tree is
   identical to the tested branch tree. Merged-main CI run `50711169238` passed all
   jobs and produced the verified `windows-release-candidate` artifact.
2. **v1.0.1** was published on 21 December 2026 from those downloaded, revalidated
   merged-main artifacts by the authorised account holder's instruction. The
   release has 7 assets, targets `main`, is not a draft/prerelease and is the only
   GitHub Release. `v1.0.0` has no Release.
3. For future workflow-driven publication, the repository admin must configure and
   protect the `release` environment with required reviewer(s) and branch/tag
   restrictions before dispatching `windows-release.yml` with
   `publish_release=true`. The build-only default remains `publish_release=false`.
4. For a trusted signed direct release, separately provision CA-issued Authenticode
   credentials/variables (and existing Minisign pairing) and use signed
   `release.yml`; do not present unsigned assets as signed.
5. Microsoft Store MSIX upload/certification remains the manual Partner Center
   route described in [MICROSOFT_STORE.md](MICROSOFT_STORE.md); the GitHub Release
   does not submit, certify or publish a Store listing.
