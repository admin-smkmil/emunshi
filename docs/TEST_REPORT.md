# Verification and Test Report — 1.0.0

Validation date: 2026-12-20 (Asia/Singapore)  
Target: `D:\Storage Space\SMKMIL_Digital\Dekstop_Application_(Github_Contol)\emunshi`  
Source revision: the initial `v1.0.0` release commit on `main` (see Git history and the
release tag). This report is updated with post-tag GitHub evidence in a follow-up
documentation commit where necessary; the tag identifies the release build source.

This report records what was actually run locally and what remains unverified. A
passing automated suite is not described as proof of authenticated production
behaviour, Windows 10 compatibility, code-signing, or a published GitHub Release.

## 1. Environment

| Item | Value |
| --- | --- |
| Windows | Windows 11 Home Single Language, NT 10.0.26300, x64 |
| Node.js / npm | 24.22.1 / 11.12.1 |
| Rust / Cargo | 1.100.1 stable, `x86_64-pc-windows-msvc`; rustfmt + clippy added |
| Tauri CLI | 2.13.1 |
| WebView2 Runtime observed | 158.0.4370.45 (evergreen) |
| Visual Studio Build Tools | 2022 17.14.47 with MSVC C++ tools and Windows SDK |
| Local Cargo target | `D:\emunshi-target` (short path to avoid an MSVC D8050 debug-record failure in the assigned path containing spaces/parentheses) |

No production password, session cookie, API token, private key or real student data
was used in any test fixture. A maintainer updater signing key was generated outside
the repository for local signed-candidate validation; it is not committed and no
private key material appears in logs or this report.

## 2. Automated local results

All commands ran from the repository root in PowerShell.

| Command / check | Result | Notes |
| --- | --- | --- |
| `npm ci` | **Passed** | Locked dependency installation; npm reported audit results separately |
| `npm run version:check` | **Passed** | Version `1.0.0` consistent across 7 sources (`package.json`, both package-lock entries, Tauri config, Cargo.toml, Cargo.lock, CHANGELOG) |
| `npm run lint` | **Passed** | ESLint 10, maximum zero warnings |
| `npm run typecheck` | **Passed** | TypeScript 6.0.3, no errors |
| `npm test` | **Passed** | 2 files, **12 tests passed**, 0 failed (8 App/Testing Library tests + 4 helper tests) |
| `npm run build:web` | **Passed** | Vite 8.4.4 production hub embedded by Tauri; 37 modules transformed |
| `npm run test:ui` | **Passed** | Playwright/Chrome: **6 passed**, 0 failed, 1 screenshot test skipped by default |
| `npm run screenshots` | **Passed** | Capture test forced on: 1 passed; refreshed six real-hub screenshots in `assets/screenshots/` |
| `npm run security:scan` | **Passed** | Conservative tracked/non-ignored file scan across **91 text files**; no findings |
| `npm audit --audit-level=high` | **Passed** | 0 vulnerabilities reported at validation time |
| `cargo fmt --manifest-path src-tauri/Cargo.toml --check` | **Passed** | No formatting differences |
| `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` | **Passed** | One initial test-only Clippy warning was fixed; final run clean |
| `cargo test --manifest-path src-tauri/Cargo.toml` | **Passed** | **15 passed**, 0 failed, 1 ignored (live-network probe); example/doc targets had 0 tests |
| `cargo test ... live_probe_reaches_production -- --ignored --nocapture` | **Passed** | Live DNS → TCP 443 → TLS-verified HTTPS response from `emunshi.great-site.net`; final run ~3.1 s |
| `cargo run --example verify-updater-signature -- <installer> <sig> <pubkey>` | **Passed** | Independently verified final staged installer bytes against the embedded Minisign public key; this is not merely a file-existence check |
| Checksum self-verification | **Passed** | All five entries in `SHA256SUMS.txt` matched recalculated SHA-256 values after staging |
| `cargo audit --file src-tauri/Cargo.lock` | **Passed (exit 0), with 4 allowed warnings** | 500 crate dependencies, **0 vulnerabilities**; 4 unmaintained-crate warnings: `chrono` 0.4.46 (direct, RUSTSEC-2026-0543) and `zbus_names` / `zvariant` / `zvariant_derive` (transitive Tauri/Linux D-Bus tree, RUSTSEC-2026-0371/0370/0372). No fixed upgrade exists for these warnings; review them in future dependency updates. `npm audit` covered the JavaScript tree. |

### Test coverage detail

- **Vitest/Testing Library:** splash-to-overview boot, online/offline gating, workspace-open
  failure notice, settings persistence, automatic diagnostics rendering, signed update
  banner hand-off, allowlisted external help, blocked-download notice, helper mappings.
