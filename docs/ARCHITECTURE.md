# Architecture

## 1. Context and constraints

e-Munshi Desktop is a Windows x64 client for the existing e-Munshi Digital
Ecosystem at `https://emunshi.great-site.net`. The production application is a
PHP/PDO/MySQL server-rendered web platform with existing authentication, MFA,
optional DELIMa/Google OIDC, deny-by-default RBAC, per-application access,
CSRF protection, audit logging and session policy.

Constraints that shaped the design:

- The production backend must not be rewritten, replaced, migrated or modified as
  part of a desktop release.
- The desktop must not create a second account system, credential store or
  privileged access path.
- Existing web modules must remain visible only according to server-side
  permissions.
- Production HTML is served through InfinityFree and includes an anti-bot
  JavaScript challenge and strict security headers (`frame-ancestors 'none'` in
  application responses). An iframe wrapper would be unreliable and would still
  require weakening upstream headers.
- The desktop repo must be independently maintainable and must not publish the
  production backend.
- A professional Windows installer, signed updater, offline/connectivity handling
  and reproducible build/release documentation are required.

## 2. Selected architecture

**Tauri 2 with a bundled local hub WebView and a separate remote workspace WebView.**

```mermaid
flowchart TB
    subgraph User["Windows 10/11 x64 user session"]
        subgraph Process["e-Munshi Desktop process"]
            Main["main WebViewWindow<br/>bundled hub (tauri://localhost)<br/>capability: main-window"]
            Rust["Rust core (Tauri 2)<br/>policy · settings · diagnostics · menus<br/>updater host · opener allowlist"]
            Workspace["workspace WebViewWindow<br/>https://emunshi.great-site.net<br/>no capability"]
            Cleaner["session-cleaner-* WebViewWindow<br/>hidden, same profile, no capability"]
            Config[("settings.json<br/>window-state.json")]
        end
        Browser["Default browser<br/>(allowlisted destinations)"]
    end

    Ems["Existing e-Munshi production<br/>PHP · PDO · MySQL · RBAC · audit"]
    GitHub["GitHub Releases<br/>latest.json + signed installer"]

    Main -->|"invoke: narrow commands only"| Rust
    Rust --> Config
    Rust -->|"create / show / focus with navigation policy"| Workspace
    Rust -->|"hidden same-profile cleanup when workspace is closed"| Cleaner
    Workspace -->|"HTTPS, same cookies as normal site session"| Ems
    Rust -->|"DNS/TCP/TLS/HTTPS probe; no cookies"| Ems
    Rust -->|"signed update check / install"| GitHub
    Rust -->|"menu events and workspace status"| Main
    Rust -->|"validated https/mailto"| Browser
```

The Rust core cannot read the remote DOM or session; it exchanges only typed hub
state and menu events with the local UI.

### Dual distribution channels

The same Tauri 2 application core is shipped through two intentionally separate
channels. GitHub direct installs use the NSIS installer, the Minisign-verified
GitHub updater and CA-issued Authenticode publisher signing. Microsoft Store
installs use an x64 desktop-bridge MSIX built with the Cargo `store-channel`
feature: the GitHub/NSIS updater plugin is not registered, `DesktopInfo` reports
the Store channel, and Settings/About indicate that updates are handled through
Microsoft Store.
The Store MSIX is unsigned for ingestion and re-signed by Microsoft Store after
certification. Both channels use the same fixed production origin, WebView
isolation, RBAC/server authority and local data model; no backend rewrite or
database change is introduced. See [MICROSOFT_STORE.md](MICROSOFT_STORE.md).

### Why not load the site directly as the only window?

That would reduce desktop chrome but make offline guidance, diagnostics, settings,
About and safe update UX dependent on remote HTML that is owned by the web
backend. The local hub can be tested and released without changing the production
site, and it ensures that only one WebView has native IPC access.

### Why not an iframe or an embedded HTTP proxy?

- An iframe depends on upstream `X-Frame-Options`, CSP `frame-ancestors`, cookie
  `SameSite` rules and anti-bot challenges. Upstream currently uses
  `frame-ancestors 'none'` for protected views; weakening that would be a security
  regression.
- A local rewriting proxy would terminate or intercept TLS and session cookies,
  creating a credential-handling boundary this project does not need.

