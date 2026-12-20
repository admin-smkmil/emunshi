# Software Bill of Materials (SBOM)

The repository generates a CycloneDX 1.5 JSON SBOM from the committed dependency
graphs using:

```powershell
npm run sbom
```

Default output: [`reports/dual-channel/SBOM.cdx.json`](../reports/dual-channel/SBOM.cdx.json).

What is included:

- application component `e-Munshi Desktop` with candidate version, repository,
  distribution channels and x64 architecture;
- npm components from `package-lock.json` / installed package manifests (including
  dev/test/build dependencies);
- Cargo components from `cargo metadata --locked` for the locked Rust graph.

The SBOM records package identifiers, versions and declared licence strings where
available; `NOASSERTION` means the package metadata did not provide a licence
identifier. It is not a legal opinion or a substitute for
`THIRD_PARTY_NOTICES.md`, `LICENSE` and `NOTICE`. Runtime components shipped in
the Windows binary are a subset of the npm dev dependencies because Vite bundles
the frontend; Cargo dependencies are all in the locked Rust build graph.

Regenerate after any dependency or lockfile change. Do not hand-edit package
versions in the SBOM. The generator uses no network access; `cargo metadata`
requires the local Rust toolchain and locked dependency metadata.
