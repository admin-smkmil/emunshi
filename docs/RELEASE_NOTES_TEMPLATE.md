# e-Munshi Desktop {{TAG}} — {{RELEASE_CLASS}}

Release date: {{DATE}}  
Tag: `{{TAG}}`  
Application version: `{{VERSION}}`

## Release overview

e-Munshi Desktop is the Windows companion for the **e-Munshi Digital Ecosystem** of
SMK Munshi Ibrahim. It provides a focused desktop hub, a dedicated WebView2
workspace for the existing production platform, connection diagnostics, and
signed application updates. Authentication, role-based access control (RBAC),
application access and school records remain on the existing e-Munshi service;
the desktop client does not replace or extend them.

## New features

- Branded startup splash with native metadata and a live HTTPS connection check.
- Desktop hub with Overview, Diagnostics, Settings and About pages.
- Dedicated e-Munshi workspace window using the fixed production origin
  `https://emunshi.great-site.net`.
- Existing username/password, optional MFA and optional DELIMa/Google sign-in
  workflows continue to run inside the workspace.
- Server-side RBAC and per-application access remain authoritative. The desktop
  shell does not hardcode roles, permissions or application entitlements.
- Native Windows menu for Desktop Home, workspace reload, diagnostics, update
  checks, documentation, issue reporting and About.
- DNS, TCP port 443 and certificate-verified HTTPS diagnostics.
- Optional signed-update checks at startup and from Settings.
- Optional Windows notification when an update is found.
- Secure updater signature verification through the configured Minisign public key.
- Download guard that blocks executable/script file extensions from downloading
  inside the workspace.
- Local session-data clearing from Settings; normal sign-out remains available
  inside e-Munshi.
- External-link allowlist: known school/ecosystem links open in the default browser.
- Window size and position are remembered between launches.
- Single-instance behaviour: launching again focuses the existing workspace or hub.

## Improvements

This remediation release hardens the Windows release pipeline. The application
binary, NSIS installer and portable executable must carry a trusted Authenticode
signature before this release can be published. The updater signature is applied
over the final signed installer and verified independently against the existing
configured Minisign public key.

The same source also prepares a separate x64 Microsoft Store MSIX with the GitHub
updater disabled. Store packages are unsigned for Store ingestion and are
re-signed by Microsoft Store after certification; a Store submission is manual,
protected and is not performed by a tag build. The authoritative Partner Center
identity is committed and checked fail-closed; Store API credentials, protected
approval, listing/rating/legal fields and certification remain owner actions.

## Security information

- Production navigation is fixed to HTTPS and the compiled e-Munshi origin.
- HTTP, lookalike hosts, embedded credentials, non-default ports, `file:`,
  `javascript:`, `data:` and unknown custom schemes are blocked.
- The remote workspace and temporary session-cleaner view receive no Tauri IPC
  capability. Only the bundled local hub can call the narrow command set.
- No password, session cookie, API key, OAuth secret or database credential is
  embedded, logged or placed in desktop configuration.
- The local hub uses a restrictive Content Security Policy and a frozen prototype.
- Update packages are accepted only after Minisign signature verification. The
  release workflow refuses to build or publish if updater signing secrets are
  unavailable, if the key/password probe cannot be verified against the committed
  public key, or if any mandatory verification fails.
- The Windows application binary, NSIS installer and portable executable are
  Authenticode-signed with a CA-issued Code Signing certificate, SHA-256 file
  digests and RFC 3161 trusted timestamps. Verify the publisher identity and
  signature status before installation. Never bypass or disable SmartScreen.

## Known limitations

- Windows 10 x64 is a supported target, but this release was physically validated
  only on Windows 11 x64. Windows 10 validation remains an outstanding QA task.
- macOS and Linux are not built, packaged or supported in this release.
- An automated end-to-end sign-in cannot be run without real school credentials.
  Authentication and RBAC enforcement were not modified by this project; the live
  production reachability probe and the desktop authentication hand-off were
  validated separately. Manual authenticated acceptance testing remains required.
