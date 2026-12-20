# Installation, First Launch and Removal

This guide is for end users and school IT staff installing **e-Munshi Desktop**
on Windows x64 from an approved GitHub Release. The current stable tag is
**v1.0.0**; the **v1.0.1** emergency remediation candidate is not yet published.
Do not install unsigned local candidates or artifacts from a mirror.

## 1. Before you begin

You need:

- a 64-bit Windows 10 (version 1809 or later) or Windows 11 PC;
- an internet connection to `https://emunshi.great-site.net`;
- your existing e-Munshi account — the desktop installer does not create one;
- permission to install software for your Windows account.

Download only from the repository's
[GitHub Releases page](https://github.com/admin-smkmil/emunshi/releases). Do not
use a mirror or an installer attached to an issue or chat message.

No GitHub Release currently exists for v1.0.0 or v1.0.1. Once the repository owner
approves and publishes the remediated candidate, download these files from that
Release into the same folder (replace `<version>` with the Release version):

- `e-Munshi-Desktop-<version>-windows-x64-setup.exe`
- `SHA256SUMS.txt`

The portable ZIP is optional and is described in section 6.

## 2. Verify the download

Open PowerShell in the download folder and run:

```powershell
Get-FileHash -Algorithm SHA256 .\e-Munshi-Desktop-<version>-windows-x64-setup.exe
Get-Content .\SHA256SUMS.txt
Get-AuthenticodeSignature .\e-Munshi-Desktop-<version>-windows-x64-setup.exe |
  Format-List Status, StatusMessage, SignerCertificate, TimeStamperCertificate
```

The computed hash must match the installer's line in `SHA256SUMS.txt` (case does
not matter). Also compare the file name in the checksum file with what you
downloaded. If the values differ, delete the file and download again from the
official release.

The remediated pipeline requires a **CA-issued Authenticode signature** on the
installer and portable executable, using SHA-256 and a trusted RFC 3161 timestamp.
`Status` must be `Valid`, the signer certificate must chain to a trusted CA and its
subject must match the publisher named in the Release notes. **If `Status` is
`NotSigned`, `HashMismatch`, `UnknownError`, `NotTrusted` or the publisher does not
match, stop and do not run the file.** Minisign is the separate updater signature
and is not a substitute for Authenticode.

## 3. Install

1. After both hash and Authenticode verification pass, double-click the downloaded
   installer.
2. If Windows shows a warning you cannot resolve through the verified publisher
   information, stop. **Never bypass or disable SmartScreen or Windows
   protections.** An unsigned or invalidly signed remediated candidate is a release
   blocker, not something to run anyway.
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

The planned Microsoft Store edition is an unsigned x64 MSIX package that
Microsoft Store re-signs after certification. Store installs are updated by
Microsoft Store; the GitHub/NSIS in-app updater is disabled in that build.
There is no published Store listing or real-identity Store package yet; Partner
Center identity and Store submission approvals are owner actions. See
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

1. Verify `e-Munshi-Desktop-<version>-windows-x64-portable.zip` against
   `SHA256SUMS.txt`.
2. Extract the whole ZIP to a writable folder.
3. Read `PORTABLE-README.txt` inside the folder.
4. Verify `Get-AuthenticodeSignature .\e-Munshi-Desktop.exe` reports `Valid` for
   the expected publisher before running it.

The portable copy does not create Start menu or uninstall entries. It is updated
by replacing it with a verified newer release. Use the NSIS installer for normal
school deployments and automatic updates.

## 7. Updating

**From the app:** if an update is available, the hub shows an update banner. Choose
**Install update**. The signed package is verified, then Windows installs it and
restarts the app. You can also use **Settings → Check for updates** or the menu
**Help → Check for Updates…**.

**By installing over the existing app:** download the newer official installer,
verify it, and run it. The per-user app configuration and WebView2 profile are
preserved. **Upgrade validation from the v1.0.0 installed baseline to the signed
v1.0.1 candidate is a mandatory pre-publication QA gate and has not yet been
performed.** There was no public GitHub Release before 1.0.0.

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
