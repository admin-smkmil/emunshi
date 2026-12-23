# Microsoft Store Privacy Questionnaire Preparation

Status: factual engineering notes for the authorised owner to confirm in Partner
Center. This is not a completed legal questionnaire and makes no legal
certification.

## Data collected by the desktop client

- **No analytics or telemetry SDK, no advertising identifier, no in-app tracking.**
- **Local settings:** `autoOpenWorkspace`, `checkUpdatesOnStart`,
  `notificationsEnabled` saved per Windows user in `settings.json`.
- **Window state:** hub/workspace size and position stored locally per Windows user.
- **WebView2 workspace data:** cookies, cache and site storage for the official
  e-Munshi website are stored in the app's WebView2 profile so the existing session
  works. Desktop code does not read, export or copy cookies.
- **Update metadata:** GitHub direct builds may request and cache signed update
  metadata from the repository's GitHub Releases endpoint. The Store-channel build
  does not register the GitHub updater and does not make GitHub update-check
  requests.

## Network destinations

- `https://emunshi.great-site.net` — fixed production origin for the workspace and
  connection diagnostics. Diagnostics send no credentials/cookies/user identifiers.
- `https://github.com/admin-smkmil/emunshi/releases/...` — GitHub direct channel
  updater only; not used by Microsoft Store-channel builds.
- Allowlisted ecosystem links open in the user's default browser when chosen.
  User-added external applications from the e-Munshi workspace open in a separate
  new default-browser window outside the app's WebView2 process/profile, with no
  Tauri desktop permissions; the third-party site's and browser's privacy notices
  apply. The app's clear-session action does not clear the browser's own cookies.
- Windows notifications are rendered locally by the operating system; no
  school-activity notification is sent by a server push.

## Account, authentication and school records

Users sign in inside the existing e-Munshi website in WebView2. The desktop shell
does not receive, log or store the e-Munshi password, MFA code or session token in
its settings. Existing server-side authentication, MFA, optional DELIMa/Google
login, RBAC and school records remain the production platform's responsibility.
The desktop does not host student records, grades, attendance, medical data or
documents in its own settings.

## Choices and retention

- Clear local workspace cookies/browser data from Settings; closing workspace
  session data is supported by the local session cleaner.
- Uninstall removes the app; WebView2/Tauri local data may remain until cleared or
  removed by an administrator.
- Disable optional update notifications in Settings.
- GitHub direct installs can disable startup update checks; the Store edition uses
  Microsoft Store updates instead.
- Account/student-record privacy requests follow the school's existing process
  through e-Munshi Digital Support (`admin.smkmil@gmail.com`); the desktop client
  cannot export/correct/delete server-side records.

## Microsoft Store distribution

Store installation, updates, licensing/purchases (if configured by the owner) and
Store diagnostics are processed by Microsoft under its Store terms/privacy
statement. The desktop client itself adds no telemetry or data broker. Store
listing disclosures and legal acceptance remain the authorised owner's actions.

Canonical privacy policy:
<https://github.com/admin-smkmil/emunshi/blob/main/PRIVACY.md> (HTTP 200 at last
check). Updated Store-channel note is on this branch and will become public after
PR merge.
