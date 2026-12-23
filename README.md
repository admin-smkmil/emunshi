<p align="center">
  <img src="assets/branding/smkmil-crest.png" alt="SMK Munshi Ibrahim school crest" width="112" />
</p>

<h1 align="center">e-Munshi Desktop</h1>

<p align="center">
  The official Windows companion for the <strong>e-Munshi Digital Ecosystem</strong><br />
  SMK Munshi Ibrahim · Labis, Johor, Malaysia
</p>

<p align="center">
  <a href="https://github.com/admin-smkmil/emunshi/releases">Releases</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="SECURITY.md">Security</a> ·
  <a href="SUPPORT.md">Support</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <a href="https://get.microsoft.com/installer/download/9n2lwf9tk7sw?referrer=appbadge" target="_self">
    <img src="https://get.microsoft.com/images/en-us%20dark.svg" width="200" alt="Get it from Microsoft Store" />
  </a>
</p>

<p align="center">
  <a href="https://apps.microsoft.com/detail/9N2LWF9TK7SW">e-Munshi Desktop on Microsoft Store</a>
</p>

> **Release status — 23 December 2026:** **e-Munshi Desktop v1.0.3** is the latest
> published GitHub Release: [v1.0.3 Release notes](https://github.com/admin-smkmil/emunshi/releases/tag/v1.0.3).
>
> - **GitHub Releases history:** **v1.0.3** is latest; **v1.0.2** and **v1.0.1**
>   are previous published Releases. The historical `v1.0.0` tag remains unchanged
>   at `6164b2e…` and has **no GitHub Release**; v1.0.0 and older are not published
>   releases.
> - **Assets:** NSIS Setup EXE, Portable ZIP, x64 MSI, verified Store MSIX,
>   `SHA256SUMS.txt`, `release-manifest.json` and `RELEASE_NOTES.md`.
> - **What's fixed in 1.0.3:** all external applications added in e-Munshi now open
>   reliably in a new default-browser window (Chrome/Edge/Brave/Vivaldi/Opera
>   `--new-window`, Firefox `-new-window`) outside e-Munshi Desktop's WebView2
>   process, leaving the workspace on its current page. The former secondary in-app
>   WebView2 window stayed blank for these sites. The workspace now also injects a
>   reduced-motion style that stops the heavy `gh-drift` background animation,
>   reducing idle GPU/CPU to low single digits.
> - **Signing:** direct NSIS/portable/MSI packages are currently **unsigned**
>   because no trusted CA-issued Authenticode credential is configured; Windows may
>   show Unknown publisher/SmartScreen. Checksums are not publisher signatures and
>   do not replace Authenticode; do not bypass SmartScreen. The separate signed
>   `release.yml` remains the Authenticode + Minisign updater gate.
> - **Microsoft Store:** **available now on the Microsoft Store:**
>   [e-Munshi Desktop](https://apps.microsoft.com/detail/9N2LWF9TK7SW)
>   (Store Product ID `9N2LWF9TK7SW`; public Store presence currently serves
>   v1.0.2). The **v1.0.3 Store update was submitted for Microsoft certification
>   on 23 December 2026** (Submission 3, ID `1152921505702808588`): package
>   Validated, Store listing What's new updated, current stage **In certification /
>   Pre-processing**. The public Store page will reflect v1.0.3 only after
>   Microsoft Store certification and rollout.
> - **Verification:** v1.0.3 assets are from merged-main CI run `51282100846`
>   artifact `windows-release-candidate` (ID `17641830604`, digest
>   `sha256:fe61d3f6b4edab7fbe9ba4e2f2ffd7900e2743a064baf7f4e2955e835403e8fc`)
>   and passed staged independent validation (69 checks, 0 failures).
>
> See [docs/RELEASE_STATUS.md](docs/RELEASE_STATUS.md) for the current release
> record and the [v1.0.3 release notes](docs/releases/v1.0.3.md). The v1.0.0 tag is
> not moved, recreated or reused.

## Overview

**e-Munshi Desktop** is a native Windows application that gives staff a focused,
consistent front door to the established e-Munshi web platform. It is not a
website shortcut and it is not a replacement backend. The desktop hub handles
startup, connectivity, diagnostics, settings and signed updates; the live
e-Munshi workspace opens in a separate, restricted WebView2 window and remains the
only place where sign-in and school work happen.

The desktop client was engineered as an independent repository so that desktop
changes can be released without publishing or modifying the production PHP/MySQL
codebase. The existing e-Munshi platform remains the single authority for
authentication, sessions, roles, application access, audit and school records.

## Screenshots

The images below are captured from the real React hub using the browser-side
native-IPC mock used by the UI test suite. They show the shipped interface, not
mockups; the native title bar and WebView2 workspace are not part of these
captures.

![e-Munshi Desktop hub — connected overview](assets/screenshots/hub-overview.png)

| Startup splash | Connection diagnostics |
| --- | --- |
| ![Startup splash](assets/screenshots/startup.png) | ![Connection diagnostics](assets/screenshots/hub-diagnostics.png) |
| **Settings** | **About** |
| ![Settings page](assets/screenshots/hub-settings.png) | ![About page](assets/screenshots/hub-about.png) |

The compact 1024 × 720 layout is also captured at
[`assets/screenshots/hub-overview-1024.png`](assets/screenshots/hub-overview-1024.png).

## Features

- **Branded startup experience** — official school crest, e-Munshi identity,
  native version metadata and a live connection check before hand-off.
- **Existing authentication, unchanged** — username/password, optional MFA and
  optional DELIMa/Google sign-in remain inside the official e-Munshi workspace.
  The desktop shell never receives or stores your credentials.
- **Server-enforced RBAC** — navigation and buttons are never the access boundary.
  The workspace loads the real site, and the server continues to enforce roles and
  per-application access.
- **Dedicated workspace window** — the production origin opens in its own WebView2
  window with a reviewed navigation allowlist and no Tauri IPC privileges.
- **Connection status and recovery** — startup, manual and periodic HTTPS checks;
  OS offline/online events; clear offline state and retry guidance.
- **Connection diagnostics** — DNS, TCP port 443 and certificate-verified HTTPS
  results with latency and user-readable detail.
- **Desktop settings** — workspace auto-open, startup update checks, optional
  update notifications and local session-data clearing, saved per Windows user.
- **Signed updates** — Minisign-verified updater artifacts from GitHub Releases,
  with optional Windows notifications when an update is available.
- **Desktop integration** — native menu, remembered window size/position,
  single-instance focus behaviour, allowlisted ecosystem links in the default
  browser, and user-added external applications in a new default-browser window.
- **Download guard** — executable/script file types are refused as a
  defence-in-depth measure; ordinary document downloads are handed to WebView2.
- **Least-privilege security** — no embedded API credentials, no telemetry, no
  local school-record database, strict local CSP, frozen prototype and no
  unrestricted shell or filesystem access.

## System requirements

### Supported and targeted platforms

| Platform | Architecture | Status |
| --- | --- | --- |
| Windows 11 x64 | x86_64 / AMD64 | **Validated** in the 1.0.0 cycle |
| Windows 10 x64, version 1809 or later | x86_64 / AMD64 | **Supported target; physical Windows 10 validation outstanding** |
| macOS / Linux | — | Not built, not supported, no compatibility claim |

### Required for the installed application

- Windows 10 x64 (1809+) or Windows 11 x64.
- Microsoft Edge WebView2 Runtime. The NSIS installer embeds a bootstrapper and
  installs it silently if it is missing.
- An HTTPS internet connection to `https://emunshi.great-site.net`.
- An existing e-Munshi account with whatever permissions your role requires.

### Required for development and packaging

- Node.js 24 LTS or later and npm 11+.
- Rust stable with the `x86_64-pc-windows-msvc` target, plus `rustfmt` and `clippy`
  components.
- Visual Studio 2022 Build Tools with the **Desktop development with C++**
  workload and a Windows 10/11 SDK.
- Git and PowerShell 5.1+ (PowerShell 7 is also suitable).
- Google Chrome for the Playwright UI suite, or install Playwright Chromium and
  adjust `playwright.config.ts`.

## Download

Production direct downloads are published only as GitHub Release assets:

**<https://github.com/admin-smkmil/emunshi/releases>**

**Latest GitHub Release: [v1.0.1](https://github.com/admin-smkmil/emunshi/releases/tag/v1.0.1).**
Published GitHub Releases begin at **v1.0.1**. The historical `v1.0.0` tag has
**no GitHub Release**; v1.0.0 and older are not published releases. The v1.0.1
Release contains these exact assets:

| Asset | Purpose |
| --- | --- |
| `e-Munshi-Desktop-Setup-v1.0.1.exe` | NSIS x64 per-user installer; direct multi-format release |
| `e-Munshi-Desktop-Portable-v1.0.1.zip` | Portable x64 folder with instructions; extract and run `e-Munshi-Desktop.exe` |
| `e-Munshi-Desktop-x64-v1.0.1.msi` | Windows Installer x64 MSI; alternate installer to the EXE — install one, not both |
| `e-Munshi-Desktop-Store-v1.0.1.msix` | Preserved verified unsigned Store MSIX from Actions run `50654856329`; manual Store upload/certification pending |
| `SHA256SUMS.txt` | SHA-256 checksums for all release assets and metadata |
| `release-manifest.json` | Version, sizes, hashes, signing state and Store provenance |
| `RELEASE_NOTES.md` | Release-specific notes, installation/signing disclosure and limitations |

Always compare the downloaded installer or portable ZIP with `SHA256SUMS.txt`
before running it.

The NSIS Setup EXE and uninstaller use the SMKMIL school-crest icon, and the NSIS
and MSI installer pages use SMKMIL-branded header/sidebar/dialog artwork. The
NSIS welcome/finish sidebar is DPI-native (205×392 pixels for the default
164×314 logical control) so the school crest stays clear at 125% display scaling;
the default NSIS pages and installer flow remain unchanged. The
normal Windows Installer association icon remains on the `.msi` file itself; the
installed application, shortcuts and Add/Remove Programs entry use the crest.

```powershell
Get-FileHash -Algorithm SHA256 .\e-Munshi-Desktop-Setup-v1.0.1.exe
Get-Content .\SHA256SUMS.txt
Get-AuthenticodeSignature .\e-Munshi-Desktop-Setup-v1.0.1.exe |
  Format-List Status, StatusMessage, SignerCertificate, TimeStamperCertificate
```

Direct packages from the unsigned multi-format `windows-release.yml` workflow are
**not Authenticode-signed** unless release signing evidence says otherwise. Check
the current release notes; never treat checksums as signatures or bypass
SmartScreen. The separate signed `release.yml` updater release remains gated on a
CA-issued Authenticode credential and Minisign secrets.

### Microsoft Store channel

**Available now on the Microsoft Store:**
[e-Munshi Desktop](https://apps.microsoft.com/detail/9N2LWF9TK7SW)
(Store Product ID `9N2LWF9TK7SW`). Microsoft Store manages signing and updates for
the Store-installed edition; a publisher CA certificate is not required for this
channel. Store packages are built separately from the GitHub NSIS channel with the
`store-channel` Cargo feature; that build disables the GitHub/NSIS in-app updater
and uses Microsoft Store updates instead.

The authoritative Partner Center identity is committed and fail-closed
(`GYTechDigitalServicesSolu.e-MunshiDesktop` / `CN=D2C9AE3F-0891-4B86-8DAB-2B57B876A9A9`).
The preserved unsigned x64 MSIX `e-Munshi-Desktop-Store-v1.0.1.msix` (original
artifact `e-Munshi-Desktop-1.0.1-windows-x64-store-unsigned.msix` from the verified
`store-msix` Actions artifact) is also included in the v1.0.1 GitHub Release for
Partner Center ingestion provenance. The public Store listing was verified live on
22 December 2026. See [docs/MICROSOFT_STORE.md](docs/MICROSOFT_STORE.md) and
[`store-listing/README.md`](store-listing/README.md).

## Installation

1. Download the installer and `SHA256SUMS.txt` from the same GitHub Release.
2. Verify the SHA-256 value in PowerShell as shown above.
3. The v1.0.1 direct packages are currently **unsigned**; `Get-AuthenticodeSignature`
   is expected to report `NotSigned` because no trusted CA-issued credential is
   configured. Checksums establish integrity, not publisher identity. Never bypass
   SmartScreen or Windows protections; if the checksum does not match or you do not
   trust the official source, stop and do not run the file.
4. Run the installer. The default **current-user** installation does not require
   administrator rights and creates Start menu and uninstall entries.
5. If WebView2 is absent, the embedded Microsoft bootstrapper installs it silently.
6. Start **e-Munshi Desktop** from the Start menu.

The v1.0.1 NSIS/portable/MSI direct assets are **not Authenticode-signed** and may
show an Unknown publisher/SmartScreen warning. Never bypass or disable SmartScreen
or Windows security protections. The Store edition is distributed and re-signed by
Microsoft Store. Minisign is the updater authenticity mechanism and is **not** a
substitute for Windows Authenticode publisher identity.
See [docs/INSTALLATION.md](docs/INSTALLATION.md) for screenshots-free, step-by-step
setup, upgrade, portable and removal procedures.

## First launch and authentication

1. The splash screen checks DNS, TCP and HTTPS connectivity to the compiled
   production origin.
2. When the connection is healthy and **Open workspace at launch** is enabled, the
   restricted workspace window opens automatically.
3. Sign in with the existing e-Munshi account issued to you. If MFA is required,
   complete the existing challenge. If DELIMa SSO is enabled by the e-Munshi
   deployment, its existing Google OIDC flow is allowed in the workspace.
4. Work inside e-Munshi according to your role and application access. Closing the
   workspace returns to the desktop hub.
5. Use **Sign out** inside e-Munshi when finished, then close the workspace. On a
   shared PC, you may also use **Settings → Clear local session data**.

The desktop app does not create accounts, provision administrators, store
passwords or bypass MFA. Session expiry is shown and enforced by e-Munshi as
before; after expiry, sign in again inside the workspace.

## Configuration

### User settings

Settings are saved per Windows user in the app's Tauri configuration directory
(`%APPDATA%\my.edu.smkmil.emunshi.desktop\settings.json`):

| Setting | Default | Effect |
| --- | --- | --- |
| `autoOpenWorkspace` | `true` | Open/focus the workspace automatically after a healthy startup check |
| `checkUpdatesOnStart` | `true` | Request signed update metadata from GitHub Releases once at startup |
| `notificationsEnabled` | `false` | Allow an optional Windows notification when an update is found |

No user setting changes the production origin. There is no runtime endpoint,
proxy, credential or arbitrary-start-URL setting in the desktop shell.

### Build-time configuration and secrets

- The production origin is compiled from `src-tauri/src/policy.rs`
  (`https://emunshi.great-site.net`). Changing it requires a reviewed code change.
- The updater public key is committed in `src-tauri/tauri.conf.json`. The matching
  private key is **never committed**.
- GitHub release builds require repository Actions secrets
  `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` for Minisign,
  and `AUTHENTICODE_PFX_BASE64` and `AUTHENTICODE_PFX_PASSWORD` for Authenticode.
  Repository variables `AUTHENTICODE_EXPECTED_PUBLISHER`,
  `AUTHENTICODE_TIMESTAMP_URL` (optional; defaults to DigiCert RFC 3161) and
  `RELEASE_AUTHORIZATION` (must equal the exact tag only after approval) are also
  required. The publish job additionally requires a protected `release` environment
  with required reviewers.
- `.env.example` documents names only. The desktop client has no runtime `.env`
  loader and no database/OAuth/API secret configuration.

See [docs/BUILDING.md](docs/BUILDING.md) and
[docs/RELEASE_PROCESS.md](docs/RELEASE_PROCESS.md) for maintainer setup.

## Architecture overview

```mermaid
flowchart LR
    subgraph Desktop["e-Munshi Desktop (Windows x64)"]
        Hub["Bundled local hub<br/>React + Vite + TypeScript<br/>capability: main"]
        Core["Tauri 2 Rust core<br/>fixed policy · settings · diagnostics<br/>menus · updater · allowlisted links"]
        Workspace["Dedicated WebView2 workspace<br/>https://emunshi.great-site.net<br/>no Tauri IPC capability"]
        Store["Per-user settings<br/>and window state"]
    end

    Hub -->|"narrow invoke() commands"| Core
    Core --> Store
    Core -->|"create / focus with reviewed navigation policy"| Workspace
    Core -->|"DNS · TCP · TLS · HTTPS probe"| Production["Existing e-Munshi platform<br/>PHP · PDO · MySQL · RBAC"]
    Workspace -->|"HTTPS only · existing session"| Production
    Core -->|"signed update metadata"| GitHub["GitHub Releases"]
    Core -->|"allowlisted URLs only"| Browser["Default system browser"]
```

The bundled hub and remote workspace are separate WebViews. Only the hub is named
in `src-tauri/capabilities/main-window.json`; the workspace and temporary
session-cleaner view have no IPC permission. The remote page cannot call desktop
commands even though it shares the app's WebView2 profile for session cookies.
`src-tauri/src/policy.rs` is the single native allowlist for both external-link
commands and workspace navigation.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
[docs/adr/0001-tauri-2-desktop-shell.md](docs/adr/0001-tauri-2-desktop-shell.md) and
[docs/SECURITY.md](docs/SECURITY.md).

## Technology stack

| Layer | Choice | Why |
| --- | --- | --- |
| Desktop framework | **Tauri 2** (Rust + system WebView2) | Small installed footprint versus Electron, native Windows process boundary, narrow IPC, signed updater support, one language for policy/settings/diagnostics |
| Local hub UI | React 19, TypeScript 6, Vite 8 | Maintainable component UI, strict typing and fast offline production assets |
| Native backend | Rust stable, `reqwest` + `rustls`, Tokio, `url`, `serde`, `chrono` | Certificate-verifying HTTPS, explicit allowlists, safe serialisation and testable pure policy |
| Remote workspace | WebView2 loading the existing production site directly | No iframe/CORS/X-Frame-Options dependency; preserves real cookies, CSP and auth redirects |
| Packaging | Tauri NSIS bundle + updater artifacts; PowerShell staging for portable ZIP | Installer, signatures, checksums and deterministic release layout |
| Quality | ESLint 10, Vitest 5, Testing Library, Playwright 1.66, Rust unit tests, Clippy, `npm audit`, `cargo audit` | Fast unit feedback plus real-browser UI verification of the built bundle |
| CI/CD | GitHub Actions, least-privilege jobs, tag-only signed release | No release is published unless validation, tests and signing succeed |

Electron was evaluated as the main alternative. It offers a familiar bundled
Chromium and simpler local packaging without a Rust toolchain, but would add a
larger runtime, a Node.js attack surface in the desktop process and less direct
integration with Minisign-based Tauri updater. Tauri 2 met the requirements with
an acceptable Windows build once MSVC Build Tools and Rust were installed. The
full comparison is recorded in the ADR.

## Development setup

```powershell
# From the repository root; use PowerShell 7 or Windows PowerShell 5.1
npm ci
npm run tauri dev
```

`npm run tauri dev` starts Vite on `http://127.0.0.1:1420` and launches the debug
Tauri window. To work on the hub only, run `npm run dev` and open the shown Vite
URL in Chrome; browser-only preview cannot call real native commands, so native
actions will show errors or no-ops.

For all commands, ensure Rust's `cargo` and a working MSVC linker are on `PATH`.
If the repository path contains spaces/parentheses and `cl.exe` reports a debug
record error (`D8050`), point Cargo at a short target path:

```powershell
$env:CARGO_TARGET_DIR = "D:\emunshi-target"
npx tauri build --bundles nsis
```

Detailed prerequisites, editor recommendations and inner-loop guidance are in
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) and [docs/BUILDING.md](docs/BUILDING.md).

## Build instructions

```powershell
npm ci
npm run version:check
npm run release:lint-workflows
npm run validate
npm run build:web

# Release candidate signing requires BOTH independent signing systems.
# Never put these values in source control; use repository Actions secrets in CI.
$env:TAURI_SIGNING_PRIVATE_KEY = "C:\path\to\emunshi-updater.key"
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = "your-local-key-password"
$env:AUTHENTICODE_PFX_BASE64 = "<base64 of CA-issued code-signing PFX>"
$env:AUTHENTICODE_PFX_PASSWORD = "<PFX password>"
$env:AUTHENTICODE_EXPECTED_PUBLISHER = "<expected legal publisher name>"
$env:AUTHENTICODE_TIMESTAMP_URL = "http://timestamp.digicert.com"

# The tag workflow builds, Authenticode-signs the binary and installer,
# Minisign-signs the FINAL installer, stages assets and independently verifies
# every artifact. A local unsigned build is only a compile check:
npx tauri build --bundles nsis --config '{"bundle":{"createUpdaterArtifacts":false}}'
```

The staged `release\` directory is produced only by
`scripts/stage-release.ps1` / the tag workflow after **both** signatures verify.
The script refuses unsigned binaries or installers, missing CA-issued publisher
identity, missing updater signature files, wrong PE versions and checksum or
metadata mismatches. Never rename an unsigned build into `release/` or publish it.
For exact local no-bundle/Authenticode/Minisign steps see
[reports/release-remediation/RELEASE_WORKFLOW_REMEDIATION.md](reports/release-remediation/RELEASE_WORKFLOW_REMEDIATION.md).

## Testing instructions

```powershell
npm run validate
npm run check:secrets
npm run release:lint-workflows
npm run lint
npm run typecheck
npm test
npm run test:release
npm run test:release-signatures
npm run build:web
npm run test:ui
npm run version:check
npm run security:scan
npm audit --audit-level=high

cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path src-tauri/Cargo.toml live_probe_reaches_production -- --ignored --nocapture
cargo audit --file src-tauri/Cargo.lock
```

- **Vitest + Testing Library** cover startup, online/offline states, workspace
  open failure handling, settings persistence, diagnostics rendering, update
  hand-off and allowlisted external links.
- **Playwright** serves the production `dist/` bundle and mocks only the Tauri IPC
  boundary. It tests boot, navigation, offline gating, settings, diagnostics,
  update banner, help links, accessible button names and 1440/1024/940 px reflow.
- **Rust tests** cover fixed-origin classification, downgrade/lookalike blocking,
  external allowlists, settings round-trip/fallback, download guard and diagnostic
  state mapping. One `#[ignore]` test probes live production over TLS; CI runs it
  in the release workflow and maintainers can run it manually.
- **Release-gate tests** (`scripts/release/tests/`) prove missing-secret failures,
  invalid/tampered/unsigned signatures, untrusted/missing Authenticode credentials,
  incorrect tag/version values, missing assets, bad checksums, bad updater metadata,
  workflow permissions/approval contract, and Minisign positive/negative probes.
- **QA records:** [docs/TEST_REPORT.md](docs/TEST_REPORT.md) and
  [reports/release-remediation/WINDOWS_QA_REPORT.md](reports/release-remediation/WINDOWS_QA_REPORT.md)
  distinguish actual checks from outstanding physical Windows installation QA. Do
  not treat this README as a claim that a check ran.

## Microsoft Store (MSIX) channel

The dedicated Store packaging workflow is `.github/workflows/store-package.yml`.
The authoritative owner-provided Partner Center identity is committed in
`packaging/msix/store-identity.json` and checked against expected values by
`scripts/store/MsixTools.ps1`; any config or environment override that differs
from the authoritative identity fails closed. The workflow builds the app with
`--features store-channel`, packages with Microsoft MakeAppx/MakePri, validates
the manifest, icons, executable version, minimal `runFullTrust` capability,
block map and unsigned package state, and uploads only the verified unsigned
`store-msix` artifact. It never submits to Microsoft Store.

`.github/workflows/store-submission.yml` is manual (`workflow_dispatch`) only and
requires the protected `microsoft-store` environment, typed `SUBMIT <version>`
confirmation, an artifact from a successful Store package run at the exact current
commit, revalidation of the downloaded package, and Entra ID Partner Center API
credentials in Actions Secrets. The first Store publication must be completed by
the owner in Partner Center; later updates can use this approved workflow. No Store
submission has been executed.

## GitHub Releases and update mechanism

Two workflows serve separate release modes:

- `.github/workflows/windows-release.yml` — manual-only multi-format release
  preparation for NSIS EXE, MSI, portable ZIP, preserved Store MSIX, manifest,
  release notes and `SHA256SUMS.txt`. `publish_release` defaults to false;
  publication requires an existing authorised `release_tag` and approval of the
  protected `release` environment. It builds unsigned direct packages and never
  rebuilds the Store MSIX. See [docs/WINDOWS_RELEASE.md](docs/WINDOWS_RELEASE.md).
- `.github/workflows/release.yml` — the existing tag-triggered signed updater
  release gate (Authenticode + Minisign, `release` environment and
  `RELEASE_AUTHORIZATION`).

**Published release status:** GitHub Release **v1.0.1** was published on
21 December 2026 at tag `v1.0.1`, targeting merged `main` commit `171671d…`.
Its assets come from verified merged-main CI run `50711169238`; the downloaded
artifact was independently revalidated before publication. Published Releases
begin at v1.0.1; the historical `v1.0.0` tag has no Release and is never moved,
recreated or deleted. The tag-triggered signed updater pipeline below remains the
gate for a future trusted Authenticode + Minisign release:

1. validates tag/version consistency and that the tag is on `main`;
2. requires both updater secrets and validates CA-issued Authenticode credential
   and publisher identity before installing dependencies or building;
3. runs the full test, audit and signature-test suite, including a cryptographic
   updater key/password pairing probe against the committed public key;
4. builds the application binary, Authenticode-signs it, builds the NSIS installer
   from the signed binary, verifies the binary signature survived bundling, and
   Authenticode-signs the final installer (SHA-256, RFC 3161 timestamp);
5. applies the Minisign updater signature only **after** the final Authenticode
   write, then stages and reverifies every asset, checksum and metadata field;
6. uploads only the verified candidate artifact. Publication is a separate
   `release`-environment-gated job requiring explicit owner approval and a
   repository variable `RELEASE_AUTHORIZATION` equal to the exact tag.

The workflow never substitutes an unsigned or self-signed artifact, never uses
`continue-on-error`/`|| true` to hide a signing failure, and does not publish merely
because a build succeeded. Missing signing credentials fail closed with an
actionable message.

The installed app checks
`https://github.com/admin-smkmil/emunshi/releases/latest/download/latest.json`.
The update is installed only after Tauri's Minisign verification against the
embedded public key. Stable releases use the latest endpoint; tags containing a
prerelease suffix are published as GitHub pre-releases. Development and CI
verification builds are **not** production releases.

See [docs/RELEASE_PROCESS.md](docs/RELEASE_PROCESS.md),
[OWNER_ACTION_REQUIRED.md](reports/release-remediation/OWNER_ACTION_REQUIRED.md) and
[RELEASE_WORKFLOW_REMEDIATION.md](reports/release-remediation/RELEASE_WORKFLOW_REMEDIATION.md).

## Security

Production is HTTPS-only and fixed to `https://emunshi.great-site.net`. The
workspace blocks lookalike hosts, HTTP, embedded credentials, non-default ports,
local files, `javascript:`, `data:` and unknown custom schemes. External browser
opening is limited to known school/ecosystem destinations. The remote workspace
has no Tauri IPC capability, the local hub has a restrictive CSP, and no secrets
or session cookies are committed or embedded. Update authenticity uses Minisign
signatures, while Windows publisher identity uses CA-issued Authenticode with
SHA-256 digests and trusted RFC 3161 timestamps. The two signing systems are
independent and applied in the correct order (Authenticode first; Minisign over the
final installer bytes). Failure to provide either credential fails the release
workflow. No self-signed certificate is accepted as a trusted publisher identity.

Read [docs/SECURITY.md](docs/SECURITY.md) for boundaries and
[docs/SECURITY_ASSESSMENT.md](docs/SECURITY_ASSESSMENT.md) for the desktop security
assessment. Report vulnerabilities privately according to [SECURITY.md](SECURITY.md).

## Troubleshooting

- **"Workspace unavailable" / Offline** — confirm internet access, then use
  **Check connection** or **Diagnostics**. The production host uses InfinityFree's
  browser check; HTTP 200 with that challenge is expected and is completed inside
  the workspace WebView.
- **"Unknown publisher" or invalid Authenticode** — do **not** install or bypass
  SmartScreen. In the remediated release this should not occur; stop, report the
  artifact and verify its SHA-256, Authenticode status and release source.
- **Sign-in appears again** — your server-side session may have expired, or local
  WebView2 data may have been cleared. Sign in again inside the workspace. The
  desktop client does not keep a separate credential store.
- **A download is blocked** — executable and script file extensions are refused by
  design. Use e-Munshi's official document workflow for permitted files.
- **Build fails at `cl.exe` / `D8050`** — use a short `CARGO_TARGET_DIR` as shown
  above and verify the C++ Build Tools workload and Windows SDK are installed.
- **Update check fails** — confirm GitHub is reachable and a stable, signed release
  with `latest.json` exists. A missing signing secret causes the workflow to fail
  rather than publishing an unsigned update.

Full guidance: [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

## FAQ

**Is this just a browser shortcut?** No. It is a Tauri 2 native application with a
bundled hub, policy-controlled WebView, connection diagnostics, persisted settings,
native menu and signed updater. The actual school work still correctly happens on
the existing web platform.

**Does it store my e-Munshi password?** No. Sign-in occurs in the official
workspace. Desktop settings contain no credentials.

**Can it show administrator modules to a user without permission?** No. The
desktop client does not contain or re-implement module navigation or RBAC; the
server-rendered e-Munshi workspace enforces the same permissions as the website.

**Does it work offline?** No. Offline usage of school records is intentionally not
supported. The hub explains the offline state and retries connectivity.

**Will it run on macOS or Linux?** No build or support claim is made for those
platforms in 1.0.0. The architecture separates platform-specific native layers,
but porting, packaging and testing would be separate work.

**Who owns it and what licence applies?** SMK Munshi Ibrahim owns the product
identity and this repository's materials. No open-source licence is asserted; it is
proprietary, All Rights Reserved. Third-party components retain their licences.

## Repository structure

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/            # bug, feature and contact links
│   ├── workflows/ci.yml           # quality, UI, Rust, security, build verification
│   ├── workflows/release.yml      # tag-only signed packaging and publishing
│   ├── dependabot.yml
│   └── pull_request_template.md
├── assets/
│   ├── branding/                  # unmodified official crest + generated app icon
│   └── screenshots/               # real hub captures used by this README
├── docs/                          # architecture, build, security, release, QA and ADR
├── public/                        # boot CSS and generated app favicon
├── scripts/                       # icons, screenshots, version/secret checks, release staging
├── src/                           # bundled local React/TypeScript hub
│   ├── components/                # icons, splash, sidebar, status, toggle, update banner
│   ├── lib/                       # typed native bridge, links, updater, notifications
│   ├── pages/                     # Overview, Diagnostics, Settings, About
│   └── test/                      # Vitest + Testing Library
├── src-tauri/
│   ├── capabilities/main-window.json
│   ├── icons/
│   ├── src/{lib,policy,settings,diagnostics,models}.rs
│   ├── src/workspace_init.js
│   ├── Cargo.toml / Cargo.lock
│   └── tauri.conf.json
├── tests/                         # Playwright UI tests and browser-side IPC mock
├── LICENSE                        # proprietary, All Rights Reserved
├── NOTICE
├── THIRD_PARTY_NOTICES.md
├── README.md
└── configuration / policy / change files…
```

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and
[docs/CONTRIBUTING.md](docs/CONTRIBUTING.md). Security-sensitive changes need
explicit review of `policy.rs`, capabilities, CSP, allowlists and release
automation. Never include production secrets or student data in a contribution,
issue or build log.

## Licence

**Proprietary — All Rights Reserved.** Copyright © 2026 SMK Munshi Ibrahim.
No open-source licence is asserted because ownership and publication authorization
for the underlying ecosystem do not establish permission to redistribute it under
an open-source licence. See [LICENSE](LICENSE) and [NOTICE](NOTICE). The school
crest, e-Munshi name and GYTech marks are not licensed for reuse.

## Third-party acknowledgements

This application is built with Tauri, Wry/Tao, React, Vite, TypeScript, Rust,
`reqwest`, `rustls`, Tokio and other open-source components. Microsoft Edge
WebView2 is a Microsoft runtime. Exact versions, licence identifiers and project
links are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Thank you to the
maintainers of these projects.

## Support

See [SUPPORT.md](SUPPORT.md). Account, MFA, role and application-access questions
belong to **e-Munshi Digital Support** at
[admin.smkmil@gmail.com](mailto:admin.smkmil@gmail.com). Security reports must be
sent privately as described in [SECURITY.md](SECURITY.md).
