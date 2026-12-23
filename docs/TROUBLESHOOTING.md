# Troubleshooting

Start with the desktop hub's **Diagnostics** page. It checks DNS, TCP port 443 and
a certificate-verified HTTPS request to the fixed production origin. Never disable
TLS verification or install an unknown "fix" certificate to work around an error.

## Startup and connection

### The hub says "Workspace unavailable" or "Offline"

1. Confirm the PC has working internet access.
2. Choose **Check connection** in the hero card or click the status badge.
3. Open **Diagnostics** and read which step failed:
   - **DNS failed:** check DNS/network/VPN settings. Try another approved network.
   - **TCP failed:** port 443 is blocked, the host is unreachable, or a local
     firewall/proxy is interfering. Try another approved network.
   - **HTTPS/TLS failed:** check the Windows date/time, network proxy, firewall or
     TLS-inspection trust chain. Do not bypass certificate validation.
   - **HTTP 4xx/5xx but HTTPS passed:** the network reached the service, but the
     production site returned an error. Report the status and time to support.
4. If the result mentions the **InfinityFree browser-verification challenge**, that
   is expected. The diagnostic reports the challenge as reachable; the workspace
   WebView completes it when you open the workspace.

### The splash screen stays for a long time or disappears to an offline hub

The startup check waits up to several seconds for DNS/connect/TLS timeouts. A
slow/broken network can therefore keep the splash up before the hub reports the
failure. Do not kill the app repeatedly; wait for the hub, read its message, then
use Diagnostics.

### "The workspace could not be opened"

- Close any existing e-Munshi workspace window and retry.
- Use **Desktop Home** from the menu if a window is hidden or off-screen.
- If the problem persists, quit the app fully and relaunch it. As a last resort,
  restart Windows to release a stuck WebView2 profile lock.
- Report the exact error text, not screenshots containing session data.

### The workspace shows an InfinityFree/JavaScript challenge forever

Make sure WebView2 Runtime is installed and up to date. Check that security
software or a web filter is not blocking the challenge script `/aes.js` or
deleting its cookie. Confirm the PC clock is correct. Do not extract cookies or
disable browser security as a workaround.

## Sign-in, session and permissions

### I am asked to sign in every time

- The server session may have expired after inactivity. Sign in again.
- You may have used **Clear local session data**. That removes local cookies by
  design.
- A security product or cleanup tool may clear the app's WebView2 profile.
- Closing the app does not sign you out; only server expiry, explicit sign-out or
  clearing local session data should normally remove the session.

### "Sign out" is not available from the desktop hub

Sign out is an action of the existing e-Munshi website and is intentionally not
duplicated by the desktop client. Open the workspace and use its own **Sign out**
control. The hub's local-data clear is a separate shared-PC cleanup action.

### An application or button is missing from e-Munshi

The desktop client does not filter or add modules; the existing server-side RBAC
and application access do. Contact e-Munshi Digital Support through the normal
school process. Do not ask for a desktop "admin mode" — none exists.

### DELIMa/Google sign-in does not work

DELIMa must first be configured and enabled on the e-Munshi deployment. If it is
available on the website but not in the workspace, capture the displayed error and
report it privately. Do not change the desktop allowlist by editing your local
files; policy changes belong in a reviewed release.

## Downloads and external links

### A download is blocked

This is deliberate for executable/script extensions such as `.exe`, `.msi`, `.bat`,
`.cmd`, `.ps1`, `.vbs`, `.js`, `.jar`, `.lnk` and similar. Ask the document owner
for an approved, safe format or use e-Munshi's document workflow. Do not rename an
executable to bypass the guard. The native layer sends a notice to the hub; return
to the hub (or close the workspace) to see which file was blocked.

### Clicking a link does nothing

