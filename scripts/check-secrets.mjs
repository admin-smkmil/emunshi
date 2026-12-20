#!/usr/bin/env node
/**
 * A conservative pre-commit / CI secret scan over source-controlled and
 * non-ignored files. Findings identify only a path, line, and credential class;
 * the matched value is never printed.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);

let files;
try {
  files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    encoding: "utf8",
  })
    .split("\0")
    .filter(Boolean);
} catch {
  console.error("Secret scan requires a Git working tree.");
  process.exit(2);
}

const forbiddenNames = [
  /^\.env$/i,
  /^\.env\.(?!example$).+/i,
  /\.pem$/i,
  /\.pfx$/i,
  /\.p12$/i,
  /\.key$/i,
  /(^|\/)id_(rsa|ed25519|ecdsa)$/i,
  /^credentials\.json$/i,
  /^service-account.*\.json$/i,
  /^tauri-signing.*$/i,
];
const binaryExtensions = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".ico",
  ".icns",
  ".woff",
  ".woff2",
  ".ttf",
  ".exe",
  ".dll",
  ".msi",
  ".zip",
  ".lock",
]);
const patterns = [
  ["private key block", /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/],
  ["GitHub token", /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["Slack token", /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["Stripe live secret", /\bsk_live_[0-9A-Za-z]{20,}\b/],
  ["database URL with password", /\b(?:mysql|postgres(?:ql)?|mongodb(?:\+srv)?):\/\/[^\s:/]+:[^\s@]{4,}@/i],
  [
    "embedded signing key material",
    /\bTAURI_SIGNING_PRIVATE_KEY\s*=\s*["']?[A-Za-z0-9+/]{80,}={0,2}/,
  ],
];

const findings = [];
let scanned = 0;

for (const relative of files) {
  const normalized = relative.replaceAll("\\", "/");
  const base = path.posix.basename(normalized);
  if (forbiddenNames.some((pattern) => pattern.test(base))) {
    findings.push(`${normalized}: forbidden secret-bearing filename`);
    continue;
  }
  const extension = path.extname(normalized).toLowerCase();
  if (binaryExtensions.has(extension) || normalized === "package-lock.json") {
    continue;
  }
  const absolute = path.join(root, relative);
  let buffer;
  try {
    const stat = fs.statSync(absolute);
    if (!stat.isFile() || stat.size > 4 * 1024 * 1024) {
      continue;
    }
    buffer = fs.readFileSync(absolute);
  } catch {
    continue;
  }
  if (buffer.includes(0)) {
    continue;
  }
  const lines = buffer.toString("utf8").split(/\r?\n/);
  scanned += 1;
  lines.forEach((line, index) => {
    for (const [label, pattern] of patterns) {
      const match = line.match(pattern);
      if (!match) {
        continue;
      }
      const value = match[0];
      if (
        /your[_-]|replace|example|dummy|fixture|placeholder|redacted|secret_here|<[^>]+>/i.test(
          value,
        )
      ) {
        continue;
      }
      findings.push(`${normalized}:${index + 1}: potential ${label}`);
    }
  });
}

if (findings.length > 0) {
  console.error("Potential secrets detected (values intentionally not displayed):");
  for (const finding of findings) {
    console.error(`  - ${finding}`);
  }
  process.exit(1);
}

console.log(`Secret scan passed across ${scanned} text files.`);
