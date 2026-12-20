## Summary

Describe the user-facing or engineering change and why it is needed.

## Scope and trust boundaries

- [ ] I did not modify the existing e-Munshi production backend as part of this desktop change.
- [ ] I did not add secrets, credentials, signing keys or production user data.
- [ ] Any new native command, permission, allowlist entry or network request is documented in `docs/SECURITY.md`.
- [ ] No RBAC, authentication, session or authorization bypass was introduced.

## Validation

- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `npm run build:web`
- [ ] `npm run test:ui`
- [ ] `cargo fmt --manifest-path src-tauri/Cargo.toml --check`
- [ ] `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`
- [ ] `cargo test --manifest-path src-tauri/Cargo.toml`
- [ ] `npm run security:scan`

List any validation that could not run and why.

## Screenshots or release notes

Include hub screenshots for interface changes and update `CHANGELOG.md` for notable
user-visible changes. Release notes are generated from
`docs/RELEASE_NOTES_TEMPLATE.md` by the release workflow.
