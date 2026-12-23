# Microsoft Store Listing Preparation — e-Munshi Desktop

**Status:** **e-Munshi Desktop is publicly listed on the Microsoft Store** —
<https://apps.microsoft.com/detail/9N2LWF9TK7SW> (verified live on 22 December
2026; Partner Center Store presence shows Submission 2 / v1.0.2 as the current
public submission). The **v1.0.3 GitHub Release** is published with the fix for
all external applications opening in a new default-browser window and the
workspace reduced-motion CPU guard. Partner Center **Submission 3** (ID
`1152921505702808588`) for v1.0.3 was submitted on 23 December 2026 and shows
**Update in certification** (Pre-processing); the English listing “What's new in
this version” was updated. Store publication of v1.0.3 remains subject to
Microsoft certification and rollout.

**Store Product ID:** `9N2LWF9TK7SW`

**Store URL:** <https://apps.microsoft.com/detail/9N2LWF9TK7SW> (live; verified HTTP 200 on 22 December 2026)

**Publisher:** GYTech | Digital Services Solutions

**App name:** e-Munshi Desktop

Use [`listing.json`](listing.json) as the copy-ready structured source and these
assets in Partner Center. Do not invent legal details, ratings, pricing or
availability; those are the authorised account holder's decisions.

## Copy-ready text

### Short description

Secure Windows desktop gateway to the official e-Munshi Digital Ecosystem for
SMK Munshi Ibrahim. Opens the existing workspace in an isolated WebView2 window
with connection diagnostics, settings and safe links.

### Full description

e-Munshi Desktop is the Windows companion for the existing e-Munshi Digital
Ecosystem of SMK Munshi Ibrahim. It gives staff a focused native hub for launching
the official e-Munshi website, checking connectivity and diagnostics, and managing
local desktop preferences.

The desktop hub opens the official e-Munshi workspace at
<https://emunshi.great-site.net> in a separate, restricted Microsoft Edge WebView2
window. Sign-in, optional MFA and optional DELIMa/Google sign-in continue to run on
the existing school-owned system. The desktop shell does not create accounts, store
passwords, change roles or replace the server-side permission model. What you can
open remains determined by the existing e-Munshi roles and application access.

The Microsoft Store edition is kept up to date by Microsoft Store. The GitHub
direct-download edition uses a separately signed installer and updater. Both
editions preserve the same fixed production origin, secure WebView isolation and
existing authentication flow. The app provides clear connection states,
DNS/TCP/HTTPS diagnostics, safe external-link handling, single-instance behavior,
optional Windows notifications and local session-data clearing.

e-Munshi Desktop requires an existing e-Munshi account and an internet connection.
Offline access to school records is not supported. School records, attendance,
leave workflows, accounts and permissions remain on the existing production
platform and are not stored in desktop settings.

### Release notes

Candidate 1.0.1 for Microsoft Store: first Store-channel MSIX release preparation
with dedicated Windows hub, restricted e-Munshi workspace, connection diagnostics,
Store-managed updates and the GYTech | Digital Services Solutions publisher brand.
Requires an existing e-Munshi account; no offline school-record access.

### Feature bullets

- Dedicated Windows hub for the official e-Munshi workspace
- Separate restricted WebView2 workspace with no desktop IPC capability
- Existing authentication, MFA and optional DELIMa/Google login remain server-side
- DNS, TCP and HTTPS connection diagnostics
- Clear offline, service-issue and recovery states
- Server-enforced RBAC and application access remain authoritative
- External applications open in a new default-browser window outside the app WebView2 process; allowlisted ecosystem links use the default browser; executable-download blocking
- Settings saved per Windows user, including workspace auto-open and notifications
- Single-instance behavior and remembered window state
- Local session-data clearing from Settings
- Microsoft Store-managed updates for the Store edition

## Partner Center fields

| Field | Recommended / actual value |
| --- | --- |
| App name / reserved display name | `e-Munshi Desktop` |
| Publisher | `GYTech | Digital Services Solutions` |
| Package/Identity/Name | `GYTechDigitalServicesSolu.e-MunshiDesktop` |
| Package/Identity/Publisher | `CN=D2C9AE3F-0891-4B86-8DAB-2B57B876A9A9` |
| Package/Properties/PublisherDisplayName | `GYTech | Digital Services Solutions` |
| Store Product ID | `9N2LWF9TK7SW` |
| Package Family Name | `GYTechDigitalServicesSolu.e-MunshiDesktop_r3g84y9ehfmmt` |
| Primary category recommendation | Education |
| Secondary category recommendation | Productivity |
| Supported package architecture | x64 |
| Languages | English (en-us) |
| Website | <https://github.com/admin-smkmil/emunshi> |
| Privacy policy URL | <https://github.com/admin-smkmil/emunshi/blob/main/PRIVACY.md> |
| Support URL | <https://github.com/admin-smkmil/emunshi/blob/main/SUPPORT.md> |
| Support email | admin.smkmil@gmail.com (existing published support address) |
| Security policy URL | <https://github.com/admin-smkmil/emunshi/blob/main/SECURITY.md> |
| Age rating | Owner must complete IARC questionnaire — see [AGE_RATING_NOTES.md](AGE_RATING_NOTES.md) |
| Pricing and availability | Owner decision; not set by engineering |
| Package type | Unsigned MSIX for Store ingestion; Microsoft Store re-signs after certification |

## Assets

- App icon: [`assets/icon-300x300.png`](assets/icon-300x300.png) (300×300 PNG,
  generated from the existing 1024×1024 app icon).
- Screenshots (1366×768 PNG, 4): [`assets/screenshots/01-overview.png`](assets/screenshots/01-overview.png),
  [`02-diagnostics.png`](assets/screenshots/02-diagnostics.png),
  [`03-settings.png`](assets/screenshots/03-settings.png),
  [`04-about.png`](assets/screenshots/04-about.png).
  They are captured from the real bundled React hub with the browser-side Tauri IPC
  test mock (sample connection/status data, no real account, student or session
  data). They show the Store-channel settings state; no live school data is shown.
- Package tiles/logos are in the MSIX layout: `Assets/StoreLogo.png` (50×50),
  `Assets/Square150x150Logo.png` (150×150), `Assets/Square44x44Logo.png` (44×44).

## Privacy and support URL verification

At the last check, the canonical public policy and support URLs returned HTTP 200
from the official repository `main` branch:

- <https://github.com/admin-smkmil/emunshi/blob/main/PRIVACY.md>
- <https://github.com/admin-smkmil/emunshi/blob/main/SUPPORT.md>

The updated privacy text in this branch adds the Microsoft Store channel note and
will become the public text after the PR is merged. Do not submit the Store listing
before the privacy policy and support links are live and reviewed by the owner.

## Store listing publication status

The Store listing is live at <https://apps.microsoft.com/detail/9N2LWF9TK7SW>.
On 23 December 2026 the authorised Partner Center session was used to upload the
validated v1.0.3 Store MSIX, update the listing release notes and submit
Submission 3 for certification. Only Microsoft Store can complete certification
and publish the update; do not describe v1.0.3 as publicly live until Partner
Center reports it published.

See [`PRIVACY_QUESTIONNAIRE.md`](PRIVACY_QUESTIONNAIRE.md) and
[`AGE_RATING_NOTES.md`](AGE_RATING_NOTES.md) for factual preparation notes.
