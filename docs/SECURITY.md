# Security Design and Controls

This document describes the controls implemented in the desktop repository. It is
not a claim of formal certification or independent penetration testing. The
assessment and residual risks are in
[SECURITY_ASSESSMENT.md](SECURITY_ASSESSMENT.md).

## 1. Security objectives

1. Do not weaken existing e-Munshi authentication, MFA, session or RBAC controls.
2. Do not expose credentials, session cookies, API secrets or private keys.
3. Keep the remote website outside the desktop native privilege boundary.
4. Allow only explicit, reviewed external destinations and downloads.
5. Deliver application updates with verified signatures and protected signing keys.
6. Minimise collected data, native permissions and installed dependencies.

## 2. Trust boundaries

| Principal / component | Trust level | Native capabilities | Notes |
| --- | --- | --- | --- |
| Bundled hub (`main` label) | Trusted local code | `main-window` capability: core defaults, updater, notification | Serves only embedded `dist/` assets |
| Tauri/Rust core | Trusted native process | OS APIs used by declared modules/plugins | No shell command execution; opener is allowlist-gated |
| Remote workspace (`workspace` label) | Untrusted for native purposes | **None** — absent from capabilities | Loads production site and its subresources; shares WebView2 cookie profile |
| Temporary `session-cleaner-*` view | Local, hidden | **None** | Only created during session clearing if workspace is closed |
| Default system browser | Outside the app | — | Opens only allowlisted destinations |
| GitHub Releases update channel | Authenticated by TLS + Minisign | Updater plugin | Private signing key never shipped |
| Existing e-Munshi production | Authoritative for identity/data | — | Enforces auth/RBAC independently |

### Capability file

`src-tauri/capabilities/main-window.json` lists exactly one window label:
`["main"]`. Its permissions are `core:default`, `updater:default` and
`notification:default`. The remote workspace label is not included, so it cannot
call custom commands or plugin commands. Do not add `"workspace"` or a wildcard to
this file. Any future native capability for the remote page would defeat the
architecture and requires an explicit design review.

`src-tauri/src/workspace_init.js` runs in the remote WebView but grants no native
authority. It only prevents `target="_blank"` and `window.open` from bypassing the
Rust navigation handler. It does not expose an IPC function or read credentials.

## 3. Production origin and navigation policy

`PRODUCTION_ORIGIN` is compiled as
`https://emunshi.great-site.net` in `src-tauri/src/policy.rs`. There is no user or
frontend setting for the origin, no environment override and no proxy option.

`classify_navigation` runs in Rust for the workspace's top-level navigations:

- **Internal:** exactly HTTPS, default port 443, no userinfo, host
  `emunshi.great-site.net`.
- **Auth:** HTTPS, default port, no userinfo, host `accounts.google.com`, for the
  existing optional DELIMa/Google OIDC redirect flow.
- **External:** known allowlisted ecosystem destinations/path prefixes on HTTPS
  default port, or exact `mailto:admin.smkmil@gmail.com`. The workspace navigation
  is cancelled and the URL is passed to the default browser.
- **External application:** any other well-formed HTTP(S) URL with a host and no
  embedded credentials. The workspace navigation is cancelled and the URL is
  opened in a **new window of the system default browser** (outside the app's
  WebView2 process/profile). This lets external applications added in e-Munshi
  display reliably without embedding untrusted sites in a Tauri webview.
- **Blocked:** non-web schemes, HTTP/HTTPS downgrades or non-default-port requests
  targeting the production or auth identity hosts, lookalike identity-host
  prefixes, embedded credentials, `file:`, `javascript:`, `data:`, `blob:`, custom
  schemes and other mailto addresses.

`on_new_window` denies native popup windows; allowlisted external links open in the
default browser, and external application URLs open in a new default-browser
window. `window.open` and blank-target links are rerouted into normal top-level
navigation so the same native handler classifies them.

### External application hand-off

`open_external_application_in_default_browser` validates the HTTP(S) shape and
opens it outside e-Munshi Desktop's WebView2 process:

- on Windows, the default browser executable is read from the user's `https`
  `UserChoice` ProgId and its `shell\open\command`. The executable is spawned
  directly (no shell / no `cmd /c`) with `--new-window` (Chromium-family) or
  `-new-window` (Firefox) and the URL as a separate argv item; `reg query` and the
  browser launch use `CREATE_NO_WINDOW`;
