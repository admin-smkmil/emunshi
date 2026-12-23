# Desktop Security Assessment — 1.0.0

Assessment date: 2026-12-20  
Scope: the e-Munshi Desktop repository, its local hub, Rust core, configured Tauri
plugins/capabilities, update configuration, packaging scripts and GitHub Actions
workflows.  
Method: source/configuration review, dependency and secret scans, automated unit/UI
tests, a live read-only HTTPS reachability probe, native local installation and
runtime checks recorded in [TEST_REPORT.md](TEST_REPORT.md). No independent
penetration test, fuzzing campaign, native debugger session or production-account
authorization test was performed.

## 1. Summary

No confirmed high- or critical-severity vulnerability was found in the desktop code
during this source-led review. The main risks at release time are assurance and
release-engineering gaps rather than a demonstrated bypass in the desktop policy:

- the installer is not Authenticode code-signed;
- Windows 10 hardware and authenticated production sign-in/RBAC flows were not
  automatically exercised;
- the GitHub release requires owner-supplied signing secrets, branch protection and
  a successful tag workflow before it can be called published or verified;
- an independent security test has not been commissioned.

These items are tracked below and in the final engineering hand-off. They must not
be described as completed merely because the local tests pass.

## 2. Assets and adversaries

| Asset | Why it matters | Relevant adversary |
| --- | --- | --- |
| e-Munshi account/password, MFA codes, session cookies | Account takeover and unauthorized school-record access | Malicious web content, local attacker, credential phisher |
| RBAC and per-application permissions | Exposure of administrative or sensitive student data | Authenticated low-privilege user attempting bypass |
| Update channel and signing key | Malware delivery to staff PCs | Network attacker, compromised GitHub account/runner, malicious release PR |
| Local desktop configuration | Redirecting the workspace to a phishing origin or escalating native access | Local unprivileged process/user, malicious remote page |
| Desktop binary and installer | Code execution on school PCs | Supply-chain attacker, tampered download |
| Downloaded documents | Malware disguised as school files | Malicious site content or compromised account |

The intended trust model treats the bundled hub and Rust core as trusted, the
remote e-Munshi web content as untrusted for native purposes (even though it is the
official service), and the local unprivileged user/browser profile as outside the
app's security boundary for same-user malware.

## 3. Control review

