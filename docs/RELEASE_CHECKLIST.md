# Release Checklist — GitHub Releases + Microsoft Store

**Current status (21 December 2026):** `v1.0.1` is **published** as the latest
GitHub Release at <https://github.com/admin-smkmil/emunshi/releases/tag/v1.0.1>.
The checklist below is retained as the pre-publication gate checklist for future
releases. `v1.0.0` has no Release; published Releases begin at v1.0.1.

Historical tag: **v1.0.0** at `6164b2e…` (no GitHub Release)

Do not move, recreate or delete existing tags/releases. Do not merge/publish/submit automatically.

## A. Source and version

- [ ] Dedicated branch reviewed; PR CI green on the exact commit.
- [ ] `npm run version:check` passes: package/lock/Tauri/Cargo/Changelog/App fallback and release/store templates are consistent.
- [ ] `npm run validate` passes.
- [ ] `npm run check:secrets` passes.
- [ ] `npm run test:store` passed with a Store-channel binary using the authoritative Partner Center identity in temporary directories (not submitted).
- [ ] `cargo test --features store-channel` passes; `cargo test`, Clippy, fmt and cargo audit pass.
- [ ] No production PHP/database file changed; no secrets/private keys in diff.

## B. GitHub direct-download channel

### Owner configuration

- [ ] `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` exist (names present at last audit; cryptographic pairing still requires an authorised workflow run).
- [ ] CA-issued Code Signing certificate supplied; repository secrets `AUTHENTICODE_PFX_BASE64`, `AUTHENTICODE_PFX_PASSWORD` set.
- [ ] Variables `AUTHENTICODE_EXPECTED_PUBLISHER`, `AUTHENTICODE_TIMESTAMP_URL` set to approved TSA and legal publisher.
- [ ] Environment `release` exists with required reviewer(s) and tag restrictions.
- [ ] `RELEASE_AUTHORIZATION` absent or not equal to candidate tag until publication approved.

### Candidate build

- [ ] PR merged through protected branch review (not by this automation).
- [ ] Owner creates/pushes **new** tag (e.g. `v1.0.1`) on merged `main`; `v1.0.0` untouched.
- [ ] Release workflow passes Gate 2a (updater secrets shape), Gate 2b (cryptographic pairing), Gate 3 (Authenticode credential/chain/publisher), full tests/audits and live probe.
- [ ] Binary Authenticode-signed, bundle preserves signature, installer Authenticode-signed, Minisign applied last.
- [ ] `latest.json`, release notes and `SHA256SUMS.txt` generated after final signing and independently verified.
- [ ] Artifact uploaded; publish job pauses at `release` environment.
- [ ] `RELEASE_AUTHORIZATION` set to exact tag only after review and approval.
- [ ] Publish job re-verifies downloaded artifact; GitHub Release created with all six assets.
- [ ] Independent post-publication verification of hashes, Authenticode chain/publisher/timestamp, Minisign and metadata.

### Physical QA (signed direct installer)

- [ ] Fresh install on clean Windows 11 x64.
- [ ] Launch, hub/diagnostics/workspace hand-off smoke test.
- [ ] Upgrade from installed v1.0.0 baseline; settings + WebView2 session preserved.
- [ ] Uninstall and reinstall.
- [ ] Windows 10 x64 validation or documented limitation.
- [ ] Authentication/MFA/RBAC acceptance with authorised test account.
- [ ] No SmartScreen bypass; if warning unresolved, mark FAIL and stop release.

## C. Microsoft Store MSIX channel

### Authoritative identity and Store setup

- [ ] `packaging/msix/store-identity.json` matches owner-provided Partner Center values: `GYTechDigitalServicesSolu.e-MunshiDesktop`, `CN=D2C9AE3F-0891-4B86-8DAB-2B57B876A9A9`, `GYTech | Digital Services Solutions`, Store Product ID `9N2LWF9TK7SW`, PFN `..._r3g84y9ehfmmt`.
- [ ] `npm run store:validate-identity` passes; any differing config/environment override is rejected.
- [ ] Product is reserved in Partner Center; first publication completed through Partner Center where required by Store process.
- [ ] Entra ID Partner Center app configured; `MSSTORE_TENANT_ID`, `MSSTORE_SELLER_ID`, `MSSTORE_CLIENT_ID`, `MSSTORE_CLIENT_SECRET` stored only in Actions Secrets.
- [ ] Environment `microsoft-store` exists with required reviewer(s) and restricted branches/tags; self-review prevented where available.
- [ ] Store listing materials (`store-listing/`) reviewed: privacy/support URLs live, category, age rating, pricing/availability and legal agreements confirmed by authorised owner.

