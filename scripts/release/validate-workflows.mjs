#!/usr/bin/env node
/**
 * Parse the GitHub Actions workflows with a strict YAML parser and assert the
 * GitHub Release, CI, Microsoft Store MSIX packaging and manual Store submission
 * contracts. This is a fast static gate; it does not replace executing pipelines.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseDocument } from "yaml";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const failures = [];
const check = (condition, message) => {
  if (!condition) failures.push(message);
};

function load(relative) {
  const absolute = path.join(root, relative);
  const text = fs.readFileSync(absolute, "utf8");
  const document = parseDocument(text, { uniqueKeys: true, strict: true });
  for (const error of document.errors) failures.push(`${relative}: YAML parse error: ${error.message}`);
  for (const warning of document.warnings) failures.push(`${relative}: YAML warning: ${warning.message}`);
  return { text, workflow: document.toJS() };
}

const release = load(".github/workflows/release.yml");
const ci = load(".github/workflows/ci.yml");
const storePackage = load(".github/workflows/store-package.yml");
const storeSubmission = load(".github/workflows/store-submission.yml");
const windowsRelease = load(".github/workflows/windows-release.yml");
const releaseText = release.text;
const workflow = release.workflow;
const jobs = workflow?.jobs ?? {};

check(Object.keys(jobs).join(",") === "validate,build,publish", "release workflow must contain validate, build and publish jobs in order");
check(workflow?.on?.push?.tags?.length === 1 && workflow.on.push.tags[0] === "v*", "release workflow must trigger only on v* tag pushes");
check(Object.keys(workflow?.on ?? {}).join(",") === "push", "release workflow must not add dispatch or pull_request triggers");
check(JSON.stringify(workflow?.permissions) === JSON.stringify({ contents: "read" }), "top-level release permissions must be contents: read");
check(JSON.stringify(jobs.validate?.permissions) === JSON.stringify({ contents: "read" }), "validate job must be read-only");
check(JSON.stringify(jobs.build?.permissions) === JSON.stringify({ contents: "read" }), "build job must be read-only");
check(JSON.stringify(jobs.publish?.permissions) === JSON.stringify({ contents: "write" }), "only the publish job may have contents: write");
check(jobs.build?.needs === "validate", "build must depend on validate");
check(Array.isArray(jobs.publish?.needs) && jobs.publish.needs.includes("validate") && jobs.publish.needs.includes("build"),
  "publish must depend on both validate and build");
check(jobs.publish?.environment?.name === "release", "publish must use the protected release environment");
check(workflow?.concurrency?.["cancel-in-progress"] === false, "release concurrency must not cancel an in-flight release");

for (const [name, value] of [["release", release.workflow], ["ci", ci.workflow], ["store-package", storePackage.workflow], ["store-submission", storeSubmission.workflow], ["windows-release", windowsRelease.workflow]]) {
  check(value && typeof value === "object" && value.jobs && Object.keys(value.jobs).length > 0, `${name} workflow must define jobs`);
}
for (const [relative, item] of [["release", release], ["ci", ci], ["store-package", storePackage], ["store-submission", storeSubmission], ["windows-release", windowsRelease]]) {
  check(!/continue-on-error/i.test(item.text), `${relative} workflow must not use continue-on-error`);
  check(!/\|\|\s*true\b/i.test(item.text), `${relative} workflow must not use || true bypasses`);
  for (const forbidden of ["--no-sign", "--no-verify", "--ignore-version-mismatches", "showSecrets", "print secret"]) {
    check(!item.text.toLowerCase().includes(forbidden.toLowerCase()), `${relative} workflow must not contain bypass token ${forbidden}`);
  }
}

const buildSteps = jobs.build?.steps ?? [];
const publishSteps = jobs.publish?.steps ?? [];
const stepText = (step) => JSON.stringify(step);
function findStep(steps, needle, label) {
  const index = steps.findIndex((step) => stepText(step).includes(needle));
  check(index >= 0, `missing required step: ${label}`);
  return index;
}
function indexIn(steps, needle) {
  return steps.findIndex((step) => stepText(step).includes(needle));
}
function assertOrder(steps, sequence, named) {
  let previous = -1;
  for (let i = 0; i < named.length; i += 1) {
    const index = findStep(steps, sequence[i], named[i]);
    check(index > previous, `${named[i]} must appear after the previous mandatory gate`);
    previous = index;
  }
}

assertOrder(buildSteps, [
  "check-updater-secrets.ps1",
  "validate-authenticode-credential.ps1",
  "npm ci",
  "npm run version:check",
  "npm run lint",
  "npm run typecheck",
  "npm test",
  "npm run build:web",
  "npm run test:ui",
  "npm run security:scan",
  "npm audit --audit-level=high",
  "cargo fmt --manifest-path src-tauri/Cargo.toml --check",
  "cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings",
  "cargo test --manifest-path src-tauri/Cargo.toml",
  "cargo audit --file src-tauri/Cargo.lock",
  "verify-updater-secret-pairing.ps1",
  "npx tauri build --no-bundle",
  "sign-authenticode.ps1",
  "npx tauri build --bundles nsis --no-binary-patching",
  "sign-updater-artifact.ps1",
  "stage-release.ps1",
  "verify-release-artifacts.ps1",
  "actions/upload-artifact@v4",
], [
  "updater secret presence gate", "Authenticode credential validation", "dependency install",
  "version consistency", "lint", "typecheck", "unit tests", "web build", "UI tests", "secret scan",
  "npm high-severity audit", "rustfmt", "clippy", "cargo test", "cargo audit",
  "updater key/password probe", "application binary build", "Authenticode signing",
  "NSIS bundling", "Minisign signing over final installer", "release staging", "independent artifact verification",
  "artifact upload",
]);

const signingSteps = buildSteps.filter((step) => stepText(step).includes("sign-authenticode.ps1"));
check(signingSteps.length === 2, "expected exactly two explicit Authenticode signing steps (application binary and installer)");
const bundleIndex = findStep(buildSteps, "npx tauri build --bundles nsis --no-binary-patching", "NSIS bundling");
const minisignIndex = findStep(buildSteps, "sign-updater-artifact.ps1", "Minisign signing");
const firstSigningIndex = indexIn(buildSteps, "sign-authenticode.ps1");
const lastSigningIndex = buildSteps.map(stepText).reduce((last, text, index) => (text.includes("sign-authenticode.ps1") ? index : last), -1);
check(firstSigningIndex >= 0 && firstSigningIndex < bundleIndex, "application binary must be Authenticode-signed before NSIS bundling");
check(lastSigningIndex > bundleIndex && lastSigningIndex < minisignIndex, "installer must be Authenticode-signed after bundling and before Minisign");
const bundleStep = buildSteps[bundleIndex];
check(stepText(bundleStep).includes("createUpdaterArtifacts") && stepText(bundleStep).includes("false"),
  "draft NSIS bundling must disable Tauri updater artifacts until Authenticode signing is complete");
check(buildSteps.some((step) => stepText(step).includes("Verify application binary signature survived bundling")),
  "must verify the signed application binary after bundling");

const buildJson = JSON.stringify(jobs.build);
for (const required of [
  "secrets.TAURI_SIGNING_PRIVATE_KEY",
  "secrets.TAURI_SIGNING_PRIVATE_KEY_PASSWORD",
  "secrets.AUTHENTICODE_PFX_BASE64",
  "secrets.AUTHENTICODE_PFX_PASSWORD",
  "vars.AUTHENTICODE_EXPECTED_PUBLISHER",
  "vars.AUTHENTICODE_TIMESTAMP_URL",
  "AUTHENTICODE_EXPECTED_PUBLISHER",
  "npm run release:lint-workflows",
  "npm run test:release-signatures",
  "npm run security:scan",
  "cargo install cargo-audit --locked",
  "live_probe_reaches_production",
]) {
  check(buildJson.includes(required), `build job is missing required configuration or gate: ${required}`);
}
for (const step of buildSteps) {
  check(typeof step.run !== "string" || !/^\s*$/m.test(step.run) || step.run.trim().length > 0, "empty run step");
}
for (const secretName of ["TAURI_SIGNING_PRIVATE_KEY", "TAURI_SIGNING_PRIVATE_KEY_PASSWORD", "AUTHENTICODE_PFX_BASE64", "AUTHENTICODE_PFX_PASSWORD"]) {
  check(!releaseText.includes(`echo ${secretName}`) && !releaseText.includes(`Write-Host $env:${secretName}`),
    `${secretName} must never be echoed`);
}

assertOrder(publishSteps, [
  "actions/download-artifact@v4",
  "vars.RELEASE_AUTHORIZATION",
  "verify-release-artifacts.ps1",
  "gh release create",
], ["artifact download", "explicit release authorization", "publish-job re-verification", "GitHub Release publication"]);
const publishJson = JSON.stringify(jobs.publish);
check(publishJson.includes("environments") === false, "publish must use the release environment, not an informal label");
check(jobs.publish?.environment?.name === "release", "publish environment must be named release");
check(publishJson.includes("release/RELEASE_NOTES.md") && publishJson.includes("release/SHA256SUMS.txt"), "publish must attach notes and checksum manifest");
check(ci.workflow?.jobs && ci.workflow.jobs.frontend && ci.workflow.jobs.rust && ci.workflow.jobs.security && ci.workflow.jobs.build,
  "CI workflow must retain frontend, rust, security and build jobs");
check((JSON.stringify(ci.workflow)).includes("npm audit --audit-level=high"), "CI must retain npm high-severity audit");
const ciJson = JSON.stringify(ci.workflow);
check(ciJson.includes("--features store-channel"), "CI must test the Store-channel feature");
check(ciJson.includes("npm run test:store"), "CI Windows build verification must run MSIX packaging tests");
check(ciJson.includes("EMUNSHI_TEST_BINARY_PATH"), "CI MSIX fixture test must receive the built Store-channel binary path");

// Microsoft Store MSIX packaging: separate from GitHub Release signing, closes
// identity before build, produces only an unsigned Store candidate artifact and
// never submits or publishes a release.
const storePackageWorkflow = storePackage.workflow;
const storePackageJobs = storePackageWorkflow?.jobs ?? {};
check(Object.keys(storePackageJobs).join(",") === "package", "Store package workflow must contain one package job");
check(Array.isArray(storePackageWorkflow?.on?.push?.tags) && storePackageWorkflow.on.push.tags[0] === "v*",
  "Store package workflow must build on v* tags");
check(Object.prototype.hasOwnProperty.call(storePackageWorkflow?.on ?? {}, "workflow_dispatch"),
  "Store package workflow must allow manual dispatch");
check(!Object.prototype.hasOwnProperty.call(storePackageWorkflow?.on ?? {}, "pull_request"),
  "Store package workflow must not run on pull requests");
check(JSON.stringify(storePackageWorkflow?.permissions) === JSON.stringify({ contents: "read" }),
  "Store package workflow must have contents: read at top level");
check(JSON.stringify(storePackageJobs.package?.permissions) === JSON.stringify({ contents: "read" }),
  "Store package job must be read-only");
check(!JSON.stringify(storePackageWorkflow).includes('"write"'), "Store package workflow must not request write permissions");
check(storePackageJobs.package?.environment === undefined, "Store package workflow must not require a Store submission environment");
const storePackageSteps = storePackageJobs.package?.steps ?? [];
assertOrder(storePackageSteps, [
  "validate-store-identity.ps1",
  "npm ci",
  "npm run validate",
  "npx tauri build --no-bundle --features store-channel",
  "build-msix.ps1 -StoreChannelBinary",
  "actions/upload-artifact@v4",
], ["Store identity preflight", "Store dependency install", "Store repository validation", "Store-channel binary build", "MSIX build/validation", "Store MSIX artifact upload"]);
const storePackageJson = JSON.stringify(storePackageWorkflow);
for (const required of [
  "cargo test --manifest-path src-tauri/Cargo.toml --features store-channel",
]) {
  check(storePackageJson.includes(required), `Store package workflow is missing required configuration: ${required}`);
}
check(storePackageJson.includes("validate-store-identity.ps1"), "Store package workflow must run authoritative identity preflight");
check(storePackage.text.includes("name: store-msix"), "Store package workflow must name its artifact store-msix");
check(storePackage.text.includes("path: store-msix/"), "Store package workflow must upload store-msix/");
for (const forbidden of ["secrets.", "AUTHENTICODE_", "TAURI_SIGNING_PRIVATE_KEY", "msstore publish", "msstore submission", "gh release create", "vars.MSIX_"]) {
  check(!storePackageJson.includes(forbidden), `Store package workflow must not contain ${forbidden}`);
}
check(!storePackageJson.includes('"write"'), "Store package workflow must never request write permissions");

// Microsoft Store submission: manual dispatch only, protected environment,
// typed confirmation, artifact revalidation, no automatic publication.
const storeSubmissionWorkflow = storeSubmission.workflow;
const storeSubmissionJobs = storeSubmissionWorkflow?.jobs ?? {};
check(Object.keys(storeSubmissionWorkflow?.on ?? {}).join(",") === "workflow_dispatch",
  "Store submission workflow must be workflow_dispatch only (no push/tag/pull_request trigger)");
check(Object.keys(storeSubmissionJobs).join(",") === "submit", "Store submission workflow must contain one submit job");
check(storeSubmissionJobs.submit?.environment?.name === "microsoft-store",
  "Store submission must use the protected microsoft-store environment");
check(JSON.stringify(storeSubmissionWorkflow?.permissions) === JSON.stringify({ contents: "read", actions: "read" }),
  "Store submission top-level permissions must be contents/actions read only");
check(JSON.stringify(storeSubmissionJobs.submit?.permissions ?? { contents: "read", actions: "read" }) ===
  JSON.stringify({ contents: "read", actions: "read" }), "Store submission job must be read-only");
check(!JSON.stringify(storeSubmissionWorkflow).includes('"write"'), "Store submission workflow must not request write permissions");
for (const inputName of ["package_run_id", "app_version", "confirmation"]) {
  check(Object.prototype.hasOwnProperty.call(storeSubmissionWorkflow?.on?.workflow_dispatch?.inputs ?? {}, inputName),
    `Store submission workflow must declare input ${inputName}`);
}
const storeSubmissionSteps = storeSubmissionJobs.submit?.steps ?? [];
assertOrder(storeSubmissionSteps, [
  "SUBMIT $($env:APP_VERSION)",
  "gh run download",
  "validate-msix.ps1",
  "microsoft/microsoft-store-apppublisher@v1.1",
  "msstore reconfigure",
  "msstore publish",
  "msstore submission publish",
], ["typed Store confirmation gate", "approved artifact download", "downloaded MSIX revalidation", "official Store CLI install", "Partner Center authentication", "draft Store package upload", "Store submission commit"]);
const storePublishIndex = findStep(storeSubmissionSteps, "msstore publish", "draft Store package upload");
check(storeSubmissionSteps[storePublishIndex] && JSON.stringify(storeSubmissionSteps[storePublishIndex]).includes("--noCommit"),
  "draft Store package upload must pass --noCommit before the explicit commit step");
const storeCommitIndex = findStep(storeSubmissionSteps, "msstore submission publish", "Store submission commit");
check(storeSubmissionSteps[storeCommitIndex] && JSON.stringify(storeSubmissionSteps[storeCommitIndex]).includes("msstore submission poll"),
  "Store submission commit must poll certification status");
const storeSubmissionJson = JSON.stringify(storeSubmissionWorkflow);
for (const required of [
  "inputs.package_run_id",
  "inputs.app_version",
  "inputs.confirmation",
  "packaging/msix/store-identity.json",
  "9N2LWF9TK7SW",
  "storeProductId",
  "secrets.MSSTORE_TENANT_ID",
  "secrets.MSSTORE_SELLER_ID",
  "secrets.MSSTORE_CLIENT_ID",
  "secrets.MSSTORE_CLIENT_SECRET",
  "--inputFile",
  "workflowName -ne",
  "Microsoft Store MSIX Package",
  "headSha -ne $env:GITHUB_SHA",
]) {
  check(storeSubmissionJson.includes(required), `Store submission workflow is missing required configuration: ${required}`);
}
for (const forbidden of ["gh release create", "git tag", "git push", "--force", "continue-on-error", "|| true", "vars.STORE_PRODUCT_ID", "vars.MSIX_"]) {
  check(!storeSubmissionJson.includes(forbidden), `Store submission workflow must not contain ${forbidden}`);
}
for (const secretName of ["MSSTORE_TENANT_ID", "MSSTORE_SELLER_ID", "MSSTORE_CLIENT_ID", "MSSTORE_CLIENT_SECRET"]) {
  check(!storeSubmission.text.includes(`Write-Host $env:${secretName}`) && !storeSubmission.text.includes(`echo ${secretName}`),
    `Store submission must never echo ${secretName}`);
}

// Multi-format Windows release: builds EXE/MSI/ZIP plus the preserved Store MSIX,
// is manually dispatched only, and publishes only with explicit flag + protected
// environment + existing matching tag. It never rebuilds Store or runs msstore.
const windowsWorkflow = windowsRelease.workflow;
const windowsJobs = windowsWorkflow?.jobs ?? {};
check(Object.keys(windowsJobs).join(",") === "build,publish", "Windows release workflow must contain build and publish jobs in order");
check(Object.keys(windowsWorkflow?.on ?? {}).join(",") === "workflow_dispatch",
  "Windows release workflow must be workflow_dispatch only (no tag/push trigger, avoiding conflict with signed release.yml)");
const windowsInputs = windowsWorkflow?.on?.workflow_dispatch?.inputs ?? {};
check(Object.prototype.hasOwnProperty.call(windowsInputs, "release_tag") && Object.prototype.hasOwnProperty.call(windowsInputs, "publish_release"),
  "Windows release workflow must declare release_tag and publish_release inputs");
check(windowsInputs.publish_release?.default === false, "Windows release workflow publish_release must default to false");
check(JSON.stringify(windowsWorkflow?.permissions) === JSON.stringify({ contents: "read", actions: "read" }),
  "Windows release top-level permissions must be contents/actions read only");
check(JSON.stringify(windowsJobs.build?.permissions) === JSON.stringify({ contents: "read", actions: "read" }),
  "Windows release build job must be read-only (contents/actions read)");
check(JSON.stringify(windowsJobs.publish?.permissions) === JSON.stringify({ contents: "write", actions: "read" }),
  "Windows release publish job must have contents write and actions read only");
check(windowsJobs.publish?.needs === "build", "Windows release publish must depend on build");
check(windowsJobs.publish?.environment?.name === "release", "Windows release publish must use protected release environment");
check(typeof windowsJobs.publish?.if === "string" && windowsJobs.publish.if.includes("inputs.publish_release == true"),
  "Windows release publish must require explicit publish_release == true");
const windowsBuildSteps = windowsJobs.build?.steps ?? [];
assertOrder(windowsBuildSteps, [
  "npm ci",
  "npm run validate",
  "cargo test --manifest-path src-tauri/Cargo.toml",
  "gh run view",
  "gh run download",
  "npm run build:windows:direct",
  "stage-release.ps1",
  "verify-release.ps1",
  "actions/upload-artifact@v4",
], ["Windows release dependency install", "Windows release repository validation", "Windows release Rust tests", "preserved Store run verification", "preserved Store artifact download", "NSIS+MSI direct build", "multi-format staging", "independent release validation", "validated release artifact upload"]);
const windowsPublishSteps = windowsJobs.publish?.steps ?? [];
assertOrder(windowsPublishSteps, [
  "actions/checkout@v4",
  "actions/download-artifact@v4",
  "verify-release.ps1",
  "gh release view",
  "gh release create",
], ["Windows publish checkout", "Windows publish artifact download", "Windows publish pre-publication revalidation", "Windows publish overwrite guard", "Windows publish asset upload"]);
const windowsJson = JSON.stringify(windowsWorkflow);
for (const required of [
  "inputs.release_tag",
  "inputs.publish_release",
  "packaging/windows-release/release-config.json",
  "gh run view",
  "gh run download",
  "npm run build:windows:direct",
  "scripts/windows-release/stage-release.ps1",
  "scripts/windows-release/verify-release.ps1",
  "release/release-manifest.json",
  "release/RELEASE_NOTES.md",
  "gh release create",
  "--verify-tag",
  "--notes-file",
]) {
  check(windowsJson.includes(required), `Windows release workflow is missing required configuration: ${required}`);
}
for (const forbidden of ["msstore publish", "msstore submission", "store-package.yml", "git tag", "git push", "--force"]) {
  check(!windowsJson.includes(forbidden), `Windows release workflow must not contain ${forbidden}`);
}
check(!JSON.stringify(windowsJobs.build).includes("contents\":\"write"), "Windows release build job must not have contents write");
check(!JSON.stringify(windowsJobs.build).includes("gh release create"), "Windows release build job must not publish a release");
check(windowsRelease.text.includes('verify-release.ps1 -ReleaseDir "release" -SkipLaunchTest') && windowsJson.includes("buildCommit"),
  "Windows publish job must revalidate downloaded assets and verify artifact build commit");
check(!windowsRelease.text.includes("secrets."), "Unsigned multi-format Windows workflow must not require secrets");

if (failures.length > 0) {
  console.error("Workflow validation failed:");
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log("Workflow validation passed: 5 YAML files parsed; GitHub Release gates, CI, Store MSIX packaging, manual Store submission and multi-format Windows release contracts verified.");
