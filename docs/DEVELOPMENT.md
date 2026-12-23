# Development Guide

This is the inner-loop guide for maintaining the hub and native core. Installation
of prerequisites and signing-key setup are in [BUILDING.md](BUILDING.md).

## 1. Repository layout

| Path | Purpose |
| --- | --- |
| `src/App.tsx` | Hub state, boot sequence, connection polling, settings, update and menu event coordination |
| `src/components/` | Splash, sidebar, icon set, status badge, toggle, update banner |
| `src/pages/` | Overview, Diagnostics, Settings, About |
| `src/lib/desktop.ts` | Typed wrapper around native `invoke` and hub event listeners |
| `src/lib/updater.ts` | Updater-plugin wrapper and typed progress mapping |
| `src/lib/links.ts` | Canonical URLs referenced by the hub; native allowlist remains authoritative |
| `src/styles.css` | Visual system, focus styles, motion and responsive layout |
| `src/test/` | Vitest/Testing Library setup and tests |
| `src-tauri/src/` | Rust commands, policy, settings, diagnostics, models, menu and window handling |
| `src-tauri/capabilities/main-window.json` | Only hub window allowed native IPC permissions |
| `tests/` | Playwright built-bundle tests and browser-side IPC mock |
| `scripts/` | Reproducible icon/screenshot generation, version checks, secret scan, release staging |
| `docs/` | Architecture, build, security, release, QA and ADR |

## 2. Inner loop

### Hub-only UI iteration

```powershell
npm run dev
```

Open the Vite URL in Chrome. Native calls are unavailable; the page will show
connection/workspace errors rather than faking success. Do not add a browser
fake-data mode to production code. For rendered behavior with mocked IPC, run:

```powershell
npm run build:web
npm run preview
npx playwright test --ui
```

### Full desktop iteration

```powershell
npm run tauri dev
```

Tauri starts Vite on `127.0.0.1:1420`, compiles the debug Rust binary and opens the
hub window. A debug build has the `Debug build` metadata label, not a production
release identity.

### Working with a dirty parent ecosystem

This desktop repository is a standalone Git repository inside the parent
`SMKMIL_Digital` folder. Always run Git with the desktop folder as the working
directory, or use `git -C` with that path. Never stage from the parent. The parent
has unrelated changes and no remote; it is not part of this release.

## 3. State and event contracts

The frontend ↔ Rust JSON contract is `camelCase`:

- `DesktopSettings`: `autoOpenWorkspace`, `checkUpdatesOnStart`,
  `notificationsEnabled`.
- `DesktopInfo`: app/Tauri/WebView version, OS, architecture, fixed origin and
  `buildProfile`.
- `ConnectionReport`: state (`online` / `degraded` / `offline`), reachable, HTTP
  status, latency, timestamp, message and challenge flag.
- `DiagnosticReport`: overall result plus steps (`id`: `dns` / `tcp` / `https`,
  `status`: `passed` / `failed` / `skipped`, latency and detail).

Rust events sent only to the hub:

| Event | Payload | Hub behavior |
| --- | --- | --- |
| `desktop:navigate` | page string | Switch page if it matches a known literal |
| `workspace:closed` | null | Mark workspace window as closed/ready |
| `updates:check` | null | Run a manual update check and show the hub |
| `workspace:download-blocked` | sanitised file name | Show an information notice explaining that executable/script downloads are blocked |

`handle_download` emits `workspace:download-blocked`. The hub listener truncates the
displayed name to 80 characters, renders it as React text, and shows the notice in
the hub; the user sees it when they return to or view the hub. Unit coverage
asserts the rendered notice. The workspace window has no IPC and deliberately
shows no injected remote-page toast.

## 4. Testing strategy

### Vitest + Testing Library

`src/test/App.test.tsx` mocks `lib/desktop`, `lib/updater` and `lib/notifications`
using `vi.mock`. Tests use real timers and wait for the splash overlay to be removed
before asserting, because the hub is present in the DOM behind it. Keep that wait
when adding tests.

`src/test/types.test.ts` covers small presentation helpers. Native tests live in
`#[cfg(test)]` modules alongside Rust code.

### Playwright

`playwright.config.ts` runs `vite preview` on port 4173 and uses Chrome. The helper
`tests/helpers/tauriMock.ts` installs a self-contained `window.__TAURI_INTERNALS__`
stub through `page.addInitScript`. It is serialised by Playwright, so do not move
logic into closures that reference outer variables. It returns plausible native
shapes and records command calls in `window.__TAURI_MOCK__.calls` for assertions.

