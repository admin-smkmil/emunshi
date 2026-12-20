# Windows QA Plan — e-Munshi Desktop v1.0.1 Release Candidate

**Status of execution: NOT RUN — blocked by `CERTIFICATE_NOT_AVAILABLE`.**  
This is a repeatable test plan, not a claim that installation or upgrade passed.
No real installation, launch from installed location, upgrade, uninstall or
reinstallation of a trusted signed candidate has been performed.

## 1. Entry criteria

All of the following must be true before QA starts:

1. `main` contains the reviewed remediation PR #10 (or its approved equivalent)
   and CI is green.
2. CA-issued Code Signing PFX secrets and `AUTHENTICODE_EXPECTED_PUBLISHER` are
   configured as documented in `OWNER_ACTION_REQUIRED.md`.
3. An authorized v1.0.1 tag build produced a candidate artifact whose build job
   passed all gates including independent Minisign and Authenticode verification.
4. QA receives the complete staged asset set: installer, `.sig`, portable ZIP,
   `latest.json`, `RELEASE_NOTES.md`, `SHA256SUMS.txt` and verification evidence.
5. A clean physical Windows 11 x64 machine or newly reverted VM snapshot is
   available for each test scenario. Do not use the release machine as the only
   QA machine. Never bypass, disable or suppress SmartScreen or other Windows
   protections. Never use a self-signed/placeholder certificate in place of the
   production CA-issued identity.
6. An authorized e-Munshi test account is available to the human QA operator.
   Credentials are never written into evidence files or this repository.

If the signed candidate cannot be produced, stop here and record
`BLOCKED — CERTIFICATE_NOT_AVAILABLE`. Do not substitute the local unsigned build.

## 2. Pre-install artifact verification (every QA machine)

Record the candidate version, tag, commit, date/time in Asia/Singapore, operator
and asset directory. In a clean working folder:

```powershell
Get-FileHash -Algorithm SHA256 .\e-Munshi-Desktop-1.0.1-windows-x64-setup.exe
Get-FileHash -Algorithm SHA256 .\e-Munshi-Desktop-1.0.1-windows-x64-portable.zip
Get-FileHash -Algorithm SHA256 .\latest.json
Get-FileHash -Algorithm SHA256 .\e-Munshi-Desktop-1.0.1-windows-x64-setup.exe.sig
Get-FileHash -Algorithm SHA256 .\RELEASE_NOTES.md
Get-AuthenticodeSignature .\e-Munshi-Desktop-1.0.1-windows-x64-setup.exe |
  Format-List Status, StatusMessage, SignerCertificate, TimeStamperCertificate
```

Required observations:

- every file matches its row in `SHA256SUMS.txt` exactly;
- `Get-AuthenticodeSignature` reports `Status = Valid`;
- signer subject/issuer/thumbprint matches the approved CA-issued publisher
  identity in `AUTHENTICODE_EXPECTED_PUBLISHER`; signer has Code Signing EKU and
  was valid when signed; chain is trusted; timestamp signer is present and trusted;
- `signtool verify /pa /all /v <installer>` exits 0;
- `latest.json.version` is `1.0.1`, URL uses tag `v1.0.1` and the installer name,
  signature equals the `.sig` file content;
- Minisign updater signature verifies against committed `plugins.updater.pubkey`
  using the repository independent verifier.

Any mismatch fails the candidate before installation. Do not install it.

## 3. Test matrix

Use IDs exactly; attach logs/screenshots; record actual results. `PASS` requires
observed evidence, `BLOCKED` records the concrete obstacle. Never report a
simulation as a real installation.

