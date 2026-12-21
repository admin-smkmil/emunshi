#!/usr/bin/env node
/**
 * Fail when a release version drifts across package.json, package-lock.json,
 * tauri.conf.json, Cargo.toml, Cargo.lock, CHANGELOG.md, or the pushed tag.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootArgument = process.argv.indexOf("--root");
const root =
  rootArgument >= 0 && process.argv[rootArgument + 1]
    ? path.resolve(process.argv[rootArgument + 1])
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
const fail = (message) => {
  console.error(`Version check failed: ${message}`);
  process.exit(1);
};
const semver =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

const packageJson = JSON.parse(read("package.json"));
const tauriConfig = JSON.parse(read("src-tauri/tauri.conf.json"));
const packageLock = JSON.parse(read("package-lock.json"));
const cargoToml = read("src-tauri/Cargo.toml");
const cargoLock = read("src-tauri/Cargo.lock");
const changelog = read("CHANGELOG.md");
const appSource = read("src/App.tsx");
const releaseNotesTemplate = read("docs/RELEASE_NOTES_TEMPLATE.md");
const storeManifestTemplate = read("packaging/msix/Package.appxmanifest.template.xml");
const windowsReleaseConfig = JSON.parse(read("packaging/windows-release/release-config.json"));

const packageSection = cargoToml.match(/\[package\]([\s\S]*?)(?:\r?\n\[|$)/);
const cargoVersion = packageSection?.[1].match(/^\s*version\s*=\s*"([^"]+)"/m)?.[1];
const cargoLockBlock = cargoLock
  .split(/\r?\n\r?\n/)
  .find((block) => /^name = "emunshi-desktop"$/m.test(block));
const cargoLockVersion = cargoLockBlock?.match(/^version = "([^"]+)"/m)?.[1];
const changelogVersion = changelog.match(/^## \[(\d+\.\d+\.\d+(?:-[^\]]+)?)\]/m)?.[1];
const appVersion = appSource.match(/^\s*appVersion:\s*"([^"]+)"/m)?.[1];

const found = {
  "package.json": packageJson.version,
  "package-lock.json root": packageLock.version,
  'package-lock.json packages[""]': packageLock.packages?.[""]?.version,
  "src-tauri/tauri.conf.json": tauriConfig.version,
  "src-tauri/Cargo.toml": cargoVersion,
  "src-tauri/Cargo.lock": cargoLockVersion,
  "CHANGELOG.md": changelogVersion,
  "src/App.tsx default appVersion": appVersion,
};
const versions = [...new Set(Object.values(found))];

if (versions.some((value) => typeof value !== "string")) {
  fail(`A version is missing: ${JSON.stringify(found, null, 2)}`);
}
if (versions.length !== 1) {
  fail(`Version values disagree: ${JSON.stringify(found, null, 2)}`);
}

const version = packageJson.version;
if (!semver.test(version)) {
  fail(`"${version}" is not Semantic Versioning (MAJOR.MINOR.PATCH).`);
}
if (windowsReleaseConfig.version !== version) {
  fail(`packaging/windows-release/release-config.json version "${windowsReleaseConfig.version}" does not match "${version}".`);
}
for (const kind of ["nsis", "portable", "msi", "storeMsix"]) {
  const filename = windowsReleaseConfig.assets?.[kind];
  if (typeof filename !== "string" || !filename.includes(version) || filename.includes("{{")) {
    fail(`packaging/windows-release/release-config.json asset '${kind}' does not name version ${version}: ${filename}`);
  }
}
if (!fs.existsSync(path.join(root, "docs", "releases", `v${version}.md`))) {
  fail(`Release notes docs/releases/v${version}.md are missing.`);
}
for (const placeholder of ["{{VERSION}}", "{{TAG}}", "{{INSTALLER}}", "{{ZIP}}", "{{CHECKSUM_TABLE}}"]) {
  if (!releaseNotesTemplate.includes(placeholder)) {
    fail(`docs/RELEASE_NOTES_TEMPLATE.md is missing required placeholder ${placeholder}.`);
  }
}
for (const placeholder of [
  "{{PACKAGE_IDENTITY_NAME}}",
  "{{IDENTITY_PUBLISHER}}",
  "{{MSIX_VERSION}}",
  "{{DISPLAY_NAME}}",
  "{{PUBLISHER_DISPLAY_NAME}}",
]) {
  if (!storeManifestTemplate.includes(placeholder)) {
    fail(`packaging/msix/Package.appxmanifest.template.xml is missing required placeholder ${placeholder}.`);
  }
}

// GitHub sets GITHUB_REF_TYPE to "branch" on push-to-main CI and "tag" for a
// release ref. Only a tag ref (or a local staging run that explicitly sets the
// type) should be compared with the package version.
const tag =
  process.env.GITHUB_REF_TYPE === "tag" ? (process.env.GITHUB_REF_NAME ?? "") : "";
if (tag) {
  if (!tag.startsWith("v") || tag.slice(1) !== version) {
    fail(`Git ref "${tag}" does not match application version v${version}.`);
  }
}

const prerelease = version.includes("-");
console.log(`Version ${version} is consistent across ${Object.keys(found).length} sources.`);
console.log(`Release class: ${prerelease ? "pre-release" : "stable"}.`);
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(
    process.env.GITHUB_OUTPUT,
    `version=${version}\nprerelease=${prerelease}\ntag=v${version}\n`,
  );
}
