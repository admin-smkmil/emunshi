# Microsoft Store MSIX Packaging and Submission

## Current status

| Item | Status |
| --- | --- |
| MSIX packaging implementation | **Complete and validated** |
| Authoritative Partner Center identity | **Configured in `packaging/msix/store-identity.json` and hardcoded fail-closed checks** |
| Store-channel desktop build | **Working** — `store-channel` feature disables the GitHub/NSIS updater |
| Current production-identity unsigned MSIX | **v1.0.3** — Store workflow run `51278717710`, artifact `store-msix` ID `17639597165`; package `e-Munshi-Desktop-1.0.3-windows-x64-store-unsigned.msix` SHA-256 `05e9df09…f1269`; v1.0.3.0, x64, validated, submitted in Partner Center Submission 3 |
| Microsoft Store package workflow | **Implemented** — `.github/workflows/store-package.yml` |
| Manual Store submission workflow | **Implemented/static-validated** — `.github/workflows/store-submission.yml` |
| Store listing materials | **Prepared** — `store-listing/` |
| WACK | **NOT EXECUTED** — `appcert.exe` requires elevation on this host |
| Clean Store-signed install/launch/upgrade QA | **NOT EXECUTED** — no Store-certified package/flight |
| Microsoft Store listing/certification | **Public Store listing is live (v1.0.2)**; **v1.0.3 update — Submission 3 — submitted 23 December 2026, status `Update in certification`, stage Pre-processing**; rollout subject to Microsoft certification |
| Public Store listing | **Live** at <https://apps.microsoft.com/detail/9N2LWF9TK7SW> (verified 22 December 2026: HTTP 200, page title identifies e-Munshi Desktop) |
| v1.0.1 Store MSIX (previous) | Preserved from run `50654856329` — SHA-256 `e571340f…a57a1b`; unchanged in the v1.0.1 GitHub Release |
| Publisher Authenticode certificate for Store MSIX | **Not required by this channel** — Microsoft Store re-signs after certification |

This is separate from the GitHub Release direct-download channel, which still
requires CA-issued Authenticode signing plus the Minisign updater signature.

## 1. Authoritative Partner Center identity

Owner-provided authoritative values (from the e-Munshi Desktop Product Identity
page) are committed in [`packaging/msix/store-identity.json`](../packaging/msix/store-identity.json):

| Field | Authoritative value |
| --- | --- |
| Application display name | `e-Munshi Desktop` |
| Package/Identity/Name | `GYTechDigitalServicesSolu.e-MunshiDesktop` |
| Package/Identity/Publisher | `CN=D2C9AE3F-0891-4B86-8DAB-2B57B876A9A9` |
| PublisherDisplayName | `GYTech | Digital Services Solutions` |
| Store Product ID | `9N2LWF9TK7SW` |
| Package Family Name (reference) | `GYTechDigitalServicesSolu.e-MunshiDesktop_r3g84y9ehfmmt` |
| Store URL | <https://apps.microsoft.com/detail/9N2LWF9TK7SW> |

Rules enforced by `scripts/store/MsixTools.ps1`:

- `Get-AuthoritativeStoreIdentity` holds the expected values.
- `Get-StoreIdentity` compares `packaging/msix/store-identity.json` field-by-field;
  any mismatch fails before build or validation.
- Optional legacy environment variables (`MSIX_PACKAGE_IDENTITY_NAME`,
  `MSIX_IDENTITY_PUBLISHER`, `MSIX_PUBLISHER_DISPLAY_NAME`) are accepted **only**
  when identical to the authoritative values; a different value is rejected.
  Workflows do not require these variables.
- `store-package.json` DisplayName and PublisherDisplayName must also match.
- `validate-msix.ps1` rejects a package whose manifest identity differs from the
  authoritative default or whose manifest has another publisher/name/version.
- Store Product ID is not written into the MSIX manifest; it is used only in the
  Store submission workflow / listing context.
