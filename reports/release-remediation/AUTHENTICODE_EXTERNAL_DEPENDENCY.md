# Authenticode External Dependency — e-Munshi Desktop v1.0.1

**Date:** 2026-12-20 (Asia/Singapore)  
**Dependency:** legitimate CA-issued Windows Code Signing certificate / publisher identity  
**Current state:** `CERTIFICATE_NOT_AVAILABLE` — production Authenticode signing and production publication are blocked.

The agent did not purchase, request, register, enroll for, or accept any certificate,
legal agreement, identity verification, cloud-signing subscription or organizational
authorization. Those actions belong only to the authorized adult or organizational
representative.

## 1. Certificate discovery result

Owner-executed discovery and the independent build-machine discovery agree:

| Store | Code Signing EKU certificates found |
| --- | ---: |
| `Cert:\CurrentUser\My` | 0 |
| `Cert:\LocalMachine\My` | 0 |

The build-machine observation recorded in
[CERTIFICATE_DISCOVERY_REPORT.md](CERTIFICATE_DISCOVERY_REPORT.md) found 16 total
certificates in `CurrentUser\My` and 0 total in `LocalMachine\My`, with zero
matching Code Signing EKU `1.3.6.1.5.5.7.3.3`. The discovery was public metadata
only: no private key export, no password read, no arbitrary drive search, no upload
and no commit. Result: **`CERTIFICATE_NOT_AVAILABLE`**.

No dummy certificate, temporary self-signed certificate or borrowed key is used as
a production credential. Test-only self-signed material is created solely in a
temporary test directory to prove that untrusted certificates are rejected and is
removed after each test.

## 2. Supported signing architecture

The implemented production architecture is **CA-issued PFX-based Authenticode
signing on an ephemeral GitHub-hosted Windows runner**:

1. `scripts/release/validate-authenticode-credential.ps1` opens the PFX from
   repository secret `AUTHENTICODE_PFX_BASE64` with password
   `AUTHENTICODE_PFX_PASSWORD` using `EphemeralKeySet`.
2. It requires exactly one private-key-bearing certificate with Code Signing EKU
   `1.3.6.1.5.5.7.3.3`, current validity, subject matching the authorized publisher
   variable, and a trusted certificate chain with online revocation checking.
3. `scripts/release/build-signed-windows.ps1` performs one Tauri build with
   `--no-binary-patching` and a custom `signCommand` hook
   (`tauri-authenticode-hook.ps1`). Tauri calls the hook for the publisher-owned
   `emunshi-desktop.exe` before NSIS embeds it, then for the final
   `*_x64-setup.exe`. Third-party NSIS plugin DLLs/temporary intermediates are left
   unchanged so the certificate does not attest to bytes the project did not author.
4. `sign-authenticode.ps1` writes the PFX only to a per-invocation ACL-restricted
   directory under `$RUNNER_TEMP`, invokes Windows SDK `signtool.exe` with
   `/fd SHA256 /td SHA256 /tr <RFC3161 URL>`, checks the exit code, and removes the
   directory in `finally`. Password is supplied only through step environment and
   the required signtool `/p` argument; neither value is logged, reported or uploaded.
5. `verify-authenticode.ps1` independently requires valid Windows trust status,
   trusted timestamp countersignature, Code Signing EKU, matching publisher,
   timestamp-aware chain trust and `signtool verify /pa /all /v` success.
6. `sign-updater-artifact.ps1` applies Minisign **after** Authenticode over the
   final installer bytes; independent Rust verification and metadata/checksum
   consistency follow. See [AUTHENTICODE_IMPLEMENTATION.md](AUTHENTICODE_IMPLEMENTATION.md).

No trusted cloud-signing provider integration is claimed. If the organization
chooses a cloud provider instead of a PFX, its documented authentication flow and
independent verification would require a separately reviewed implementation; the
current fail-closed release gate remains in force until then.

## 3. Required certificate trust properties

The signing credential must be a legitimate certificate issued by a publicly
trusted Certification Authority (OV or EV Code Signing as approved by the
organization). It must satisfy all of:

- Enhanced Key Usage includes Code Signing OID `1.3.6.1.5.5.7.3.3`;
- a usable private key is present in the PFX/P12 and can be opened with its
  password/HSM/approved provisioning path;
- certificate is currently valid on the signing date (`NotBefore` <= now <=
  `NotAfter`), or the approved provider's timestamp-backed flow is explicitly
  integrated;
- certificate chain builds to a trusted CA root in the Windows system trust store
  with valid signatures, basic constraints/key usage and revocation status;
- subject carries the organization's authorized legal publisher identity;
- key and certificate allow SHA-256 Authenticode signing and RFC 3161 timestamping;
- the private key is controlled by the authorized organization and handled under
  its approved secret custody/rotation policy.

The following are unusable for production: self-signed roots, untrusted/test CA
chains, expired or not-yet-valid certificates, missing private key, wrong EKU
(for example only Client Authentication), wrong/unauthorized subject identity,
exported keys from an unrelated project, dummy/placeholder PFX data.

## 4. Required authorized publisher identity

