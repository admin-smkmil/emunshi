# Changelog

All notable changes to e-Munshi Desktop are recorded in this file. The project uses
[Semantic Versioning](https://semver.org/) and [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
principles. Release tags use the `vMAJOR.MINOR.PATCH` form.

## [Unreleased]

No unreleased changes are recorded yet.

## [1.0.3] - 2026-12-23

### Fixed

- **External applications added in e-Munshi now open reliably in a new
  default-browser window.** Live testing showed the former in-app secondary
  WebView2 window stayed blank for idMe (about:blank, stalled response) and
  added another WebView2 process tree. External applications are now handed to
  the user's default browser in a new window (`--new-window` / `-new-window`
  where supported; opener fallback), so they display normally without being
  embedded in the e-Munshi Desktop process.
- **Reduced idle GPU/CPU and memory use in the workspace.** The e-Munshi public
  landing page's continuous `gh-drift` background animation kept the WebView2
  GPU process at about one full CPU core. The desktop workspace now injects a
  static reduced-motion style (matching the site's own prefers-reduced-motion
  intent) from `workspace_init.js`; measured GPU CPU fell from about 100–130% of
  one core to low single digits after the page settled.

### Changed

- Removed the secondary in-app external-application WebView2 window and its
  `external-app-*` labels/capability references. Only the hub capability,
  workspace auth flow and fixed ecosystem-link allowlist remain.
- Workspace still stays on the e-Munshi page when an external application is
  opened; known allowlisted ecosystem links still use the default browser and
  support `mailto:` remains unchanged.
- Documentation, release notes and Store listing text updated for the
  default-browser external-application behavior and reduced-motion guard.
- Application, Tauri/MSI, release configuration, installer branding and Store
  package metadata advanced to **1.0.3**.

## [1.0.2] - 2026-12-23

### Fixed

- **External applications added in e-Munshi now open in a separate native
  window.** The workspace policy now treats other HTTP(S) external application
  URLs as `ExternalApp` instead of `Blocked`; each opens in an isolated
  `external-app-<sequence>` window while the e-Munshi workspace stays on its
  current page.
- External-application windows have no Tauri capability, no initialization script
  and HTTP(S)-only navigation. Popups from an external application become further
  isolated external-application windows; if native window creation fails, the
  validated URL falls back to the default browser.
- Known allowlisted ecosystem links still open in the default browser and the
  support `mailto:` address still uses the system mail handler. Non-web schemes,
  embedded credentials, lookalike identity hosts and production/auth downgrades
  remain blocked.

### Changed

- README displays the official Microsoft Store badge and live listing link
  for e-Munshi Desktop: <https://apps.microsoft.com/detail/9N2LWF9TK7SW>.
- Documentation records the live public Store listing (verified
  22 December 2026) and the new external-application window behavior.
- Application, Tauri/MSI, release configuration, installer branding and Store
  package metadata advanced to **1.0.2**.

## [1.0.1] - 2026-12-21

