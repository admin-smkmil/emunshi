# Building and Packaging

This guide covers a developer or release manager building **e-Munshi Desktop
1.0.0** on Windows x64. For day-to-day development see [DEVELOPMENT.md](DEVELOPMENT.md).

## 1. Verified 1.0.0 toolchain

The local 1.0.0 build used:

| Tool | Version |
| --- | --- |
| Windows | Windows 11 Home Single Language, build 26300, x64 |
| Node.js / npm | 24.22.1 / 11.12.1 |
| Rust / Cargo | 1.100.1 (stable-x86_64-pc-windows-msvc), with rustfmt and clippy |
| Tauri | CLI 2.13.1; runtime crates 2.13.1 (plugins 2.x as locked) |
| Visual Studio Build Tools 2022 | 17.14.47 with MSVC C++ tools and Windows SDK |
| WebView2 | Evergreen runtime already installed |

Other current stable versions within the semver ranges in `package.json` and
`Cargo.toml` are expected to work, but release notes should state the tested
versions. Do not assume an untested toolchain produced a validated release.

## 2. Prerequisites

Install:

1. **Node.js 24 LTS or later** (includes npm).
2. **Rust stable MSVC target**:
   ```powershell
   rustup default stable-x86_64-pc-windows-msvc
   rustup component add rustfmt clippy
   ```
3. **Visual Studio Build Tools 2022** with the *Desktop development with C++*
   workload, including MSVC v143 and a Windows 10/11 SDK. The installer is
   available from Microsoft's Visual Studio downloads page or:
   ```powershell
   winget install Microsoft.VisualStudio.2022.BuildTools --exact `
     --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
   ```
   Restart the terminal after installation so `cl.exe`, `link.exe` and the SDK are
   discoverable by Cargo.
4. **Git** and PowerShell (Windows PowerShell 5.1 or PowerShell 7).
5. **Google Chrome** for the Playwright suite, or adapt
   `playwright.config.ts` to install/use Playwright Chromium.

Verify:

```powershell
node --version
npm --version
rustc --version
cargo --version
cargo fmt --version
cargo clippy --version
git --version
```

No PHP, MySQL, web server or production `.env` is required to build the desktop
client.

## 3. Install locked dependencies

From the repository root:

```powershell
npm ci
```

`npm ci` requires `package-lock.json`. It installs the exact JavaScript dependency
tree. Cargo downloads the crate versions pinned by `src-tauri/Cargo.lock` on the
first Rust build. Both lockfiles are committed.

## 4. Frontend-only build

```powershell
npm run lint
npm run typecheck
npm test
npm run build:web
```

The production hub is written to `dist/` and embedded by Tauri at compile time.
The expected output is `dist/index.html`, a CSS bundle, a JavaScript bundle and the
bundled school crest asset.

## 5. Updater signing key

Tauri updater artifacts are signed with a Minisign keypair. The **public** key is
committed in `src-tauri/tauri.conf.json`; the **private** key and its password must
never enter the repository, build logs or chat.

For a brand-new project maintainer key:

```powershell
$signDir = Join-Path $env:USERPROFILE ".emunshi-desktop\signing"
New-Item -ItemType Directory -Path $signDir -Force | Out-Null
$password = Read-Host "Choose a strong password for the updater key" -AsSecureString
$plain = [Net.NetworkCredential]::new("", $password).Password
npx tauri signer generate --ci -p $plain -w (Join-Path $signDir "emunshi-updater.key")
```

Protect the folder with Windows account ACLs, back it up in an approved secret
store, and limit access to release managers. The command produces:

- `emunshi-updater.key` — encrypted private key (secret);
- `emunshi-updater.key.pub` — public key, a single base64 line;
- an encrypted password value used by the release pipeline.

Put the public key into `plugins.updater.pubkey`. Never commit the `.key` file.
If a key is lost, existing installations cannot verify future updates signed with
a replacement key; plan key rotation and a supported migration path before losing
or replacing it.

To configure GitHub Actions, the repository owner/authorised maintainer must add
the following **repository Actions secrets** in GitHub repository settings (or via
authenticated `gh secret set`). Values are never printed in logs or reports:

| Secret | Value |
| --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY` | Full contents of `emunshi-updater.key` (the literal key string for `tauri signer sign`) |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Password protecting that key |
| `AUTHENTICODE_PFX_BASE64` | Base64 of a CA-issued Code Signing PFX/P12 containing the signer private key and certificate chain |
| `AUTHENTICODE_PFX_PASSWORD` | Password protecting that PFX |

The Authenticode identity and timestamping are configured as non-secret repository
variables:

| Variable | Value |
| --- | --- |
| `AUTHENTICODE_EXPECTED_PUBLISHER` | Exact subject fragment (for example `CN=Legal Publisher Name`) that every signing certificate and signed binary must match |
| `AUTHENTICODE_TIMESTAMP_URL` | Optional RFC 3161 timestamp URL; defaults to `http://timestamp.digicert.com` |
| `RELEASE_AUTHORIZATION` | Set to the exact release tag (for example `v1.0.1`) only when publication is approved; publishing also requires approval of the protected `release` environment |

