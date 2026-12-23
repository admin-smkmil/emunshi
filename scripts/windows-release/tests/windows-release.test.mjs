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

test("multi-format release config names the exact four package assets for v1.0.3", () => {
  assert.equal(config.version, pkg.version);
  assert.equal(config.version, "1.0.3");
  assert.equal(config.architecture, "x64");
  assert.deepEqual(config.assets, {
    nsis: "e-Munshi-Desktop-Setup-v1.0.3.exe",
    portable: "e-Munshi-Desktop-Portable-v1.0.3.zip",
    msi: "e-Munshi-Desktop-x64-v1.0.3.msi",
    storeMsix: "e-Munshi-Desktop-Store-v1.0.3.msix",
    checksums: "SHA256SUMS.txt",
    manifest: "release-manifest.json",
    releaseNotes: "RELEASE_NOTES.md",
  });
});

test("preserved Store MSIX provenance matches the verified production artifact and official identity", () => {
  assert.equal(config.storeArtifact.provenancePreserved, true);
  assert.equal(config.storeArtifact.workflowRunId, 51278717710);
  assert.equal(config.storeArtifact.artifactName, "store-msix");
  assert.equal(config.storeArtifact.artifactId, 17639597165);
  assert.equal(config.storeArtifact.workflowName, "Microsoft Store MSIX Package");
  assert.equal(config.storeArtifact.headSha, "1db6ccb31538585ecfc291cfe716840c09172bf7");
  assert.equal(config.storeArtifact.packageSha256, "05e9df09312cccce0ec9c99c09473574ac28fcc3cbb963177811020f786f1269");
  assert.equal(config.storeArtifact.packageSizeBytes, 2911005);
  assert.equal(config.storeArtifact.artifactZipSha256, "901d9c0eb795e6ff14bafdc9a58956d4c0357f1f187b3aa6250e77cf7989f912");
  assert.equal(config.storeArtifact.packageSha256, validation.msixSha256);
  assert.equal(config.storeArtifact.packageSizeBytes, validation.msixSizeBytes);
  assert.equal(config.storeArtifact.packageIdentityName, identity.identityName);
  assert.equal(config.storeArtifact.identityPublisher, identity.identityPublisher);
  assert.equal(config.storeArtifact.storeProductId, identity.storeProductId);
  assert.equal(config.storeArtifact.msixVersion, validation.msixVersion);
  assert.equal(config.storeArtifact.msixVersion, "1.0.3.0");
  assert.equal(validation.packageIdentityName, identity.identityName);
  assert.equal(validation.identityPublisher, identity.identityPublisher);
  assert.equal(validation.unsigned, true);
});

test("Tauri direct build configuration enables NSIS and WiX MSI without Store-channel feature", () => {
  assert.ok(Array.isArray(tauri.bundle.targets));
  assert.ok(tauri.bundle.targets.includes("nsis"));
  assert.ok(tauri.bundle.targets.includes("msi"));
  assert.equal(tauri.bundle.windows.wix.version, "1.0.3.0");
  assert.equal(tauri.bundle.windows.wix.upgradeCode.toLowerCase(), "d5ef2fd2-80a6-54f8-96c3-075d91cbd424");
  assert.equal(tauri.bundle.publisher, "GYTech | Digital Services Solutions");
  assert.equal(tauri.version, "1.0.3");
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
  assert.equal(tauri.bundle.windows.wix.bannerPath, "branding/wix-banner.bmp");
  assert.equal(tauri.bundle.windows.wix.dialogImagePath, "branding/wix-dialog.bmp");
  assert.ok(fs.statSync(path.join(root, "src-tauri", "icons", "icon.ico")).size > 1000);
  const bmpDimensions = (relative) => {
    const b = fs.readFileSync(path.join(root, "src-tauri", relative));
    assert.equal(b.toString("ascii", 0, 2), "BM", `${relative} is not a BMP`);
    return { width: b.readInt32LE(18), height: Math.abs(b.readInt32LE(22)), bits: b.readUInt16LE(28) };
  };
  assert.deepEqual(bmpDimensions("branding/nsis-header.bmp"), { width: 150, height: 57, bits: 24 });
  assert.deepEqual(bmpDimensions("branding/nsis-sidebar.bmp"), { width: 205, height: 392, bits: 24 });
  assert.deepEqual(bmpDimensions("branding/wix-banner.bmp"), { width: 493, height: 58, bits: 24 });
  assert.deepEqual(bmpDimensions("branding/wix-dialog.bmp"), { width: 493, height: 312, bits: 24 });
  const generator = readText("scripts/windows-release/generate-installer-branding.ps1");
  assert.match(generator, /app-icon\.png/);
  assert.match(generator, /SMK MUNSHI IBRAHIM/);
  assert.match(pkg.scripts["branding:windows:installer"], /generate-installer-branding\.ps1/);
});

test("release notes and portable instructions name every asset and disclose unsigned direct packages and Store status", () => {
  const notes = readText(`docs/releases/v${pkg.version}.md`);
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
