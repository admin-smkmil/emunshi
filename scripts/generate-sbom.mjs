#!/usr/bin/env node
/**
 * Generate a CycloneDX 1.5 software bill of materials from the committed npm
 * lockfile and the locked Cargo dependency graph. No network access is required.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const packageLock = JSON.parse(fs.readFileSync(path.join(root, "package-lock.json"), "utf8"));
const outputArgument = process.argv.indexOf("--output");
const outputPath = outputArgument >= 0 && process.argv[outputArgument + 1]
  ? path.resolve(process.argv[outputArgument + 1])
  : path.join(root, "reports", "dual-channel", "SBOM.cdx.json");

const cargo = spawnSync(process.env.CARGO ?? "cargo", [
  "metadata", "--format-version", "1", "--locked", "--manifest-path", path.join(root, "src-tauri", "Cargo.toml"),
], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 128 * 1024 * 1024,
  env: { ...process.env, CARGO_TERM_COLOR: "never" },
});
if (cargo.status !== 0) {
  console.error("SBOM generation failed: cargo metadata did not succeed.");
  console.error((cargo.stderr ?? "").trim());
  process.exit(1);
}
const cargoMetadata = JSON.parse(cargo.stdout);
const components = new Map();
const addComponent = (component) => {
  const key = `${component.purl}@${component.version}`;
  if (!components.has(key)) components.set(key, component);
};
const licenseList = (value) => {
  if (!value) return [{ license: { id: "NOASSERTION" } }];
  const text = String(value).trim();
  if (!text) return [{ license: { id: "NOASSERTION" } }];
  return [{ license: { id: text } }];
};

for (const [key, entry] of Object.entries(packageLock.packages ?? {})) {
  if (!key.startsWith("node_modules/") || entry.link) continue;
  const marker = "node_modules/";
  const name = key.slice(key.lastIndexOf(marker) + marker.length);
  const version = entry.version;
  if (!name || !version) continue;
  let license = entry.license;
  if (!license) {
    try {
      const manifest = JSON.parse(fs.readFileSync(path.join(root, key, "package.json"), "utf8"));
      license = manifest.license;
    } catch {
      license = undefined;
    }
  }
  const encodedName = name.startsWith("@") ? `@${encodeURIComponent(name.slice(1))}` : encodeURIComponent(name);
  addComponent({
    type: "library",
    "bom-ref": `pkg:npm/${encodedName}@${version}`,
    name,
    version,
    purl: `pkg:npm/${encodedName}@${version}`,
    licenses: licenseList(license),
    properties: [{ name: "emunshi:ecosystem", value: "npm" }],
  });
}

for (const pkg of cargoMetadata.packages ?? []) {
  if (pkg.name === "emunshi-desktop") continue;
  const version = pkg.version;
  const name = pkg.name;
  addComponent({
    type: "library",
    "bom-ref": `pkg:cargo/${encodeURIComponent(name)}@${version}`,
    name,
    version,
    purl: `pkg:cargo/${encodeURIComponent(name)}@${version}`,
    licenses: licenseList(pkg.license),
    properties: [{ name: "emunshi:ecosystem", value: "cargo" }],
  });
}

const sorted = [...components.values()].sort((a, b) => a["bom-ref"].localeCompare(b["bom-ref"]));
const rootRef = `pkg:cargo/emunshi-desktop@${packageJson.version}`;
const bom = {
  bomFormat: "CycloneDX",
  specVersion: "1.5",
  version: 1,
  metadata: {
    timestamp: new Date().toISOString(),
    tools: {
      components: [{
        type: "application",
        name: "emunshi-generate-sbom",
        version: "1.0.0",
      }],
    },
    component: {
      type: "application",
      "bom-ref": rootRef,
      name: "e-Munshi Desktop",
      version: packageJson.version,
      description: packageJson.description,
      licenses: [{ license: { name: "Proprietary — All Rights Reserved" } }],
      properties: [
        { name: "emunshi:repository", value: "https://github.com/admin-smkmil/emunshi" },
        { name: "emunshi:distributionChannels", value: "github-releases, microsoft-store" },
        { name: "emunshi:architecture", value: "x64" },
      ],
    },
  },
  components: sorted,
  dependencies: [{ ref: rootRef, dependsOn: sorted.map((component) => component["bom-ref"]) }],
};
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${JSON.stringify(bom, null, 2)}\n`, "utf8");
console.log(`SBOM generated: ${path.relative(root, outputPath)}`);
console.log(`Components: ${sorted.length} (${sorted.filter((component) => component.purl.startsWith("pkg:npm/")).length} npm, ${sorted.filter((component) => component.purl.startsWith("pkg:cargo/")).length} cargo)`);
console.log(`Application: e-Munshi Desktop ${packageJson.version}; CycloneDX ${bom.specVersion}`);
