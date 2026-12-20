# Release Workflow Audit and Remediation — e-Munshi Desktop

**Baseline audited:** `main` = `a2bb296beefe233e61f75f1935c94e6bbd13624c`, v1.0.0 tag unchanged  
**Remediation branch:** `release/authenticode-pipeline-remediation`  
**Implementation commit:** `a3bf82f`  
**Pull request:** [#10](https://github.com/admin-smkmil/emunshi/pull/10) against `main` (open, not merged)

## 1. Baseline findings

| ID | Baseline weakness in `.github/workflows/release.yml` / scripts | Remediation |
| --- | --- | --- |
| W-01 | Only `TAURI_SIGNING_PRIVATE_KEY` was checked non-empty; the password was not independently checked before build | `check-updater-secrets.ps1` checks both names independently and key shape; key/password decryption is proven by a signed probe before build |
| W-02 | No Authenticode credential gate or fail-closed signing | Gate 3 validates PFX/password/chain/EKU/validity/publisher before `npm ci`; signed Windows build exits non-zero when absent |
| W-03 | Unsigned installer/application binary were published as if release-ready | Tauri custom `signCommand` signs the owned exe before embedding and final NSIS installer; stage-release re-verifies both and refuses unsigned files |
| W-04 | Tauri generated the updater `.sig` during build, before any later signing; later Authenticode would invalidate Minisign | One Tauri build disables updater artifacts; explicit Minisign stage signs final Authenticode-signed installer bytes last |
| W-05 | Splitting a pre-signed exe across two Tauri builds was found to recompile/overwrite the exe during local remediation | Rejected split approach; single Tauri build with custom signing hook + `--no-binary-patching`; static validator forbids returning to split build |
| W-06 | Publishing had no environment approval, no explicit release authorization and only a tag-push trigger | Publish uses protected `release` environment and requires `vars.RELEASE_AUTHORIZATION == exact tag`; no tag/release was created |
| W-07 | Publish only rechecked SHA-256 sums; it did not independently re-verify Authenticode or updater signatures | Publish downloads artifact, then reruns full `verify-release-artifacts.ps1` (Authenticode installer/portable exe, metadata, checksums, Minisign) before `gh release create` |
| W-08 | Publish job on Ubuntu could not perform Windows Authenticode verification | Publish job moved to `windows-latest`; Rust toolchain installed for independent Minisign example |
| W-09 | Stage script did not enforce publisher identity, PE metadata version or metadata consistency | `stage-release.ps1` requires expected publisher, checks PE FileVersion/ProductVersion, runs independent verification and metadata assertions |
| W-10 | No negative tests for signing/credential/version/checksum failure modes | `npm test` now runs release contract tests; `npm run test:release-signatures` runs cryptographic Minisign probes; CI runs both |
| W-11 | No explicit static guard around signing order, permissions, bypasses or approval gates | `scripts/release/validate-workflows.mjs` parses YAML strictly and asserts gate order, permissions, fail-closed steps and forbidden bypass tokens |
| W-12 | Docs/template still described unsigned delivery | Release notes template, BUILDING, RELEASE_PROCESS and CHANGELOG updated for v1.0.1 remediation and signing contract |
| W-13 | Version check covered 7 manifest/changelog sources but not app fallback or release-note template | `verify-version.mjs` now covers 8 sources including `src/App.tsx` default and requires template placeholders; version is 1.0.1 |

The baseline was not modified in place on `main`; all changes are on the PR branch.

## 2. Gate mapping

The requested 14 gates map to the remediated workflow as follows. The only
intentional ordering difference is that Authenticode must be applied **before**
Minisign because both cover final file bytes; Minisign is applied last to the
final installer. This is a cryptographic requirement, not a skipped gate.

| Requested gate | Implementation in release.yml / scripts | Enforcement |
| --- | --- | --- |
| 1. Tag and version validation | `validate` job: tag ancestor of `origin/main`, `node scripts/verify-version.mjs` | build and publish `needs: validate` |
| 2. Updater secret validation | build steps Gate 2a `check-updater-secrets.ps1`, Gate 2b `verify-updater-secret-pairing.ps1` after `npm ci`/Rust setup | both secrets non-empty; random probe must verify against committed public key |
| 3. Authenticode credential validation | build Gate 3 `validate-authenticode-credential.ps1` before `npm ci`; revalidated inside `build-signed-windows.ps1` | missing/untrusted/expired/wrong-publisher PFX exits non-zero |
| 4. Dependency and security checks | `npm ci`; `release:lint-workflows`; `version:check`; `lint`; `typecheck`; `npm test`; `build:web`; `test:ui`; `security:scan`; `npm audit --audit-level=high`; `cargo fmt --check`; clippy `-D warnings`; `cargo test`; `cargo install cargo-audit --locked`; `cargo audit --file src-tauri/Cargo.lock`; `npm run test:release-signatures`; live production reachability probe | each step must succeed |
| 5. Windows build | `build-signed-windows.ps1`: Tauri build `--bundles nsis --no-binary-patching` with custom signing hook config | signed build fails if hook or build fails |
| 6. Minisign signing | Gate 8 `sign-updater-artifact.ps1 -Version <validated>` over final installer | `tauri signer sign --app-version`; stale `.sig` removed first; signature existence/size checked |
| 7. Authenticode signing | Inside gate 5's Tauri custom `signCommand`: `tauri-authenticode-hook.ps1` -> `sign-authenticode.ps1` for application exe and final installer | SHA-256 `/fd`, RFC 3161 `/tr` + SHA-256 `/td`; non-zero fails |
| 8. Independent signature verification | build Gate 7e `verify-authenticode.ps1` on built exe + installer; stage script; Gate 12 `verify-release-artifacts.ps1`; publish rerun | `Get-AuthenticodeSignature` + chain/EKU/publisher checks + `signtool verify /pa /all /v`; Rust Minisign example; no warning-only acceptance |
| 9. Final asset generation | `stage-release.ps1` copies signed installer/sig, builds portable ZIP from signed exe, writes `latest.json` and release notes | unsigned/invalid fail before output directory is created |
| 10. SHA-256 manifest generation | `stage-release.ps1` writes `SHA256SUMS.txt` after signing/staging | final metadata script recomputes every hash; publish rechecks after download |
| 11. Metadata consistency verification | `verify-release-metadata.ps1` (and PE metadata checks in `stage-release.ps1` / `verify-release-artifacts.ps1`) | version/tag, URL, signature equality, notes, exact checksum coverage, PE FileVersion/ProductVersion |
| 12. Artifact upload | `actions/upload-artifact@v4`, `if-no-files-found: error`, after Gate 12 | build job fails before upload on any verification failure |
| 13. Explicit release authorization | publish job `environment: { name: release }` + step Gate 13 requiring `vars.RELEASE_AUTHORIZATION == needs.validate.outputs.tag` | human approval and exact-tag variable both required; missing/mismatch throws |
| 14. GitHub Release publication | publish job Gate 14 `gh release create` with explicit six verified asset paths | only after authorization and publish-job re-verification; no other job has `contents: write` |

### Why gate order differs for the two signatures

The requested list placed Minisign signing at 6 and Authenticode at 7. If Minisign
were computed first over the installer, the later Authenticode signature would
modify the PE and the updater verifier would reject the final bytes. The pipeline
therefore performs the explicit Authenticode build hook first, then the mandatory
separate Minisign signing step, then both independent verifications. The final
installer has both signatures, each over the final bytes it is intended to cover.

## 3. Permissions and jobs

| Job | Runner | Permissions | Notes |
| --- | --- | --- | --- |
| `validate` | `ubuntu-latest` | `contents: read` | tag ancestor + SemVer gate |
| `build` | `windows-latest` | `contents: read` | validation, build, signing, independent verify, artifact upload; no write token |
| `publish` | `windows-latest` | `contents: write`, `actions: read` | protected `release` environment; only job with write permission; downloads own artifact, re-verifies, publishes |

Top-level workflow permission is `contents: read`. `cancel-in-progress` is false for
the release concurrency group. Publish `needs: [validate, build]`; no `if` can make
it run after a failed dependency.

## 4. Bypass review

The static validator `scripts/release/validate-workflows.mjs` uses the `yaml`
parser with strict unique keys and checks both workflow files. It fails on YAML
errors/warnings and on forbidden tokens such as `continue-on-error`, `|| true`,
`--no-sign`, `--no-verify`, `--ignore-version-mismatches` and secret echo patterns.
It asserts:

- only tag push `v*` triggers release; top-level and build permissions are read-only;
- both updater secrets, both Authenticode secrets and expected publisher variables
  are referenced in build;
- the exact ordered build gates and tests are present;
- publish downloads artifact, requires `vars.RELEASE_AUTHORIZATION`, reruns
  `verify-release-artifacts.ps1`, then calls `gh release create`;
- publish uses environment `release`;
- no second/split `tauri build --no-bundle` pattern is present.

Observed local result:

```text
Workflow validation passed: 2 YAML files parsed; release gate order, permissions, fail-closed signing and approval contract verified.
```

CI now also runs `npm run release:lint-workflows`; the Rust job runs
`npm run test:release-signatures` with a disposable key and no release secrets.

## 5. Verification and release history controls

- Base `main` commit `a2bb296beefe233e61f75f1935c94e6bbd13624c` and remote
  `refs/heads/main` matched at start; branch was created from it.
- Tag `v1.0.0` was read only: annotated tag object
  `6ab7162069c90a63c65bb06421e1a2f8dfa2a569`; commit
  `6164b2e79ad16a3b3b72f3313f5d00d6cdd095c0` unchanged. No delete/recreate/move/
  force-update occurred.
- No `v1.0.1` tag was created. No GitHub Release was created or published. The
  production Release workflow was not manually run or dispatched; only branch
  push/PR CI runs as normal.
- No production PHP/database file was touched; changes are in the desktop app
  repository branch only.
- PR #10 was created open against `main`; it was not merged automatically.

## 6. Residual workflow limitations / owner setup

- The `release` environment protection rules and required reviewers cannot be
  created by repository code alone. Until the owner configures them, the workflow
  still fails closed at the exact-tag variable step, but human approval protection
  is an owner prerequisite.
- An authorized tag build and publish with real credentials were not executed.
  That is deliberate for this remediation task and is required before any READY
  statement.
- Actions are referenced by maintained major tags, as in the existing baseline;
  commit-SHA pinning is a separate supply-chain hardening decision and was not
  silently changed here.
