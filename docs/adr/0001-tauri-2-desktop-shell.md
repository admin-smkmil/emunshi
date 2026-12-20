# ADR 0001 — Tauri 2 with a local hub and restricted remote workspace

- **Status:** Accepted
- **Date:** 2026-12-20
- **Decision owners:** e-Munshi Desktop maintainers

## Context

The desktop product must integrate with an existing PHP/MySQL school platform
without altering its backend, duplicating authentication or weakening RBAC. It must
run on Windows 10/11 x64, install like a professional Windows application, support
secure updates and remain maintainable by a small school team.

The evaluated candidates were Tauri 2, Electron and a .NET/WinUI WebView2 shell.
The desktop build machine initially had Node.js and WebView2 but no Rust or MSVC
C++ build tools. Those prerequisites were installed during implementation so the
preferred option could be tested rather than selected on preference alone.

## Evaluation

Ratings are qualitative engineering judgements for this project (5 = strongest fit),
not benchmark measurements.

| Criterion | Tauri 2 | Electron | .NET/WinUI WebView2 |
| --- | --- | --- | --- |
| Windows 10/11 x64 compatibility | 5 — WebView2 on Windows 10/11, MSVC target | 5 — bundled Chromium covers older machines | 4 — good on Windows, WebView2 runtime dependency similar |
| Runtime memory / installed size | 5 — system WebView2, small Rust binary and NSIS package | 2 — bundled Chromium and Node runtime increase footprint | 5 — system WebView2, small .NET app |
| Security boundary | 5 — narrow capability-scoped IPC, remote workspace can be excluded from all capabilities, Rust backend | 3 — mature hardening possible, but larger Node/Electron surface and more security configuration to get right | 4 — WebView2 plus .NET, but custom native host and update plumbing need more bespoke code |
| WebView / site compatibility | 4 — WebView2 completes the production browser check; depends on installed evergreen runtime | 5 — most predictable Chromium version | 4 — same WebView2 engine |
| Installer and update | 5 — NSIS, built-in Minisign updater, optional updater artifacts | 4 — electron-builder NSIS is mature; reliable Windows auto-update normally benefits from Authenticode signing | 2 — requires more custom packaging/update implementation |
| Build reproducibility / maintenance | 4 — Cargo.lock + package-lock; large Rust compile; MSVC prerequisite | 4 — lockfiles, more straightforward local packaging, larger dependency tree | 3 — additional .NET/WinUI SDK/toolchain and hand-built release plumbing |
| Team familiarity / evidence | 4 — TypeScript frontend; Rust code is compact and tested; toolchain install is a one-time cost | 4 — JavaScript throughout | 2 — no existing C# codebase |
| Fit to “desktop app, not WebView wrapper” | 5 — clear native policy/settings/diagnostics/updater boundary | 4 — also achievable, with more boilerplate | 4 |

## Decision

Use **Tauri 2** with:

- a local React/TypeScript hub built by Vite and embedded in the binary;
- a Rust core for fixed origin policy, settings, diagnostics, native menus,
  workspace window creation, download guard and external-link allowlist;
- a separate remote WebView2 window for `https://emunshi.great-site.net` that is
  deliberately absent from every Tauri capability;
- Tauri updater signing (Minisign) and an NSIS per-user installer.

Electron was not rejected for being incapable; it would have reduced the initial
toolchain setup. Tauri was chosen for a smaller runtime, stronger default
isolation of the remote workspace and an updater that can verify signed manifests
without requiring an Authenticode certificate for update authenticity. Windows
Authenticode signing is still recommended for SmartScreen reputation and is listed
as outstanding work.

## Consequences

### Positive

- No Node.js runtime or bundled browser in the shipped application.
- Remote site code cannot call native commands because the workspace window has no
  capability; this is easy to inspect and regression-test.
- Both native and frontend stacks have unit tests, and Playwright exercises the
  built hub through a small IPC bridge mock.
- NSIS, portable ZIP, updater signature and checksums are produced by a documented
  release pipeline.

### Negative / risks

- Maintainers need Node.js, Rust and MSVC Build Tools; CI uses `windows-latest`.
- WebView2 runtime updates are controlled by Microsoft/the user's machine, so the
  evergreen engine version is not pinned in the installer.
- The Windows build on paths with parentheses/space can hit an MSVC `cl.exe` debug
  record error (`D8050`); using a short `CARGO_TARGET_DIR` resolves the local
  toolchain issue. Normal GitHub-hosted runner paths are short.
- Updater signatures do not remove Windows SmartScreen warnings; Authenticode
  signing remains a separate prerequisite for a fully trusted consumer install.
- macOS/Linux remain future work requiring separate WebView engines, packaging and
  validation.