- **Playwright (built hub with browser IPC mock):** boot/open workspace command,
  offline state, settings + diagnostics + keyboard focus, update banner + external link
  allowlist, accessible button names on all four pages, no horizontal overflow at
  1440 × 900, 1024 × 720 and 940 × 640. Playwright does **not** test real WebView2,
  native Rust commands, production sign-in or installer behavior.
- **Rust:** fixed production origin, production paths/queries, lookalike/downgrade/
  userinfo/port/scheme blocking, Google auth HTTPS-only, ecosystem external allowlist,
  unrelated HTTPS blocking, external-command input rejection, settings round-trip/
  malformed/partial fallback, download extension guard (case, double extension,
  percent-encoded dot), diagnostic challenge detection and state mapping, plus the
  live TLS probe.

## 3. Release build and package

Final signed build command (short local target path; same flags used on CI except the
target directory):

```powershell
$env:CARGO_TARGET_DIR = "D:\emunshi-target"
$env:TAURI_SIGNING_PRIVATE_KEY = "C:\Users\<maintainer>\.emunshi-desktop\signing\emunshi-updater.key"
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = "<from protected local store>"
npx tauri build --bundles nsis
```

Outcome: **Passed**. Release executable and NSIS installer built; updater `.sig`
generated. A first attempt hit a transient "Access is denied" while Tauri extracted its
NSIS cache; an immediate verbose rerun succeeded and the final build is the artifact
reported here. The final binary metadata reads `ProductName=e-Munshi Desktop`,
`ProductVersion=1.0.0`, `CompanyName=SMK Munshi Ibrahim`, copyright "Copyright © 2026
SMK Munshi Ibrahim. All Rights Reserved." A prior build was superseded after a UI
download-notice and bundled-resource change; only the final stage below is reported.

The generated NSIS script includes `LICENSE.txt`, `NOTICE.txt` and
`THIRD_PARTY_NOTICES.md` in the install/uninstall file list. The portable ZIP was
inspected and contains the executable, `PORTABLE-README.txt`, `LICENSE.txt`,
`NOTICE.txt`, `README.md` and `THIRD_PARTY_NOTICES.md`.

### Final staged assets (local candidate)

| Asset | Bytes | SHA-256 |
| --- | ---: | --- |
| `e-Munshi-Desktop-1.0.0-windows-x64-setup.exe` | 4,479,056 | `d8894c7574e4baa5a268123d7e7523b47838a4c910f1f09c01dd11e5468bac03` |
| `e-Munshi-Desktop-1.0.0-windows-x64-setup.exe.sig` | 448 | `67995272b2214488127191c6912b7eb81462d78caa8cd447323a5da94a7283e5` |
| `e-Munshi-Desktop-1.0.0-windows-x64-portable.zip` | 3,110,789 | `7b008034abbe718d2db7d48bfcf55728b242d8c5083be2560b4bf8ffd0c2d91e` |
| `latest.json` | 956 | `a0f76547876248b7df5c380816c5338625a9d606977b42faad19ab64cc25e6bb` |
| `RELEASE_NOTES.md` | 7,559 | `1390d70998fb4ed62284f37a8674bd2fccf54baa355de22dfcdc981991305207` |
| `SHA256SUMS.txt` | 501 | checksum manifest (not self-hashed) |

Release assets are generated under ignored `release/`; the final four-hash checksum
manifest is included in the hand-off and GitHub workflow artifact. If GitHub CI
rebuilds the release, the rebuilt assets can have different timestamps/hashes because
the build is not bit-for-bit reproducible; the release's actual `SHA256SUMS.txt` and
published workflow output are authoritative for that release.

## 4. Native launch and installation validation

### Native portable launch — observed pass (startup evidence)

A portable build instance was observed running on this Windows 11 x64 machine from an
extracted archive (`e-Munshi-Desktop.exe`, ProductVersion 1.0.0, 64-bit process path).
Observed evidence:

- process `e-Munshi-Desktop` started and remained responsive with main window title
  `e-Munshi Desktop` (working set about 244 MB including child WebView2 processes);
- WebView2 host and multiple renderer/utility/GPU child processes ran under
  `msedgewebview2.exe` with:
  - `--webview-exe-name=e-Munshi-Desktop.exe`
  - `--webview-exe-version=1.0.0`
  - `--user-data-dir="C:\Users\...\AppData\Local\my.edu.smkmil.emunshi.desktop\EBWebView"`
- the expected WebView2 profile directory was created and the app remained responding;
- two WebView renderer processes were present, consistent with the local hub and
  opened workspace (no DOM/session content was inspected).