The repository owner/authorized representative must determine and approve the legal
publisher name that the CA-issued certificate will carry and set non-secret
repository variable `AUTHENTICODE_EXPECTED_PUBLISHER` to the exact subject fragment
that must appear in every signing certificate. The existing `bundle.publisher`
display string `SMK Munshi Ibrahim` is product metadata; it is not automatically a
CA-vetted legal identity. The verifier matches the configured expected publisher
against the actual signer certificate subject; a mismatch fails closed.

The agent must not invent, alter, register, or legally attest a publisher identity
for the organization.

## 5. Required CI integration

Repository secrets (owner/admin only; never shown to the agent or logs):

| Name | Required |
| --- | --- |
| `AUTHENTICODE_PFX_BASE64` | Base64 of the approved CA-issued Code Signing PFX/P12 with private key and chain |
| `AUTHENTICODE_PFX_PASSWORD` | Password protecting that PFX |

Repository variables:

| Name | Required value |
| --- | --- |
| `AUTHENTICODE_EXPECTED_PUBLISHER` | Approved legal publisher subject fragment on the certificate |
| `AUTHENTICODE_TIMESTAMP_URL` | Optional approved RFC 3161 URL; default `http://timestamp.digicert.com` |
| `RELEASE_AUTHORIZATION` | Leave unset until signed QA passes; then set exactly to the release tag such as `v1.0.1` |

Protected GitHub Environment: `release`, with required reviewers and appropriate
deployment branch/tag restrictions. The production workflow is **manual
`workflow_dispatch` from `main` with an exact `release_tag` input**; a `v*` tag push
does not start it. Both human environment approval and exact-tag
`RELEASE_AUTHORIZATION` are required before publish.

The existing Minisign updater secrets `TAURI_SIGNING_PRIVATE_KEY` and
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD` are already configured by the administrator.
They are distinct from Authenticode and must not be replaced with a new key.

## 6. Exact remaining owner actions

1. **External procurement/legal authorization only by authorized adult/organization**
   — obtain a legitimate CA-issued Code Signing certificate for the approved legal
   publisher identity through the organization's own procurement/identity process.
   The agent must not contact a CA, purchase, request, enroll or accept agreements.
2. **Validate the credential in the approved custody environment** — Code Signing
   EKU, private key present and usable, current validity, trusted chain, approved
   subject/publisher, SHA-256/RFC3161 support. Do not export another person's key or
   print passwords.
3. **Provision GitHub configuration** — set the two Authenticode repository secrets,
   set `AUTHENTICODE_EXPECTED_PUBLISHER` (optional timestamp URL), create the
   protected `release` environment with required reviewers. Keep
   `RELEASE_AUTHORIZATION` unset.
4. **Review and merge PR #10 after CI/review** — agent does not merge. After merge,
   the optional manual unsigned candidate workflow can be dispatched from the
   default branch for internal preflight; it never publishes. It cannot be
   dispatched on an unmerged PR branch because GitHub only exposes
   `workflow_dispatch` from the default branch.
5. **Prepare and tag only after signed pipeline is ready** — the candidate version
   is already verified `1.0.1`; no `v1.0.1` tag exists. Owner may create immutable
   `v1.0.1` from approved `main` only when ready; never alter `v1.0.0`.
6. **Manually dispatch production Release from `main` with `release_tag=v1.0.1`**
   once credentials/environment are configured. The build must produce real
   Authenticode-signed binary/installer with valid timestamp/chain/publisher,
   Minisign-signed final installer, checksums and successful independent
   verification. Any missing/untrusted credential fails before build/at hook.
7. **Execute physical Windows QA** from [WINDOWS_QA_PLAN.md](WINDOWS_QA_PLAN.md) on
   the real CA-signed candidate: fresh install, launch, functionality, upgrade/data
   preservation, uninstall/reinstall, updater/Authenticode verification. Never
   bypass SmartScreen; never count the unsigned preflight candidate as install QA.
8. **Only after signed QA passes** set `RELEASE_AUTHORIZATION=v1.0.1`, approve the
   protected `release` environment deployment, let publish-job re-verification pass
   and publish the six verified assets. Until then no GitHub Release is allowed.

## 7. Current engineering work that does not require the certificate

Completed and verified separately:

- production workflow now manual-only for publication with protected environment
  and exact-tag authorization; tag push alone cannot publish;
- fail-closed PFX Authenticode integration and independent verification are
  implemented, statically validated and tested with negative/positive controls;
- both Minisign secret references and real key/password pairing are verified
  without displaying values;
- version `1.0.1` consistency verified across all eight sources; no tag created;
- a real **unsigned preflight candidate** was built and independently verified for
  Minisign, checksums and metadata only; its Authenticode status is explicitly
  `NotSigned` and it is marked non-publishable. See
  [CANDIDATE_BUILD_VERIFICATION_REPORT.md](CANDIDATE_BUILD_VERIFICATION_REPORT.md);
- CI remains independent of production signing: the CI build is an unsigned
  verification installer, and the separate manual candidate workflow cannot publish.

**Blocked until external certificate provisioning:** real CA-issued Authenticode
signing, trusted signed candidate verification, physical signed Windows QA and
production publication. Final status remains **`CONDITIONALLY READY`**.
