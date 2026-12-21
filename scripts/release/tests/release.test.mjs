#!/usr/bin/env node
/**
 * Negative/contract tests for release gates. Test fixtures are synthetic and
 * contain no real credentials, CA certificates or production signatures.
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
const ps = (...parts) => path.join(root, "scripts", "release", ...parts);
const cleanEnv = (extra = {}) => {
  const env = { ...process.env };
  for (const name of [
    "TAURI_SIGNING_PRIVATE_KEY", "TAURI_SIGNING_PRIVATE_KEY_PASSWORD",
    "AUTHENTICODE_PFX_BASE64", "AUTHENTICODE_PFX_PASSWORD", "AUTHENTICODE_EXPECTED_PUBLISHER",
    "AUTHENTICODE_TIMESTAMP_URL", "GITHUB_REF_TYPE", "GITHUB_REF_NAME", "GITHUB_OUTPUT", "RELEASE_AUTHORIZATION",
  ]) delete env[name];
  // GitHub-hosted runners run npm test under PowerShell 7, whose PSModulePath
  // points at PS7 modules. A Windows PowerShell 5.1 child then fails to
  // autoload Get-FileHash/Get-AuthenticodeSignature. Let the child construct
  // its own default module path instead of inheriting the incompatible one.
  delete env.PSModulePath;
  return { ...env, ...extra };
};
const combined = (result) => `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
const powershell = (script, args = [], env = {}) =>
  spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, ...args], {
    cwd: root, env: cleanEnv(env), encoding: "utf8", timeout: 240000,
  });
const sha256 = (buffer) => crypto.createHash("sha256").update(buffer).digest("hex");
const tempDirectory = (label) => fs.mkdtempSync(path.join(os.tmpdir(), `emunshi-${label}-`));

test("updater secret gate rejects each missing secret independently and never prints values", { skip: !windows }, () => {
  const script = ps("check-updater-secrets.ps1");
  const fakeKey = Buffer.from("untrusted comment: rsign encrypted secret key\nUNIT-TEST-ONLY-NOT-A-REAL-KEY\n").toString("base64");
  const fakePassword = "unit-test-password-not-a-real-credential";

  let result = powershell(script);
  assert.notEqual(result.status, 0);
  assert.match(combined(result), /TAURI_SIGNING_PRIVATE_KEY/);
  assert.match(combined(result), /TAURI_SIGNING_PRIVATE_KEY_PASSWORD/);

  result = powershell(script, [], { TAURI_SIGNING_PRIVATE_KEY: fakeKey });
  assert.notEqual(result.status, 0);
  assert.match(combined(result), /TAURI_SIGNING_PRIVATE_KEY_PASSWORD/);
  assert.ok(!combined(result).includes(fakeKey));

  result = powershell(script, [], { TAURI_SIGNING_PRIVATE_KEY_PASSWORD: fakePassword });
  assert.notEqual(result.status, 0);
  assert.match(combined(result), /TAURI_SIGNING_PRIVATE_KEY\b/);
  assert.ok(!combined(result).includes(fakePassword));

  result = powershell(script, [], {
    TAURI_SIGNING_PRIVATE_KEY: Buffer.from("not a minisign key").toString("base64"),
    TAURI_SIGNING_PRIVATE_KEY_PASSWORD: fakePassword,
  });
  assert.notEqual(result.status, 0);
  assert.match(combined(result), /not a recognized encrypted Minisign private key/);
  assert.ok(!combined(result).includes(fakePassword));

  result = powershell(script, [], {
    TAURI_SIGNING_PRIVATE_KEY: fakeKey,
    TAURI_SIGNING_PRIVATE_KEY_PASSWORD: fakePassword,
  });
  assert.equal(result.status, 0, combined(result));
  assert.match(combined(result), /presence\/shape check passed/);
  assert.ok(!combined(result).includes(fakeKey));
  assert.ok(!combined(result).includes(fakePassword));
});

test("version gate rejects manifest drift and tag/version mismatch", { skip: !windows }, () => {
  const dir = tempDirectory("version");
  const writeFixture = (version) => {
    fs.mkdirSync(path.join(dir, "src-tauri"), { recursive: true });
    fs.mkdirSync(path.join(dir, "src"), { recursive: true });
    fs.mkdirSync(path.join(dir, "docs"), { recursive: true });
    fs.mkdirSync(path.join(dir, "packaging", "msix"), { recursive: true });
    fs.mkdirSync(path.join(dir, "packaging", "windows-release"), { recursive: true });
    fs.mkdirSync(path.join(dir, "docs", "releases"), { recursive: true });
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "emunshi-desktop", version }));
    fs.writeFileSync(path.join(dir, "package-lock.json"), JSON.stringify({
      name: "emunshi-desktop", version, lockfileVersion: 3, packages: { "": { name: "emunshi-desktop", version } },
    }));
    fs.writeFileSync(path.join(dir, "src-tauri", "tauri.conf.json"), JSON.stringify({ version }));
    fs.writeFileSync(path.join(dir, "src-tauri", "Cargo.toml"), `[package]\nname = "emunshi-desktop"\nversion = "${version}"\n`);
    fs.writeFileSync(path.join(dir, "src-tauri", "Cargo.lock"), `[[package]]\nname = "emunshi-desktop"\nversion = "${version}"\ndependencies = []\n`);
    fs.writeFileSync(path.join(dir, "CHANGELOG.md"), `# Changelog\n\n## [${version}] - 2026-12-21\n`);
    fs.writeFileSync(path.join(dir, "src", "App.tsx"), `const fallback = {\n  appVersion: "${version}",\n};\n`);
    fs.writeFileSync(path.join(dir, "docs", "RELEASE_NOTES_TEMPLATE.md"), "# {{TAG}}\nVersion {{VERSION}}\n{{INSTALLER}} {{ZIP}}\n{{CHECKSUM_TABLE}}\n");
    fs.writeFileSync(path.join(dir, "packaging", "msix", "Package.appxmanifest.template.xml"),
      "<Package>{{PACKAGE_IDENTITY_NAME}} {{IDENTITY_PUBLISHER}} {{MSIX_VERSION}} {{DISPLAY_NAME}} {{PUBLISHER_DISPLAY_NAME}}</Package>\n");
    fs.writeFileSync(path.join(dir, "packaging", "windows-release", "release-config.json"), JSON.stringify({
      version,
      assets: {
        nsis: `e-Munshi-Desktop-Setup-v${version}.exe`,
        portable: `e-Munshi-Desktop-Portable-v${version}.zip`,
        msi: `e-Munshi-Desktop-x64-v${version}.msi`,
        storeMsix: `e-Munshi-Desktop-Store-v${version}.msix`,
        checksums: "SHA256SUMS.txt",
        manifest: "release-manifest.json",
        releaseNotes: "RELEASE_NOTES.md",
      },
    }));
    fs.writeFileSync(path.join(dir, "docs", "releases", `v${version}.md`), `# e-Munshi Desktop v${version}\n`);
  };
  try {
    writeFixture("9.8.7");
    let result = spawnSync(process.execPath, [path.join(root, "scripts", "verify-version.mjs"), "--root", dir], { env: cleanEnv(), encoding: "utf8" });
    assert.equal(result.status, 0, combined(result));
    assert.match(combined(result), /Version 9\.8\.7 is consistent across 8 sources/);

    fs.writeFileSync(path.join(dir, "src-tauri", "Cargo.toml"), '[package]\nname = "emunshi-desktop"\nversion = "9.8.8"\n');
    result = spawnSync(process.execPath, [path.join(root, "scripts", "verify-version.mjs"), "--root", dir], { env: cleanEnv(), encoding: "utf8" });
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /Version values disagree/);

    writeFixture("9.8.7");
    result = spawnSync(process.execPath, [path.join(root, "scripts", "verify-version.mjs"), "--root", dir], {
      env: cleanEnv({ GITHUB_REF_TYPE: "tag", GITHUB_REF_NAME: "v9.8.8" }), encoding: "utf8",
    });
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /does not match application version v9\.8\.7/);

    fs.writeFileSync(path.join(dir, "src", "App.tsx"), 'const fallback = {\n  appVersion: "0.0.0",\n};\n');
    result = spawnSync(process.execPath, [path.join(root, "scripts", "verify-version.mjs"), "--root", dir], { env: cleanEnv(), encoding: "utf8" });
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /Version values disagree/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function writeReleaseFixture(dir, version = "9.8.7") {
  const tag = `v${version}`;
  const installerName = `e-Munshi-Desktop-${version}-windows-x64-setup.exe`;
  const signatureName = `${installerName}.sig`;
  const zipName = `e-Munshi-Desktop-${version}-windows-x64-portable.zip`;
  const installer = Buffer.from("unit-test-installer-bytes-not-a-real-pe");
  const signature = Buffer.from("unit-test-updater-signature-not-real").toString("base64");
  const zip = Buffer.from("unit-test-portable-zip-bytes");
  const notes = `# e-Munshi Desktop ${tag}\n\nTag: \`${tag}\`\nApplication version: \`${version}\`\n`;
  const latest = {
    version,
    notes: "unit test fixture",
    pub_date: "2026-12-21T00:00:00Z",
    platforms: { "windows-x86_64": {
      signature,
      url: `https://github.com/admin-smkmil/emunshi/releases/download/${tag}/${installerName}`,
    } },
  };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, installerName), installer);
  fs.writeFileSync(path.join(dir, signatureName), signature);
  fs.writeFileSync(path.join(dir, zipName), zip);
  fs.writeFileSync(path.join(dir, "RELEASE_NOTES.md"), notes);
  fs.writeFileSync(path.join(dir, "latest.json"), JSON.stringify(latest, null, 2) + "\n");
  writeSums(dir, [installerName, signatureName, zipName, "latest.json", "RELEASE_NOTES.md"]);
  return { installerName, signatureName, zipName, latest };
}
function writeSums(dir, names) {
  const lines = names.map((name) => `${sha256(fs.readFileSync(path.join(dir, name)))}  ${name}`);
  fs.writeFileSync(path.join(dir, "SHA256SUMS.txt"), `${lines.join("\n")}\n`);
}

test("release metadata gate rejects version, signature, checksum and asset-name inconsistencies", { skip: !windows }, () => {
  const script = ps("verify-release-metadata.ps1");
  const dir = tempDirectory("metadata");
  try {
    let fixture = writeReleaseFixture(dir);
    let result = powershell(script, ["-ReleaseDir", dir, "-Version", "9.8.7", "-Tag", "v9.8.7"]);
    assert.equal(result.status, 0, combined(result));
    assert.match(combined(result), /metadata and SHA-256 manifest verified for v9\.8\.7/);

    result = powershell(script, ["-ReleaseDir", dir, "-Version", "9.8.7", "-Tag", "v9.8.8"]);
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /does not match version 9\.8\.7/);

    const latestPath = path.join(dir, "latest.json");
    const originalLatest = JSON.parse(fs.readFileSync(latestPath, "utf8"));
    const bumped = structuredClone(originalLatest);
    bumped.version = "9.8.6";
    fs.writeFileSync(latestPath, JSON.stringify(bumped, null, 2) + "\n");
    writeSums(dir, [fixture.installerName, fixture.signatureName, fixture.zipName, "latest.json", "RELEASE_NOTES.md"]);
    result = powershell(script, ["-ReleaseDir", dir, "-Version", "9.8.7", "-Tag", "v9.8.7"]);
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /latest\.json version .* does not match 9\.8\.7/);

    const badSignature = structuredClone(originalLatest);
    badSignature.platforms["windows-x86_64"].signature = Buffer.from("different-signature").toString("base64");
    fs.writeFileSync(latestPath, JSON.stringify(badSignature, null, 2) + "\n");
    writeSums(dir, [fixture.installerName, fixture.signatureName, fixture.zipName, "latest.json", "RELEASE_NOTES.md"]);
    result = powershell(script, ["-ReleaseDir", dir, "-Version", "9.8.7", "-Tag", "v9.8.7"]);
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /signature does not match/);

    fs.writeFileSync(latestPath, JSON.stringify(originalLatest, null, 2) + "\n");
    writeSums(dir, [fixture.installerName, fixture.signatureName, fixture.zipName, "latest.json", "RELEASE_NOTES.md"]);
    fs.appendFileSync(path.join(dir, fixture.installerName), Buffer.from("tampered"));
    result = powershell(script, ["-ReleaseDir", dir, "-Version", "9.8.7", "-Tag", "v9.8.7"]);
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /SHA-256 mismatch/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Authenticode credential gate fails closed on missing, malformed and untrusted credentials", { skip: !windows }, () => {
  const validate = ps("validate-authenticode-credential.ps1");
  let result = powershell(validate);
  assert.notEqual(result.status, 0);
  for (const name of ["AUTHENTICODE_PFX_BASE64", "AUTHENTICODE_PFX_PASSWORD", "AUTHENTICODE_EXPECTED_PUBLISHER"]) {
    assert.match(combined(result), new RegExp(name));
  }

  const fakePassword = "UnitTest-Only-Pfx-Password!";
  result = powershell(validate, [], {
    AUTHENTICODE_PFX_BASE64: "not-base64!!!", AUTHENTICODE_PFX_PASSWORD: fakePassword,
    AUTHENTICODE_EXPECTED_PUBLISHER: "Untrusted Unit Test Publisher",
  });
  assert.notEqual(result.status, 0);
  assert.match(combined(result), /not valid base64/);
  assert.ok(!combined(result).includes(fakePassword));

  result = powershell(ps("sign-authenticode.ps1"), ["-Paths", path.join(root, "README.md")]);
  assert.notEqual(result.status, 0);
  assert.match(combined(result), /Missing required Authenticode configuration/);

  const dir = tempDirectory("untrusted-cert");
  try {
    const pfxPath = path.join(dir, "untrusted-test-only.pfx");
    let made = powershell(ps("tests", "New-TestCodeSigningPfx.ps1"), ["-OutputPath", pfxPath, "-Password", fakePassword, "-Subject", "CN=Untrusted Unit Test Publisher"]);
    assert.equal(made.status, 0, combined(made));
    const pfxBase64 = fs.readFileSync(pfxPath).toString("base64");

    result = powershell(validate, [], {
      AUTHENTICODE_PFX_BASE64: pfxBase64, AUTHENTICODE_PFX_PASSWORD: fakePassword,
      AUTHENTICODE_EXPECTED_PUBLISHER: "Untrusted Unit Test Publisher",
    });
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /chain is not trusted/i);
    assert.ok(!combined(result).includes(fakePassword));
    assert.ok(!combined(result).includes(pfxBase64));

    result = powershell(validate, [], {
      AUTHENTICODE_PFX_BASE64: pfxBase64, AUTHENTICODE_PFX_PASSWORD: "wrong-unit-test-password",
      AUTHENTICODE_EXPECTED_PUBLISHER: "Untrusted Unit Test Publisher",
    });
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /could not be opened with the supplied AUTHENTICODE_PFX_PASSWORD/);

    const wrongEkuPath = path.join(dir, "wrong-eku-test-only.pfx");
    made = powershell(ps("tests", "New-TestCodeSigningPfx.ps1"), [
      "-OutputPath", wrongEkuPath, "-Password", fakePassword, "-Subject", "CN=Untrusted Unit Test Publisher", "-EkuOid", "1.3.6.1.5.5.7.3.2",
    ]);
    assert.equal(made.status, 0, combined(made));
    result = powershell(validate, [], {
      AUTHENTICODE_PFX_BASE64: fs.readFileSync(wrongEkuPath).toString("base64"),
      AUTHENTICODE_PFX_PASSWORD: fakePassword, AUTHENTICODE_EXPECTED_PUBLISHER: "Untrusted Unit Test Publisher",
    });
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /no certificate with a private key and the Code Signing EKU/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Authenticode verifier accepts a trusted signed binary and rejects tampering, unsigned files and publisher mismatch", { skip: !windows }, () => {
  const verify = ps("verify-authenticode.ps1");
  const sdkRoots = [
    process.env["ProgramFiles(x86)"] && path.join(process.env["ProgramFiles(x86)"], "Windows Kits", "10", "bin"),
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, "Windows Kits", "10", "bin"),
  ].filter(Boolean);
  let signedSample = null;
  for (const sdkRoot of sdkRoots) {
    if (!fs.existsSync(sdkRoot)) continue;
    for (const version of fs.readdirSync(sdkRoot).sort().reverse()) {
      const candidate = path.join(sdkRoot, version, "x64", "signtool.exe");
      if (fs.existsSync(candidate)) {
        signedSample = candidate;
        break;
      }
    }
    if (signedSample) break;
  }
  // Use signtool.exe itself: it carries an embedded, timestamped Microsoft
  // Authenticode signature. Many inbox Windows executables are catalog-signed
  // instead, which signtool verify /pa /all does not treat as an embedded PE
  // signature, and some other vendor certificates may be expired at test time.
  assert.ok(signedSample, "A Microsoft-signed signtool.exe from the Windows SDK is required for the positive Authenticode test.");

  let result = powershell(verify, ["-Paths", signedSample, "-ExpectedPublisher", "Microsoft Corporation"]);
  assert.equal(result.status, 0, combined(result));
  assert.match(combined(result), /Authenticode verified/);
  assert.match(combined(result), /Chain trusted: True/);
  assert.match(combined(result), /Timestamp signer:/);

  result = powershell(verify, ["-Paths", signedSample, "-ExpectedPublisher", "Wrong Publisher Identity"]);
  assert.notEqual(result.status, 0);
  assert.match(combined(result), /subject does not match the expected publisher identity/);

  const dir = tempDirectory("signature-negative");
  try {
    const unsigned = path.join(dir, "unsigned.exe");
    fs.writeFileSync(unsigned, Buffer.from("not a signed PE file"));
    result = powershell(verify, ["-Paths", unsigned, "-ExpectedPublisher", "Microsoft Corporation"]);
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /rejected .*?(NotSigned|UnknownError)/);

    const tampered = path.join(dir, "tampered-signed.exe");
    const bytes = fs.readFileSync(signedSample);
    bytes[4096] ^= 0xff;
    fs.writeFileSync(tampered, bytes);
    result = powershell(verify, ["-Paths", tampered, "-ExpectedPublisher", "Microsoft Corporation"]);
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /rejected .*HashMismatch|rejected .*NotTrusted|rejected .*BAD\b|HashMismatch/i);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("release asset gate rejects missing assets and incomplete SHA-256 coverage", { skip: !windows }, () => {
  const script = ps("verify-release-metadata.ps1");
  const dir = tempDirectory("missing-assets");
  try {
    let fixture = writeReleaseFixture(dir);
    fs.rmSync(path.join(dir, fixture.installerName));
    let result = powershell(script, ["-ReleaseDir", dir, "-Version", "9.8.7", "-Tag", "v9.8.7"]);
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /Required staged asset is missing/);

    fs.rmSync(dir, { recursive: true, force: true });
    fixture = writeReleaseFixture(dir);
    const sumsPath = path.join(dir, "SHA256SUMS.txt");
    const withoutNotes = fs.readFileSync(sumsPath, "utf8")
      .split(/\r?\n/)
      .filter((line) => line && !line.endsWith("  RELEASE_NOTES.md"));
    fs.writeFileSync(sumsPath, `${withoutNotes.join("\n")}\n`);
    result = powershell(script, ["-ReleaseDir", dir, "-Version", "9.8.7", "-Tag", "v9.8.7"]);
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /does not cover required asset RELEASE_NOTES\.md/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("nested full-artifact verifier fails closed when its metadata verifier fails", { skip: !windows }, () => {
  const dir = tempDirectory("nested-verifier");
  try {
    const fixture = writeReleaseFixture(dir);
    fs.rmSync(path.join(dir, fixture.installerName));
    const result = powershell(ps("verify-release-artifacts.ps1"), [
      "-ReleaseDir", dir, "-Version", "9.8.7", "-Tag", "v9.8.7", "-ExpectedPublisher", "Test Publisher",
    ]);
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /Release metadata verification failed|Required staged asset is missing/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("release workflow static contract passes", () => {
  const result = spawnSync(process.execPath, [path.join(root, "scripts", "release", "validate-workflows.mjs")], {
    cwd: root, env: cleanEnv(), encoding: "utf8",
  });
  assert.equal(result.status, 0, combined(result));
  assert.match(combined(result), /Workflow validation passed/);
});