- if registry resolution or launch fails, the Tauri opener plugin opens the URL
  in the default browser;
- the validation never widens the hub allowlist or accepts non-HTTP(S) schemes.

The external site runs in the browser's sandbox/profile, not in the app's
WebView2 profile: no Tauri commands, events, updater, notification or filesystem
permission are exposed, and it adds no secondary WebView2 process tree. The
earlier `external-app-*` in-app windows/labels were removed because live testing
showed WebView2 left the idMe target at `about:blank`.

`workspace_init.js` additionally injects a `prefers-reduced-motion`-equivalent
static style (no CSS animations) into the trusted workspace. The e-Munshi public
landing page's infinite `gh-drift` background animation had kept the shared
WebView2 GPU process at about one full CPU core; disabling animations reduced it
to low single digits while preserving page functionality.

`open_external_link` from the hub uses `validate_external_url`, which requires the
same fixed allowlist. It does not accept arbitrary HTTPS URLs even from the trusted
hub. The wider HTTP(S) external-application rule applies only to navigation
requests initiated inside the trusted e-Munshi workspace, and never grants Tauri
capabilities to the destination; it now runs in the default browser instead of
an in-app webview.

### External allowlist families

| Scheme / host | Allowed path or address |
| --- | --- |
| `https://github.com` | Paths beginning `/admin-smkmil/emunshi` |
| `https://ps-smkmil.great-site.net` | `/` and subpaths (independent school LMS) |
| `https://www.facebook.com` | `/share/1FaL7A86jx…` official public-share prefix |
| `https://t.me` | `/infomunshi…` official Telegram channel |
| `https://www.google.com` | `/maps/search…` school-location search |
| `mailto:` | Exact `admin.smkmil@gmail.com` support address |

No query-string secret is accepted or added by the desktop. The allowlist is
covered by Rust unit tests for lookalike, downgrade, userinfo, port and
non-allowlisted inputs.

## 4. Local hub content security

- Local assets are bundled by Vite and served by Tauri's app protocol.
- CSP in `src-tauri/tauri.conf.json`:
  `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
  img-src 'self' data:; font-src 'self'; connect-src 'self' ipc:
  http://ipc.localhost https://ipc.localhost; frame-src 'none'; object-src 'none';
  base-uri 'self'; form-action 'none'`.
- `unsafe-inline` is limited to styles (for small dynamic progress widths); scripts
  remain self-only. There are no remote scripts, analytics or fonts in the hub.
- Tauri's `freezePrototype` is enabled to reduce prototype-pollution surface in the
  local WebView.
- The hub accepts no HTML from native responses; React renders text safely. Update
  release notes from the network are rendered as text, truncated, not as HTML.
- No developer tools are shipped in release builds.

## 5. Native command and plugin surface

Custom commands are listed in [ARCHITECTURE.md](ARCHITECTURE.md). Inputs are
limited to a typed settings object and a single URL string on the allowlist. No
command accepts a filesystem path, shell command, origin, arbitrary URL for fetch,
JavaScript snippet or SQL.

Plugins and their purpose:

| Plugin | Purpose | Exposed to |
| --- | --- | --- |
| `tauri-plugin-updater` | Fetch signed manifest, verify signature, install | Hub only |
| `tauri-plugin-notification` | Optional local update notification | Hub only |
| `tauri-plugin-opener` | Open validated URLs in default browser/mail client | Rust calls; **not** granted to JavaScript |
| `tauri-plugin-window-state` | Save/restore window size and position | Rust lifecycle |
| `tauri-plugin-single-instance` | Focus existing instance instead of spawning another | Rust lifecycle |

The app does not use a shell plugin, filesystem plugin, SQL plugin, HTTP server or
browser-extension support.

## 6. Session and credential handling

- No desktop code asks for, receives, logs or persists an e-Munshi password, MFA
  secret, CSRF token or session cookie.
- Sign-in happens on the server-rendered production pages inside WebView2.
- Cookies are stored by the WebView2 runtime in the app's per-user profile. The hub
  has no cookie-reading command; Rust never reads them.
- Session expiry is enforced by the existing backend, which redirects to the login
  page. The desktop shell does not restore expired sessions or hold a second token.
- Logout is performed by the existing e-Munshi **Sign out** action (CSRF-protected
  POST). The desktop "Clear local session data" action clears local WebView2
  cookies/data; it is not a substitute for server-side logout and does not claim to
  revoke the server session record.