### Why not Electron?

Electron is a valid option and bundles a predictable Chromium. It was not chosen
because Tauri 2 provides the needed WebView2 integration with a smaller installed
runtime, native Rust process boundary, capability-scoped IPC and first-class
Minisign updater. The tradeoff is a requirement for the MSVC C++ toolchain to
compile the Rust assets. See
[ADR 0001](adr/0001-tauri-2-desktop-shell.md).

## 3. Components

### 3.1 Bundled hub (`src/`)

- `App.tsx` owns startup state, connectivity polling, update state, page selection,
  settings/notice feedback and native-menu event subscriptions.
- `components/` contains original SVG icons, splash, sidebar, status badge, toggle
  and update banner.
- `pages/` contains Overview, Diagnostics, Settings and About.
- `lib/desktop.ts` is the typed `invoke()` boundary; `links.ts` holds the canonical
  UI destinations; `updater.ts` wraps signed updater calls; `notifications.ts`
  wraps optional local notification permission and delivery.
- `styles.css` defines the navy/gold visual system, responsive layouts, focus
  states and reduced-motion handling.

The hub is bundled into `dist/` by Vite and included in the Tauri binary. It makes
no remote requests itself during normal use; network and updater operations are
native commands.

### 3.2 Rust core (`src-tauri/src/`)

| Module | Responsibility |
| --- | --- |
| `main.rs` | Windows GUI subsystem entry point |
| `lib.rs` | Tauri builder/plugins, menu construction, native commands, workspace window and download policy |
| `policy.rs` | Fixed production origin, navigation classification (internal/auth/allowlisted external/isolated external application), hub external-link allowlist and tests |
| `models.rs` | Serde contracts with `camelCase` JSON for the hub |
| `settings.rs` | Per-user JSON load/save/fallback and tests |
| `diagnostics.rs` | DNS, TCP, rustls/HTTPS probe, InfinityFree challenge detection, connection mapping and tests |
| `workspace_init.js` | Small document-start script that converts `target=_blank` / `window.open` (including HTTP external applications) into ordinary top-level navigations for Rust to classify |

The native command surface is intentionally small:

| Command | Inputs | Output / effect |
| --- | --- | --- |
| `get_desktop_info` | none | app/Tauri/WebView version, OS, arch, fixed origin, debug/release profile |
| `get_settings` | none | saved settings or safe defaults |
| `save_settings` | typed settings object | validates serde shape, writes per-user JSON |
| `check_connection` | none | live connection report from fixed-origin diagnostics |
| `run_diagnostics` | none | DNS/TCP/HTTPS steps and overall result |
| `open_workspace` | none | creates/focuses the restricted remote window; hides hub |
| `clear_workspace_session` | none | clears WebView2 browsing data and closes workspace (or hidden same-profile cleaner) |
| `open_external_link` | URL string | validates against allowlist, then opens default browser |

There is no generic filesystem, shell, HTTP proxy, arbitrary URL fetch, process
spawn, SQL, cookie-read or evaluation command exposed to JavaScript.

### 3.3 Workspace window

- Label: `workspace`. URL: compiled `https://emunshi.great-site.net/`.
- Title: `e-Munshi — Workspace`; initial size 1280 × 840 with a 960 × 640 minimum.
- It shares the app's WebView2 profile with the hub, so successful sign-in cookies
  are available on later launches in the same Windows user profile.
- It is **not** listed in `src-tauri/capabilities/main-window.json`, so it has no
  Tauri command, event, window or plugin permissions.
- `on_navigation` applies `policy::classify_navigation`. Internal/auth pages stay
  in the workspace; allowlisted ecosystem links open in the default browser; other
  HTTP(S) external application destinations open in a new default-browser window;
  everything else is denied. `on_new_window` denies native popup windows and routes
  allowlisted links and external applications through the same native handlers.
- `on_download` blocks executable/script extensions and emits a notice to the hub;
  other downloads use WebView2's normal download behaviour.
- No custom remote JavaScript with native authority is injected. The small
  compatibility script only reroutes new-tab/top-level link requests so Rust can
  classify them.

### 3.3.1 External application hand-off

