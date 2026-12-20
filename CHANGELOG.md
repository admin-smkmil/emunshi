# Changelog

All notable changes to e-Munshi Desktop are recorded in this file. The project uses
[Semantic Versioning](https://semver.org/) and [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
principles. Release tags use the `vMAJOR.MINOR.PATCH` form.

## [Unreleased]

No unreleased changes are recorded yet.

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
