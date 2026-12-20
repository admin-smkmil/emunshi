# Contributing to e-Munshi Desktop

Thank you for helping maintain the Windows companion for the e-Munshi Digital
Ecosystem. This repository is proprietary (All Rights Reserved); contribution does
not change its licence terms. Only changes submitted by authorised
SMK Munshi Ibrahim contributors or contractors should be merged.

The detailed developer guide is [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md). This
file summarises the rules for a pull request.

## Before changing code

1. Open an issue or discuss the change with the maintainer for anything larger than
   a documentation correction or small defect fix.
2. Confirm the change belongs in the desktop client. Authentication, RBAC,
   application permissions, school records and API contracts remain owned by the
   existing e-Munshi production backend. Do not create a parallel backend or a
   second account system.
3. Check [SECURITY.md](SECURITY.md) before adding a native command, Tauri
   permission, network destination, local file, URL allowlist entry or dependency.

## Development workflow

1. Create a topic branch from `main`.
2. Install Node.js 24+, Rust stable with the MSVC target, and Visual Studio C++
   Build Tools (Desktop development with C++ workload) with the Windows SDK.
3. Run `npm ci`.
4. Make a focused change with tests and documentation.
5. Run the local verification commands below.
6. Commit with a clear imperative message, push the topic branch, and open a pull
   request against `main`.

Do not force-push shared branches, rewrite existing history, or commit generated
release binaries, `node_modules`, `dist`, `target`, signing keys or secrets.

## Required checks

```text
npm run version:check
npm run lint
npm run typecheck
npm test
npm run build:web
npm run test:ui
npm run security:scan
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
```

For changes to packaging or release automation, also run the signed Tauri build
and staging script as described in [docs/RELEASE_PROCESS.md](docs/RELEASE_PROCESS.md).
If a check cannot run locally, say so in the pull request and let CI verify it.

## Trust-boundary review

Any pull request that changes any of the following needs explicit security review:

- `src-tauri/src/policy.rs`
- `src-tauri/capabilities/`
- `src-tauri/src/workspace_init.js`
- `src-tauri/tauri.conf.json` CSP, plugins or updater settings
- download handling, session clearing, menus or external link opening
- update signing, release workflows or dependency sources

Do not weaken a deny-by-default rule to make a third-party link work. Add the
specific destination and its rationale to the policy, tests and
[docs/SECURITY.md](docs/SECURITY.md), or leave it blocked.

## Reporting security problems

Never open a public pull request or issue for a vulnerability. Follow
[SECURITY.md](SECURITY.md).

## Licence

By contributing, you confirm that you have the right to submit the contribution
and that it may be used by SMK Munshi Ibrahim under the repository's proprietary
licence. Do not copy code or assets from another project unless their licence is
compatible, acknowledged in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), and
approved by the maintainer.
