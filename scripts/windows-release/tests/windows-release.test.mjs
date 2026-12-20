#!/usr/bin/env node
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..", "..");
const readJson = (relative) => JSON.parse(fs.readFileSync(path.join(root, relative), "utf8"));
const readText = (relative) => fs.readFileSync(path.join(root, relative), "utf8");

const pkg = readJson("package.json");
const config = readJson("packaging/windows-release/release-config.json");
const tauri = readJson("src-tauri/tauri.conf.json");
const identity = readJson("packaging/msix/store-identity.json");
const validation = readJson("reports/dual-channel/MSIX_ACTIONS_ARTIFACT_VALIDATION.json");

test("multi-format release config names the exact four package assets for v1.0.1", () => {
  assert.equal(config.version, pkg.version);
  assert.equal(config.version, "1.0.1");
  assert.equal(config.architecture, "x64");
  assert.deepEqual(config.assets, {
    nsis: "e-Munshi-Desktop-Setup-v1.0.1.exe",
    portable: "e-Munshi-Desktop-Portable-v1.0.1.zip",
    msi: "e-Munshi-Desktop-x64-v1.0.1.msi",
    storeMsix: "e-Munshi-Desktop-Store-v1.0.1.msix",
    checksums: "SHA256SUMS.txt",
    manifest: "release-manifest.json",
    releaseNotes: "RELEASE_NOTES.md",
  });
});

test("preserved Store MSIX provenance matches the verified production artifact and official identity", () => {
  assert.equal(config.storeArtifact.provenancePreserved, true);
  assert.equal(config.storeArtifact.workflowRunId, 50654856329);
  assert.equal(config.storeArtifact.artifactName, "store-msix");
  assert.equal(config.storeArtifact.artifactId, 17377554360);
  assert.equal(config.storeArtifact.workflowName, "Microsoft Store MSIX Package");
  assert.equal(config.storeArtifact.headSha, "e692a9c24451d6f7a40019c0afa7ed43e7f2a845");
  assert.equal(config.storeArtifact.packageSha256, "e571340ff9781f472b50cad26858d00e23552f623cadf8a4a738b9eda0a57a1b");
  assert.equal(config.storeArtifact.packageSizeBytes, 2880921);
  assert.equal(config.storeArtifact.artifactZipSha256, "c49c435b4f4227b5b395e65f457acd53bb00ceda5c6cea965a02cdb9f97c684a");
  assert.equal(config.storeArtifact.packageSha256, validation.msixSha256);
  assert.equal(config.storeArtifact.packageSizeBytes, validation.msixSizeBytes);
  assert.equal(config.storeArtifact.packageIdentityName, identity.identityName);
  assert.equal(config.storeArtifact.identityPublisher, identity.identityPublisher);
  assert.equal(config.storeArtifact.storeProductId, identity.storeProductId);
  assert.equal(config.storeArtifact.msixVersion, validation.msixVersion);
  assert.equal(config.storeArtifact.msixVersion, "1.0.1.0");
  assert.equal(validation.packageIdentityName, identity.identityName);
  assert.equal(validation.identityPublisher, identity.identityPublisher);
  assert.equal(validation.unsigned, true);
});

test("Tauri direct build configuration enables NSIS and WiX MSI without Store-channel feature", () => {
  assert.ok(Array.isArray(tauri.bundle.targets));
  assert.ok(tauri.bundle.targets.includes("nsis"));
  assert.ok(tauri.bundle.targets.includes("msi"));
  assert.equal(tauri.bundle.windows.wix.version, "1.0.1.0");
  assert.equal(tauri.bundle.windows.wix.upgradeCode.toLowerCase(), "d5ef2fd2-80a6-54f8-96c3-075d91cbd424");
  assert.equal(tauri.bundle.publisher, "GYTech | Digital Services Solutions");
  assert.equal(tauri.version, "1.0.1");
  const directConfig = readJson("packaging/windows-release/tauri.direct-release.json");
  assert.equal(directConfig.bundle.createUpdaterArtifacts, false);
  assert.equal(directConfig.bundle.targets, undefined);
  const workflow = readText(".github/workflows/windows-release.yml");
  assert.match(workflow, /npm run build:windows:direct/);
  assert.match(pkg.scripts["build:windows:direct"], /tauri build --bundles nsis,msi --config packaging\/windows-release\/tauri\.direct-release\.json/);
  assert.ok(!tauri.bundle.targets.includes("store-channel"));
});

