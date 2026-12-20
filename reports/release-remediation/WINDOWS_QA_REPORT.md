# Windows Installation and Upgrade QA Report

**Candidate under test:** e-Munshi Desktop 1.0.1 — **no Authenticode-signed candidate exists**

**QA status:** **NOT PERFORMED / BLOCKED**

**Report date:** 2026-12-20

**Host available:** Windows 11 x64 (NT 10.0.26300), not an approved clean QA machine

This report must not be read as passing installation QA. Per the remediation
instructions, Windows installation, launch, upgrade, user-data, uninstall and
reinstall validation may be performed **only after an appropriately Authenticode-
signed build is available and verified**. No such build exists.

## 1. Preconditions checked

| Precondition | Observed |
| --- | --- |
| CA-issued Authenticode credential in Actions | **Missing** — no `AUTHENTICODE_*` secrets; variables count 0 |
| Code-signing certificate on local host | **None** — no certificate with Code Signing EKU in CurrentUser/LocalMachine personal stores |
| Signed 1.0.1 installer artifact | **None produced** — Gate 3 would stop the workflow before build |
| Legacy local v1.0.0 installer | **NotSigned** — not an eligible signed candidate for this QA |
| SmartScreen bypass attempted | **No** — no bypass or Windows protection change was made |
| New 1.0.1 tag / Release | **None** — tag creation and release publication are outside this task |

The existing v1.0.0 tag remains at commit `6164b2e…`; the candidate version is
`1.0.1`. No production PHP or database file is involved in this QA.

## 2. Required Windows QA results

| # | Test | Result | Evidence / reason |
| --- | --- | --- | --- |
| 1 | Fresh installation of the signed installer on a clean Windows 11 x64 QA machine | **NOT PERFORMED** | No signed installer exists; unsigned legacy candidate is ineligible |
| 2 | Launch application from the installed Start menu entry | **NOT PERFORMED** | Installation not performed |
| 3 | Application functionality smoke test (startup/splash, hub, workspace hand-off, diagnostics, settings) | **NOT PERFORMED from installed build** | No signed installed build. Separately, mocked-IPC Playwright UI tests and Vitest/React tests exist; they are not physical installation QA |
| 4 | Upgrade from the previous supported installed version (v1.0.0 baseline) using the signed 1.0.1 installer/updater | **NOT PERFORMED** | No trusted signed 1.0.1 candidate; v1.0.0 tag is immutable and no GitHub Release exists |
| 5 | User-data preservation across upgrade (settings + WebView2 session profile) | **NOT PERFORMED** | Depends on signed install/upgrade |
| 6 | Uninstallation via Settings/Apps and Start menu uninstall entry | **NOT PERFORMED** | Depends on installation |
| 7 | Reinstallation after uninstall | **NOT PERFORMED** | Depends on uninstallation |
| 8 | End-to-end updater signature verification on installed app | **PARTIAL — cryptographic prerequisites only** | `npm run test:release-signatures` passes Minisign positive/negative probes and the workflow/test code covers updater metadata/signature verification; no signed release or installed updater update was executed |
| 9 | Windows 10 x64 1809+ compatibility | **NOT PERFORMED** | No Windows 10 test host was used for this remediation |
| 10 | Authenticated production login/MFA/RBAC acceptance | **NOT PERFORMED** | No authorised test account/credentials used; existing backend unmodified |

## 3. What was actually validated instead (not a substitute)

- Local static/unit/cryptographic checks: `npm run validate` (see final readiness
  report for the latest full run), including 12 Vitest tests, 8 PowerShell/Node
  release-gate tests, Minisign positive/negative tests, and Tauri workflow contract
  checks.
- Local unsigned build/compile checks where executed (documented in
  `FINAL_RELEASE_READINESS_REPORT.md`); these validate buildability only, not signed
  installer behavior.
- Prior audit recorded that an unsigned v1.0.0 local candidate's NSIS `/S` run
  triggered Windows SmartScreen and was not completed; that was not bypassed and is
  not a passing test.

## 4. Completion instructions

Once the owner supplies the Authenticode credential and the pipeline produces a
verified signed candidate, follow [WINDOWS_QA_PLAN.md](WINDOWS_QA_PLAN.md) on clean
Windows 11 x64 (and Windows 10 x64 where supported). Record for every step:

- date/time and tester; Windows build/architecture; VM/physical machine identity;
- downloaded artifact filename, byte size and SHA-256;
- `Get-AuthenticodeSignature` result, signer subject, thumbprint, timestamp signer
  and chain status;
- installer exit code, exact UI/result and failure screenshot if any (without
  credentials or student data);
- observable app/hub/workspace behavior and diagnostics result using only an
  authorised test account;
- pre-upgrade and post-upgrade `settings.json` comparison (booleans only) and
  WebView2 profile evidence without exposing session cookies;
- uninstall/reinstall result and leftover-file check.

Update this report's individual rows to PASS/FAIL with evidence only after those
steps are actually completed. Do not change status based on CI alone.

**Current QA conclusion: BLOCKED — all physical signed-installer QA is NOT
PERFORMED.**