- No credentials are stored in plaintext by this app. `settings.json` contains only
  the three booleans documented in the README.

## 7. Download handling

`on_download` in `src-tauri/src/lib.rs` refuses requested download URLs whose
percent-decoded final filename ends in a high-risk executable/script extension:
`appx`, `appxbundle`, `bat`, `cmd`, `com`, `cpl`, `exe`, `hta`, `img`, `iso`, `jar`,
`js`, `jse`, `lnk`, `msi`, `msix`, `msixbundle`, `msp`, `pif`, `ps1`, `psd1`, `psm1`,
`reg`, `scr`, `vbe`, `vbs`, `wsf`, `wsh`.

Blocked requests are cancelled and a message is sent to the hub. Ordinary
documents (PDF, XLSX, DOCX, CSV, images and others) are allowed to use WebView2's
normal download flow into the user's Downloads folder. Downloads are not executed
by the application.

This extension guard is defence in depth, not an antivirus or content scanner. A
renamed binary is not detected at the byte level. School endpoint protection,
browser download policy and user judgement still apply.

## 8. Update authenticity and release security

Two independent signing systems are mandatory for the 1.0.1 remediation candidate:

- **Tauri updater / Minisign:** Tauri checks `latest.json` from the latest stable
  GitHub Release and verifies the NSIS package's Minisign signature with the public
  key compiled into `src-tauri/tauri.conf.json`. The private key is held only in
  maintainer-controlled storage and GitHub Actions Secrets. The release workflow
  requires both `TAURI_SIGNING_PRIVATE_KEY` and
  `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, validates their shape, and runs a
  non-destructive probe proving the key/password pair verifies against the
  committed public key before building. The updater signature is applied **after**
  the final Authenticode signing because it covers the complete installer bytes.
- **Windows Authenticode:** the application binary is signed first, bundled into
  NSIS without binary patching (so the embedded binary keeps its signature), then
  the final installer is signed. `AUTHENTICODE_PFX_BASE64` and
  `AUTHENTICODE_PFX_PASSWORD` are repository secrets; the PFX must contain one
  currently valid Code Signing certificate with the Code Signing EKU and a chain to
  a trusted CA. `AUTHENTICODE_EXPECTED_PUBLISHER` must match its subject and
  `AUTHENTICODE_TIMESTAMP_URL` supplies the RFC 3161 timestamp service (DigiCert
  default). Signing uses SHA-256 file digest and SHA-256 RFC 3161 timestamping.
  The PFX is written only to an ACL-restricted ephemeral directory under the runner
  temp path and removed in a `finally` block; password/key material is never
  printed.
- **Independent verification:** after signing, each Windows executable is checked
  with `Get-AuthenticodeSignature` (`Valid`), timestamp presence, publisher match,
  trusted chain, and `signtool verify /pa /all`. The updater signature is verified
  independently with `src-tauri/examples/verify-updater-signature.rs` against the
  committed public key. The staged installer, portable executable inside the ZIP,
  `latest.json`, notes and `SHA256SUMS.txt` are rechecked in the publish job after
  artifact download. Any missing credential or failed check aborts; there is no
  unsigned/self-signed fallback, `continue-on-error`, or `|| true` bypass.
- **Publication authorization:** `release.yml` runs only for `v*` tags, requires the
  tag commit to be an ancestor of `main`, and validates SemVer consistency across
  manifests, changelog, app fallback version and release-notes placeholders. The
  build job is read-only. Only the publish job has `contents: write`, and it is
  gated by a protected `release` environment with required reviewers plus a
  repository variable `RELEASE_AUTHORIZATION` equal to the exact tag. A successful
  build alone therefore never publishes a Release.
- **Historical v1.0.0 candidate:** the existing local 1.0.0 candidate was not
  Authenticode-signed and is not eligible for this remediated release. The
  remediated pipeline fails closed until a trusted certificate is provisioned;
  self-signed certificates are rejected by chain verification and test helpers are
  clearly test-only.
- **Microsoft Store MSIX channel:** `.github/workflows/store-package.yml` builds a
  separate x64 desktop-bridge MSIX with the `store-channel` Cargo feature, which
  does not register the GitHub/NSIS updater. The manifest uses only the
  `runFullTrust` restricted capability and the committed authoritative Partner
  Center identity in `packaging/msix/store-identity.json`. `scripts/store/MsixTools.ps1`
  enforces those expected values and rejects differing config/environment/manifest
  identity. `scripts/store/validate-msix.ps1` checks expected
  identity/publisher, version/architecture, icon dimensions, executable version,
  required resources, absence of extra protocol/file extensions and AppxBlockMap
  full-file SHA-256 hashes. The package is intentionally unsigned for Store
  ingestion (validator rejects an `AppxSignature.p7x` development signature);
  Microsoft Store re-signs after certification. This does **not** replace the
  Authenticode requirement for GitHub direct installers.
- **Store submission control:** `.github/workflows/store-submission.yml` is
  `workflow_dispatch` only, uses protected environment `microsoft-store` with
  required reviewers, requires typed `SUBMIT <version>` confirmation and
  Partner Center API secrets, downloads and revalidates the exact-commit verified
  `store-msix` artifact, and uses the official Microsoft Store Developer CLI.
  Tag pushes never submit to Store; first publication is an owner action in
  Partner Center. The workflow has no GitHub write permission and never touches a
  GitHub Release.
- **Multi-format unsigned Windows release:** `.github/workflows/windows-release.yml`
  is manual-only and builds NSIS EXE, WiX MSI and portable ZIP without enabling
  Store-channel behavior. Those direct packages are unsigned and may trigger
  SmartScreen; checksums are integrity data, not signatures. It downloads the
  pinned verified Store artifact from run `50654856329` and refuses a different
  SHA-256/size instead of rebuilding it. Publication is a separate job requiring
  `publish_release=true`, an existing matching `release_tag` and protected
  `release` environment approval; it re-verifies downloaded assets and refuses to
  overwrite an existing GitHub Release. The separate tag-triggered signed
  `release.yml` remains the Authenticode + Minisign updater gate.

## 9. Secrets, dependencies and supply chain

- `.gitignore` excludes `.env`, keys, certificates, build output and the
  repository-root generated `/release/` staging directory. The root-anchored rule
  keeps `scripts/release/` signing and verification helpers tracked.
- `scripts/check-secrets.mjs` scans non-ignored project files for private-key
  blocks, common provider tokens, credential-bearing database URLs, non-empty
  signing-secret assignments and secret-like filenames. Findings print paths and
  classes only, never matched values.
- `npm ci` uses the committed lockfile. `npm audit --audit-level=high` runs in CI
  and release jobs. `cargo audit --file src-tauri/Cargo.lock` runs in CI against
  the RustSec advisory database.
- `npm run validate` runs version/workflow/lint/typecheck/unit/release-gate/
  signature/build/secret checks locally. `scripts/release/tests/` covers missing
  updater secrets, invalid/tampered signatures, missing/untrusted Authenticode
  credentials, tag/version drift, missing assets and bad checksums/metadata.
- Dependabot monitors npm, Cargo and GitHub Actions weekly.
- Third-party dependencies are kept deliberately small; see
  [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md). No CDN-hosted libraries are
  loaded at runtime.
- Source scans do not replace GitHub secret scanning, branch protection or
  organisation-level repository rules; enable those in repository settings where
  available.

## 10. Security event visibility and logging

The hub shows user-facing errors for connection checks, workspace creation,
settings save, diagnostics, update check/install and blocked downloads. The release
binary is a Windows GUI application and does not write a plaintext diagnostic log
containing URLs, cookies or page content. Native error text is bounded to 280
characters before display in the hub. No telemetry is transmitted.

For incident response, the school's existing e-Munshi audit and server logs remain
the authoritative record of sign-in, authorization and school-record activity. The
desktop client does not alter or duplicate those audit events.

## 11. Hardening checklist for future changes

- Keep `main` the only label in capabilities.
- Keep the production origin fixed and reviewed in `policy.rs`; never add a
  user-editable origin.
- Do not disable `rustls`/certificate validation or add an insecure HTTP fallback.
- Do not add raw shell, filesystem, cookie, proxy or arbitrary-fetch commands.
- Do not load remote scripts into the local hub.
- Re-run policy tests before changing allowlists; add tests for each new host/path.
- Rotate the signing key only with a documented migration plan.
- Provision a legitimate CA-issued Authenticode certificate and complete signed
  Windows install/upgrade/uninstall/reinstall, Windows 10 and authenticated manual
  acceptance testing before claiming enterprise-grade trust or full platform
  qualification. See `reports/release-remediation/`.