- User-added external applications linked from the e-Munshi workspace open in a
  **new default-browser window** (Chrome/Edge/Brave/Vivaldi/Opera
  `--new-window`, Firefox `-new-window`), leaving the workspace on its current
  page. This is not an embedded Tauri/WebView2 window: live testing showed a
  secondary in-app WebView2 remained at `about:blank` for idMe even though the
  site loaded normally in Chrome.
- The default browser executable is resolved from the per-user `https`
  `UserChoice` ProgId and its `shell\open\command`, then spawned directly with
  the validated URL as an argument (no shell, no `cmd /c`); `reg query` and the
  browser process use `CREATE_NO_WINDOW`. If resolution/launch fails, the Tauri
  opener plugin opens the URL in the default browser.
- Only HTTP(S) URLs with a host and without embedded credentials/userinfo are
  accepted. Non-web schemes, lookalike identity hosts and production/auth
  downgrades remain blocked by `classify_navigation`.
- External applications run in the browser's sandbox/profile, not in e-Munshi
  Desktop's WebView2 process; they receive no Tauri capability or init script and
  do not add a second WebView2 process tree to the app.
- Hub-launched links still use the narrower fixed allowlist and `open_external_link`
  is not widened. The workspace download extension guard remains on the workspace
  WebView2.