- Trusted Authenticode signing and physical installation/upgrade validation are
  mandatory release gates; this release candidate must not be published until the
  owner provisions the production signing credential and the protected release
  environment approval is granted.
- The current stable tag remains `v1.0.0`; this remediation candidate is `v1.0.1`
  and must receive a new tag only after owner review, merge and release approval.
- The production-identity unsigned Microsoft Store MSIX candidate is not yet
  submitted, Store-certified or publicly listed; Store API credentials, protected
  `microsoft-store` approval, Store listing/rating/legal confirmation and
  Store-signed installation QA remain owner actions.
- Offline use of school records is intentionally not supported. The workspace
  requires a live HTTPS connection to e-Munshi.
- If the upstream site changes its sign-in or navigation requirements, desktop
  navigation allowlists may need a reviewed update.
- The download guard blocks executable/script extensions as a defence-in-depth
  measure. It does not replace endpoint protection or antivirus policy.
- Automatic in-app updates require the GitHub Release assets and configured
  updater signing secrets. The portable ZIP is updated manually.
- No system tray mode is included in this release.

## Installation

1. Download `{{INSTALLER}}` from this release.
2. Compare its SHA-256 with the value below or with `SHA256SUMS.txt`.
3. Verify the Authenticode publisher and signature:
   `Get-AuthenticodeSignature .\{{INSTALLER}}` must report `Valid`, a trusted
   certificate chain, a trusted timestamp and the expected publisher identity.
4. Run the installer as a normal user. The default installation is per-user and
   does not require administrator rights.
5. Launch **e-Munshi Desktop** from the Start menu. On first launch, the desktop
   hub checks the connection and opens the official workspace automatically when
   the connection is healthy.
6. Sign in inside the e-Munshi workspace with the school account already issued
   to you. If your account uses MFA, complete the existing challenge.

For offline deployment, `{{ZIP}}` contains the release executable and governance
documents. Verify its hash before extracting it. The portable copy is updated by
replacing it with a later verified release.

Detailed instructions: <https://github.com/admin-smkmil/emunshi/blob/main/docs/INSTALLATION.md>

## Supported platforms

- Windows 11 x64 — target platform; signed 1.0.1 candidate installation must be
  validated on Windows 11 x64 before publication.
- Windows 10 x64 (version 1809 or later) — target platform, not physically tested
  in this release cycle.
- WebView2 Runtime — the installer embeds a bootstrapper if the runtime is absent.
- Internet access over HTTPS to `https://emunshi.great-site.net` is required.

## Upgrade and removal

For this patch release, upgrade testing starts from the last supported installed
baseline (v1.0.0) on a clean QA machine. Use **Settings → Check for updates** or
install the newer NSIS installer over the existing per-user installation. Settings
and the workspace WebView2 profile must be preserved unless explicitly cleared or
uninstalled. Physical upgrade and user-data preservation evidence is required
before publication (see `reports/release-remediation/WINDOWS_QA_PLAN.md`).

Uninstall from **Settings → Apps → Installed apps → e-Munshi Desktop**, or use
the Start menu uninstall entry. Uninstalling removes the application; WebView2
profile data may remain under the Windows user application-data directory and
can be removed by clearing local session data first or by an administrator.

## Checksums

{{CHECKSUM_TABLE}}

The complete list, including `RELEASE_NOTES.md` and the installer's `.sig` file,
is in `SHA256SUMS.txt`.

## Documentation and support

- Repository: <https://github.com/admin-smkmil/emunshi>
- Installation: <https://github.com/admin-smkmil/emunshi/blob/main/docs/INSTALLATION.md>
- Troubleshooting: <https://github.com/admin-smkmil/emunshi/blob/main/docs/TROUBLESHOOTING.md>
- Security policy: <https://github.com/admin-smkmil/emunshi/blob/main/SECURITY.md>
- Support: <https://github.com/admin-smkmil/emunshi/blob/main/SUPPORT.md> or
  <mailto:admin.smkmil@gmail.com>

Copyright © 2026 SMK Munshi Ibrahim. All Rights Reserved. See `LICENSE` and
`THIRD_PARTY_NOTICES.md`.