- Package Family Name is reference metadata, not a manifest substitute.
- Do not fabricate, normalize, shorten or substitute identity values. The official
  identity is public, not a secret.

No additional Partner Center identity variables are required in GitHub. The old
`MSIX_*`/`STORE_PRODUCT_ID` variable schema was removed to avoid duplicate
configuration. The encrypted Store API credentials (`MSSTORE_TENANT_ID`,
`MSSTORE_SELLER_ID`, `MSSTORE_CLIENT_ID`, `MSSTORE_CLIENT_SECRET`) and protected
`microsoft-store` environment are configured by the owner; Store submission,
certification and public listing remain owner/certification actions.

## 2. Tool choice and rationale

Tauri CLI 2.13.1 on this project supports `msi` and `nsis` only (no `msix`
target). The Store package is a desktop-bridge MSIX around the built Tauri
executable using Microsoft's stable Windows SDK tools:

- **MakeAppx.exe** — packs/validates the `.msix`, generates and validates block map.
- **MakePri.exe** — generates `resources.pri` from manifest/assets.
- Evaluated alternatives: Microsoft Store Developer CLI (`msstore`, public preview;
  requires an existing first Store publication and Entra ID configuration; used only
  in the manual submission workflow), WinApp CLI (`winapp`, official public preview
  with a Tauri guide; extra preview toolchain), framework-native MSIX (unavailable
  in pinned Tauri CLI).