| ID | Area | Expected control | Evidence / status |
| --- | --- | --- | --- |
| C-01 | Origin integrity | Production workspace must not be redirectable to arbitrary origins | `PRODUCTION_ORIGIN` compiled in `policy.rs`; no runtime origin setting; Rust tests cover lookalike hosts, userinfo, non-default port, HTTP and non-web schemes. **Implemented and unit-tested.** |
| C-02 | Remote IPC isolation | Remote production page must not call desktop commands | Only `main` is listed in `src-tauri/capabilities/main-window.json`; workspace and dynamic cleaner labels are excluded. External applications now open in the system default browser, outside the app's WebView2 process/profile entirely. **Configuration-reviewed; runtime CDP checks confirmed workspace/hub isolation and the external browser hand-off.** |
| C-03 | Hub command surface | Hub can invoke only narrowly typed, least-privilege commands | `generate_handler!` list matches docs; no shell/file/HTTP proxy/SQL/cookie/eval commands. Settings is typed booleans; external link is the only string input and is allowlist-validated. **Implemented.** |
| C-04 | Navigation | Unknown links, popups, downgrade and scripts must not navigate or gain authority in the primary workspace | Rust `on_navigation` keeps Internal/Auth in the workspace, opens allowlisted externals in the default browser, and hands other validated HTTP(S) external applications to a new default-browser window (registry-resolved executable, direct spawn without a shell, `--new-window`/`-new-window`, opener fallback); popups are denied natively and routed through the same handlers. Non-web schemes, userinfo, lookalike identity hosts and production/auth downgrades are blocked; hub command remains allowlist-only. **Unit-tested and live-verified on the affected Windows PC: idMe rendered in the new Chrome window; workspace GPU CPU fell from ~100–130% one core to low single digits with the reduced-motion guard.** |
| C-05 | Local web content | Local hub should not load remote scripts or be trivially injectable | Bundled assets only; production CSP `script-src 'self'`; `freezePrototype: true`; no `dangerouslySetInnerHTML`; update notes are plain text; remote assets/fonts excluded. `unsafe-inline` remains for style attributes only. **Implemented; CSP is not audited by an external CSP evaluator.** |
| C-06 | Credentials/session | Desktop must not receive, log, copy or hardcode credentials/cookies | No login form or credential code in desktop repo; auth stays in remote WebView2; settings only booleans; no cookie-reading command; `.env.example` contains no secret values. **Source-reviewed; automated authenticated flow not available.** |
| C-07 | Session expiry/logout | Existing server expiry and CSRF logout must remain authoritative | Workspace loads real login/logout flow; desktop does not restore or synthesize sessions. Clear-local-data UI explicitly says it does not revoke server session. **Design-reviewed; authenticated behavior delegated unchanged to production backend.** |
| C-08 | External link command | Hub cannot be used to launch arbitrary URLs | `open_external_link` calls `validate_external_url` before opener; allowed hosts/path prefixes match `docs/SECURITY.md`; tests reject non-allowlisted, HTTP and script inputs. **Implemented and unit/UI-mock tested.** |
| C-09 | Downloads | Executable/script downloads should not launch silently | `on_download` percent-decodes the last path segment and blocks high-risk extensions, including double extensions; tests cover case variants and `%2E`. Ordinary document types pass. **Implemented and unit-tested; block is extension-based, not content scanning.** |
| C-10 | Local data minimisation | No school-record database, telemetry or embedded API secrets | Hub has no storage except native settings; no telemetry SDK; local data inventory documented in PRIVACY. **Source-reviewed.** |
| C-11 | Session/local cleanup | User can remove workspace cookies from a shared PC | `clear_workspace_session` clears WebView2 browsing data; hidden same-profile cleaner handles the case where workspace is closed. UI requires confirmation. **Implemented; native behavior validated in manual test as recorded in TEST_REPORT if performed.** |
| C-12 | Update authenticity | Updates must be signed and unsigned fallback must not exist | Updater public key embedded; private key outside repo; `release.yml` fails if signing secret absent; staging fails if `.sig` missing; no unsigned fallback in app. **Implemented/configured; actual GitHub secret and successful remote install are release-gate items.** |
| C-13 | CI/CD permissions | Untrusted PRs cannot obtain write token or signing secrets | Workflow top-level `contents: read`; release build job read-only; only publish job has `contents: write`; tag-only trigger; no `pull_request_target`; signing secrets scoped to build steps. **Workflow-reviewed; branch protection/Actions settings depend on repository owner.** |
| C-14 | Secret hygiene | Keys/credentials must not be committed | `.gitignore` excludes env/keys/certs/release; `check-secrets.mjs` scan; manual review; signing key generated under `%USERPROFILE%\.emunshi-desktop\signing` with restricted ACL and outside repo. **Local scan run; GitHub secret scanning/branch protection still recommended.** |
| C-15 | Dependencies | Known vulnerable dependencies should fail CI | npm lock + audit; Cargo lock + cargo audit job; Dependabot weekly; direct dependencies acknowledged. **Local npm audit run; remote CI audit result to be verified after push.** |
| C-16 | Error handling/privacy | Native errors must not expose secrets or inject HTML | Hub renders errors as React text, truncates to 280 chars; diagnostics report only origin/status/steps; no page/cookie content logged; release logs no sensitive content. **Source-reviewed.** |
| C-17 | Supply-chain binaries | No unverified third-party binaries/scripts in repository | No vendored JS/executables; icons/crest and screenshots are project assets; NSIS/WebView2 bootstrapper fetched by Tauri from configured tooling. **Reviewed; action pins use major tags and should be SHA-pinned for stricter policy.** |

## 4. Findings and dispositions

These are observations from the review, not claims of an independent exploit test.
No reproducible unauthorized access was demonstrated.

