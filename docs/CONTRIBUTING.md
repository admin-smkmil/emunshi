# Contributor Guide

This guide explains how to make a change safely in the e-Munshi Desktop repository.
The repository is proprietary (All Rights Reserved); only authorised school
contributors or contractors should submit changes. See [CONTRIBUTING.md](../CONTRIBUTING.md)
for the short policy and [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md) for conduct.

## 1. Choose the right boundary

Before writing code, decide where the change belongs:

- **Local desktop UI / native gateway behavior:** this repository.
- **Sign-in, password reset, MFA, DELIMa configuration, roles, application access,
  audit, API contracts or school records:** the existing e-Munshi production
  application, subject to its own repository, change control and deployment
  approval. Do not recreate those behaviors in the client.
- **Official website appearance or module navigation:** the existing web
  application. The desktop workspace should load it unchanged through the reviewed
  origin allowlist.

Do not make a web change merely to make the desktop wrapper simpler. Do not add a
desktop bypass because a server permission is inconvenient.

## 2. Set up

Follow [BUILDING.md](BUILDING.md). A normal loop is:

```powershell
npm ci
npm run tauri dev
```

Run the hub in Chrome with `npm run dev` for fast UI work, but remember native
commands do not exist there. Use the real Tauri window for native behavior and the
Playwright suite for the built hub's deterministic mocked-IPC checks.

## 3. Branch and commits

- Branch from an up-to-date `main`, for example `fix/offline-status` or
  `docs/installation-notes`.
- Do not commit generated `node_modules`, `dist`, `src-tauri/target`, `release/`,
  Playwright reports or local logs.
- Use concise imperative commit messages. Meaningful prefixes such as `feat:`,
  `fix:`, `test:`, `docs:`, `ci:` and `chore:` are welcome.
- Do not rewrite or force-push shared history. Do not amend another contributor's
  commit.
- Keep the committed `package-lock.json` and `src-tauri/Cargo.lock` in sync with
  manifest changes.

## 4. Change-specific requirements

### UI changes

- Preserve keyboard access, visible focus, semantic headings and labelled controls.
- Maintain text/background contrast and do not rely on colour alone.
- Test at 1440 × 900 and 1024 × 720; the hub also has a 940 × 640 minimum layout.
- Do not add remote fonts, CDN scripts, analytics or HTML injected from network
  text.
- Update `assets/screenshots/` with `npm run screenshots` only when the visible hub
  meaningfully changes. Screenshots are from the real built hub with the documented
  IPC mock, not hand-drawn mockups.

### Native/Tauri changes

- Keep `main-window.json` scoped to `main`. The workspace and cleaner must never
  receive capabilities.
- Add or change a command only when no existing command can do the job; type all
  input and output; do not accept arbitrary paths, origins, shells or scripts.
- Do not disable CSP, TLS verification or origin checks.
- Do not add shell, filesystem, SQL or raw-HTTP bridge APIs for convenience.
- Use Rust tests for every new URL classification, extension rule, parser or state
  transition.
- Changes to `policy.rs`, `workspace_init.js`, capabilities, CSP, updater settings,
  download handling or release workflows require explicit security review.

### Adding an external destination

1. Confirm the destination is genuinely owned by/approved for e-Munshi or the
   school ecosystem and needed for a user task.
2. Prefer the narrowest host + path prefix, not an entire public platform.
3. Update `src-tauri/src/policy.rs` and add both allowed and lookalike/-downgrade
   tests.
4. Update `docs/SECURITY.md`, the architecture allowlist table and UI link
   constants only if the hub exposes the link.
5. Do not add wildcards to the allowlist.

### Dependencies

- Prefer the standard library or an existing dependency.
- Explain the need in the pull request; inspect licence, maintenance and advisory
  status before adding it.
- Commit updated lockfiles; never vendor an unverified binary or remote script.
- Update `THIRD_PARTY_NOTICES.md` for any new direct dependency or runtime.

### Documentation

- Keep docs aligned with actual files, versions, setting names and commands.
- Do not claim a CI run, test, installer installation, Windows 10 validation or
  release succeeded unless it actually did and the evidence is recorded.
- Do not add a command to README that the package scripts or toolchain do not
  support.
- Changelog entries go under `## [Unreleased]` until a release version is prepared.

## 5. Required local verification

Run the relevant commands from the repository root:

```powershell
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

For release/packaging changes, also perform the signed build and staging steps in
[RELEASE_PROCESS.md](RELEASE_PROCESS.md). The live production probe is:

```powershell
cargo test --manifest-path src-tauri/Cargo.toml live_probe_reaches_production -- --ignored --nocapture
```

It needs internet access and can fail if the production service is unavailable or
otherwise changed. Treat that as a real signal to investigate, not as a test to
delete.

## 6. Pull-request review

Use `.github/pull_request_template.md`. A reviewer checks:

- the change belongs in the desktop repo and does not silently fork web behavior;
- permissions, origin policy, CSP, URL allowlist and update trust remain intact;
- settings/session data remain minimal and secrets are absent;
- tests cover the new behavior and failure paths;
- UI remains usable with keyboard and at supported window sizes;
- docs, changelog and third-party notices are updated where needed;
- CI is green before merge.

Do not merge with failing required checks by bypassing branch protection. If a
check cannot run, state the exact blocker and what remains unverified.

## 7. Security reports

Never report a vulnerability through a pull request or public issue. Use
[SECURITY.md](../SECURITY.md).

## 8. Licence

By submitting a contribution, you confirm you have the right to submit it and that
SMK Munshi Ibrahim may use it under the repository's proprietary licence. Do not
copy code or branding unless the owner has approved its use and the licence is
accurately recorded.
