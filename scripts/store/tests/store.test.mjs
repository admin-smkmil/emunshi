#!/usr/bin/env node
/**
 * Windows MSIX packaging tests. They require a built store-channel Windows
 * executable and use the authoritative committed Partner Center identity.
 * Packages are written only under temporary test directories and are never
 * committed or submitted.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..", "..");
const windows = process.platform === "win32";
const buildScript = path.join(root, "scripts", "store", "build-msix.ps1");
const validateScript = path.join(root, "scripts", "store", "validate-msix.ps1");
const officialIdentity = "GYTechDigitalServicesSolu.e-MunshiDesktop";
const officialPublisher = "CN=D2C9AE3F-0891-4B86-8DAB-2B57B876A9A9";
const officialDisplayName = "GYTech | Digital Services Solutions";
const officialStoreProductId = "9N2LWF9TK7SW";
const binary = process.env.EMUNSHI_TEST_BINARY_PATH
  ? path.resolve(process.env.EMUNSHI_TEST_BINARY_PATH)
  : path.join(root, "src-tauri", "target", "release", "emunshi-desktop.exe");

const cleanEnv = (extra = {}) => {
  const env = { ...process.env };
  for (const name of ["MSIX_PACKAGE_IDENTITY_NAME", "MSIX_IDENTITY_PUBLISHER", "MSIX_PUBLISHER_DISPLAY_NAME"]) {
    delete env[name];
  }
  // Do not let PowerShell 7's module path break a Windows PowerShell 5.1 child.
  delete env.PSModulePath;
  return { ...env, ...extra };
};
const combined = (result) => `${result.stdout ?? ""}\n${result.stderr ?? ""}\n${result.error?.message ?? ""}`;
const powershell = (script, args = [], env = {}) =>
  spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, ...args], {
    cwd: root, env: cleanEnv(env), encoding: "utf8", timeout: 240000,
  });
const sha256 = (buffer) => crypto.createHash("sha256").update(buffer).digest("hex");
const tempDirectory = (label) => fs.mkdtempSync(path.join(os.tmpdir(), `emunshi-${label}-`));
test("Store MSIX identity gate uses the authoritative Partner Center identity and rejects mismatched overrides", { skip: !windows }, () => {
  const dir = tempDirectory("store-identity");
  try {
    const preflight = powershell(path.join(root, "scripts", "store", "validate-store-identity.ps1"));
    assert.equal(preflight.status, 0, combined(preflight));
    assert.match(combined(preflight), new RegExp(officialIdentity.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(combined(preflight), new RegExp(officialPublisher.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(combined(preflight), /GYTech \| Digital Services Solutions/);
    assert.match(combined(preflight), /9N2LWF9TK7SW/);

    const result = powershell(buildScript, ["-OutputDir", dir, "-BinaryPath", binary, "-StoreChannelBinary"], {
      MSIX_PACKAGE_IDENTITY_NAME: "Wrong.Identity.Name",
    });
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /does not match the authoritative Partner Center identity/);
    assert.equal(fs.existsSync(path.join(dir, "e-Munshi-Desktop-1.0.2-windows-x64-store-unsigned.msix")), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Store MSIX build refuses to package the direct-updater channel", { skip: !windows }, () => {
  assert.ok(fs.existsSync(binary), `Store test binary is missing: ${binary}. Build it with 'npx tauri build --no-bundle --features store-channel' and/or set EMUNSHI_TEST_BINARY_PATH.`);
  const dir = tempDirectory("store-wrong-channel");
  try {
    const result = powershell(buildScript, ["-OutputDir", dir, "-BinaryPath", binary]);
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /requires the store-channel binary/);
    assert.match(combined(result), /--features store-channel/);
    assert.equal(fs.existsSync(path.join(dir, "e-Munshi-Desktop-1.0.2-windows-x64-store-unsigned.msix")), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Store MSIX build produces a validated unsigned x64 package with consistent metadata and hashes", { skip: !windows, timeout: 180000 }, () => {
  assert.ok(fs.existsSync(binary), `Store test binary is missing: ${binary}. Build it with 'npx tauri build --no-bundle --features store-channel' and/or set EMUNSHI_TEST_BINARY_PATH.`);
  const dir = tempDirectory("store-valid");
  try {
    const result = powershell(buildScript, ["-OutputDir", dir, "-BinaryPath", binary, "-StoreChannelBinary"]);
    assert.equal(result.status, 0, combined(result));
    assert.match(combined(result), /Microsoft Store MSIX package built and validated/);

    const msixName = "e-Munshi-Desktop-1.0.2-windows-x64-store-unsigned.msix";
    const msixPath = path.join(dir, msixName);
    assert.ok(fs.existsSync(msixPath));
    const validation = JSON.parse(fs.readFileSync(path.join(dir, "msix-validation.json"), "utf8"));
    assert.equal(validation.validation, "passed");
    assert.equal(validation.applicationVersion, "1.0.2");
    assert.equal(validation.msixVersion, "1.0.2.0");
    assert.equal(validation.architecture, "x64");
    assert.equal(validation.packageIdentityName, officialIdentity);
    assert.equal(validation.identityPublisher, officialPublisher);
    assert.equal(validation.publisherDisplayName, officialDisplayName);
    assert.equal(validation.unsigned, true);
    assert.equal(validation.storeWillResign, true);
    assert.deepEqual(validation.capabilities, ["runFullTrust"]);
    assert.ok(validation.blockMapVerifiedFiles >= 5);
    assert.equal(validation.msixSha256, sha256(fs.readFileSync(msixPath)));

    const metadata = JSON.parse(fs.readFileSync(path.join(dir, "store-package.json"), "utf8"));
    assert.equal(metadata.channel, "microsoft-store");
    assert.equal(metadata.storeChannelBinary, true);
    assert.equal(metadata.distributionChannel, "store");
    assert.equal(metadata.unsigned, true);
    assert.match(metadata.updaterBehavior, /Microsoft Store managed/);
    assert.equal(metadata.msixSha256, validation.msixSha256);
    assert.equal(metadata.storeProductId, officialStoreProductId);
    assert.equal(metadata.packageFamilyName, "GYTechDigitalServicesSolu.e-MunshiDesktop_r3g84y9ehfmmt");
    assert.equal(metadata.storeUrl, "https://apps.microsoft.com/detail/9N2LWF9TK7SW");

    const sumLines = fs.readFileSync(path.join(dir, "SHA256SUMS.txt"), "utf8")
      .trim().split(/\r?\n/);
    assert.equal(sumLines.length, 3);
    for (const line of sumLines) {
      const match = line.match(/^([0-9a-f]{64})\s{2}([^/\\]+)$/);
      assert.ok(match, `Malformed checksum line: ${line}`);
      assert.equal(sha256(fs.readFileSync(path.join(dir, match[2]))), match[1]);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Store MSIX validator rejects identity mismatch and package tampering", { skip: !windows, timeout: 240000 }, () => {
  assert.ok(fs.existsSync(binary), `Store test binary is missing: ${binary}. Build it with 'npx tauri build --no-bundle --features store-channel' and/or set EMUNSHI_TEST_BINARY_PATH.`);
  const dir = tempDirectory("store-negative");
  try {
    const result = powershell(buildScript, ["-OutputDir", dir, "-BinaryPath", binary, "-StoreChannelBinary"]);
    assert.equal(result.status, 0, combined(result));
    const msixPath = path.join(dir, "e-Munshi-Desktop-1.0.2-windows-x64-store-unsigned.msix");
    const validationArgs = (msix, identity) => [
      "-MsixPath", msix,
      "-ExpectedIdentityName", identity,
      "-ExpectedPublisher", officialPublisher,
      "-ExpectedPublisherDisplayName", officialDisplayName,
      "-ExpectedVersion", "1.0.2.0",
      "-ExpectedAppVersion", "1.0.2",
    ];

    let negative = powershell(validateScript, validationArgs(msixPath, "Wrong.Identity.Name"));
    assert.notEqual(negative.status, 0);
    assert.match(combined(negative), /identity Name .* does not match expected/);

    const tamperedPath = path.join(dir, "tampered.msix");
    const bytes = fs.readFileSync(msixPath);
    bytes[Math.floor(bytes.length * 0.72)] ^= 0xff;
    fs.writeFileSync(tamperedPath, bytes);
    negative = powershell(validateScript, validationArgs(tamperedPath, officialIdentity));
    assert.notEqual(negative.status, 0);
    assert.match(combined(negative), /MakeAppx unpack\/validation rejected|SHA-256 mismatch|validation failed|corrupt/i);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