| Ref | Observation | Disposition | Owner / next action |
| --- | --- | --- | --- |
| SA-01 | Windows installer/binary lacks Authenticode publisher signature; SmartScreen can warn and publisher identity is not OS-attested | **Open — trust/installation risk (Medium)** | Release manager: obtain an EV/OV code-signing certificate or formally accept the warning for managed deployment; never describe the installer as code-signed until done |
| SA-02 | Windows 10 x64 is a supported target but only Windows 11 x64 was physically validated | **Open — compatibility assurance gap (Medium)** | QA: install, sign in with an approved test account, download a document, update and uninstall on Windows 10 x64 1809+ |
| SA-03 | Authenticated login/MFA/RBAC acceptance and dynamic remote-workspace IPC-denial were not automated; no real school credentials were used | **Open — assurance gap (Medium)** | School owner/QA: manual acceptance using an authorised test account; optionally inspect WebView2 runtime / capability denial in a controlled test build |
| SA-04 | GitHub Actions secrets, branch protection, secret scanning and first remote workflow run depend on repository-owner access | **Release gate — not a code vulnerability** | Owner: add updater key/password secrets, protect `main`, enable secret scanning/Dependabot alerts, observe CI and Release runs; record run URLs |
| SA-05 | Updater authenticity uses Minisign, but the GitHub account and Actions environment are trusted to distribute the manifest/package | **Accepted with controls (Medium)** | Enable strong MFA on `admin-smkmil`, restrict Actions/secrets, review workflow changes, consider environment protection rules and deployment approvals, pin Actions to commit SHAs |
| SA-06 | Download guard is extension-based; a renamed or password-protected executable archive is not detected by content | **Accepted residual (Low–Medium depending on endpoint policy)** | Keep endpoint protection/browser download policies; do not rely on the guard as an antivirus; consider content-type/attachment inspection only with a reviewed design |
| SA-07 | Local CSP permits `style-src 'unsafe-inline'` for small dynamic progress widths | **Accepted low residual** | Keep script-src strict; if stricter CSP desired, replace inline width styles with classes/CSSOM and remove `unsafe-inline` in a future release |
| SA-08 | GitHub Actions are referenced by maintained major version tags, not immutable commit SHAs | **Accepted for 1.0.0; hardening recommended** | Pin reviewed SHAs or enforce organisation policy; Dependabot keeps major tags current today |
| SA-09 | WebView2 Runtime is evergreen and managed outside the installer | **Accepted platform dependency** | School patch-management keeps WebView2 updated; installer embeds Microsoft bootstrapper for missing runtime |
| SA-10 | Clearing local cookies does not revoke the server-side session record | **By design / documented** | UI tells users to Sign out inside e-Munshi; no misleading "remote logout" claim |
| SA-11 | No independent penetration test or formal threat-model validation was commissioned | **Open assurance item (Medium for high-stakes deployment)** | School governance may commission a review before wider rollout; this report is source-led internal assessment only |
| SA-12 | Local machine build hit MSVC D8050 on the parent path containing spaces/parentheses; mitigated by short `CARGO_TARGET_DIR` | **Addressed for local build; CI uses short runner paths** | Keep workaround documented in BUILDING; no runtime security impact |

## 5. Threat scenarios considered

### Malicious/compromised official page or injected script tries to call desktop
The workspace window has no capability, so injected code should receive an IPC
denial for custom commands/plugins. The page can still act within its own origin
and whatever server permissions the signed-in session has — that is the existing
web threat model and is not reduced by the desktop client. Keeping the production
CSP and Tauri's capability default-denial current is important across dependency
updates.

### User clicks a phishing link in e-Munshi
HTTP, unknown HTTPS hosts, lookalikes, credential-bearing URLs and non-default
ports are cancelled; only reviewed ecosystem destinations hand off to the default
browser. A phishing page hosted under an allowlisted path would still open in the
browser; this is a limited allowlist-maintenance risk, not in-app native access.

### Attacker serves a tampered update manifest/package
TLS plus GitHub release controls protect transport; Minisign rejects a package not
signed by the matching private key. The public key is embedded at build time. If
the GitHub account is compromised, an attacker cannot forge packages without the
private key, but could deny updates or publish unrelated repository changes. MFA,
least-privilege Actions permissions and branch/tag protection are required
operational controls.

### Shared-PC user tries to recover another user's session
Windows user profiles separate config/WebView2 data. Within the same Windows
account, clear-local-data removes cookies; explicit sign-out inside e-Munshi ends
the server session. The app cannot protect against a same-user attacker who reads
the WebView2 profile directly; full-disk encryption and Windows account hygiene
remain the school's controls.

### Downloading a file that looks like a school document
The guard blocks many executable extensions but does not scan content. Users should
only download from trusted e-Munshi records and endpoint protection should remain
enabled. This is not a sandbox executed by the app; WebView2 saves files to the
user's normal Downloads location.

### Supply-chain compromise of an npm/Cargo/GitHub Action dependency
Lockfiles, audits, Dependabot, reviewed PRs and CI-only build jobs reduce exposure.
Major-tag Actions and transitive packages remain residual supply-chain risk;
SHA-pinned actions, protected release environments and a software bill of
materials (SBOM) are sensible future improvements.

## 6. Release-gate checklist

- [x] Fixed-origin/allowlist unit tests pass.
- [x] Frontend and Rust unit/UI suites pass locally (see TEST_REPORT).
- [x] Local signed candidate and SHA-256 staging generated (see TEST_REPORT).
- [ ] Actions signing secrets configured by owner; release workflow green.
- [ ] GitHub Release published and assets verified from the release URL.
- [ ] Installer installed/tested from the downloaded release artifact; Windows 10
      and authenticated manual acceptance recorded.
- [ ] Authenticode decision/certificate completed or risk formally accepted.
- [ ] Branch protection, MFA, secret scanning and environment protections enabled.
- [ ] Independent security review if required by school governance.

The unchecked boxes are not waived by the passing automated tests. They remain
visible in the final hand-off until evidence exists.
