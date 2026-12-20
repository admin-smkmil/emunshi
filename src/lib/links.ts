/**
 * Canonical destinations surfaced by the desktop shell. Every URL is also
 * checked against the native allowlist in src-tauri/src/policy.rs; changing a
 * link here alone does not grant it permission to open.
 */
export const EXTERNAL_LINKS = {
  repository: "https://github.com/admin-smkmil/emunshi",
  releases: "https://github.com/admin-smkmil/emunshi/releases",
  releaseNotes:
    "https://github.com/admin-smkmil/emunshi/blob/main/CHANGELOG.md",
  issues: "https://github.com/admin-smkmil/emunshi/issues",
  securityPolicy:
    "https://github.com/admin-smkmil/emunshi/blob/main/SECURITY.md",
  privacy: "https://github.com/admin-smkmil/emunshi/blob/main/PRIVACY.md",
  installation:
    "https://github.com/admin-smkmil/emunshi/blob/main/docs/INSTALLATION.md",
  troubleshooting:
    "https://github.com/admin-smkmil/emunshi/blob/main/docs/TROUBLESHOOTING.md",
  lms: "https://ps-smkmil.great-site.net/",
  support: "mailto:admin.smkmil@gmail.com",
} as const;

export type ExternalLinkName = keyof typeof EXTERNAL_LINKS;
