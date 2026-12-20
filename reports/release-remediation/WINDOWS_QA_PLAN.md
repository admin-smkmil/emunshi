# Windows QA Plan — Signed Candidate 1.0.1

This plan is executed **only** after the tag workflow produces a verified,
Authenticode-signed installer and the publish candidate artifact is available.

## Preconditions

1. Build job passes all gates for the new tag (for example `v1.0.1`).
2. Downloaded candidate `e-Munshi-Desktop-1.0.1-windows-x64-setup.exe` has:
   - `Get-AuthenticodeSignature` status `Valid`;
   - trusted certificate chain and RFC 3161 timestamp;
   - subject matching `AUTHENTICODE_EXPECTED_PUBLISHER`;
   - SHA-256 matching the candidate `SHA256SUMS.txt`/release notes;
   - Minisign signature verified against the committed public key and matching
     `latest.json`.
3. QA VM is clean Windows 11 x64 (supported build) with a snapshot, and a separate
   Windows 10 x64 1809+ VM if available. No SmartScreen bypass or Windows security
   setting is changed. If the signed file still triggers an unresolved warning, stop
   and record it as a failure — do not run it.

## Test sequence and acceptance criteria

| Step | Action | Evidence to record | Pass criterion |
| --- | --- | --- | --- |
| QA-01 | Verify candidate hashes and signatures in a clean folder | File size, SHA-256, `Get-AuthenticodeSignature` output, `signtool verify /pa /all`, Minisign/metadata results | All match expected publisher/tag/version; no warnings bypassed |
| QA-02 | Fresh install the NSIS installer as a normal per-user account | Installer result, installed path/version, Start-menu entry, uninstall entry | Install completes without security bypass; installed metadata version is 1.0.1 |
| QA-03 | Launch from Start menu; allow splash/hub/workspace hand-off | Process/window evidence, hub status, Diagnostics result | App launches; splash ends; connection check succeeds; workspace opens without desktop IPC errors |
| QA-04 | Smoke test existing workflows as an authorised test user | Sanitised screenshots/behavior notes; sign-in, MFA/DELIMa if configured, module visibility, sign-out | Existing auth/RBAC unchanged; no admin module exposed without permission; sign-out works |
| QA-05 | Create a v1.0.0 installed baseline with sentinel settings values; upgrade to the signed 1.0.1 candidate | Baseline install evidence; pre/post settings JSON booleans; version metadata after upgrade; profile existence (no cookie values) | Upgrade succeeds; app version is 1.0.1; settings and WebView2 session profile are preserved as designed |
| QA-06 | Start the app after upgrade, check sign-in/session hand-off and Diagnostics | Sanitised evidence | App functions; existing server session behavior/expiry works as before |
| QA-07 | Uninstall via Settings/Apps and Start menu uninstall entry | Uninstall result, shortcuts removed, installed files removed; check profile-leftover behavior | Uninstall succeeds; account/server data unaffected |
| QA-08 | Reinstall the same signed candidate and launch again | Install/launch evidence and version metadata | Reinstall succeeds and app launches |
| QA-09 | Verify updater path | Published/prerelease updater manifest and independent signature verification; when a newer signed release exists, test update on a disposable VM | Update offered only for a signed newer release; Minisign verification passes; unsigned/tampered candidate rejected; install/restart works |
| QA-10 | Repeat core fresh-install/launch/uninstall on Windows 10 x64 1809+ if available | Same evidence for Windows 10 | Pass or explicitly record untested/unsupported limitation |

## Required negative checks

- A tampered installer or portable exe fails Authenticode and SHA-256 verification.
- A signed artifact missing a timestamp fails verification.
- A valid Minisign signature paired with a different public key fails.
- Publishing without `RELEASE_AUTHORIZATION` equal to the tag fails Gate 13.
- A failed/missing Authenticode or Minisign gate prevents artifact upload/publish.

## Reporting

Record actual results in `WINDOWS_QA_REPORT.md` (never mark PASS without actual
evidence). Do not include credentials, cookies, MFA codes or student data. Do not
publish the GitHub Release until QA passes or the owner formally documents an
accepted limitation.
