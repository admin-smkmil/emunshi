# Third-Party Notices and Acknowledgements

e-Munshi Desktop is proprietary software of SMK Munshi Ibrahim. It is built with
open-source tools and libraries. Those components remain under their own licences;
the proprietary [LICENSE](LICENSE) does not relicense them.

The authoritative machine-readable inventory of exact versions and transitive
dependencies is in [`package-lock.json`](package-lock.json) and
[`src-tauri/Cargo.lock`](src-tauri/Cargo.lock). The tables below acknowledge the
direct dependencies and notable runtime components in the 1.0.0 validation build.
Where a package offers a choice of licences, the project uses the component under
the licence(s) shown in that package's metadata.

## Brand assets and institutional marks

| Asset | Owner / source | Licence status |
| --- | --- | --- |
| SMK Munshi Ibrahim school crest (`assets/branding/smkmil-crest.png`, `public/branding/smkmil-crest.png`) | Existing e-Munshi ecosystem asset, `assets/logo/png/colour_smkmil_rbg_logo.png`; school identity | Not open source; used only as the official institutional mark. All rights reserved by the school. |
| e-Munshi name and wordmark | e-Munshi Digital Ecosystem / SMK Munshi Ibrahim | Not licensed for reuse by this repository. |
| GYTech name and logo | GYTech, as recorded in the existing product brand commitments | Not included as a desktop application icon and not licensed for reuse by this repository. |
| Desktop icon tile (`assets/branding/app-icon.png` and generated icons) | Composed for this project from the unmodified school crest over the existing navy/gold palette | Proprietary; no permission is granted to reuse the derived icon separately. |

No third-party icon font, stock photograph, remote font or CDN-hosted script is
used. Interface icons are original SVG path drawings in
`src/components/Icon.tsx`.

## Desktop runtime and build stack

| Component | Version in validation build | Licence | Project |
| --- | --- | --- | --- |
| Tauri (`tauri`, `tauri-build`, Tauri plugins) | 2.13.1 and compatible 2.x plugins | Apache-2.0 OR MIT | <https://github.com/tauri-apps/tauri> |
| Wry / Tao | 0.58.2 / 0.38.0 | Apache-2.0 OR MIT / Apache-2.0 | <https://github.com/tauri-apps/wry> |
| React / React DOM | 19.3.1 | MIT | <https://github.com/facebook/react> |
| Vite / Vitest | 8.4.4 / 5.1.2 | MIT | <https://github.com/vitejs/vite> |
| TypeScript | 6.0.3 | Apache-2.0 | <https://github.com/microsoft/TypeScript> |
| yaml | 2.9.1 (candidate 1.0.1 dev dependency) | ISC | <https://github.com/eemeli/yaml> |
| ESLint / typescript-eslint | 10.17.0 / 8.76.0 | MIT | <https://github.com/eslint/eslint> |
| Playwright Test | 1.66.1 | Apache-2.0 | <https://github.com/microsoft/playwright> |
| Testing Library (React, jest-dom, user-event) | 16.3.3 / 8.0.0 / 14.6.15 | MIT | <https://github.com/testing-library> |
| jsdom | 31.3.0 | MIT | <https://github.com/jsdom/jsdom> |
| @tauri-apps/api and JavaScript plugins | 2.13.0 / 2.8.1 / 2.14.1 | Apache-2.0 OR MIT | <https://github.com/tauri-apps/tauri> |

## Rust crates linked into or used to build the Windows binary

| Crate | Version in validation build | Licence | Project |
| --- | --- | --- | --- |
| `tauri` | 2.13.1 | Apache-2.0 OR MIT | <https://github.com/tauri-apps/tauri> |
| `tauri-build` | 2.8.1 | Apache-2.0 OR MIT | <https://github.com/tauri-apps/tauri> |
| `tauri-plugin-notification` | 2.8.1 | Apache-2.0 OR MIT | <https://github.com/tauri-apps/plugins-workspace> |
| `tauri-plugin-opener` | 2.7.3 | Apache-2.0 OR MIT | <https://github.com/tauri-apps/plugins-workspace> |
| `tauri-plugin-single-instance` | 2.5.5 | Apache-2.0 OR MIT | <https://github.com/tauri-apps/plugins-workspace> |
| `tauri-plugin-updater` | 2.14.1 | Apache-2.0 OR MIT | <https://github.com/tauri-apps/plugins-workspace> |
| `tauri-plugin-window-state` | 2.5.1 | Apache-2.0 OR MIT | <https://github.com/tauri-apps/plugins-workspace> |
| `reqwest` | 0.12.28 (direct), 0.13.5 (Tauri dependency tree) | MIT OR Apache-2.0 | <https://github.com/seanmonstar/reqwest> |
| `tokio` | 1.54.2 | MIT | <https://github.com/tokio-rs/tokio> |
| `serde` / `serde_json` | 1.0.230 / 1.0.157 | MIT OR Apache-2.0 | <https://github.com/serde-rs/serde> |
| `url` / `percent-encoding` | 2.5.9 / 2.3.2 | MIT OR Apache-2.0 | <https://github.com/servo/rust-url> |
| `chrono` | 0.4.46 | MIT OR Apache-2.0 | <https://github.com/chronotope/chrono> |
| `rustls` | 0.23.49 | Apache-2.0 OR ISC OR MIT | <https://github.com/rustls/rustls> |
| `ring` | 0.17.14 | Apache-2.0 AND ISC | <https://github.com/briansmith/ring> |
| `minisign-verify` | 0.3.2 | MIT | <https://github.com/jedisct1/rust-minisign-verify> |
| `webview2-com` and `windows` bindings | 0.39.1 / 0.62.2 | MIT / MIT OR Apache-2.0 | <https://github.com/wravery/webview2-rs>, <https://github.com/microsoft/windows-rs> |

The Cargo build also compiles transitive crates such as `hyper`, `rustls-webpki`,
`webpki-roots`, `windows-sys`, `zip`, `sha2`, and supporting proc-macro crates.
Their licence identifiers are recorded in `src-tauri/Cargo.lock`; CI runs
`cargo audit` against the RustSec advisory database.

## Runtime and build tools not redistributed as project source

- **Microsoft Edge WebView2 Runtime** — installed and serviced by Microsoft under
  the Microsoft Edge WebView2 terms. The NSIS installer embeds Microsoft's WebView2
  bootstrapper for machines where the runtime is absent. The runtime is not
  relicensed by this project.
- **NSIS** — used by Tauri to create the Windows installer; NSIS and its plugins
  retain their own zlib/BSD-style licences. The installer tooling is downloaded by
  Tauri during packaging and is not committed here.
- **Node.js, Rust, Visual Studio Build Tools and Windows SDK** — development/build
  tools under their respective licences; not distributed with the application.
- **GitHub Actions, GitHub Releases and GitHub CLI** — release automation services
  under GitHub's terms.

## Full licence texts

Canonical licence texts are available from the projects and SPDX:

- MIT: <https://spdx.org/licenses/MIT.html>
- Apache License 2.0: <https://spdx.org/licenses/Apache-2.0.html>
- ISC: <https://spdx.org/licenses/ISC.html>

Each dependency also ships its licence file in the npm or Cargo package cache
(`node_modules/<package>/LICENSE*` and the Cargo registry source). Before
redistributing outside the school's approved deployment, the maintainers should
archive the exact licence texts for the versions in the lockfiles with the release
governance record.

## Corrections

If a notice is incomplete or a licence identifier is wrong, please contact
[admin.smkmil@gmail.com](mailto:admin.smkmil@gmail.com) with the package name and
lockfile version so it can be corrected in the next release.
