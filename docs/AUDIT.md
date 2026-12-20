# Read-Only Audit of the Existing Project and Git Environment

Audit date: 2026-12-20 (Asia/Singapore). This audit was performed before writing
the desktop project. No production PHP, database, route, migration or existing
asset was modified.

## 1. Existing application

- **Location audited:** `D:\Storage Space\SMKMIL_Digital`.
- **Product:** e-Munshi Digital Ecosystem for SMK Munshi Ibrahim, Labis, Johor.
- **Architecture observed:** modular PHP monolith with `app/`, `routes/web.php`,
  `database/`, `assets/css`, `assets/js`, `assets/logo`, tests and extensive
  `docs/`. README states the verified hosting target is InfinityFree with PHP 8.4,
  PDO and MySQL/MariaDB-compatible SQL; the assignment requires PHP 8.2+
  compatibility, which the existing project's documented target satisfies.
- **Authentication/RBAC observed:** `app/Auth` includes AuthManager, CSRF, login
  throttling, session inactivity policy, MFA/TOTP and optional DELIMa OIDC.
  `app/Authorization` is described as deny-by-default with application access and
  server-side guards. First-administrator provisioning is guarded and no seeded
  default credentials exist.
- **Existing frontend:** server-rendered PHP pages with local CSS/JS assets, no
  build pipeline or external font/CDN dependency required for core operation.
- **API contract:** `/api/v1/` envelope documented, but no production business API
  endpoint was available for desktop-specific account or module discovery.
- **Production URL:** `https://emunshi.great-site.net`.

## 2. Production and integration observations

Read-only HTTPS requests to `/` and `/login` returned HTTP 200 with a small
InfinityFree browser-verification page that uses `slowAES.decrypt`, `/aes.js` and a
cookie before redirecting. This is not an error page; it is the hosting provider's
anti-bot gate. It means:

- a naive non-browser HTTP client cannot expect production HTML directly;
- the desktop UI must let a real browser engine complete the challenge;
- a diagnostics probe should report the HTTP response and identify the challenge
  rather than falsely treating it as the application UI.

The existing protected login response sets a strict security policy including
`frame-ancestors 'none'`, `form-action 'self'` and `default-src 'none'`. An iframe
embedding strategy would be brittle and require weakening upstream protections.
Loading the official origin directly in a dedicated WebView2 window avoids both
problems and preserves the existing cookie/session flow.

The source also references external identity, LMS, public social/maps and support
links. Only the known, relevant destinations are allowlisted for the desktop
browser hand-off; arbitrary external links are blocked rather than promoted to
native capabilities or unrestricted in-app navigation.

## 3. Branding and ownership evidence

- The official school crest is available in the parent ecosystem at
  `assets/logo/png/colour_smkmil_rbg_logo.png` (479 × 521) and SVG variants.
  The raster crest was copied byte-for-byte into the desktop repository; it was not
  redrawn, recoloured or replaced.
- The e-Munshi public name and SMK Munshi Ibrahim crest are fixed brand commitments
  in `PRODUCT.md`. "SMKMIL Digital" is the internal development identity.
- The GYTech mark exists in the parent assets, but it is not required on the
  desktop app's primary crest-based icon and is not bundled as a separate mark.
  Ownership of that mark was not assumed.
- A root `LICENSE` / `NOTICE` was not present in the audited parent root. The
  existing project is school-related and its documents describe the product as
  school-owned; no open-source licence or written permission to redistribute the
  code/branding under an open-source licence was found.

**Licence conclusion:** use a clearly labelled proprietary, All Rights Reserved
licence for the desktop repository until ownership and publication authority for a
broader licence are established in writing. Acknowledge third-party software under
its own licences separately.

## 4. Git environment

- The parent `D:\Storage Space\SMKMIL_Digital` is a Git worktree on branch
  `remediation/system-integrity-identity`, with numerous pre-existing modified and
  untracked files unrelated to this assignment. It has **no configured remote**.
- The requested target, `Dekstop_Application_(Github_Contol)\emunshi`, already
  existed as an independent Git repository on branch `main`, tracking
  `origin/main`.
- Its remote is `https://github.com/admin-smkmil/emunshi.git`; the GitHub API
  reports it as a new public repository owned by the `admin-smkmil` account
  (display name "SMK MUNSHI IBRAHIM", blog `https://emunshi.great-site.net`).
- Local and remote history contained only one commit:
  `e1aa447b097d6a7d877d3d2f7162383502a19e72` ("Initial commit"), which adds a
  two-line `.gitattributes`. There was no application code to overwrite.
- Global Git identity is `GYTech <gymessage1111@gmail.com>`; the target repository
  had no local override. The repository identity is the school's account, not an
  unrelated project.
- At audit start no usable GitHub CLI (`gh`) command or GitHub environment token
  was present on `PATH`; Git Credential Manager was configured globally. Publication
  was therefore treated as conditional on credential scope and remote ownership.

## 5. Integration decision

1. Work only in the requested independent desktop repository; never stage or commit
   from the dirty parent worktree.
2. Preserve the existing production backend untouched.
3. Use Tauri 2 with a bundled local hub and a separate remote workspace WebView
   loading the official HTTPS origin.
4. Delegate all authentication, MFA, DELIMa redirection, RBAC, application access,
   session expiry and school-record handling to the existing web application.
5. Put origin/allowlist/diagnostic/update policy in native Rust, not in remote page
   JavaScript.
6. Use the school's existing crest; create only a clearly derived icon tile and
   document it.
7. Use a proprietary licence until written authorisation supports another choice.
8. Build, sign the updater artifact with a maintainer-held key kept outside the
   repository, test locally, then push and observe GitHub Actions before claiming
   publication.

## 6. Safety verification

The existing production source tree was not edited. The desktop repository does not
contain production `app/`, `routes/`, `database/`, `.env` or user data. Release
hygiene is supported by `.gitignore`, the version consistency check and a
conservative secret scan in CI.
