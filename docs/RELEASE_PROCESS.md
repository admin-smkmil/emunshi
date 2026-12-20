# Release Process

This runbook is for maintainers with write access to
`https://github.com/admin-smkmil/emunshi` and authority to manage Actions secrets
and releases. It is intentionally manual at the tag boundary: merging code does
not publish a release.

## 1. Release policy

- Versioning is Semantic Versioning: `MAJOR.MINOR.PATCH`, with optional
  `-rc.N`/other pre-release identifiers.
- Git tags use `v` + version, e.g. `v1.0.0`.
- Stable releases have no pre-release suffix; pre-releases are marked on GitHub and
  are not promoted as the latest stable updater target.
- A release must be built by the committed `release.yml` workflow from a commit on
  `main`, with updater signing secrets present. CI verification builds are not
  release assets.
- Never publish an unsigned installer, a partial asset set, a failed build or a
  release whose critical tests failed.
- Never force-push or delete a published release/tag to hide a mistake. Publish a
  fixed higher version and document the withdrawal.

## 2. One-time repository setup (owner)

1. Confirm ownership of `admin-smkmil/emunshi` and that no unrelated content exists
   on `main`.
2. Configure default branch protection for `main`: require pull requests for
   changes, require CI status checks, disallow force pushes/deletions and restrict
   who can push tags if the account plan supports rulesets.
3. Enable private vulnerability reporting or publish the security email in
   `SECURITY.md`.
4. Make the repository description/website accurate, add topics if desired, and
   ensure Releases are enabled.
5. Add Actions secrets as described in section 3. The repository must not contain
   the signing private key.
6. Optionally enable Dependabot alerts/security updates. The committed
   `.github/dependabot.yml` schedules weekly version PRs.
7. Decide whether an Authenticode code-signing certificate will be purchased.
   Updater signatures do not remove SmartScreen "Unknown publisher" warnings.

## 3. Updater signing key and Actions secrets

Generate the keypair outside the repository as described in
[BUILDING.md](BUILDING.md). Store the private key and password in an approved
secrets vault with at least two authorised custodians.

Add these **repository Actions secrets**:

| Secret | Required | Content |
| --- | --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY` | Yes | Encrypted Minisign private key contents (literal key string) |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Yes for the project key | Password protecting that private key |
| `AUTHENTICODE_PFX_BASE64` | Yes | Base64 of a CA-issued Code Signing PFX/P12 with private key and trusted chain |
| `AUTHENTICODE_PFX_PASSWORD` | Yes | Password protecting that PFX |

Non-secret repository configuration for signing and publication gates:

| Name | Kind | Purpose |
| --- | --- | --- |
| `AUTHENTICODE_EXPECTED_PUBLISHER` | Variable | Required subject fragment the signer certificate must contain; use the legal publisher name on the CA-issued certificate |
| `AUTHENTICODE_TIMESTAMP_URL` | Variable | Optional RFC 3161 timestamp URL (defaults to `http://timestamp.digicert.com`) |
| `RELEASE_AUTHORIZATION` | Variable | Must equal the exact tag being published (for example `v1.0.1`) |
| `release` | Environment | Protected deployment environment with required reviewers; the publish job cannot start without approval |

Both updater secrets are checked independently. A temporary signing probe proves
the key/password pair decrypts and verifies against the committed public key.
Authenticode credentials are validated before dependency installation and any
Windows build. Missing, malformed, untrusted, expired or wrong-publisher
credentials fail closed; Authenticode is never silently skipped. CI verification
builds override `createUpdaterArtifacts` to false and are never published.

The Windows candidate is built once with Tauri's custom `signCommand` hook so the
application binary is Authenticode-signed before the installer embeds it and the
installer is signed before Minisign is applied over the final bytes. Publication
requires a successful build, repository variable authorization for the exact tag,
protected environment approval and re-verification of downloaded artifacts.

The updater public key in `src-tauri/tauri.conf.json` must correspond to the
private key. If the public/secret pair does not match, updater installation fails
signature verification. Rotating the key requires a planned migration because
installed clients trust the embedded public key; do not rotate silently during a
normal release.

## 4. Prepare a version

