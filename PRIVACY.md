# Privacy Notice — e-Munshi Desktop

This notice describes the desktop client published in this repository. The
existing e-Munshi production website has its own school-approved privacy
governance and remains responsible for account and student-record processing.
Nothing in this client changes that processing.

## What the desktop app stores locally

- **Preferences:** auto-open workspace, startup update-check and optional update
  notification choices, in a per-user JSON file under the app's Windows
  application-configuration directory (`%APPDATA%\my.edu.smkmil.emunshi.desktop\settings.json`).
- **Window state:** size and position of the hub/workspace, in the app's
  per-user application-data directory.
- **WebView2 workspace data:** cookies, cache and site storage created by the
  official e-Munshi website while you sign in. This is kept in the app's WebView2
  profile under the Windows user's application-data directory so that the
  workspace can use the existing session. Desktop code does not read, export or
  copy those cookies.
- **Update metadata:** the installed updater may cache downloaded update metadata
  or a pending signed package in application storage while updating.

There is no analytics or telemetry SDK, no advertising identifier and no
background crash-reporting upload in this client.

## Network connections the desktop client makes

- **e-Munshi production:** `https://emunshi.great-site.net` and its same-origin
  pages, in the workspace WebView; certificate and hostname verification are
  enabled. The local hub also checks DNS, TCP and HTTPS connectivity to that fixed
  origin. These diagnostics send no credentials, cookies or user identifiers.
- **GitHub Releases:** when startup update checks or manual checks are enabled, the
  updater requests update metadata from the repository's GitHub Releases endpoint.
  GitHub receives ordinary request data such as IP address and user agent. No
  school records or credentials are sent.
- **Optional external links and applications:** known school/ecosystem destinations
  open in your default browser only when you choose them; that browser's privacy
  notice applies. User-added external applications open when you choose them in a
  separate native window loaded from the third-party URL. That provider's privacy
  notice applies. The external-application window has no Tauri desktop commands but
  shares this app's WebView2 profile, so its site cookies/session may be retained
  like browser data; clear local session data removes WebView2 browsing data.
- **Optional notifications:** Windows notifications are rendered locally by the
  operating system; no school-activity notification is sent.

The application does not embed a separate public API backend, cloud database,
third-party font/CDN or remote desktop-shell script.

## Authentication and school records

You sign in inside the official e-Munshi workspace. The desktop shell does not
receive, log or store your e-Munshi password, MFA code or session token. Desktop
settings never contain credentials. Desktop RBAC does not exist; the server's
existing permissions and application-access rules decide what you can see and do.

The desktop shell does not write student records, grades, attendance, medical data
or documents to its own settings. As with any browser-based service, WebView2 may
cache pages or downloads in its profile according to web and operating-system
behaviour. Use **Settings → Clear local session data** on a shared PC, and sign
out inside e-Munshi to end the server-side session.

## Retention and your choices

- Clear local workspace cookies/browser data from Settings at any time.
- Uninstalling removes the application. WebView2 profile data may remain in the
  user application-data directory; clear local session data first or ask an
  administrator to remove it.
- For GitHub direct installations, disable startup update checks in Settings to
  avoid background GitHub metadata requests. A manual check still contacts GitHub
  when you request it. The Microsoft Store edition does not perform GitHub update
  checks; Microsoft Store handles its updates.
- Disable optional update notifications in Settings.
- For a privacy request about account or school records, contact
  **e-Munshi Digital Support** at [admin.smkmil@gmail.com](mailto:admin.smkmil@gmail.com)
  or follow the school's existing data-subject process. The desktop client cannot
  export, correct or delete server-side school records.

## Security and changes

Do not send personal data with a support or security report. See
[SECURITY.md](SECURITY.md) for private reporting. Material changes to this notice
will be recorded in [CHANGELOG.md](CHANGELOG.md) and reflected in a new release.

Last updated: 2026-12-20.

**Release pipeline remediation (candidate 1.0.1):** the emergency changes are
limited to build, signing, verification, tests and documentation. They add no
runtime telemetry, network destination, local data store or credential handling to
the installed desktop application. The new `yaml` package is a development-only
workflow-validation dependency and is not shipped in the application binary.
Authenticode and Minisign signing operate only in the release pipeline/CI and on
the publisher's build outputs; user privacy choices in this notice are unchanged.

**Microsoft Store edition (candidate 1.0.1):** installation, updates,
licensing/purchase processing and Store diagnostics are handled by Microsoft
under Microsoft's Store terms and privacy statement. The Store-channel build
disables the GitHub/NSIS updater and does not send update-check requests to
GitHub; it keeps the same local settings, WebView2 session and server-side data
behavior described above. No new telemetry, account field or data collection is
added by the Store packaging. Store listing privacy fields must be confirmed by
the owner in Partner Center before publication.
