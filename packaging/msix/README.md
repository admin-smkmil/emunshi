# Microsoft Store MSIX package inputs

This directory contains the non-secret packaging inputs for the Microsoft Store
MSIX channel.

- `Package.appxmanifest.template.xml` is a desktop-bridge (full-trust packaged
  classic app) manifest template. `store-identity.json` holds the authoritative
  owner-provided Partner Center identity; scripts compare it to hardcoded expected
  values and reject any differing config/env/manifest identity.
- `store-package.json` records the product display name, publisher display name
  (`GYTech | Digital Services Solutions`), package application id,
  executable name, supported Windows versions, required icon assets and
  resource files.
- The build script `scripts/store/build-msix.ps1` renders the manifest into an
  isolated layout, generates `resources.pri` with Microsoft MakePri, packages
  with Microsoft MakeAppx, and validates the result with
  `scripts/store/validate-msix.ps1`.
- The Store package is **unsigned** by the publisher. Microsoft Store re-signs
  packages with its certificate after certification; do not upload a package
  signed with a development or self-signed certificate.
- The Store-channel binary is built with `--features store-channel`, which
  disables the GitHub/NSIS updater. Store editions are updated by Microsoft
  Store.

See `docs/MICROSOFT_STORE.md` for prerequisites, Partner Center identity fields,
local fixture validation, packaging workflow and submission approval.