This confirms native process/WebView2 startup on Windows 11. It was not a scripted
click-through of every native control and does not establish authenticated sign-in.

### Installer install / start-from-installed-location / uninstall — NOT COMPLETED

The final NSIS installer was launched with `/S` for a local per-user test installation.
The attempt triggered a **Windows SmartScreen security warning** because the installer
is unsigned (expected for this release and documented in the release notes/security
assessment). The desktop automation approval request for the Explorer/SmartScreen
window timed out; per the safety rules for security warnings, the warning was **not**
bypassed, the installer test was cancelled, and no claim is made that installation
completed. Consequently:

- actual installation via the final NSIS UI/installer is **outstanding**;
- launch from the installed Start menu shortcut is **not verified**;
- installed-resource placement is verified only by generated NSIS script inspection;
- uninstallation and upgrade-over-install are **not verified**.

A user or release manager must authorise/complete the SmartScreen prompt (after
checking the published SHA-256) or Authenticode-sign the build, then repeat this
validation. The pending Windows prompt may remain visible from the cancelled test; it
can be dismissed with "Don't run". This blocked check is a release-validation gap, not
a passing installation result.

### Compatibility, authentication and security acceptance not completed

- **Windows 10 x64:** not physically tested. Supported target only.
- **Authenticated production sign-in / MFA / RBAC / logout:** not automated and not
  manually executed with real school credentials. The existing web backend was not
  modified. The unauthenticated live HTTPS probe passed; actual authenticated
  acceptance remains school-owner/QA work with an authorised test account.
- **Downloads through authenticated workspace, native external-link opening,
  notification permission and in-app self-update from a newer published release:**
  code paths/unit tests passed; live end-to-end production/update flows were not
  exercised because no test account and no second published signed release exist.
- **Independent penetration test:** not performed.
- **Code signing:** `Get-AuthenticodeSignature` reports `NotSigned` for the installer;
  only updater/Minisign artifact signing is configured and locally verified.

## 5. Outstanding verification before a broader production rollout

1. Owner adds updater signing secrets and enables required repository protections.
2. GitHub actions run green and release workflow publishes a verified Release.
3. Release manager completes install/uninstall/upgrade validation from the downloaded
   release assets, including the SmartScreen flow.
4. QA validates on Windows 10 x64 1809+ and with an authorised test account for
   login/MFA/RBAC/logout; records sanitised evidence.
5. Decide/implement Authenticode signing or document formal acceptance of the warning.
6. Independent security review if required by school governance.

## 6. GitHub CI and release validation addendum

### 6.1 Source publication and CI

- Main was pushed to `https://github.com/admin-smkmil/emunshi` at commit
  `e05d298edd3f015202a4c9e1d359bba8d87e2848` (`feat: deliver e-Munshi Desktop 1.0.0`).
- The first CI run on that commit failed the frontend job at `npm run version:check`
  because GitHub sets `GITHUB_REF_NAME=main` on a branch push and the script treated
  every non-empty ref name as a release tag. The check was corrected in commit
  `6164b2e79ad16a3b3b72f3313f5d00d6cdd095c0` (`fix(ci): only enforce version tag on
  tag refs`): tag matching now applies only when `GITHUB_REF_TYPE=tag`, and the
  staging script explicitly sets that type. Branch and mismatched-tag unit checks
  were re-run locally before pushing.
- **CI on `6164b2e`: SUCCESS** —
  <https://github.com/admin-smkmil/emunshi/actions/runs/50617440852>.
  All four jobs completed successfully:
  - Frontend quality and UI tests — `success`
  - Dependency and secret scanning (npm audit, secret scan, cargo-audit) — `success`
  - Rust formatting, lint and unit tests — `success`
  - Windows release build verification — `success`
- The CI build-verification job uploaded the unsigned workflow artifact
  `ci-windows-x64-installer` (4,461,306 bytes, artifact id `17363226811`, retained
  7 days, not a production release).
- Six Dependabot PRs were opened after the initial push (action major updates,
  TypeScript 7, base64 0.23). They were **not merged** for this release; the
  validated source remains the commits above with the locked dependency versions
  reported in THIRD_PARTY_NOTICES.md.

### 6.2 Tag/release workflow and published Release

This subsection is completed after the tag-triggered release workflow is observed.
At the time of writing, no GitHub Release or tag exists yet; the tag is only pushed
after the successful CI run above and is expected to be blocked by the required
updater-signing repository secrets unless the owner has supplied them. The actual
tag workflow conclusion and any Release URL are recorded below after that run.
