"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { resolveGuardrailBinary } = require("../index.js");

const REPO_ROOT = path.resolve(__dirname, "..");

test("cli --help works in clean host without installed native binary", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zpx-gmcp-test-"));
  try {
    const env = { ...process.env, LOCALAPPDATA: tmp, PROGRAMFILES: tmp, USERPROFILE: tmp };
    delete env.ZEROPX_GUARDRAIL_BIN;
    const res = spawnSync(process.execPath, [path.join(REPO_ROOT, "bin", "cli.js"), "--help"], {
      encoding: "utf8",
      env,
    });
    assert.equal(res.status, 0);
    assert.match(res.stdout, /@zeropx\/guardrail-mcp/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("cli --activate rejects malformed non-ZPX1 token fail-closed (exit 2)", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zpx-gmcp-act-"));
  try {
    const res = spawnSync(
      process.execPath,
      [path.join(REPO_ROOT, "bin", "cli.js"), "--data-dir", tmp, "--activate", "NOT_A_VALID_KEY"],
      { encoding: "utf8" }
    );
    assert.equal(res.status, 2);
    assert.match(res.stderr, /ZPX1\./);
    assert.equal(fs.existsSync(path.join(tmp, "license.key")), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("resolveGuardrailBinary honors explicit path and MCP manifests match namespace", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zpx-gmcp-bin-"));
  try {
    const fakeBin = path.join(tmp, "ZeroPxGuardrailMCP.exe");
    fs.writeFileSync(fakeBin, "stub");
    assert.equal(resolveGuardrailBinary(fakeBin), fakeBin);
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"));
    const srv = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "server.json"), "utf8"));
    const reg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "mcp-registry.json"), "utf8"));
    assert.equal(pkg.mcpName, srv.name);
    assert.equal(reg.name, srv.name);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
