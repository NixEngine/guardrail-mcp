#!/usr/bin/env node
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");
const { resolveGuardrailBinary } = require("../index.js");

function printHelp() {
  process.stdout.write(
    [
      "@zeropx/guardrail-mcp v1.0.0 — Native C++26 MCP 2025-11-25 Launcher",
      "",
      "Usage:",
      "  npx @zeropx/guardrail-mcp [--mcp] [--data-dir <dir>]         Start stdio MCP server",
      "  npx @zeropx/guardrail-mcp --self-test                        Run deterministic C++26 self-test",
      "  npx @zeropx/guardrail-mcp [--data-dir <dir>] --status        Verify license tier & quota",
      "  npx @zeropx/guardrail-mcp [--data-dir <dir>] --verify-ledger Verify SHA-256 + BLAKE3 WORM chain",
      "  npx @zeropx/guardrail-mcp [--data-dir <dir>] --export-jsonl <file>  Export verified WORM JSONL (PRO/ENT)",
      "  npx @zeropx/guardrail-mcp [--data-dir <dir>] --activate <ZPX1_KEY>  Verify & install PRO/ENTERPRISE key",
      ""
    ].join("\n")
  );
}

function resolveTargetDataDir(args) {
  const dirIdx = args.indexOf("--data-dir");
  if (dirIdx !== -1 && args[dirIdx + 1]) {
    return path.resolve(args[dirIdx + 1]);
  }
  if (process.env.ZEROPX_DATA_DIR) {
    return path.resolve(process.env.ZEROPX_DATA_DIR);
  }
  const baseDir = process.env.LOCALAPPDATA || path.join(os.homedir(), ".config");
  return path.join(baseDir, "ZeroPxGuardrailMCP");
}

function activateLicense(token, targetDir) {
  const trimmed = String(token || "").replace(/^\uFEFF+/, "").trim();
  if (!trimmed || !trimmed.startsWith("ZPX1.")) {
    process.stderr.write("Error: License token must start with 'ZPX1.'\n");
    process.exit(2);
  }

  const binPath = resolveGuardrailBinary();
  const verifyTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "zpx-lic-verify-"));
  let res;
  try {
    res = spawnSync(binPath, ["--data-dir", verifyTmpDir, "--status"], {
      encoding: "utf8",
      env: { ...process.env, ZEROPX_LICENSE_KEY: trimmed }
    });
  } finally {
    try {
      fs.rmSync(verifyTmpDir, { recursive: true, force: true });
    } catch (_e) {}
  }

  if (res.status !== 0) {
    if (res.stderr) process.stderr.write(res.stderr);
    process.exit(res.status || 1);
  }

  let statusObj = null;
  try {
    statusObj = JSON.parse((res.stdout || "").trim());
  } catch (_e) {
    process.stderr.write("Error: Unexpected non-JSON response from ZeroPxGuardrailMCP --status\n");
    process.exit(2);
  }

  if (
    !statusObj ||
    statusObj.signature_verified !== true ||
    (statusObj.tier !== "PRO" && statusObj.tier !== "ENTERPRISE")
  ) {
    process.stderr.write(
      `Error: Rejected invalid or expired ZPX1 license signature (tier=${statusObj && statusObj.tier}). Existing license.key was not modified.\n`
    );
    process.exit(2);
  }

  fs.mkdirSync(targetDir, { recursive: true });
  const keyFile = path.join(targetDir, "license.key");
  fs.writeFileSync(keyFile, trimmed + "\n", { encoding: "utf8" });

  // Re-run --status reading directly from persisted targetDir/license.key without env override
  const cleanEnv = { ...process.env };
  delete cleanEnv.ZEROPX_LICENSE_KEY;
  const persistedRes = spawnSync(binPath, ["--data-dir", targetDir, "--status"], {
    encoding: "utf8",
    env: cleanEnv
  });
  process.stdout.write(persistedRes.stdout || res.stdout || "");
  if (persistedRes.stderr) process.stderr.write(persistedRes.stderr);
  process.exit(persistedRes.status || 0);
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }

  const actIdx = args.indexOf("--activate");
  if (actIdx !== -1) {
    const targetDir = resolveTargetDataDir(args);
    activateLicense(args[actIdx + 1] || "", targetDir);
    return;
  }

  const binPath = resolveGuardrailBinary();
  const passArgs = args.length === 0 ? ["--mcp"] : args;

  const child = spawn(binPath, passArgs, {
    stdio: ["pipe", "pipe", "pipe"],
    env: process.env
  });

  process.stdin.pipe(child.stdin);
  child.stdout.pipe(process.stdout);
  child.stderr.pipe(process.stderr);

  child.on("error", (err) => {
    process.stderr.write(`Failed to launch ZeroPxGuardrailMCP binary (${binPath}): ${err.message}\n`);
    process.exit(1);
  });

  child.on("exit", (code) => {
    process.exit(code === null ? 1 : code);
  });
}

main();