1. Ensure `main` is green in CI and the working tree is clean.
2. Decide the SemVer increment using `CHANGELOG.md`.
3. Update all of these to the same version:
   - `package.json`
   - `package-lock.json` (root and `packages[""]`; regenerate with npm)
   - `src-tauri/tauri.conf.json`
   - `src-tauri/Cargo.toml`
   - `src-tauri/Cargo.lock` (package block for `emunshi-desktop`; `cargo check`
     refreshes it)
   - `CHANGELOG.md` — replace/retain `Unreleased` with a dated version heading.
4. Update installation, release notes or docs that name the current version.
5. Run:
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
6. If the release changes the package, build a local signed candidate and run
   `npm run release:stage`. Install, launch and uninstall it on the available
   Windows test machine. Record actual results in `docs/TEST_REPORT.md`.
7. Commit the version/docs changes and open a PR. Merge only after CI is green.
8. Pull `main` locally and confirm `git status --short` is clean.

`docs/RELEASE_NOTES_TEMPLATE.md` is rendered into the release's
`RELEASE_NOTES.md` with the actual version, tag, date, installer/zip names and
checksum table. Do not hand-write hashes in the template.

## 5. Manual production authorization and publish

Pushing a `v*` tag does **not** start the production workflow. After the version
commit is on `main`, CI is green, the Authenticode certificate and repository
configuration exist and signed-candidate QA is approved, an authorized maintainer
may create an immutable SemVer tag (never move/recreate `v1.0.0`) and then manually
dispatch `.github/workflows/release.yml` **from `main`** with the exact
`release_tag` input. The protected `release` environment must be configured with
required reviewers, and repository variable `RELEASE_AUTHORIZATION` must equal
that exact tag only when publication is approved.

### Production workflow stages

1. **validate** (`ubuntu-latest`, `contents: read`)
   - checks out the explicitly supplied tag ref with full history;
   - requires manual dispatch from `refs/heads/main` and a strict SemVer tag input;
   - requires the tagged commit to be an ancestor of `origin/main`;
   - runs `scripts/verify-version.mjs` with the explicit tag input and validates
     all eight version sources plus exact tag/version equality.
2. **build** (`windows-latest`, `contents: read`)
   - independently verifies both updater secrets and proves the encrypted key +
     password probe verifies against the committed public key;
   - validates the CA-issued Authenticode PFX/password/expected publisher/chain
     before installing dependencies or building; absent/unusable credentials fail closed;
   - runs dependency, version, lint, typecheck, unit/negative, web, UI, secret scan,
     npm audit, Rust format/Clippy/tests, cargo audit and cryptographic signature
     tests plus the live production reachability probe;
   - builds once with `scripts/release/build-signed-windows.ps1`: Tauri's custom
     `signCommand` hook Authenticode-signs the owned binary before NSIS embeds it
     and signs the final installer, with updater artifacts disabled during build;
   - independently verifies Authenticode on both built files before Minisign;
   - applies the Minisign updater signature over the final Authenticode-signed
     installer with `scripts/release/sign-updater-artifact.ps1`;
   - stages installer, `.sig`, portable ZIP, `latest.json`, `RELEASE_NOTES.md`,
     `SHA256SUMS.txt`, verifies metadata and all signatures/checksums again;
   - uploads a short-lived `release-assets` workflow artifact only after all gates.
3. **publish** (`windows-latest`, environment `release`, `contents: write` plus
   `actions: read` only here)
   - cannot start without protected-environment human approval;
   - requires repository variable `RELEASE_AUTHORIZATION` equal to the exact tag;
   - downloads `release-assets` and reruns full independent Authenticode (installer
     and portable exe), Minisign, metadata and SHA-256 verification;
   - only then creates the GitHub Release with `--verify-tag` and the six verified
     asset paths. No `continue-on-error`, unsigned fallback or `|| true` bypass exists.

### Manual unsigned preflight candidate

`.github/workflows/candidate-build.yml` is a separate read-only, manually triggered
workflow for engineering work that cannot wait for a production certificate. It
builds without any Authenticode credential, generates and independently verifies
the Minisign updater signature over the final unsigned installer, stages files
explicitly named `UNSIGNED-CANDIDATE`, validates metadata and SHA-256 manifests,
and uploads internal Actions artifacts only. It has no `contents: write`, no
GitHub release command, no publication token and no production environment; it can
never create or publish a GitHub Release. Its artifacts are `NotSigned` and are
not production-release eligible. Do not confuse them with a signed candidate.