- `workspace_init.js` also injects a static reduced-motion style (stops the
  landing page's infinite `gh-drift` background animation) after observing the
  WebView2 GPU process hold ~100–130% of one CPU core; the site's own CSS already
  supports `prefers-reduced-motion`.

### 3.4 Session-cleaner view

When the workspace is already closed, `clear_workspace_session` creates a hidden,
taskbar-less window labelled `session-cleaner-<timestamp>` inside the same
WebView2 profile, calls `clear_all_browsing_data()`, then closes it. This lets the
user clear locally stored workspace cookies without reopening e-Munshi. It has no
capability entry and is not a background service.

Clearing local data does **not** revoke a server-side session record. The UI
explains that sign-out inside e-Munshi is the proper way to end the session.

### 3.5 Persistent state

- `settings.json` in the Tauri app-config directory
  (`%APPDATA%\my.edu.smkmil.emunshi.desktop` on Windows).
- Window-state plugin data in the per-user data directory (`.window-state.json`).
- WebView2 profile/cache/cookies under the user's application-data directory;
  managed by the Tauri/WebView2 runtime, not read by desktop code.
- No desktop database, local document store or school-record cache.

## 4. Key flows

### 4.1 Startup

```mermaid
sequenceDiagram
    actor User
    participant Hub as Hub (main WebView)
    participant Core as Rust core
    participant Net as Production origin
    participant WS as Workspace WebView

    User->>Hub: Launch e-Munshi Desktop
    Hub->>Hub: Render branded splash
    par Native metadata
        Hub->>Core: get_desktop_info()
    and Saved preferences
        Hub->>Core: get_settings()
    and Connectivity
        Hub->>Core: check_connection()
        Core->>Net: DNS → TCP 443 → rustls HTTPS GET /
        Net-->>Core: HTTP response / browser challenge
        Core-->>Hub: connection report
    end
    Hub->>Hub: Keep splash visible ≥ 900 ms, then fade
    alt autoOpenWorkspace is true and connection state is online
        Hub->>Core: open_workspace()
        Core->>WS: Create with fixed URL + policy closures
        Core->>Hub: Hide hub
    end
    opt checkUpdatesOnStart
        Hub->>Core: updater check via plugin
        Core-->>Hub: update metadata or none/error
    end
    WS->>Net: Load production site; complete InfinityFree challenge; existing auth
```

The connection report's `state=online` is the condition for auto-open. A degraded
response (HTTP 4xx/5xx) keeps the hub visible and shows the service issue.

### 4.2 Navigation decision

| URL shape | Decision | Effect |
| --- | --- | --- |
| `https://emunshi.great-site.net/...` | Internal | Stay in workspace |
| `https://accounts.google.com/...` | Auth | Stay in workspace for the existing DELIMa/Google OIDC flow |
| Known ecosystem HTTPS hosts/path prefixes | External | Open default browser, cancel in-window navigation |
| `https://` unknown host | Blocked | Cancel |
| `http://...` (any host) | Blocked | Cancel |
| `file:`, `javascript:`, `data:`, custom schemes | Blocked | Cancel |
| URL with username/password, non-default port or lookalike host | Blocked | Cancel |
| `mailto:admin.smkmil@gmail.com` under allowlist | External | Open default mail client |
| Other email addresses | Blocked | Cancel |

Allowed external families are documented in `policy.rs` and
[SECURITY.md](SECURITY.md). Both the hub's `open_external_link` command and the
workspace navigation handler share the same native predicate.

### 4.3 Authentication and session expiry

Authentication is deliberately absent from the desktop code except for navigation
permission through Google's OIDC host. The production login form, CSRF token,
MFA challenge, DELIMa redirect and logout are served by e-Munshi. When the server
expires a session, the workspace receives the existing login redirect. The desktop
shell does not cache credentials to restore it.

### 4.4 Updates

1. Hub calls the Tauri updater plugin (`check`, mapped to
   `plugin:updater|check`).
2. Tauri fetches the static `latest.json` from the latest stable GitHub Release.
3. If a higher version exists, the hub shows a banner and, if enabled, a local
   Windows notification.
4. Install calls `downloadAndInstall`; Tauri downloads the NSIS package, verifies
   its Minisign signature against the embedded public key, and runs the installer.
   On Windows the installer restarts the app.
5. Network/check/install errors are shown in the hub; no unsigned fallback exists.

The release pipeline requires the private key secret and fails before build if it
is missing. Updater signing is independent of Windows Authenticode code signing;
the current 1.0.0 build is not Authenticode-signed.

## 5. Security boundaries

| Boundary | Trusted side | Untrusted / lower-trust side | Control |
| --- | --- | --- | --- |
| Hub UI → Rust | Bundled local assets | Browser JavaScript in main WebView | Capability limited to `main`; typed commands; no raw file/shell/URL fetch API |
| Remote workspace → Native | Rust core | Remote production page and any content it loads | Workspace not in any capability; no IPC access |
| Workspace navigation | Fixed origin/Auth/allowlist or new default-browser window | User-clicked links, redirects, popups | Native `classify_navigation`; HTTP(S) external applications handed to default browser new window (direct spawn, no shell; opener fallback); other shapes denied |
| Workspace downloads | Document types | Executable/script content | Extension block list + user browser download path; no auto-execution |
| Update channel | Embedded Minisign public key | GitHub release network response | Signature verification by Tauri plugin; release secret required; no unsigned fallback |
| Authentication | e-Munshi server + WebView2 cookie jar | Desktop settings, hub JS | No credential storage or cookie-reading command; existing login flow unchanged |
| Hub external link opening | OS default browser | URL from hub | Native allowlist for scheme, host, path prefix, credentials and port |
| Workspace external application opening | Isolated native window or default-browser fallback | HTTP(S) URL from e-Munshi workspace | HTTP(S), host, no userinfo; no Tauri capability; navigation limited to HTTP(S); download guard applied |

Full assessment and residual risks are in
[SECURITY_ASSESSMENT.md](SECURITY_ASSESSMENT.md); implementation detail is in
[SECURITY.md](SECURITY.md).

## 6. Platform extensibility

The Rust policy, models, diagnostics and frontend are not intentionally tied to
Windows APIs. Tauri supports other desktop platforms in principle. The current
release is nevertheless **Windows x64 only**:

- packaging and icons are generated for Windows; the updater config and NSIS
  pipeline are Windows-specific;
- the WebView2 bootstrapper, Rust MSVC target and Windows paths were the only
  tested runtime;
- macOS notarisation and Linux distribution are not implemented or tested.

A future port would need separate build targets, platform packaging, updater
artifacts and platform-specific tests before any support claim is made.

## 7. Build and release topology

- Frontend and Rust jobs run independently in `.github/workflows/ci.yml`; a
  Windows build-verification job runs only after both pass.
- `.github/workflows/release.yml` triggers only on `v*` tags. It validates version
  consistency and that the commit is on `main`, runs tests and a live production
  probe, builds the signed NSIS bundle, stages assets, and publishes only after
  checksum verification.
- Signing keys live only in maintainer-controlled storage and GitHub Secrets.
- The full runbook is in [RELEASE_PROCESS.md](RELEASE_PROCESS.md).