test("NSIS installer and WiX MSI UI use SMKMIL crest branding (installer EXE icon explicitly set)", () => {
  assert.equal(tauri.bundle.windows.nsis.installerIcon, "icons/icon.ico");
  assert.equal(tauri.bundle.windows.nsis.uninstallerIcon, "icons/icon.ico");
  assert.equal(tauri.bundle.windows.nsis.headerImage, "branding/nsis-header.bmp");
  assert.equal(tauri.bundle.windows.nsis.sidebarImage, "branding/nsis-sidebar.bmp");
  assert.equal(tauri.bundle.windows.nsis.uninstallerHeaderImage, "branding/nsis-header.bmp");
  assert.equal(tauri.bundle.windows.nsis.template, "../packaging/windows-release/nsis/installer.nsi");
  assert.equal(tauri.bundle.windows.wix.bannerPath, "branding/wix-banner.bmp");
  assert.equal(tauri.bundle.windows.wix.dialogImagePath, "branding/wix-dialog.bmp");
  assert.ok(fs.statSync(path.join(root, "src-tauri", "icons", "icon.ico")).size > 1000);
  const bmpDimensions = (relative) => {
    const b = fs.readFileSync(path.join(root, "src-tauri", relative));
    assert.equal(b.toString("ascii", 0, 2), "BM", `${relative} is not a BMP`);
    return { width: b.readInt32LE(18), height: Math.abs(b.readInt32LE(22)), bits: b.readUInt16LE(28) };
  };
  assert.deepEqual(bmpDimensions("branding/nsis-header.bmp"), { width: 150, height: 57, bits: 24 });
  assert.deepEqual(bmpDimensions("branding/nsis-sidebar.bmp"), { width: 750, height: 1344, bits: 24 });
  assert.deepEqual(bmpDimensions("branding/wix-banner.bmp"), { width: 493, height: 58, bits: 24 });
  assert.deepEqual(bmpDimensions("branding/wix-dialog.bmp"), { width: 493, height: 312, bits: 24 });
  const generator = readText("scripts/windows-release/generate-installer-branding.ps1");
  assert.match(generator, /app-icon\.png/);
  assert.match(generator, /SMK MUNSHI IBRAHIM/);
  assert.match(pkg.scripts["branding:windows:installer"], /generate-installer-branding\.ps1/);
});

test("custom NSIS front-end is professional English with a branded welcome, progress and finish flow", () => {
  const templatePath = "packaging/windows-release/nsis/installer.nsi";
  const stringsPath = "packaging/windows-release/nsis/brand-strings.nsh";
  const template = readText(templatePath);
  const strings = readText(stringsPath);
  assert.ok(!/[\u3400-\u9fff]/.test(template), "custom NSIS template must not contain Chinese text");
  assert.ok(!/[\u3400-\u9fff]/.test(strings), "installer UI strings must be English-only");
  const templateBytes = fs.readFileSync(path.join(root, templatePath));
  assert.ok(!(templateBytes[0] === 0xef && templateBytes[1] === 0xbb && templateBytes[2] === 0xbf), "template must not start with a UTF-8 BOM");
  assert.ok(templateBytes.toString("utf8").includes("Target {{installer_target}}"), "template must retain the Tauri installer target placeholder");
  for (const marker of ["PageBrandWelcomeShow", "PageBrandInstallShow", "PageBrandFinishShow", "MUI_PAGE_WELCOME", "MUI_PAGE_INSTFILES", "MUI_PAGE_FINISH", "NSD_CreateLink", "PageBrandChooseDir", "CreateWindowExW", "0x5000000E"]) {
    assert.ok(template.includes(marker), `custom NSIS template missing ${marker}`);
  }
  for (const text of ["Welcome to e-Munshi Desktop", "Official App", "Install now", "Change install location...", "Installing e-Munshi Desktop", "Installation complete", "You're all set!", "Launch e-Munshi Desktop now", "Finish"]) {
    assert.ok(strings.includes(text), `professional English installer copy missing: ${text}`);
  }
  assert.ok(!strings.includes("PatientSim"));
  assert.match(strings, /SMK MUNSHI IBRAHIM/);
});

test("release notes and portable instructions name every asset and disclose unsigned direct packages and Store status", () => {
  const notes = readText("docs/releases/v1.0.1.md");
  for (const asset of [config.assets.nsis, config.assets.portable, config.assets.msi, config.assets.storeMsix]) {
    assert.ok(notes.includes(asset), `release notes missing ${asset}`);
  }
  assert.match(notes, /NOT Authenticode signed|unsigned/i);
  assert.match(notes, /Microsoft Store certification and public listing have not been completed|not.*certif/i);
  assert.match(notes, /SHA256SUMS\.txt/);
  assert.ok(!notes.includes("GYTech PatientSim Pro"));
  const portable = readText("packaging/windows-release/PORTABLE-README.txt");
  assert.ok(portable.includes("{{VERSION}}"));
  assert.ok(!portable.includes("PatientSim"));
  assert.match(portable, /WebView2/);
  assert.match(portable, /unsigned|NOT Authenticode-signed/i);
  assert.match(portable, /SHA256SUMS\.txt/);
});