## 6. Expected release assets

For `v1.0.0`:

| Asset | Generated by |
| --- | --- |
| `e-Munshi-Desktop-1.0.0-windows-x64-setup.exe` | Tauri NSIS output, copied/renamed by staging |
| `e-Munshi-Desktop-1.0.0-windows-x64-setup.exe.sig` | Tauri updater signing |
| `e-Munshi-Desktop-1.0.0-windows-x64-portable.zip` | Staging: release binary + README/licence/notices |
| `latest.json` | Staging: Tauri signature + GitHub download URL |
| `RELEASE_NOTES.md` | Staging: rendered template with actual checksums and limitations |
| `SHA256SUMS.txt` | Staging: installer, signature, zip, latest.json, notes |

`latest.json` points the updater at:
`https://github.com/admin-smkmil/emunshi/releases/download/<tag>/<installer-name>`.
The updater endpoint is
`https://github.com/admin-smkmil/emunshi/releases/latest/download/latest.json`.

## 7. Verify the GitHub release

After the workflow finishes:

1. Open **Actions → Release** and confirm the tag run completed successfully; read
   the job logs for actual checks.
2. Open the GitHub Release page. Confirm it is not a draft, has the expected title,
   is marked Latest for stable, and is not accidentally a pre-release for a stable
   SemVer tag.
3. Confirm all six assets are attached and sizes are non-zero.
4. Download the installer, `.sig`, portable ZIP, `latest.json`,
   `RELEASE_NOTES.md` and `SHA256SUMS.txt` from the release itself into a clean
   folder.
5. Verify the checksums independently:
   ```powershell
   Get-FileHash -Algorithm SHA256 .\e-Munshi-Desktop-1.0.0-windows-x64-setup.exe
   Get-Content .\SHA256SUMS.txt
   ```
   Compare to the staging and release notes values.
6. Install from the downloaded release installer, launch, verify Hub → Workspace
   hand-off, complete manual sign-in only with an authorised test account, close
   workspace back to hub, run Diagnostics, open external documentation link, check
   update-availability behavior, uninstall and record outcomes.
7. Verify the repository's default branch, tag and release point to the intended
   commit.
8. Update `docs/TEST_REPORT.md` (or the release governance record) with actual
   GitHub run URL, release URL, asset sizes/hashes and installation result.

Do not mark the release verified until these checks are complete.

## 8. Upgrade, rollback and withdrawal

- **Upgrade:** publish a higher SemVer version through the same process. The
  updater only offers a newer version. Existing users keep settings and local
  WebView2 session state unless they clear it.
- **Failed post-release check:** stop promoting the release, publish a fixed patch
  or pre-release note, and document the known issue. Do not silently replace
  installer assets on an existing release tag.
- **Bad update:** if necessary mark the GitHub Release as a pre-release or publish a
  fixed higher version; because installed clients fetch the latest stable
  `latest.json`, withdrawing the bad release from "Latest" affects future checks.
  Users who already installed it need the fixed installer. Plan key rotation and
  user communication with the school before any emergency action.
- **Compromise:** revoke GitHub credentials/tokens, rotate updater key only with a
  migration plan, disable Actions if workflow integrity is in doubt, remove/
  withdraw releases as appropriate and notify the school. Preserve evidence.

## 9. Documentation and governance records

For each release, retain:

- source commit and tag;
- CI/release workflow URLs and results;
- signed assets, checksums and release URL;
- installer/manual validation evidence without real credentials or student data;
- outstanding limitations and approvals (school privacy/security review, Windows 10
  test, Authenticode decision).

The current engineering evidence is summarised in [TEST_REPORT.md](TEST_REPORT.md)
and [SECURITY_ASSESSMENT.md](SECURITY_ASSESSMENT.md). If GitHub publication cannot
be completed because credentials or signing secrets are unavailable, record the
exact missing action there and in the release hand-off; do not claim a release URL
that does not exist.
