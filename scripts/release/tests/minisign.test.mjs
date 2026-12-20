#!/usr/bin/env node
/**
 * Cryptographic Minisign verification tests. A disposable, test-only key is
 * generated in a temporary directory; it is not the repository updater key.
 * The production staging script signs a probe and the independent Rust verifier
 * proves the positive and negative paths.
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
const tauriCli = path.join(root, "node_modules", "@tauri-apps", "cli", "tauri.js");
const cargoBin = path.join(os.homedir(), ".cargo", "bin");
const cargoExe = fs.existsSync(path.join(cargoBin, "cargo.exe")) ? path.join(cargoBin, "cargo.exe") : "cargo";
const baseEnv = (extra = {}) => {
  const env = { ...process.env };
  for (const name of ["TAURI_SIGNING_PRIVATE_KEY", "TAURI_SIGNING_PRIVATE_KEY_PASSWORD"]) delete env[name];
  for (const key of Object.keys(env)) if (key.toLowerCase() === "psmodulepath") delete env[key];
  const pathKey = Object.keys(env).find((key) => key.toLowerCase() === "path") ?? "Path";
  env[pathKey] = `${cargoBin}${path.delimiter}${path.dirname(process.execPath)}${path.delimiter}${env[pathKey] ?? ""}`;
  // MSVC's C++ compiler can fail with D8050 when a build path contains spaces.
  // CI uses a short path already; reuse the documented local short target cache.
  if (windows && /\s/.test(root) && !env.CARGO_TARGET_DIR) {
    for (const drive of ["D:", "C:"]) {
      const candidate = `${drive}\\emunshi-target`;
      if (fs.existsSync(candidate) && !/\s/.test(candidate)) { env.CARGO_TARGET_DIR = candidate; break; }
    }
  }
  return { ...env, ...extra };
};
const combined = (result) => `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
const verifyUpdater = (artifact, signature, publicKey) =>
  spawnSync(cargoExe, [
    "run", "--quiet", "--manifest-path", path.join(root, "src-tauri", "Cargo.toml"),
    "--example", "verify-updater-signature", "--", artifact, signature, publicKey,
  ], { cwd: root, env: baseEnv(), encoding: "utf8", timeout: 480000 });

test("Minisign positive and negative signature probes", { skip: !windows, timeout: 600000 }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "emunshi-minisign-test-"));
  const password = "Unit-Test-Only-Minisign-Password-2026!";
  try {
    const keyPath = path.join(dir, "test-only.key");
    const generated = spawnSync(process.execPath, [tauriCli, "signer", "generate", "--ci", "-p", password, "-w", keyPath], {
      cwd: root, env: baseEnv(), encoding: "utf8", timeout: 120000,
    });
    assert.equal(generated.status, 0, combined(generated));
    const keyText = fs.readFileSync(keyPath, "utf8");
    const publicKey = fs.readFileSync(`${keyPath}.pub`, "utf8").trim();
    assert.ok(keyText.length > 100 && publicKey.length === 152);
    assert.ok(!keyText.includes("untrusted comment: minisign secret key"), "generated test key must be encrypted");

    const probe = path.join(dir, "probe-me.bin");
    fs.writeFileSync(probe, crypto.randomBytes(96));
    const signed = spawnSync("powershell.exe", [
      "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(root, "scripts", "release", "sign-updater-artifact.ps1"),
      "-InstallerPath", probe, "-Version", "9.8.7",
    ], {
      cwd: root, encoding: "utf8", timeout: 120000,
      env: baseEnv({ TAURI_SIGNING_PRIVATE_KEY: keyText, TAURI_SIGNING_PRIVATE_KEY_PASSWORD: password }),
    });
    assert.equal(signed.status, 0, `${combined(signed)} spawnError=${signed.error?.message} signal=${signed.signal}`);
    assert.match(combined(signed), /Minisign updater signature generated for version 9\.8\.7/);
    assert.ok(!combined(signed).includes(password));
    assert.ok(!combined(signed).includes(keyText));
    const signaturePath = `${probe}.sig`;
    assert.ok(fs.existsSync(signaturePath));
    assert.ok(fs.readFileSync(signaturePath, "utf8").trim().length > 64);

    let result = verifyUpdater(probe, signaturePath, publicKey);
    assert.equal(result.status, 0, combined(result));
    assert.match(combined(result), /Updater signature verified against the configured public key/);
    assert.ok(!combined(result).includes(keyText) && !combined(result).includes(password));

    // Negative 1: one modified artifact byte invalidates the whole-file signature.
    const tampered = path.join(dir, "tampered.bin");
    const tamperedBytes = fs.readFileSync(probe);
    tamperedBytes[0] ^= 0xff;
    fs.writeFileSync(tampered, tamperedBytes);
    result = verifyUpdater(tampered, signaturePath, publicKey);
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /signature does not match the artifact and key/);

    // Negative 2: malformed / wrong signature bytes are rejected, never skipped.
    const badSignature = path.join(dir, "bad-signature.sig");
    fs.writeFileSync(badSignature, Buffer.from("not-a-real-minisign-signature").toString("base64"));
    result = verifyUpdater(probe, badSignature, publicKey);
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /Verification failed/);

    // Negative 3: a valid signature from a different key must not verify.
    const otherKey = path.join(dir, "other-test-only.key");
    const otherGenerated = spawnSync(process.execPath, [tauriCli, "signer", "generate", "--ci", "-p", password, "-w", otherKey], {
      cwd: root, env: baseEnv(), encoding: "utf8", timeout: 120000,
    });
    assert.equal(otherGenerated.status, 0, combined(otherGenerated));
    result = verifyUpdater(probe, signaturePath, fs.readFileSync(`${otherKey}.pub`, "utf8").trim());
    assert.notEqual(result.status, 0);
    assert.match(combined(result), /signature does not match the artifact and key/);

    // Negative 4: wrong password cannot produce a signature.
    const wrongPasswordProbe = path.join(dir, "wrong-password-probe.bin");
    fs.writeFileSync(wrongPasswordProbe, crypto.randomBytes(32));
    const wrong = spawnSync("powershell.exe", [
      "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(root, "scripts", "release", "sign-updater-artifact.ps1"),
      "-InstallerPath", wrongPasswordProbe, "-Version", "9.8.7",
    ], {
      cwd: root, encoding: "utf8", timeout: 120000,
      env: baseEnv({ TAURI_SIGNING_PRIVATE_KEY: keyText, TAURI_SIGNING_PRIVATE_KEY_PASSWORD: "wrong-unit-test-password" }),
    });
    assert.notEqual(wrong.status, 0);
    assert.ok(!fs.existsSync(`${wrongPasswordProbe}.sig`) || fs.statSync(`${wrongPasswordProbe}.sig`).size === 0);
    assert.ok(!combined(wrong).includes(password) && !combined(wrong).includes(keyText));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
