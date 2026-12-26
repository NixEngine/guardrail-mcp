# `@zeropx/guardrail-mcp` v1.0.0

**Deterministic C++26 Prompt Noise-Gate, Out-of-Model Session Budget Circuit Breaker & Dual-Hash (`SHA-256` + `BLAKE3`) WORM Receipt Ledger for MCP `2025-11-25` Hosts.**

## 1-Command MCP Configuration (Claude Desktop / Cursor / Windsurf / Antigravity)

```json
{
  "mcpServers": {
    "zeropx-guardrail": {
      "command": "npx",
      "args": ["-y", "@zeropx/guardrail-mcp", "--mcp"],
      "env": {
        "ZEROPX_LICENSE_KEY": ""
      }
    }
  }
}
```

## Commercial Tiers

- **FREE**: 500 local guardrail calls/day across 7 local tools (no account or key required).
- **PRO ($39/mo or $149 perpetual / R$ 749 PIX)**: 1,000,000 offline calls/day + 8th forensic WORM JSONL exporter (`zeropx_export_ledger` / `--export-jsonl`) + commercial Node/Python/C-ABI SDK embedding rights (`ZPX1` FIPS 186-4 `ECDSA-P256-SHA256` offline key with live hot-reload).
- **ENTERPRISE ($490/mo or $4,490/yr)**: 100,000,000 offline calls/day across up to 25 workstations + compliance audit support.