**Published:** GitHub Release [e-Munshi Desktop v1.0.1](https://github.com/admin-smkmil/emunshi/releases/tag/v1.0.1)
on 21 December 2026. Published GitHub Releases begin at v1.0.1; the historical
v1.0.0 tag remains unchanged and has no GitHub Release.

### Added

- Fail-closed Windows Authenticode release controls: CA-issued Code Signing
  credential validation, SHA-256 signing with RFC 3161 timestamping, publisher
  identity enforcement, independent signature and certificate-chain verification.
- Separate, reproducible Minisign updater signing over the final Authenticode-signed
  installer, with key correspondence checks against the committed public key.
- Automated negative tests for missing signing credentials, invalid signatures,
  untrusted certificates, mismatched versions and incorrect checksums, plus
  release workflow static validation.
- Release remediation evidence reports and a Windows installation, upgrade,
  uninstall and reinstallation QA plan.
- Microsoft Store MSIX desktop-bridge packaging using Windows SDK
  MakeAppx/MakePri, a Partner-Center-identity manifest template, strict manifest,
  icon, capability, executable-version, block-map and unsigned-package
  validation, plus a dedicated read-only Store packaging workflow.
- A `store-channel` Cargo feature that disables the GitHub/NSIS updater for Store
  builds and a distribution-aware desktop UI; Store editions report Microsoft
  Store-managed updates and disable GitHub update checks.
- Manual, protected Microsoft Store submission workflow using the official Store
  Developer CLI, typed confirmation, exact-commit artifact download,
  revalidation, protected `microsoft-store` environment and no automatic
  tag-triggered submission.
- CycloneDX 1.5 SBOM generation from the locked npm and Cargo dependency graphs,
  plus a dual-channel readiness, Store and owner-action evidence package.
- Authoritative Microsoft Partner Center Store identity committed in
  `packaging/msix/store-identity.json` (Package/Identity/Name
  `GYTechDigitalServicesSolu.e-MunshiDesktop`, Identity Publisher
  `CN=D2C9AE3F-0891-4B86-8DAB-2B57B876A9A9`, Store Product ID `9N2LWF9TK7SW`),
  with fail-closed config/environment/manifest identity checks.
- Production-identity unsigned MSIX candidate build/validation evidence and
  prepared Microsoft Store listing materials, including 1366×768 screenshots,
  300×300 icon, descriptions, feature list, category recommendation, privacy and
  age-rating preparation notes.
- Multi-format Windows direct-release preparation: NSIS Setup EXE, portable ZIP
  and Windows Installer MSI alongside the preserved verified Store MSIX, with
  exact asset names `e-Munshi-Desktop-Setup-v1.0.1.exe`,
  `e-Munshi-Desktop-Portable-v1.0.1.zip`, `e-Munshi-Desktop-x64-v1.0.1.msi`,
  `e-Munshi-Desktop-Store-v1.0.1.msix` and `SHA256SUMS.txt`.
- Tauri WiX MSI configuration with explicit stable Upgrade Code, MSI product
  version `1.0.1.0`, portable ZIP builder/instructions, release manifest with
  Store artifact provenance, and independent NSIS/portable/MSI/MSIX validation.
- SMK Munshi Ibrahim installer branding: SMKMIL crest icon on the NSIS Setup EXE and
  uninstaller, branded NSIS header/sidebar bitmaps and WiX MSI banner/dialog
  artwork generated from the official crest; validation extracts the actual NSIS
  installer icon and fails if it regresses to the default NSIS icon.
- DPI-native SMKMIL NSIS sidebar artwork (205×392 pixels for the default 164×314
  logical sidebar) so the crest stays crisp at 125% Windows display scaling while
  keeping the default NSIS installer pages and flow intact.
- Manual-only `Windows Release (EXE, MSI, Portable ZIP, Store MSIX)` workflow with
  pinned Store artifact provenance, protected `release` environment publication
  gate and no tag-triggered duplicate release race.

### Changed

- Release workflow now gates publication on a protected `release` environment
  approval and an explicit `RELEASE_AUTHORIZATION` matching the exact tag.
- Release assets are reverified in the publish job before publication; installer,
  portable executable and updater metadata are checked against the validated version.
- Application version advanced to 1.0.1 for the remediation release candidate.
- Windows bundle publisher metadata and the desktop About/footer presentation
  now use the GYTech | Digital Services Solutions publisher brand; copyright and
  licence ownership remain SMK Munshi Ibrahim.
- Store-channel and GitHub-channel growth/update paths are separated: direct
  NSIS installs use signed GitHub Releases; MSIX Store installs are serviced by
  Microsoft Store and never invoke the NSIS self-updater.
- Multi-format direct release candidates are built unsigned with the non-Store
  configuration; the separate `release.yml` remains the CA-issued Authenticode +
  Minisign updater gate.

### Security

- The release pipeline never skips Authenticode signing and never substitutes a
  self-signed certificate for a trusted publisher identity.
- Updater private key/password pairing is proven with a temporary signature probe
  before the Windows build. Secret values are never printed or committed.
- Microsoft Store packages are intentionally unsigned for Store ingestion;
  Microsoft Store re-signs them after certification. This does not weaken the
  GitHub direct-installer Authenticode requirement.

### Known limitations

- A trusted CA-issued Authenticode certificate is not yet provisioned on the build
  machine or in GitHub Actions; the signed release candidate remains blocked until
  the repository owner supplies it and approves the release environment.
- Physical installation, upgrade and uninstallation validation of a trusted signed
  installer has not been performed.
- No Store-certified package or Store submission/public listing has been produced.
  The Store API credentials/protected `microsoft-store` environment are configured
  by the owner, but Store certification, Store-signed package install/launch QA,
  WACK elevation and age-rating/legal/pricing fields remain outstanding.
- The multi-format unsigned direct release candidate is not Authenticode-signed;
  signed direct distribution remains blocked until a trusted certificate and
  signed `release.yml` approval path are used. System-level NSIS/MSI installation
  and uninstallation tests were not executed in the unsigned preparation
  environment, and the `release` GitHub environment is still owner-configured.

## [1.0.0] - 2026-12-20

### Added

- Initial Windows x64 Tauri 2 desktop application for the e-Munshi Digital
  Ecosystem, with a bundled React/TypeScript desktop hub.
- Branded startup splash, native metadata, production HTTPS connection check and
  first-launch hand-off to the official e-Munshi workspace.
- Dedicated WebView2 workspace window that loads
  `https://emunshi.great-site.net` directly so existing authentication, optional
  MFA, RBAC and application access remain server-enforced.
- Native desktop menu and keyboard accelerators for Desktop Home, workspace reload,
  Settings, Diagnostics, update checks, help links and About.
- DNS, TCP and certificate-verified HTTPS connection diagnostics.
- Settings for automatic workspace launch, startup update checks, update
  notifications and local session-data clearing.
- Signed updater configuration with a Minisign public key and signed GitHub Release
  workflow. Updater private key material is never committed.
- Navigation allowlist, external-browser hand-off, download guard for executable
  and script file extensions, and least-privilege Tauri capabilities.
- Window-state persistence, single-instance focusing, and optional native update
  notifications.
- GitHub Actions CI and tag-driven release workflows, checksum generation,
  portable ZIP staging and release-note generation.
- Security, architecture, installation, troubleshooting, privacy and contribution
  documentation; issue templates; contribution and security policies.
- Proprietary All Rights Reserved licence and third-party notices.

### Security

- The remote workspace and temporary session-cleaner WebView are excluded from all
  Tauri IPC capabilities. Only the bundled local hub can invoke native commands.
- Production origin is compiled into the native layer; the desktop client has no
  arbitrary origin or runtime URL setting.
- The local hub uses a restrictive Content Security Policy and a frozen prototype.
- Updater signing keys remain outside the repository and are required repository
  secrets for the release workflow.

### Known limitations

- Physically validated on Windows 11 x64; Windows 10 x64 is a supported target but
  has not yet been tested on real Windows 10 hardware.
- No Authenticode code-signing certificate is available for this release, so
  Windows SmartScreen may warn about an unknown publisher.
- An authenticated sign-in cannot be automated without real school credentials;
  manual acceptance testing with the school's e-Munshi account remains required.
- macOS and Linux builds are not provided or supported in this release.
