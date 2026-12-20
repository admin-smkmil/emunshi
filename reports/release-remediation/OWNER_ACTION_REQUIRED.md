# Owner Action Required — e-Munshi Desktop v1.0.1

**Immediate blocker:** `CERTIFICATE_NOT_AVAILABLE` — no Code Signing EKU certificate in `Cert:\CurrentUser\My` or `Cert:\LocalMachine\My`.

The remediation branch is pushed and PR [#10](https://github.com/admin-smkmil/emunshi/pull/10)
is open. It is not merged, no `v1.0.1` tag exists, no Release workflow was run and
no GitHub Release was published. The following actions require repository owner /
authorized certificate custodian rights and cannot be completed from code alone.

## 1. Provision a legitimate trusted signing identity

1. Obtain a **CA-issued Code Signing certificate** (OV or EV, as approved by the
   school) whose subject legally identifies the publisher. An existing approved
   trusted cloud-signing provider is an alternative only after its documented
   authentication path is reviewed and implemented; the current code implements
   the PFX-based path.
2. Confirm before use: Code Signing EKU `1.3.6.1.5.5.7.3.3`, available private key,
   currently valid `NotBefore`/`NotAfter`, chain to a trusted CA root, and the
   subject matches the legal publisher. A self-signed certificate, an untrusted
   chain, an expired certificate, a wrong identity or a borrowed key is not usable.
3. Prepare a PFX/P12 containing the signing certificate, its private key and any
   required chain certificates. Keep it in the approved secret store / custodian
   process. Do **not** paste PFX bytes or password into chat, commit them, attach
   them to a PR, upload them to the agent, or export/print another person's private
   key. Do not place the PFX or its base64/password in repository files.

## 2. Add the two Authenticode repository secrets

In `admin-smkmil/emunshi` → **Settings → Secrets and variables → Actions →
Repository secrets**, add exactly:

| Secret name | Value |
| --- | --- |
| `AUTHENTICODE_PFX_BASE64` | Base64 of the approved PFX/P12 (certificate + private key + chain) |
| `AUTHENTICODE_PFX_PASSWORD` | Password for that PFX |

Use the GitHub web UI, or an authenticated `gh secret set` from the custodian
machine with stdin/file input so the value is not placed in shell history or logs.
Verify only that the names appear as repository secrets; never attempt to read
their values back. Do not reuse the Minisign secrets for Authenticode.

The two Minisign repository secrets (`TAURI_SIGNING_PRIVATE_KEY`,
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`) are already configured by the administrator
and were verified locally as a matching pair. No action is required for them; do
not regenerate the updater key.

## 3. Set non-secret repository variables

Under **Settings → Secrets and variables → Actions → Variables → Repository
variables**, add:

| Variable | Required value |
| --- | --- |
| `AUTHENTICODE_EXPECTED_PUBLISHER` | Required exact subject fragment from the CA-issued certificate, for example `CN=Your Legal Publisher Name` (the verifier requires this substring in the signer subject) |
| `AUTHENTICODE_TIMESTAMP_URL` | Optional RFC 3161 URL; leave unset to use `http://timestamp.digicert.com` |

Do not set `RELEASE_AUTHORIZATION` yet.

## 4. Configure the protected `release` environment

In repository **Settings → Environments**:

1. Create environment `release` (the publish job already targets this name).
2. Add required reviewers (repository owner or an approved release approver).
3. Restrict deployment branches/tags as appropriate for approved releases; do not
   allow arbitrary branches to self-approve publication.
4. Keep `RELEASE_AUTHORIZATION` unset until there is a reviewed, green, CA-signed
   candidate and QA approval. When publication is genuinely approved, set this
   repository variable to the exact tag, e.g. `v1.0.1`. A human reviewer must still
   approve the `release` environment job.

Until the protected environment is configured, human approval is not enforced;
the exact-tag variable check still fails closed. Both gates are required for a
production-ready flow.

## 5. Review, merge and build the signed candidate

1. Review PR [#10](https://github.com/admin-smkmil/emunshi/pull/10) against
   `main`. Confirm CI is green, including the new frontend release tests and Rust
   cryptographic signature tests. The agent does not merge the PR automatically.
2. After approval/merge, an authorized maintainer may optionally manually dispatch
   **Candidate Build (manual, unsigned preflight, non-publishing)** from the
   default branch to exercise the remote unsigned preflight. It has read-only
   permission, uploads internal `unsigned-preflight-candidate-*` artifacts only
   and can never publish. Its artifacts are explicitly `NotSigned`/non-publishable
   and are not a substitute for signed QA. It cannot be dispatched from an
   unmerged PR branch because GitHub exposes manual workflows from the default branch.
3. When the signed release is ready, the release manager may create a new tag `v1.0.1` from
   the approved `main` commit. **No `v1.0.1` tag was created by this work. Do not
   move/recreate/delete `v1.0.0`.**
4. Pushing the tag does **not** start production publication. With the signing
   secrets/variables and protected environment configured, manually dispatch the
   **Release** workflow from `main` with `release_tag=v1.0.1`. It will build,
   Authenticode-sign (SHA-256 + RFC 3161), Minisign sign, stage/checksum/metadata
   verify, and upload only after all gates pass. Publication then waits for
   environment reviewer approval and exact-tag `RELEASE_AUTHORIZATION`. Do not
   dispatch production as a substitute for credentials; missing credentials fail
   closed before build.
5. Once the signed candidate artifact is available, execute
   [WINDOWS_QA_PLAN.md](WINDOWS_QA_PLAN.md) on clean physical Windows 11 x64
   hardware/VM snapshots. Record real evidence; never bypass SmartScreen, never
   label a simulated install as real, never install a self-signed substitute.
6. Only after successful signed QA, set `RELEASE_AUTHORIZATION=v1.0.1`, approve
   the `release` environment deployment and allow the publish job to create the
   GitHub Release. Before that, do not publish any release.

See [AUTHENTICODE_EXTERNAL_DEPENDENCY.md](AUTHENTICODE_EXTERNAL_DEPENDENCY.md)
for the external certificate dependency and exact trust/publisher requirements.
The local unsigned preflight evidence in
[CANDIDATE_BUILD_VERIFICATION_REPORT.md](CANDIDATE_BUILD_VERIFICATION_REPORT.md)
does not satisfy signed-candidate QA.

## 6. Precise current fail-closed message

With the current machine/GitHub configuration, the Authenticode gate is expected
to report:

```text
Missing required Authenticode configuration: AUTHENTICODE_PFX_BASE64, AUTHENTICODE_PFX_PASSWORD, AUTHENTICODE_EXPECTED_PUBLISHER. Authenticode signing is mandatory; it is never skipped.
```

That failure is intentional. Do not work around it with placeholder secrets,
self-signed certificates, disabled verification, `continue-on-error`, an unsigned
release, or by modifying the committed Minisign public key.

## 7. Release status after these actions

The final report remains `CONDITIONALLY READY`: pipeline remediation is complete
and locally tested, but trusted credential provisioning, protected environment
configuration, an authorized CA-signed candidate and physical Windows QA are
external prerequisites. `READY` must not be claimed until those have actual
evidence.
