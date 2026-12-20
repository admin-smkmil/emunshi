#!/usr/bin/env node
/**
 * Parse GitHub Actions workflows with a strict YAML parser and assert the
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
const candidate = load(".github/workflows/candidate-build.yml");
const releaseText = release.text;
const workflow = release.workflow;
const jobs = workflow?.jobs ?? {};

check(Object.keys(jobs).join(",") === "validate,build,publish", "release workflow must contain validate, build and publish jobs in order");
check(Object.keys(workflow?.on ?? {}).join(",") === "workflow_dispatch", "production release must be manual workflow_dispatch only; tag pushes must never trigger it");
check(workflow?.on?.push === undefined && workflow?.on?.pull_request === undefined && workflow?.on?.workflow_run === undefined,
  "production release must not be triggered automatically by push, pull_request or workflow_run");
check(workflow?.on?.workflow_dispatch?.inputs?.release_tag?.required === true && workflow.on.workflow_dispatch.inputs.release_tag.type === "string",
  "production release must require an explicit release_tag string input");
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
const validateJson = JSON.stringify(jobs.validate);
check(validateJson.includes('"ref":"refs/tags/${{ inputs.release_tag }}"'), "release validate job must check out the explicitly supplied immutable tag");
check(validateJson.includes("refs/heads/main") && validateJson.includes("RELEASE_TAG") && validateJson.includes("inputs.release_tag"),
  "release must require manual dispatch from main with a strict release_tag input");
check(validateJson.includes("GITHUB_REF_TYPE") && validateJson.includes("tag") && validateJson.includes("GITHUB_REF_NAME"),
  "release version validation must compare the explicit release_tag input with the manifest version");

for (const [name, value] of [["release", release.workflow], ["ci", ci.workflow], ["candidate", candidate.workflow]]) {
  check(value && typeof value === "object" && value.jobs && Object.keys(value.jobs).length > 0, `${name} workflow must define jobs`);
}
for (const [relative, item] of [["release", release], ["ci", ci], ["candidate", candidate]]) {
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

// ---------------------------------------------------------------------------
// Manually triggered UNSIGNED preflight candidate: never production publishable.
// ---------------------------------------------------------------------------
const candidateText = candidate.text;
const candidateWorkflow = candidate.workflow;
const candidateJobs = candidateWorkflow?.jobs ?? {};
check(Object.keys(candidateJobs).join(",") === "unsigned-candidate", "candidate workflow must contain only the unsigned preflight job");
check(Object.keys(candidateWorkflow?.on ?? {}).join(",") === "workflow_dispatch" &&
  candidateWorkflow?.on?.push === undefined && candidateWorkflow?.on?.pull_request === undefined,
  "candidate workflow must be manually triggered only");
check(JSON.stringify(candidateWorkflow?.permissions) === JSON.stringify({ contents: "read" }),
  "candidate workflow top-level permissions must be contents: read only");
const candidateJob = candidateJobs["unsigned-candidate"];
check(JSON.stringify(candidateJob?.permissions) === JSON.stringify({ contents: "read" }),
  "candidate job must be read-only");
check(candidateJob?.environment === undefined, "candidate workflow must not use the protected production release environment");
const candidateJson = JSON.stringify(candidateWorkflow);
check(!/"contents"\s*:\s*"write"/.test(JSON.stringify(candidateWorkflow)), "candidate workflow must never request contents: write");
check(!/\bgh\s+release\b/i.test(candidateJson) && !/release\s+create/i.test(candidateJson),
  "candidate workflow must contain no GitHub Release creation command");
check(!candidateText.includes("contents: write") && !candidateText.includes("GH_TOKEN"),
  "candidate workflow must not have publication credentials");
check(!candidateJson.includes("secrets.AUTHENTICODE") && !candidateJson.includes("vars.AUTHENTICODE"),
  "candidate workflow must not use Authenticode credentials or claim production Authenticode signing");
check(candidateJson.includes("secrets.TAURI_SIGNING_PRIVATE_KEY") && candidateJson.includes("secrets.TAURI_SIGNING_PRIVATE_KEY_PASSWORD"),
  "candidate workflow must reference both updater secrets for Minisign signing");
for (const secretName of ["TAURI_SIGNING_PRIVATE_KEY", "TAURI_SIGNING_PRIVATE_KEY_PASSWORD"]) {
  check(!candidateText.includes(`echo ${secretName}`) && !candidateText.includes(`Write-Host $env:${secretName}`),
    `candidate workflow must never echo ${secretName}`);
}
const candidateSteps = candidateJob?.steps ?? [];
assertOrder(candidateSteps, [
  "npm ci",
  "npm run version:check",
  "npm run lint",
  "npm test",
  "npm run security:scan",
  "npm audit --audit-level=high",
  "build-unsigned-candidate.ps1",
  "sign-updater-artifact.ps1",
  "stage-unsigned-candidate.ps1",
  "verify-unsigned-candidate.ps1",
  "actions/upload-artifact@v4",
], [
  "candidate dependency install", "candidate version verification", "candidate lint", "candidate unit tests",
  "candidate secret scan", "candidate npm audit", "unsigned candidate build", "candidate Minisign signing",
  "unsigned candidate staging", "independent unsigned candidate verification", "candidate artifact upload",
]);
const candidateUpload = candidateSteps.find((step) => stepText(step).includes("actions/upload-artifact@v4"));
check(JSON.stringify(candidateUpload).includes("unsigned-preflight-candidate-") && JSON.stringify(candidateUpload).includes("candidate-unsigned/*"),
  "candidate upload must use explicit unsigned-preflight artifact naming and candidate path");
check(JSON.stringify(candidateJob).includes("UNSIGNED") && JSON.stringify(candidateJob).includes("NotSigned") &&
  JSON.stringify(candidateJob).includes("NOT a production release"),
  "candidate workflow summary must explicitly state unsigned/NotSigned status");

const candidateBuildScript = fs.readFileSync(path.join(root, "scripts/release/build-unsigned-candidate.ps1"), "utf8");
const candidateStageScript = fs.readFileSync(path.join(root, "scripts/release/stage-unsigned-candidate.ps1"), "utf8");
const candidateVerifyScript = fs.readFileSync(path.join(root, "scripts/release/verify-unsigned-candidate.ps1"), "utf8");
check(candidateBuildScript.includes("createUpdaterArtifacts = $false") &&
  candidateBuildScript.includes("tauri build --bundles nsis --no-binary-patching"),
  "unsigned candidate build must be a separate Tauri build with updater artifacts disabled");
check(!candidateBuildScript.includes("sign-authenticode") && !candidateBuildScript.includes("AUTHENTICODE_"),
  "unsigned candidate build script must not use production Authenticode signing");
check(candidateStageScript.includes("UNSIGNED-CANDIDATE") && candidateStageScript.includes("NotSigned") &&
  candidateStageScript.includes("productionReleaseEligible") && candidateStageScript.includes("publishable"),
  "unsigned candidate staging must embed explicit NotSigned and non-publishable markers");
check(candidateVerifyScript.includes("NotSigned") && candidateVerifyScript.includes("verify-updater-signature") &&
  candidateVerifyScript.includes("SHA256SUMS.txt"),
  "unsigned candidate verifier must prove NotSigned status plus Minisign and checksum verification");
check(!releaseText.includes("unsigned-candidate") && !releaseText.includes("stage-unsigned") && !releaseText.includes("build-unsigned"),
  "production Release workflow must never call unsigned candidate scripts");
const productionStageScript = fs.readFileSync(path.join(root, "scripts/stage-release.ps1"), "utf8");
check(productionStageScript.includes("verify-authenticode.ps1") && productionStageScript.includes("AUTHENTICODE_EXPECTED_PUBLISHER"),
  "production staging script must keep mandatory Authenticode verification and publisher identity");

if (failures.length > 0) {
  console.error("Workflow validation failed:");
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log("Workflow validation passed: 3 YAML files parsed; manual production dispatch, non-publishing unsigned candidate boundary, release gate order, permissions, fail-closed signing and approval contract verified.");