### Package build and validation

- [ ] `Microsoft Store MSIX Package` workflow (`store-package.yml`) succeeds on the exact commit to submit.
- [ ] `store-msix` artifact contains unsigned `.msix`, `msix-validation.json`, `store-package.json`, `SHA256SUMS.txt`.
- [ ] Manifest identity/version/architecture/publisher display name match Partner Center/exact candidate.
- [ ] Only `runFullTrust` restricted capability; no protocol/file/deep-link extensions; x64 only.
- [ ] Icons 50×50, 150×150, 44×44 present; resources present; executable version matches app version.
- [ ] AppxBlockMap hashes verified; package is unsigned (`AppxSignature.p7x` absent); Microsoft Store will re-sign.
- [ ] Store-channel build (`--features store-channel`) confirmed; GitHub updater not registered; Settings/About show Store channel and Store-managed updates.
- [ ] No development/self-signed package uploaded to Store.

### Store QA and submission

- [ ] Real-identity MSIX installed/launched on clean Windows 11 x64 via approved Store flight or test-signed copy; Store-installed update path checked where available.
- [ ] Windows App Certification Kit run where available/with required elevation (currently NOT EXECUTED on this host; `appcert.exe` requires elevation).
- [ ] Manual `Microsoft Store Submission (Manual Approval)` workflow:
  - [ ] `package_run_id` points to successful package run at exact current commit.
  - [ ] `app_version` matches artifact.
  - [ ] `confirmation` exactly `SUBMIT <app_version>`.
  - [ ] protected environment approval granted only after review.
- [ ] Workflow re-downloads/revalidates artifact; uploads draft with `--noCommit`, then commits and polls.
- [ ] Submission/certification result and Store listing URL recorded; no Store submission from tag push.
- [ ] Never submit automatically; final legal agreements and publication remain owner actions.

## D. Multi-format unsigned Windows release (EXE + MSI + portable ZIP + preserved Store MSIX)

- [ ] `windows-release.yml` run on the intended commit succeeds; artifact `windows-release-assets` contains the exact four package names, `SHA256SUMS.txt`, `release-manifest.json`, `RELEASE_NOTES.md` and validation evidence.
- [ ] NSIS EXE, portable ZIP and MSI use the non-Store build; MSI has ProductVersion `1.0.1.0` and stable Upgrade Code `d5ef2fd2-80a6-54f8-96c3-075d91cbd424`.
- [ ] Portable ZIP inventory is exactly the executable + portable README + LICENSE/NOTICE/THIRD_PARTY/README; portable launch smoke passed.
- [ ] MSI Windows Installer properties, x64 template, product/manufacturer/upgrade code and administrative extraction checks passed.
- [ ] Store MSIX equals pinned verified run `50654856329` artifact SHA `e571340f…a57a1b`; it is not rebuilt or replaced.
- [ ] Release notes disclose unsigned direct packages, warn not to bypass SmartScreen, and state Store certification/public listing is not complete.
- [ ] Independent validation passed all checks; system-level NSIS/MSI installation/uninstallation tests are recorded NOT TESTED unless actually run on a clean environment.
- [ ] For publication: owner-approved existing tag (e.g. `v1.0.1`), protected `release` environment configured, `publish_release=true`; publish job re-verifies artifact and refuses to overwrite existing Release.
- [ ] No GitHub Release/publish performed without explicit authorization.

## E. Final decision

- [ ] `READY` only when both channel gates applicable to this release pass and physical QA is complete.
- [ ] Otherwise record exact external blocker and choose `ENGINEERING COMPLETE — EXTERNAL OWNER ACTION REQUIRED` (if only owner credentials/approvals/Store certification remain) or a lower status if technical work remains.
- [ ] Update [reports/dual-channel/FINAL_ENGINEERING_REPORT.md](../reports/dual-channel/FINAL_ENGINEERING_REPORT.md), CHANGELOG and release notes.
