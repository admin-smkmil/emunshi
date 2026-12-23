# Release Status — e-Munshi Desktop

**Current as of:** 23 December 2026 (Asia/Kuala_Lumpur / Asia/Singapore)

**Latest published GitHub Release:** **e-Munshi Desktop v1.0.3**

**Release URL:** <https://github.com/admin-smkmil/emunshi/releases/tag/v1.0.3>

## Published GitHub Releases

| Release | Tag | Target commit | Status |
| --- | --- | --- | --- |
| **e-Munshi Desktop v1.0.3** | `v1.0.3` | merged `main` `f15500e085d656f303eb94bd4990849632b3f6f1` | **Published**, latest, 7 verified assets |
| e-Munshi Desktop v1.0.2 | `v1.0.2` | merged `main` `a74bf3c9f3b0af8292996bd476b6d1d83274ec72` | Previous published Release, 7 verified assets |
| e-Munshi Desktop v1.0.1 | `v1.0.1` | merged `main` `171671d88207c028e5fecfa3040482a7cb2c4401` | Previous published Release, 7 verified assets |
| — | `v1.0.0` (historical tag only) | `6164b2e…` | **No GitHub Release**; tag remains immutable |
| — | Below v1.0.0 | — | No published GitHub Release |

v1.0.3 is the verified fix for the external-application blank-window and
workspace GPU/CPU/memory report. The historical `v1.0.0` tag is not attached to a
GitHub Release and is never moved, deleted or recreated.

## v1.0.3 release assets

| Asset | Size (bytes) | SHA-256 |
| --- | ---: | --- |
| `e-Munshi-Desktop-Setup-v1.0.3.exe` | 4,575,404 | `896757190474c0b777333116cd93a940ae7a75ef825699abada1cee8591cc11a` |
| `e-Munshi-Desktop-Portable-v1.0.3.zip` | 3,213,307 | `f21abc5f4cd35afd678e0ce1f11ec1a3612bab6879214af42ff3ffaca7638228` |
| `e-Munshi-Desktop-x64-v1.0.3.msi` | 5,976,064 | `b0b582ee0bc7a959ca37e7b936883e367b50c5b0dc0fc3fd236c47e9222880f8` |
| `e-Munshi-Desktop-Store-v1.0.3.msix` | 2,911,005 | `05e9df09312cccce0ec9c99c09473574ac28fcc3cbb963177811020f786f1269` |
| `SHA256SUMS.txt` | 573 | `79841deaae41f3d91087cb7b0a28d4e21a5ec4dd8e517235eaf51256da1cbeb3` |
| `release-manifest.json` | 3,245 | `eba2fd66764c4c3a3a7fa3de0e41aae16ad94e282c90a8255e6ffe58b4ce47a5` |
| `RELEASE_NOTES.md` | 6,116 | `76b720a393b30db711b703cfd71232cf961411d95963564301e3343b29a198cb` |

## v1.0.3 provenance and verification

