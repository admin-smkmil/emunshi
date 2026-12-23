# Installation, First Launch and Removal

This guide is for end users and school IT staff installing **e-Munshi Desktop**
on Windows x64 from an official GitHub Release. The latest published GitHub
Release is **v1.0.2**; v1.0.1 is the previous published Release, and the
historical v1.0.0 tag has **no GitHub Release**. Direct v1.0.2 packages are
unsigned; read the signing disclosure below. Do not install artifacts from a
mirror or chat message.

## 1. Before you begin

You need:

- a 64-bit Windows 10 (version 1809 or later) or Windows 11 PC;
- an internet connection to `https://emunshi.great-site.net`;
- your existing e-Munshi account — the desktop installer does not create one;
- permission to install software for your Windows account.

Download only from the repository's official
[v1.0.2 GitHub Release](https://github.com/admin-smkmil/emunshi/releases/tag/v1.0.2)
(all published releases: <https://github.com/admin-smkmil/emunshi/releases>).
Do not use a mirror or an installer attached to an issue or chat message.

Download these files from the same Release into the same folder:

- `e-Munshi-Desktop-Setup-v1.0.2.exe`
- `SHA256SUMS.txt`

The optional portable ZIP (`e-Munshi-Desktop-Portable-v1.0.2.zip`) is described
in section 6. The x64 MSI (`e-Munshi-Desktop-x64-v1.0.2.msi`) is an alternate
installer: install the NSIS Setup EXE **or** the MSI, not both.

## 2. Verify the download

Open PowerShell in the download folder and run:

```powershell
Get-FileHash -Algorithm SHA256 .\e-Munshi-Desktop-Setup-v1.0.2.exe
Get-Content .\SHA256SUMS.txt
Get-AuthenticodeSignature .\e-Munshi-Desktop-Setup-v1.0.2.exe |
  Format-List Status, StatusMessage, SignerCertificate, TimeStamperCertificate
```

The computed hash must match the installer's line in `SHA256SUMS.txt` (case does
not matter). Also compare the file name in the checksum file with what you
downloaded. If the values differ, delete the file and download again from the
official release.

**Signing disclosure for v1.0.2:** the NSIS Setup EXE, portable ZIP executable and
MSI are currently **NOT Authenticode signed** because no trusted CA-issued
Authenticode credential is configured. `Get-AuthenticodeSignature` reports
`NotSigned` for these files. Checksums establish file integrity only; they are not
publisher signatures. Verify the SHA-256 against the official Release, and never
bypass or disable SmartScreen or Windows security protections. If the checksum
differs, or if you do not trust the source, delete the file and do not run it.
Store MSIX packages are unsigned for Store ingestion and are re-signed by Microsoft
after certification. A future signed direct release may use the separate
Authenticode + Minisign pipeline.

## 3. Install

1. After the SHA-256 verification passes against the official Release, double-click
   the downloaded installer.
2. If Windows shows a warning you cannot resolve through the verified publisher
   information, stop. **Never bypass or disable SmartScreen or Windows
   protections.** The v1.0.2 direct installers are unsigned and may show an
   Unknown publisher warning; do not bypass SmartScreen.
3. Follow the installer. The default installation is **per-user** and does not
   require administrator approval.
4. If WebView2 Runtime is missing, the installer launches Microsoft's embedded
   bootstrapper and waits for it. This step needs internet access.
5. On completion, launch **e-Munshi Desktop** from the Start menu. The uninstaller
   is available under **Settings → Apps → Installed apps**.

The installer is built with Tauri's NSIS bundler and uses the product name
`e-Munshi Desktop`. It creates a Start menu shortcut and registers an uninstall
entry for the current Windows user.

### Microsoft Store (MSIX) edition

**e-Munshi Desktop is available on the Microsoft Store:**
[apps.microsoft.com/detail/9N2LWF9TK7SW](https://apps.microsoft.com/detail/9N2LWF9TK7SW).
The Store edition is an x64 MSIX desktop-bridge package that Microsoft Store signs
and updates; the GitHub/NSIS in-app updater is disabled in that build. The public
Store listing was verified live on 22 December 2026. See
[docs/MICROSOFT_STORE.md](MICROSOFT_STORE.md) for the Store flow and current status.

## 4. First launch

1. The splash screen appears with the official school crest and shows connection
   progress. The first check can take several seconds on a slow connection.
2. The desktop hub opens. When connectivity is healthy, it normally opens the
   **e-Munshi workspace** automatically.
3. If the hub remains visible, read its status message. Use **Check connection** or
   open **Diagnostics** to distinguish an offline PC from a production service
   issue.
4. The workspace title bar shows the native Windows controls and the e-Munshi
   Desktop menu. Closing the workspace returns to the hub.

The hub's **Settings → Open workspace at launch** option controls automatic
hand-off. Turning it off keeps the desktop hub visible at every launch until you
press **Open e-Munshi**.

## 5. Sign in and permissions

Sign in inside the workspace with your existing e-Munshi account. The official
site handles the password form, optional MFA challenge, session cookie and
optional DELIMa/Google sign-in. The desktop app does not receive your password and
has no account-management or password-reset screen.

What you can see and do is determined by the existing server-side e-Munshi roles
and application access. If an application is missing or a button is denied, the
desktop client is not the authority to change it; contact e-Munshi Digital Support
through the normal school process.

When you finish:

1. Use **Sign out** inside e-Munshi.
2. Close the workspace window.
3. On a shared computer, also open the desktop hub's **Settings → Clear local
   session data…** and confirm. This removes locally stored workspace cookies and
   browser data; it does not edit your account.

## 6. Portable ZIP

The portable package is intended for controlled offline distribution or
administrator testing:

1. Verify `e-Munshi-Desktop-Portable-v1.0.2.zip` against `SHA256SUMS.txt`.
2. Extract the whole ZIP to a writable folder.
3. Read `PORTABLE-README.txt` inside the folder.
4. The portable executable is currently unsigned (`NotSigned`); verify the ZIP
   checksum and follow the signing/SmartScreen disclosure above. Never bypass
   SmartScreen or Windows security protections.

The portable copy does not create Start menu or uninstall entries. It is updated
by replacing it with a verified newer release. Use the NSIS installer for normal
school deployments and automatic updates.

## 7. Updating

**v1.0.2 direct packages:** the multi-format unsigned release does not publish
`latest.json` or a Minisign `.sig`; do not expect an in-app signed update for these
assets. Replace the Portable ZIP manually with a newer verified release, or install
a newer verified NSIS/MSI package after uninstalling the existing edition if
switching package types. Microsoft Store editions are updated by Microsoft Store.

**By installing over the existing app:** download a newer official release,
verify its SHA-256 and run the installer. The per-user app configuration and
WebView2 profile are preserved. Upgrade validation from a public signed v1.0.0
installed baseline has not been performed because v1.0.0 has no GitHub Release.

If update checking fails, the installed app remains usable. Check your internet
connection and whether a stable signed release is published; never install an
update from an unverified mirror.

## 8. Uninstall

1. Close all e-Munshi Desktop windows.
2. Open **Settings → Apps → Installed apps** (or **Apps & features** on Windows 10).
3. Select **e-Munshi Desktop** and choose **Uninstall**.
4. Follow the uninstaller prompts.

Uninstalling removes the application and shortcuts. It does not delete your
e-Munshi account or server-side data. WebView2 profile data may remain under the
Windows user application-data directory; run **Clear local session data** before
uninstalling if you want the app to remove it, or have an administrator remove any
leftover profile directory.

## 9. Managed school deployment notes

- Confirm school approval, licensing and privacy review before broad deployment.
- Install under a managed user account if app installation is restricted by
  policy; the NSIS package is per-user, not per-machine.
- Allow HTTPS access to `emunshi.great-site.net` and
  `github.com`/`objects.githubusercontent.com` for update checks and downloads.
- Allow WebView2 runtime installation if PCs do not already have it.
- Do not disable TLS inspection failures or certificate checks to make the app
  connect. Fix the device's trust store/time or network proxy instead.
- A trusted CA-issued Authenticode credential, Windows 10 hardware acceptance
  testing and signed-installer installation/upgrade/removal QA are outstanding
  release prerequisites for a wider managed rollout. See the remediation reports
  under `reports/release-remediation/`.

More help is in [TROUBLESHOOTING.md](TROUBLESHOOTING.md) and [SUPPORT.md](../SUPPORT.md).