| ID | Scenario / steps | Expected result |
| --- | --- | --- |
| QA-01 | **Fresh installation on clean snapshot.** Run the verified signed installer as a normal user; if a trusted publisher elevation prompt appears, review publisher and approve only if expected. Never bypass SmartScreen. | Installer completes; default per-user location; Start menu entry created; no unexpected elevation/admin dependency. SmartScreen block without valid trusted signature is a FAIL, not a warning to bypass. |
| QA-02 | **Installed Authenticode verification.** Locate installed exe under the per-user install directory; run `Get-AuthenticodeSignature` on installed exe and `signtool verify /pa /all /v`. Check PE FileVersion/ProductVersion and CompanyName/ProductName. | Installed exe itself is Valid/trusted/signed by expected publisher; FileVersion/ProductVersion `1.0.1`; ProductName `e-Munshi Desktop`; CompanyName matches metadata expectation. |
| QA-03 | **Application launch.** Launch from Start menu; wait for splash and hub; record process path and version shown in About/hub. | Process is the installed signed exe (not portable/dev build); splash then hub; About/version shows `1.0.1`; no crash or unexpected network destination. |
| QA-04 | **Installed functionality.** Verify official workspace opens at fixed production HTTPS origin; run diagnostics; verify DNS/TCP/TLS steps; check external links hand off appropriately; toggle settings and confirm persistence; check accessible controls/keyboard navigation. | Workspace opens official origin; diagnostics report connection outcome; settings round-trip; no arbitrary origin config; existing security allowlists remain effective. |
| QA-05 | **Authorized sign-in / role smoke.** Human signs in with authorized test account, completes MFA if challenged, confirms expected role/apps and sign-out. Do not store password/session tokens in evidence. | Official sign-in/MFA succeeds; role/app access matches server-side authorization; sign-out returns safely. No credential/session data written to report. |
| QA-06 | **User-data preservation during upgrade.** Only if QA-05 created harmless local settings/profile data: record documented settings values and that a WebView2 profile exists (no raw secrets). On the preserved v1.0.0 installed baseline run an approved upgrade path: (a) install v1.0.1 NSIS over existing per-user install; (b) where a controlled published update endpoint is authorized, check for update and apply. Do not create a GitHub Release merely to test. | v1.0.1 installed; previous legitimate user settings and workspace profile survive; no data loss; no unauthorized endpoint used. Record baseline availability: if v1.0.0 cannot be installed without bypassing SmartScreen or no prior trusted baseline exists, mark upgrade from v1.0.0 `BLOCKED` and report prerequisite, not PASS. |
| QA-07 | **Upgrade signature validation.** After update/installer verification, confirm downloaded/installed payload is the expected v1.0.1 signed publisher binary; verify updater signature/metadata against committed key; confirm downgrade/tampered update is rejected (controlled test manifest only if approved). | Only a correctly signed payload from trusted publisher installs; tampered/mismatched signature does not install; `latest.json` and `.sig` consistency checked. |
| QA-08 | **Uninstallation.** Use Settings -> Apps -> Installed apps -> e-Munshi Desktop, then Start menu entry if applicable. Record prompts, removed files/shortcuts, residual user data documented policy. | Per-user app and shortcuts removed; uninstall completes without error; residual WebView2/profile data documented and handled per policy, not silently claimed removed. |
| QA-09 | **Reinstallation.** On same snapshot after uninstall (and on a fresh snapshot if data policy requires), reinstall the same verified v1.0.1 installer. Re-launch and repeat QA-02/QA-03 smoke. | Installation completes; installed exe/hub version 1.0.1 and valid Authenticode; application launches and connects; behavior consistent with fresh install; user data handling matches documented policy. |
| QA-10 | **Updater cryptographic validation.** On the candidate installer and any authorized update payload, verify Minisign with independent repo tool, verify `latest.json` version/tag/URL/signature, confirm the signature covers final Authenticode-signed installer bytes. | Valid updater signature against existing committed public key; signature covers final installer; wrong key/tampered bytes rejected. For in-app update delivery, only use an approved staging flow; if no published manifest exists, record not-executed, not PASS. |
| QA-11 | **Authenticode verification at every stage.** For installer, installed exe and portable exe extracted from ZIP, record `Status`, signer subject/issuer/thumbprint, validity, timestamp signer, chain trust, publisher identity and `signtool verify` exit code. | All release executables/installer are Valid, trusted, timestamped, by expected CA-issued publisher. Any NotSigned/NotTrusted/HashMismatch/wrong publisher is FAIL. |

## 4. Evidence capture template

For each run record:

| Field | Content |
| --- | --- |
| Candidate | version `1.0.1`, tag/commit, workflow run URL, artifact SHA-256 of installer/ZIP/manifest |
| Machine | Windows edition/version/build, architecture, clean-snapshot identifier, per-user vs admin profile |
| Artifact verification | `SHA256SUMS.txt` match Y/N/blocker; Authenticode status, subject, issuer, thumbprint, timestamp, chain; `signtool verify` exit code |
| Test ID | QA-01..QA-11 with observed steps and actual result PASS/FAIL/BLOCKED/NOT RUN |
| Evidence | redacted log/screenshot path or attachment reference; operator; start/end time Asia/Singapore |
| Defects | ID, severity, reproduction steps, actual vs expected, owner, retest status |
| Data handling | settings/profile observation; no secrets/passwords/session tokens recorded |

## 5. Exit criteria and stop conditions

READY for publication requires all QA-01..QA-11 applicable outcomes PASS, no
open blocker/high-severity defect, valid trusted chain/publisher/timestamp on all
shipped binaries, verified updater signature and an approved release environment.
Any SmartScreen warning arising from absence/untrusted signature, any wrong
publisher, any NotSigned/HashMismatch, any upgrade data loss, or any unsignable
payload stops testing and the release. Do not bypass SmartScreen, install a
self-signed substitute, modify Windows trust settings or fabricate evidence.

## 6. Current execution status

| Check | Current status |
| --- | --- |
| Pre-install verification of trusted signed v1.0.1 candidate | **NOT RUN — no CA certificate; only local unsigned build exists** |
| QA-01 fresh installation | **NOT RUN — blocked** |
| QA-02 installed signature | **NOT RUN — blocked** |
| QA-03 launch | **NOT RUN — blocked** |
| QA-04 functionality | **NOT RUN — blocked** |
| QA-05 sign-in smoke | **NOT RUN — blocked** |
| QA-06 upgrade / user data preservation | **NOT RUN — blocked** |
| QA-07 upgrade signature validation | **NOT RUN — blocked** |
| QA-08 uninstall | **NOT RUN — blocked** |
| QA-09 reinstall | **NOT RUN — blocked** |
| QA-10 updater validation | **NOT RUN — blocked** |
| QA-11 Authenticode at each stage | **NOT RUN — blocked** |

Automated cryptographic/negative checks are complete evidence for the pipeline
logic only; they are not a substitute for this physical QA.