- **Merged `main` commit:** `f15500e085d656f303eb94bd4990849632b3f6f1` (PR #20 merge;
  includes the verified external-application and reduced-motion fix merged in
  PR #19).
- **Merged-main CI run:** [`51282100846`](https://github.com/admin-smkmil/emunshi/actions/runs/51282100846)
  — **success** (all four jobs: Rust formatting/lint/unit tests, frontend quality/UI
  tests, dependency/secret scanning, Windows release build verification).
- **Downloaded artifact:** `windows-release-candidate`, ID `17641830604`, ZIP
  SHA-256 `fe61d3f6b4edab7fbe9ba4e2f2ffd7900e2743a064baf7f4e2955e835403e8fc`;
  digest matched GitHub's artifact digest. Manifest `buildCommit` =
  `f15500e085d656f303eb94bd4990849632b3f6f1`, version `1.0.3`, source worktree
  dirty = `false`.
- **CI validation:** **69/69 checks passed, 0 failures** — all four formats staged;
  NSIS 1.0.3; MSI ProductVersion 1.0.3.0; portable launch smoke passed; Store MSIX
  version 1.0.3.0 / SHA-256 `05e9df09…f1269` pinned and validated.
- **Release publication:** v1.0.3 Release ID `494227454`, published
  23 December 2026 (non-draft, non-prerelease), 7 assets uploaded with digests
  matching the downloaded main-CI artifact.
- **Signing status:** direct NSIS/portable/MSI packages are **unsigned** (no
  trusted CA-issued Authenticode credential configured); `Get-AuthenticodeSignature`
  reports `NotSigned`. Checksums establish integrity, not publisher identity.
- **v1.0.3 Store MSIX:** built by Store workflow run
  [`51278717710`](https://github.com/admin-smkmil/emunshi/actions/runs/51278717710)
  (head `1db6ccb31538585ecfc291cfe716840c09172bf7`), artifact `store-msix` ID
  `17639597165`, ZIP digest
  `sha256:901d9c0eb795e6ff14bafdc9a58956d4c0357f1f187b3aa6250e77cf7989f912`.
  Package `e-Munshi-Desktop-1.0.3-windows-x64-store-unsigned.msix` v**1.0.3.0**,
  x64; identity `GYTechDigitalServicesSolu.e-MunshiDesktop`, publisher
  `CN=D2C9AE3F-0891-4B86-8DAB-2B57B876A9A9`, Store Product ID `9N2LWF9TK7SW`.
  Workflow validation passed, block map verified 10 files. It is unsigned
  Store-ingestion input; Microsoft Store re-signs after certification.

## Fix verification on the affected Windows PC

- **External applications (all, not only idMe):** the `ExternalApp` policy branch
  now hands every validated HTTP(S) user-added external application to a new
  default-browser window; the secondary in-app WebView2 window was removed.
  Live verification opened the actual e-Munshi external application idMe in a new
  Chrome window displaying the idMe login page, while the workspace stayed at
  `https://emunshi.great-site.net/`. Earlier CDP debugging showed the former
  in-app target remained `about:blank` even after a WebDriver/CDP navigate
  received `302 → 200 /login`; Chromium renders the same URL normally.
- **Workspace CPU/memory:** the e-Munshi landing page's infinite `gh-drift`
  background animation kept the WebView2 GPU process at ~100–130% of one CPU core
  with 400–670 MB working set. Injecting a static reduced-motion style via
  `workspace_init.js` dropped measured GPU CPU to low single digits (≈3% in the
  controlled test; ~14% total including normal page work) while keeping page
  functionality intact.
- The legacy hung Store 1.0.2 process was terminated after evidence capture; its
  WebView2 children exited and memory was released.

## Microsoft Store status

**e-Munshi Desktop is publicly listed on the Microsoft Store** at
<https://apps.microsoft.com/detail/9N2LWF9TK7SW> (Store Product ID
`9N2LWF9TK7SW`). Partner Center's Store presence section shows **Submission 2
(v1.0.2) is the live public Store submission** (last modified 23 December 2026).
The store-installed edition is signed and serviced by Microsoft Store.

**v1.0.3 Store update — submitted for Microsoft certification on 23 December
2026:** Partner Center **Submission 3** (ID `1152921505702808588`) shows:

- **Packages — Updated / Validated:** `e-Munshi-Desktop-1.0.3-windows-x64-store-unsigned.msix`
  (v1.0.3.0, X64, Windows.Desktop min version 10.0.17763.0); the higher-versioned
  package replaces v1.0.2 for the same device family after save.
- **Store listings — Updated:** English (United States) “What's new in this
  version” describes v1.0.3 external-application hand-off and workspace
  performance fixes.
- **Age ratings — Complete**, **Pricing and availability / Properties / Submission
  Options — Unchanged**.
- **Certification status — `Update in certification`**, stage **Pre-processing**
  in progress. Partner Center notes certification usually takes a few hours but
  can take up to 3 business days. **Do not claim v1.0.3 is live in the Store until
  Partner Center shows it certified/published.** Store presence still shows
  Submission 2 (v1.0.2) as the live public Store submission while Submission 3 is
  in certification.

The v1.0.2 and v1.0.1 GitHub Releases and their Store MSIX assets remain preserved
unchanged. No Store API secrets or Partner Center credentials are stored in this
repository. No `store-submission.yml` invoked API workflow was used for this
submission; the authorised Partner Center browser session was operated manually.

## Signing and updater notes

- Direct downloads in v1.0.3 are unsigned and may trigger Windows SmartScreen
  "Unknown publisher". Do not bypass SmartScreen or Windows security protections.
- The unsigned multi-format release does not publish `latest.json` or a Minisign
  `.sig`; in-app signed updater delivery remains governed by the separate
  Authenticode + Minisign `release.yml` gate.
- The Store-channel build disables the GitHub/NSIS updater and uses Microsoft
  Store-managed updates.
- See [Windows release guide](WINDOWS_RELEASE.md), [v1.0.3 release notes](releases/v1.0.3.md)
  and [installation guide](INSTALLATION.md).
