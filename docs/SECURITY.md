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
- **External:** only known ecosystem destinations/path prefixes, or exact
  `mailto:admin.smkmil@gmail.com`. The navigation is cancelled and the URL is
  passed to the default browser.
- **Blocked:** everything else, including HTTP, unknown HTTPS hosts, lookalike
  domains, embedded credentials, non-default ports, `file:`, `javascript:`,
  `data:`, `blob:`, custom schemes and other mailto addresses.

`on_new_window` denies all popup windows and opens only allowlisted external URLs in
the default browser. `window.open` and blank-target links are rerouted into normal
top-level navigation so the same native handler classifies them.

`open_external_link` from the hub uses `validate_external_url`, which requires the
same allowlist. It does not accept arbitrary HTTPS URLs even from the trusted hub.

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

- Tauri's updater checks `latest.json` from the latest stable GitHub Release of the
  repository and verifies the NSIS package's Minisign signature with the public key
  compiled into `tauri.conf.json`.
- The private key exists only on maintainer-controlled storage and in GitHub
  Actions Secrets. It is never committed, printed by the staging script or
  embedded in the app.
- `release.yml` checks that `TAURI_SIGNING_PRIVATE_KEY` is present and fails before
  build if absent. Signing/packaging errors fail the job; no unsigned fallback is
  published.
- The release workflow runs only for `v*` tags; validates SemVer agreement across
  manifests/changelog; requires the tag commit to be an ancestor of `main`; runs
  quality, UI, Rust, live reachability, audit and secret checks; builds the signed
  package; stages assets; verifies SHA-256 checksums; then a separate publish job
  with `contents: write` creates the GitHub Release.
- CI and build jobs have read-only repository permissions. Release publication does
  not occur if critical checks fail.
- Updater signing is separate from Windows Authenticode. The 1.0.0 binary is not
  Authenticode-signed; this is visible to users through SmartScreen and documented
  as an outstanding release-engineering task.

## 9. Secrets, dependencies and supply chain

- `.gitignore` excludes `.env`, keys, certificates, release output, build output
  and local reports.
- `scripts/check-secrets.mjs` scans non-ignored project files for private-key
  blocks, common provider tokens, credential-bearing database URLs, non-empty
  signing-secret assignments and secret-like filenames. Findings print paths and
  classes only, never matched values.
- `npm ci` uses the committed lockfile. `npm audit --audit-level=high` runs in CI
  and release jobs. `cargo audit --file src-tauri/Cargo.lock` runs in CI against
  the RustSec advisory database.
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
- Obtain Authenticode signing and complete Windows 10 and authenticated manual
  acceptance testing before claiming enterprise-grade trust or full platform
  qualification.
