e-Munshi Desktop {{VERSION}} — Portable Windows x64 Edition
=========================================================

Publisher: GYTech | Digital Services Solutions
Copyright © 2026 SMK Munshi Ibrahim. All Rights Reserved.

HOW TO RUN
1. Extract the complete ZIP to a writable folder. Do not run the executable
   from inside the ZIP archive.
2. Open the extracted folder and run: e-Munshi-Desktop.exe
3. No installer or administrator permission is required.
4. Sign in with your existing e-Munshi account inside the official workspace.
   Authentication, optional MFA, optional DELIMa/Google sign-in, roles and
   application access remain on the existing e-Munshi service.

REQUIREMENTS
- Windows 10 x64 (version 1809 or later) or Windows 11 x64.
- Microsoft Edge WebView2 Runtime (included with Windows 11; on Windows 10 it is
  distributed and updated through Microsoft Edge/Windows Update).
- HTTPS internet access to https://emunshi.great-site.net.
- An existing authorised e-Munshi account.

LOCAL DATA
- Settings are stored per Windows user under the app's configuration directory
  (%APPDATA%\my.edu.smkmil.emunshi.desktop). Window state and WebView2 profile
  data remain in the user's application-data area.
- The portable folder is not a portable data profile. Removing the extracted
  folder does not remove locally stored settings or WebView2 session data.
- On a shared computer, use Settings → Clear local session data before closing
  or removing the portable copy. Uninstalling/removing the app does not delete
  server-side school records or the e-Munshi account.

UPDATES
- Replace the portable copy with a newer verified release downloaded from the
  official GitHub Releases page:
  https://github.com/admin-smkmil/emunshi/releases
- In-app installer updates are intended for installed NSIS/MSI editions. Do not
  expect the portable folder to update itself.

SECURITY AND SIGNING
- Direct packages prepared by the unsigned multi-format release workflow are
  NOT Authenticode-signed unless the release notes explicitly state otherwise.
  Windows may show an "Unknown publisher" or SmartScreen warning.
- Verify SHA-256 against the release's SHA256SUMS.txt before running. Never
  bypass or disable SmartScreen or Windows security protections.
- The Microsoft Store edition is a separate unsigned MSIX for Store ingestion;
  Microsoft Store re-signs it after certification. Do not treat this portable
  ZIP as a signed installer.
- The app uses HTTPS only for the fixed e-Munshi origin and keeps the remote
  workspace in a restricted WebView2 window without Tauri IPC capability.

REMOVING THE PORTABLE COPY
- Close the application and delete the extracted folder.
- Optionally clear local session data first and remove the per-user app data
  folder if you intend to remove local settings.

Support: https://github.com/admin-smkmil/emunshi/blob/main/SUPPORT.md or
admin.smkmil@gmail.com
Privacy: https://github.com/admin-smkmil/emunshi/blob/main/PRIVACY.md
Security: https://github.com/admin-smkmil/emunshi/blob/main/SECURITY.md
