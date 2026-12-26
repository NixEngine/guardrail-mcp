"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const readline = require("readline");
const { spawn, spawnSync } = require("child_process");

function resolveGuardrailBinary(explicitPath) {
  const candidates = [];
  if (explicitPath) candidates.push(explicitPath);
  if (process.env.ZEROPX_GUARDRAIL_BIN) candidates.push(process.env.ZEROPX_GUARDRAIL_BIN);

  candidates.push(path.join(__dirname, "vendor", "win32-x64", "ZeroPxGuardrailMCP.exe"));

  if (process.env.LOCALAPPDATA) {
    candidates.push(
      path.join(process.env.LOCALAPPDATA, "Programs", "ZeroPxGuardrailMCP", "bin", "ZeroPxGuardrailMCP.exe")
    );
  }
  if (process.env.PROGRAMFILES) {
    candidates.push(
      path.join(process.env.PROGRAMFILES, "ZeroPxGuardrailMCP", "bin", "ZeroPxGuardrailMCP.exe")
    );
  }
  if (process.platform === "win32") {
    candidates.push(
      path.resolve(__dirname, "..", "00_zeropx_guardrail_mcp_v1_0_1", "bin", "ZeroPxGuardrailMCP.exe"),
      path.join(os.homedir(), ".zeropx", "bin", "ZeroPxGuardrailMCP.exe")
    );
  }

  for (const cand of candidates) {
    if (cand && fs.existsSync(cand)) {
      return cand;
    }
  }
  throw new Error(
    "ZeroPxGuardrailMCP.exe not found. Install ZeroPx-Guardrail-MCP-1.0.1-x64-Setup.exe or set ZEROPX_GUARDRAIL_BIN."
  );
}

class ZeroPxGuardrailClient {
  constructor(options = {}) {
    this.binaryPath = resolveGuardrailBinary(options.binaryPath);
    this.dataDir = options.dataDir || path.join(os.tmpdir(), "zeropx-npm-sdk-ledger");
    this.licenseKey = options.licenseKey || process.env.ZEROPX_LICENSE_KEY || "";
    this.timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 15000;
  }

  selfTest() {
    const env = { ...process.env };
    if (this.licenseKey) env.ZEROPX_LICENSE_KEY = this.licenseKey;
    const res = spawnSync(this.binaryPath, ["--self-test"], { encoding: "utf8", env, timeout: this.timeoutMs });
    if (res.status !== 0) {
      throw new Error(`Self-test failed (${res.status}): ${res.stderr || res.stdout}`);
    }
    return JSON.parse(res.stdout.trim());
  }

  callToolOnce(toolName, toolArgs = {}) {
    return new Promise((resolve, reject) => {
      if (!toolName || typeof toolName !== "string") {
        reject(new Error("toolName must be a non-empty string"));
        return;
      }
      fs.mkdirSync(this.dataDir, { recursive: true });
      const env = { ...process.env };
      if (this.licenseKey) env.ZEROPX_LICENSE_KEY = this.licenseKey;

      const child = spawn(this.binaryPath, ["--data-dir", this.dataDir, "--mcp"], {
        stdio: ["pipe", "pipe", "pipe"],
        env
      });

      let stderrBuf = "";
      child.stderr.on("data", (chunk) => {
        if (stderrBuf.length < 4096) stderrBuf += chunk.toString("utf8");
      });

      const rl = readline.createInterface({ input: child.stdout });
      let settled = false;

      const timer = setTimeout(() => {
        finish(new Error(`ZeroPxGuardrailMCP callToolOnce('${toolName}') timed out after ${this.timeoutMs}ms`));
      }, this.timeoutMs);

      const finish = (err, val) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          rl.close();
          child.stdin.end();
          child.kill();
        } catch (_e) {}
        if (err) reject(err);
        else resolve(val);
      };

      rl.on("line", (line) => {
        if (!line.trim()) return;
        let msg;
        try {
          msg = JSON.parse(line);
        } catch (_e) {
          return;
        }
        if (msg.id === 1) {
          child.stdin.write(
            JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n"
          );
          child.stdin.write(
            JSON.stringify({
              jsonrpc: "2.0",
              id: 2,
              method: "tools/call",
              params: { name: toolName, arguments: toolArgs }
            }) + "\n"
          );
        } else if (msg.id === 2) {
          if (msg.error) {
            finish(new Error(msg.error.message || JSON.stringify(msg.error)));
          } else if (msg.result && msg.result.isError) {
            const content = (msg.result && msg.result.content) || [];
            const txt = content[0] && content[0].text ? content[0].text : JSON.stringify(msg.result);
            finish(new Error(`Tool '${toolName}' returned error: ${txt}`));
          } else {
            const content = (msg.result && msg.result.content) || [];
            const txt = content[0] && content[0].text ? content[0].text : JSON.stringify(msg.result);
            try {
              finish(null, JSON.parse(txt));
            } catch (_e) {
              finish(null, { raw: txt });
            }
          }
        }
      });

      child.on("error", (err) => finish(err));
      child.on("close", (code) => {
        if (!settled) {
          finish(
            new Error(
              `ZeroPxGuardrailMCP exited prematurely (code=${code}) before replying to '${toolName}'` +
              (stderrBuf ? `: ${stderrBuf.trim()}` : "")
            )
          );
        }
      });

      child.stdin.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: "2025-11-25",
            capabilities: {},
            clientInfo: { name: "@zeropx/guardrail-mcp-sdk", version: "1.0.0" }
          }
        }) + "\n"
      );
    });
  }
}

module.exports = {
  resolveGuardrailBinary,
  ZeroPxGuardrailClient
};
