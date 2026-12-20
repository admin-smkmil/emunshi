# Privacy — Technical Reference

The user-facing privacy notice is [PRIVACY.md](../PRIVACY.md). This technical
reference records the actual storage and network locations for maintainers.

## Local data created by e-Munshi Desktop

| Data | Location on Windows (per user) | Controlled by | Contains school records? |
| --- | --- | --- | --- |
| Hub preferences | `%APPDATA%\my.edu.smkmil.emunshi.desktop\settings.json` | `settings.rs` | No — three booleans only |
| Window size/position | `.window-state.json` in the Tauri app-data directory | window-state plugin | No |
| Workspace browser profile, cookies, cache | WebView2 data under the app's per-user application-data directory (Tauri/WebView2 runtime layout) | WebView2/Tauri profile, not read by desktop Rust | Website may cache normal session/page data; desktop code does not extract or copy it |
| Update metadata/download cache | Tauri updater/app cache during a check or update | updater plugin | No student records; package/manifest data only |

No database, spreadsheet, document cache or desktop-managed copy of school records
is created. The app does not create a local account, password vault or token store.

`settings.json` fields are only:

```json
{
  "autoOpenWorkspace": true,
  "checkUpdatesOnStart": true,
  "notificationsEnabled": false
}
```

Values are booleans; malformed files fall back to safe defaults. The file contains
no URL, token, username or school identifier.

## Network destinations

| Destination | When | Data sent | Data received |
| --- | --- | --- | --- |
| Fixed production origin `https://emunshi.great-site.net` via DNS/TCP/HTTPS probe | Startup, manual check, periodic hub poll (45 s while hub open), diagnostics | User agent `e-Munshi-Desktop/<version>`, `Accept: text/html`; no cookies or account identifiers | HTTP status, small prefix of response body (max 16 KiB) inspected only for InfinityFree challenge markers |
| Same production origin in workspace WebView2 | User opens workspace | Existing website requests and normal session cookie when signed in | Existing e-Munshi pages/assets |
| `https://github.com/admin-smkmil/emunshi/releases/...` | Startup update check (if enabled), manual update check, signed update download | Updater request headers and normal network metadata; no school records | Update manifest / signed package |
| Default browser destination | Only when user clicks an allowlisted link | Normal browser request | Browser handles it under its own privacy terms |
| OS notification service | Only when user enables notifications and a signed update is found | Local title/body with version; no school data | OS displays notification |

The diagnostics parser keeps at most 16 KiB of the response prefix in memory to
detect the hosting challenge; it does not store or upload it. Error messages are
bounded before display. There is no remote telemetry endpoint, cookie-analytics
script, crash reporter or advertising SDK.

## Authentication data

The authentication form, CSRF hidden field, password, MFA input and session cookie
are handled by the official web page and WebView2. The desktop shell has no command
to retrieve cookies, local storage, form fields or network bodies. It must not add
one without a new privacy/security assessment.

## User choices and retention

- Turn off `checkUpdatesOnStart` to stop routine GitHub metadata checks; manual
  checks still contact GitHub when initiated.
- Leave `notificationsEnabled` off (default) to avoid Windows update
  notifications.
- Use **Clear local session data** to remove workspace cookies/browser data from
  the WebView2 profile after closing the workspace (or via the hidden same-profile
  cleaner). This does not change the server-side session/account.
- Uninstall removes the application. The per-user Tauri config/data and WebView2
  profile may remain; clear local session data first or ask an administrator to
  remove residual profile directories.

Server-side e-Munshi privacy, retention and data-subject requests remain with
SMK Munshi Ibrahim and the existing platform. Contact
[admin.smkmil@gmail.com](mailto:admin.smkmil@gmail.com).

This reference is reviewed whenever a storage field, network destination or native
plugin is added. See [SECURITY.md](SECURITY.md) and
[SECURITY_ASSESSMENT.md](SECURITY_ASSESSMENT.md).

## Release remediation note (candidate 1.0.1)

The emergency pipeline remediation changes only build, signing, verification and
documentation files. It does not add an application network destination, telemetry
event, stored user field or native plugin. `AUTHENTICODE_*` and `TAURI_SIGNING_*`
credentials are consumed by GitHub Actions / maintainer build tooling, never by the
installed desktop app. The added `yaml` package is a development-only dependency
used to validate workflow files and is not bundled into the Windows executable.

## Microsoft Store channel note (candidate 1.0.1)

The Store-channel build (`store-channel` Cargo feature) removes the GitHub/NSIS
updater plugin and delegates updates to Microsoft Store. It adds no telemetry,
network destination, stored user field or native plugin. Store distribution,
updates and purchase/account processing are governed by Microsoft's Store terms
and privacy statement; the installed desktop app did not add data collection.
Store listing privacy disclosures remain an owner-confirmed Partner Center field
before any Store publication.
