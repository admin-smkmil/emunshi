# Changelog

All notable changes to e-Munshi Desktop are recorded in this file. The project uses
[Semantic Versioning](https://semver.org/) and [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
principles. Release tags use the `vMAJOR.MINOR.PATCH` form.

## [Unreleased]

No unreleased changes are recorded yet.

## [1.0.1] - 2026-12-21

### Added

- Fail-closed Windows Authenticode release controls: CA-issued Code Signing
  credential validation, SHA-256 signing with RFC 3161 timestamping, publisher
  identity enforcement, independent signature and certificate-chain verification.
- Separate, reproducible Minisign updater signing over the final Authenticode-signed
  installer, with key correspondence checks against the committed public key.
- Automated negative tests for missing signing credentials, invalid signatures,
  untrusted certificates, mismatched versions and incorrect checksums, plus
  release workflow static validation.
- Manually triggered, read-only preflight candidate workflow that builds an
  explicitly labeled `UNSIGNED-CANDIDATE`, signs/verifies the updater artifact,
  checks checksums and metadata, uploads internal Actions artifacts only and has
  no GitHub Release publication path.
- Release remediation evidence reports and a Windows installation, upgrade,
  uninstall and reinstallation QA plan.

### Changed

- Production Release is no longer triggered by pushing a `v*` tag. It requires
  manual `workflow_dispatch` from `main` with an exact immutable `release_tag`,
  protected `release` environment approval and `RELEASE_AUTHORIZATION` matching
  that exact tag.
- Release assets are reverified in the publish job before publication; installer,
  portable executable and updater metadata are checked against the validated version.
- Application version advanced to 1.0.1 for the remediation release candidate.

### Security

- The release pipeline never skips Authenticode signing and never substitutes a
  self-signed certificate for a trusted publisher identity.
- Updater private key/password pairing is proven with a temporary signature probe
  before the Windows build. Secret values are never printed or committed.

### Known limitations

- A trusted CA-issued Authenticode certificate is not yet provisioned on the build
  machine or in GitHub Actions; the signed release candidate remains blocked until
  the repository owner supplies it and approves the release environment.
- Physical installation, upgrade and uninstallation validation of a trusted signed
  installer has not been performed.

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