Known ecosystem destinations and other HTTP(S) external applications added in
e-Munshi open in the default browser; external applications use a new browser
window (Chrome/Edge/Brave/Vivaldi/Opera `--new-window`, Firefox `-new-window`),
leaving the e-Munshi workspace on its page. They are no longer embedded in an
in-app WebView2 window, so no white external-app window or extra WebView2 process
tree is created. Identity-host lookalikes, embedded credentials, non-web schemes
and unsafe download types remain blocked. If a legitimate official link is still
blocked, report the URL and its purpose so policy can be reviewed for a future
release.

### The default browser does not open

Confirm Windows has a default browser and mail client configured. Test opening an
ordinary website in that browser. Restarting the app may be needed after changing
the default browser.

## Settings and diagnostics

### "Your preference was not saved"

The per-user app-config directory may be read-only, full or blocked by security
policy. Check free disk space and permissions for
`%APPDATA%\my.edu.smkmil.emunshi.desktop`. Try closing and relaunching. The app
reverts the toggle on failure so the display does not claim a setting that was not
stored.

### Clearing local session data fails or does nothing visible

When the workspace is open, clearing closes it after clearing. When it is already
closed, the app briefly creates a hidden same-profile WebView2 view to clear the
profile, then removes it. If it fails, close the workspace and retry; make sure no
other process is locking the app profile. This action does not change your
account, roles or server-side data.

### Diagnostics says "Connection healthy" but the workspace still fails

The probe verifies DNS/TCP/TLS/HTTPS availability. It does not log in, execute the
site's full JavaScript or validate your role/application access. A backend login
error, browser challenge loop, Content Security Policy problem or account issue
would still need to be diagnosed in the workspace and with e-Munshi support. Share
sanitised diagnostics and the approximate time of failure.

## Updates

### "Could not check for updates"

Check access to `github.com` and `objects.githubusercontent.com`. Corporate
firewalls may block GitHub. A development build or a build without configured
updater endpoints will not find a production update. Manual checks are optional;
network failure must not block the workspace itself.

### The update fails to install

Confirm the release is a stable published GitHub Release with valid `latest.json`
and matching `.sig`. If the release is a pre-release, the stable `latest` endpoint
will not offer it. An unsigned/invalid signature is rejected by design. Download
the installer only from the official release and verify its SHA-256 manually if
the in-app update path is unavailable.

### "Unknown publisher" when installing

The 1.0.0 installer is not Authenticode-signed. Verify the SHA-256 and source.
Obtain a trusted code-signing certificate for future releases if SmartScreen
reputation is unacceptable for school deployment.

## Building and testing

### `cl.exe` reports D8050 / debug record failure

This local MSVC issue appeared when compiling in a path with spaces and
parentheses. Use a short target directory:

```powershell
$env:CARGO_TARGET_DIR = "D:\emunshi-target"
npx tauri build --bundles nsis
```

### `link.exe` or Windows SDK headers are not found

Open a new terminal after installing **Visual Studio Build Tools 2022 → Desktop
development with C++**. Confirm `cl.exe`, `link.exe`, `rc.exe` and the Windows SDK
are present. Run `cargo check --manifest-path src-tauri/Cargo.toml` for the first
diagnostic.

### `npm run test:ui` cannot find Chrome

Install Google Chrome or install Playwright Chromium and change the `channel` in
`playwright.config.ts` to match the available browser. Ensure Vite preview port
4173 is free.

### Playwright passes only some tests

Run `npx playwright test --reporter=list` and inspect the generated report under
`playwright-report/`. UI tests require the built `dist/` folder and a mock Tauri
bridge; they do not test the real WebView2 or installer. Report persistent
failures with the Playwright trace, not a claim that the tests are flaky.

### Release staging says the updater signature is missing

You built without signing or signer setup failed. Configure
`TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, remove the
unsigned build output and rebuild. Never create a fake `.sig`.

## Getting further help

See [SUPPORT.md](../SUPPORT.md). Security issues must go through
[SECURITY.md](../SECURITY.md), not public issues. Do not attach passwords, full
diagnostic dumps with session cookies, student records or private keys.