References: [WinApp CLI with Tauri](https://learn.microsoft.com/en-us/windows/apps/dev-tools/winapp-cli/guides/tauri),
[Generate MSIX package components manually](https://learn.microsoft.com/en-us/windows/msix/desktop/desktop-to-uwp-manual-conversion),
[MakeAppx reference](https://learn.microsoft.com/en-us/windows/msix/package/create-app-package-with-makeappx-tool),
[Store CLI overview](https://learn.microsoft.com/en-us/windows/apps/publish/msstore-dev-cli/overview),
[Store CLI commands](https://learn.microsoft.com/en-us/windows/apps/publish/msstore-dev-cli/commands).

## 3. Package design and validation

Inputs in [`packaging/msix/`](../packaging/msix/):

- `store-identity.json` — authoritative identity above.
- `Package.appxmanifest.template.xml` — full-trust packaged classic app
  (`Windows.FullTrustApplication`, x64), one application `eMunshiDesktop`,
  executable `emunshi-desktop.exe`, only `runFullTrust`, Windows.Desktop target
  `10.0.17763.0`–`10.0.26100.0`, language `en-us`.
- `store-package.json` — display name, known publisher display name, description,
  required icons/resources, channel metadata.

The layout includes the Store-channel binary, `Assets/StoreLogo.png` (50×50),
`Assets/Square150x150Logo.png` (150×150), `Assets/Square44x44Logo.png` (44×44),
`AppxManifest.xml`, generated `resources.pri`, `LICENSE.txt`, `NOTICE.txt`,
`THIRD_PARTY_NOTICES.md`, `STORE-CHANNEL-README.txt` and MakeAppx-generated
`AppxBlockMap.xml`.

Artifact: `e-Munshi-Desktop-<version>-windows-x64-store-unsigned.msix` — **unsigned**
for Store ingestion; Microsoft Store re-signs after certification. Do not upload a
development/self-signed package; the validator rejects `AppxSignature.p7x`.

Version mapping: stable SemVer `1.0.3` → `1.0.3.0` (four numeric parts, each
0–65535; first three align with SemVer; explicit validated `-PackageVersion` for
pre-release/revision override).

Validator checks: MakeAppx unpack/validation; official identity/name/publisher/
version/x64; display properties; language; Windows.Desktop dependency range; single
`runFullTrust` capability; one app/entry point/executable; no extensions; icons and
dimensions; resource files; executable PE version; full-file AppxBlockMap SHA-256;
no developer signature; package SHA-256/size and metadata.

## 4. Store-channel application behavior

`src-tauri/Cargo.toml` defines `store-channel`. Store packaging builds:

```powershell
npm run build:store        # npx tauri build --no-bundle --features store-channel
```

With that feature the `tauri-plugin-updater` (GitHub/NSIS) is not registered;
`DesktopInfo.distributionChannel = "store"`; Settings disables GitHub update checks
and states Microsoft Store manages updates; About shows publisher/distribution.
Direct GitHub builds keep the Minisign-verified updater.

## 5. Local commands and actual results

Prerequisites: Windows 10/11 x64 with Windows SDK x64 `makeappx.exe`/`makepri.exe`,
Node 24+/npm, Rust stable. `WINDOWS_SDK_BIN` can override SDK discovery.

```powershell
npm ci
npm run version:check
npm run release:lint-workflows
npm run build:store
npm run store:validate-identity
npm run store:build             # unsigned production-identity MSIX in ignored store-msix/
npm run test:store              # needs EMUNSHI_TEST_BINARY_PATH for Store-channel executable
```

For local `test:store` set `EMUNSHI_TEST_BINARY_PATH` to the built Store-channel
binary; CI does this in the Windows build verification job.

Actual local result on 2026-12-20:

- Store-channel build passed (3m44s).
- Identity preflight passed with the official values.
- `npm run test:store`: **4 passed, 0 failed** — authoritative identity + mismatch
  rejection; direct-channel refusal; production-identity unsigned MSIX build/
  validation/hashes/metadata; validator identity mismatch and tampered package
  rejection.
- Production-identity unsigned MSIX candidate built in `store-msix/`:
  2,880,391 bytes, x64, version 1.0.1.0, 10 block-map files verified, SHA-256
  `82740514d637ed2c16ff864af64ccc1f0815687e96f6af7e9e25cf52de667271`.
- WACK: **NOT EXECUTED** — `appcert.exe` failed to start with
  `The requested operation requires elevation`. No elevation/UAC bypass was used.
- Store-signed installation/launch/upgrade QA: **NOT EXECUTED** — unsigned Store
  ingestion package is not installed, no Store flight/certified package exists.

Evidence: [`reports/dual-channel/MSIX_VALIDATION_REPORT.md`](../reports/dual-channel/MSIX_VALIDATION_REPORT.md),
[`MSIX_PRODUCTION_CANDIDATE_VALIDATION.json`](../reports/dual-channel/MSIX_PRODUCTION_CANDIDATE_VALIDATION.json),
[`MSIX_PRODUCTION_CANDIDATE_METADATA.json`](../reports/dual-channel/MSIX_PRODUCTION_CANDIDATE_METADATA.json).

## 6. GitHub Actions workflows

### 6.1 `Microsoft Store MSIX Package` (`store-package.yml`)

Triggers on `workflow_dispatch` and `v*` tag pushes. Read-only permissions. Steps:
version/template check; authoritative identity/SDK preflight; `npm ci`;
`npm run validate`; Store-channel Rust tests; build Store-channel binary; build
and independently validate unsigned MSIX into `store-msix/`; upload only `store-msix`
artifact (`store-msix`, 30 days). It uses no GitHub/Authenticode signing secrets,
has no write permission, never submits to Store and never publishes a GitHub Release.
The committed identity means the workflow no longer needs `MSIX_*` variables.

### 6.2 `Microsoft Store Submission (Manual Approval)` (`store-submission.yml`)

**`workflow_dispatch` only — no push/tag trigger.** Inputs `package_run_id`,
`app_version`, `confirmation` (`SUBMIT <version>`). Requires protected environment
`microsoft-store` with required reviewer(s) and branch/tag restrictions.

It requires a successful `Microsoft Store MSIX Package` run from the **exact
current commit**, downloads `store-msix`, verifies checksums and metadata against
the committed authoritative identity/Store Product ID, independently revalidates
the MSIX as unsigned Store-channel package, installs
`microsoft/microsoft-store-apppublisher@v1.1`, configures the Store CLI with
`MSSTORE_*` secrets without printing them, uploads a draft with `--noCommit`, then
commits and polls via `msstore submission publish`/`poll`. It has read-only GitHub
permissions and never creates/modifies a GitHub Release.

**The e-Munshi Desktop Store listing is publicly live at
<https://apps.microsoft.com/detail/9N2LWF9TK7SW> (verified 22 December 2026).**
Partner Center Store presence shows **Submission 2 (v1.0.2)** as the current live
public Store submission. **v1.0.3 Update:** on 23 December 2026 the validated
package `e-Munshi-Desktop-1.0.3-windows-x64-store-unsigned.msix` was uploaded to
Partner Center Submission 3 (ID `1152921505702808588`), the English “What's new in
this version” text was saved, and the update was submitted for certification.
Status: **Update in certification — Pre-processing**. v1.0.3 is not yet publicly
live; rollout depends on Microsoft Store certification.
The CLI workflow remains for owner-approved subsequent updates; legal agreements
and Partner Center release operations remain the authorised account holder's
responsibility.

Required one-time submission setup (owner/admin):
1. GitHub environment `microsoft-store` with required reviewers and restrictions.
2. Entra ID application linked to Partner Center and Actions secrets
   `MSSTORE_TENANT_ID`, `MSSTORE_SELLER_ID`, `MSSTORE_CLIENT_ID`,
   `MSSTORE_CLIENT_SECRET`. Use Entra ID, not an MSA. Never put secrets in source.
3. Complete Partner Center listing, privacy/support URLs, age rating, pricing/
   availability and legal agreements; confirm the product is publicly listed after
   certification.

## 7. Store listing materials

Prepared in [`store-listing/`](../store-listing/):
`listing.json`, `README.md`, `PRIVACY_QUESTIONNAIRE.md`, `AGE_RATING_NOTES.md`,
300×300 icon and four 1366×768 screenshots (captured from the bundled hub UI with
mock IPC/sample data; no real account/student data). The canonical privacy policy
and support URLs returned HTTP 200 from the official public repository at last
check. Age rating, pricing/availability and legal agreements are owner decisions —
do not claim a rating/certification before it is issued. The public Store listing
is live; the v1.0.3 update is in Microsoft Store certification as recorded above.

## 8. Submission checklist

- [ ] Product/reserved identity matches committed `store-identity.json`
- [ ] Store first publication/legal agreements/listing fields complete in Partner Center
- [ ] `MSSTORE_*` Entra ID secrets configured in GitHub Actions
- [ ] protected `microsoft-store` environment configured with reviewer/restrictions
- [ ] Store package workflow successful on exact approved commit; artifact/hashes/
      validation reviewed; package unsigned (Microsoft Store re-signs)
- [ ] privacy/support URLs verified live; listing text/screenshots/icon reviewed
- [ ] age rating IARC questionnaire completed and rating recorded
- [ ] pricing/availability and markets decided by owner
- [ ] Store install/launch/upgrade/uninstall QA via approved flight/signed copy;
      WACK run with required elevation; results recorded
- [ ] manual submission workflow typed `SUBMIT <version>` and protected approval
- [ ] submission polled to certification; Store listing URL/result recorded
- [ ] GitHub direct-channel Authenticode/owner actions remain separate (see
      `docs/RELEASE_PROCESS.md` and `reports/dual-channel/OWNER_ACTION_REQUIRED.md`)

See [`reports/dual-channel/FINAL_ENGINEERING_REPORT.md`](../reports/dual-channel/FINAL_ENGINEERING_REPORT.md)
and [`OWNER_ACTION_REQUIRED.md`](../reports/dual-channel/OWNER_ACTION_REQUIRED.md).
