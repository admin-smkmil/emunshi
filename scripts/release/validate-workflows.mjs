#!/usr/bin/env node
/**
 * Parse both GitHub Actions workflows with a strict YAML parser and assert the
 * release security contract. This is a fast static gate; it does not replace
 * executing the pipeline.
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
const releaseText = release.text;
const workflow = release.workflow;
const jobs = workflow?.jobs ?? {};

check(Object.keys(jobs).join(",") === "validate,build,publish", "release workflow must contain validate, build and publish jobs in order");
check(workflow?.on?.push?.tags?.length === 1 && workflow.on.push.tags[0] === "v*", "release workflow must trigger only on v* tag pushes");
check(Object.keys(workflow?.on ?? {}).join(",") === "push", "release workflow must not add dispatch or pull_request triggers");
check(JSON.stringify(workflow?.permissions) === JSON.stringify({ contents: "read" }), "top-level release permissions must be contents: read");
check(JSON.stringify(jobs.validate?.permissions) === JSON.stringify({ contents: "read" }), "validate job must be read-only");
check(JSON.stringify(jobs.build?.permissions) === JSON.stringify({ contents: "read" }), "build job must be read-only");
check(jobs.publish?.permissions?.contents === "write" && jobs.publish?.permissions?.actions === "read" &&
  Object.keys(jobs.publish?.permissions ?? {}).sort().join(",") === "actions,contents",
  "publish job must have only contents: write and actions: read");
check(jobs.build?.needs === "validate", "build must depend on validate");
check(Array.isArray(jobs.publish?.needs) && jobs.publish.needs.includes("validate") && jobs.publish.needs.includes("build"),
  "publish must depend on both validate and build");
check(jobs.publish?.environment?.name === "release", "publish must use the protected release environment");
check(workflow?.concurrency?.["cancel-in-progress"] === false, "release concurrency must not cancel an in-flight release");

for (const [name, value] of [["release", release.workflow], ["ci", ci.workflow]]) {
  check(value && typeof value === "object" && value.jobs && Object.keys(value.jobs).length > 0, `${name} workflow must define jobs`);
}
for (const [relative, item] of [["release", release], ["ci", ci]]) {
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
  "build-signed-windows.ps1",
  "Gate 7e: Independently verify Authenticode on built binary and installer before Minisign",
  "sign-updater-artifact.ps1",
  "stage-release.ps1",
  "verify-release-artifacts.ps1",
  "actions/upload-artifact@v4",
], [
  "updater secret presence gate", "Authenticode credential validation", "dependency install",
  "version consistency", "lint", "typecheck", "unit tests", "web build", "UI tests", "secret scan",
  "npm high-severity audit", "rustfmt", "clippy", "cargo test", "cargo audit",
  "updater key/password probe", "Windows build with Authenticode signCommand hook",
  "independent pre-Minisign Authenticode verification", "Minisign signing over final installer",
  "release staging", "independent artifact verification",
  "artifact upload",
]);

// The signed binary must be produced and consumed in the SAME Tauri build.
// A second `tauri build` invocation recompiles and overwrites a pre-signed exe.
check(!releaseText.includes("tauri build --no-bundle"), "must not split Windows build into separate no-bundle and rebundle invocations that overwrite the signed exe");
const buildIndex = findStep(buildSteps, "build-signed-windows.ps1", "signed Windows build");
const minisignIndex = findStep(buildSteps, "sign-updater-artifact.ps1", "Minisign signing");
const preMinisignVerifyIndex = findStep(buildSteps, "Gate 7e:", "pre-Minisign Authenticode verification");
check(buildIndex < preMinisignVerifyIndex && preMinisignVerifyIndex < minisignIndex,
  "Authenticode-signed binary and installer must be independently verified after build and before Minisign");
const buildStepText = stepText(buildSteps[buildIndex]);
for (const required of [
  "build-signed-windows.ps1", "secrets.AUTHENTICODE_PFX_BASE64", "secrets.AUTHENTICODE_PFX_PASSWORD",
  "vars.AUTHENTICODE_EXPECTED_PUBLISHER", "vars.AUTHENTICODE_TIMESTAMP_URL",
]) check(buildStepText.includes(required), `signed Windows build step must receive ${required}`);

const buildScript = fs.readFileSync(path.join(root, "scripts/release/build-signed-windows.ps1"), "utf8");
const hookScript = fs.readFileSync(path.join(root, "scripts/release/tauri-authenticode-hook.ps1"), "utf8");
check(buildScript.includes("createUpdaterArtifacts = $false"), "Tauri build must disable its updater artifact generation until explicit Minisign stage");
check(buildScript.includes("signCommand") && buildScript.includes("tauri-authenticode-hook.ps1"),
  "Tauri build must configure the custom Authenticode signCommand hook");
check(buildScript.includes("--no-binary-patching") && buildScript.includes("tauri build --bundles nsis"),
  "Tauri build must bundle NSIS without binary patching in one invocation");
check(hookScript.includes("sign-authenticode.ps1") && hookScript.includes("emunshi-desktop.exe") && hookScript.includes("setup\\.exe$"),
  "Authenticode hook must sign the owned application binary and installer");
check(hookScript.includes("third-party or intermediate Tauri file left unchanged"),
  "Authenticode hook must leave third-party NSIS plugin DLLs unchanged");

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

if (failures.length > 0) {
  console.error("Workflow validation failed:");
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log("Workflow validation passed: 2 YAML files parsed; release gate order, permissions, fail-closed signing and approval contract verified.");