The PFX must be a legitimate CA-issued code-signing certificate with a current
validity period, private key and trusted chain. Self-signed certificates are rejected
by the pipeline and must never be substituted for trusted publisher identity.
Provisioning, rotation and the fail-closed gate are documented in
`reports/release-remediation/AUTHENTICODE_IMPLEMENTATION.md` and
`OWNER_ACTION_REQUIRED.md`.

The release workflow checks that the key secret is present and fails before
building if it is missing. Secret values must be provided by an authorised owner;
they are not retrievable from this repository.

## 6. Local signed build

Set process-scoped environment variables only. Authenticode credentials are
required during the build because Tauri's custom signing hook calls
`scripts/release/sign-authenticode.ps1`; Minisign is applied separately to the final
Authenticode-signed installer:

```powershell
$env:AUTHENTICODE_PFX_BASE64 = "<from an approved secret store only>"
$env:AUTHENTICODE_PFX_PASSWORD = "<from an approved secret store only>"
$env:AUTHENTICODE_EXPECTED_PUBLISHER = "CN=<legal publisher name on the certificate>"
$env:TAURI_SIGNING_PRIVATE_KEY = Get-Content "$env:USERPROFILE\.emunshi-desktop\signing\emunshi-updater.key" -Raw
$env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = Get-Content "$env:USERPROFILE\.emunshi-desktop\signing\password.txt" -Raw
npm run release:lint-workflows
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/release/build-signed-windows.ps1 -Version 1.0.1
$installer = Get-ChildItem "src-tauri\target\release\bundle\nsis\*_1.0.1_x64-setup.exe" | Select-Object -First 1
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/release/sign-updater-artifact.ps1 -InstallerPath $installer.FullName -Version 1.0.1
npm run release:stage
```

If the repository path includes spaces or parentheses and the C++ compiler fails
with `D8050` ("failed to get command line into debug records"), use a short
target directory:

```powershell
$env:CARGO_TARGET_DIR = "D:\emunshi-target"
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/release/build-signed-windows.ps1 -Version 1.0.1
```

This is a local MSVC toolchain limitation observed with the assigned path, not a
deployment requirement. The target directory is build output and is ignored by Git.

Expected output under `$env:CARGO_TARGET_DIR\release\` (or
`src-tauri\target\release\` when unset):

- `emunshi-desktop.exe` — release binary;
- `bundle\nsis\e-Munshi Desktop_1.0.1_x64-setup.exe` (exact installer name is
  generated by Tauri and may differ in spacing);
- a matching `.sig` updater signature after the separate
  `scripts/release/sign-updater-artifact.ps1` step.

Tauri runs `npm run build:web` through `beforeBuildCommand`. A successful NSIS
installer build alone does not replace the full test suite.

If you only need an unsigned build-verification installer, omit signing and disable
updater artifacts for that command:

```powershell
npx tauri build --bundles nsis --config '{"bundle":{"createUpdaterArtifacts":false}}'
```

Such output is a verification artifact and must **not** be published as a
production release.

## 7. Stage release assets

After both the Authenticode-signed build and the separate Minisign signing step:

```powershell
npm run release:stage
```

The script verifies versions, requires the `.sig`, copies and renames the
installer, builds the portable ZIP and `latest.json`, renders
`docs/RELEASE_NOTES_TEMPLATE.md`, and writes `SHA256SUMS.txt` into `release/`.
`release/` is ignored by Git. Never hand-edit generated hashes or signatures.

See [RELEASE_PROCESS.md](RELEASE_PROCESS.md) for tag, CI, publication and
post-release verification steps.

## 8. CI and reproducibility

- CI is defined in `.github/workflows/ci.yml`; release packaging is in
  `.github/workflows/release.yml`.
- CI installs from committed lockfiles and runs formatting, lint, type, unit, UI,
Rust, dependency-audit and secret-scan checks.
- The workspace version must agree in `package.json`, `package-lock.json`,
  `tauri.conf.json`, `Cargo.toml`, `Cargo.lock` and `CHANGELOG.md`; run
  `npm run version:check`.
- Builds are deterministic in dependency resolution (lockfiles) but have not been
  proven bit-for-bit reproducible: timestamps, NSIS headers, compiler output and
  updater manifest `pub_date` can differ. Compare source commits, test evidence
  and staged checksums rather than assuming identical hashes across rebuilds.
- GitHub Actions use major-version tags for maintained actions (for example
  `actions/checkout@v4`). Dependabot is configured for npm, Cargo and Actions.
  Organisations requiring stricter supply-chain pinning should pin actions to
  reviewed commit SHAs in a separate reviewed change.

## 9. Clean build troubleshooting

```powershell
npm ci
cargo clean --manifest-path src-tauri/Cargo.toml
npm run build:web
npx tauri build --bundles nsis
```

If `cargo clean` is run while `CARGO_TARGET_DIR` is set, it cleans that short
target directory rather than `src-tauri/target`. Confirm you are cleaning the
intended workspace output. Other issues are covered in
[TROUBLESHOOTING.md](TROUBLESHOOTING.md).