This mock exercises the **built frontend** only. It does not prove native WebView2,
Rust command, NSIS or updater behavior. Rust tests plus manual native validation
cover those separately. Do not describe a passing Playwright run as an end-to-end
production sign-in test.

### Live probe

`live_probe_reaches_production` is ignored by default because it requires the
internet. Run it explicitly when validating networking/release:

```powershell
cargo test --manifest-path src-tauri/Cargo.toml live_probe_reaches_production -- --ignored --nocapture
```

The release workflow runs it before building. It checks fixed-origin DNS/TCP/TLS
and HTTP status, not authentication or role behavior.

### Native manual acceptance

After producing an installer, validate the native hub, workspace hand-off,
settings persistence, diagnostics, external links, download guard and uninstall on
real Windows. Do not sign in with a production account unless the account owner
authorises that test; use an approved test account if one exists. Never save a
video/screenshot containing credentials, MFA codes or real school records.

## 5. Visual and UX conventions

- Product identity: **e-Munshi Desktop**; family **e-Munshi Digital Ecosystem**;
  institution **SMK Munshi Ibrahim**.
- Palette: deep navy (`#071f3f` area), e-Munshi blue (`#1f5fa9` accent), gold
  (`#f0a500`) action accent, cool canvas (`#f2f6fb`). These reflect the existing
  web palette and school crest.
- The official colour crest is used unchanged. The only composed brand image is the
  app icon tile; see `scripts/generate-icons.py`.
- Typography: system Segoe UI family and Palatino Linotype/Georgia for editorial
  headings; no web font download.
- Motion: page fade/slide, splash fade, spinner and status pulse; all are reduced to
  near-zero under `prefers-reduced-motion`.
- Focus: 3 px gold-toned outline with offset; never remove focus styles.
- Buttons: use real `<button>` elements, `type="button"` outside forms, visible
  labels and `aria-label` when text is hidden. Toggles use `role="switch"` and
  `aria-checked`.
- Copy: formal, concise and explicit about limits. Do not call an untested build
  stable or promise offline school access.

To regenerate the icon tile:

```powershell
python scripts/generate-icons.py
npx tauri icon assets/branding/app-icon.png
```

Then remove generated `src-tauri/icons/android` and `src-tauri/icons/ios` if the
tool recreates them; this repository targets Windows only and does not claim mobile
support. Commit only needed icon files.

To capture README screenshots from the built hub:

```powershell
npm run screenshots
```

This uses the Playwright IPC mock. On systems where script execution is restricted,
the package script uses `powershell -ExecutionPolicy Bypass -File` for the local
repository script only.

## 6. Common pitfalls

- **Adding a field only to TypeScript:** serde in `models.rs` must match, and
  `get_settings`/`save_settings` round-trip tests should cover it.
- **Using a non-allowlisted docs link:** update `policy.rs` and tests first; the UI
  string alone will be rejected by the native command.
- **External applications vs hub links:** user-added external applications from the
  e-Munshi workspace are handed to a new default-browser window; allowlisted hub
  links also use the default browser. Do not reintroduce a secondary in-app
  WebView2 window: live idMe testing left it blank at `about:blank`. Keep the hub's
  fixed allowlist narrow and keep the workspace reduced-motion guard (it stops the
  `gh-drift` animation that hogged the WebView2 GPU process).
- **Forgetting to rebuild `dist/`:** Playwright preview and Tauri embed the built
  frontend. `npm run build:web` (or Tauri's before-build hook) is required.
- **Assuming Playwright proves native behavior:** it does not; run the real app.
- **Long-path MSVC failure:** set `CARGO_TARGET_DIR` to a short path.
- **Editing `release/` outputs:** they are generated and gitignored; change the
  staging script/template, rebuild, and regenerate instead.
- **Version drift:** change all six version locations and the changelog together;
  `npm run version:check` must pass before any tag.

## 7. Definition of done

A change is ready when behavior and failure paths are implemented, security
boundaries are preserved, tests pass, docs/changelog are updated, generated assets
are refreshed if needed, the final diff contains no secrets or unrelated changes,
and CI passes on the pull request. Release-specific completion also requires the
signed installer, staging checks, native installation validation and successful
GitHub Actions release evidence described in [RELEASE_PROCESS.md](RELEASE_PROCESS.md).
