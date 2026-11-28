---
name: x402-rug-guard
description: Pre-trade honeypot/rug-pull safety guard, cross-DEX arbitrage scanner, live Tavily/Exa web search, and 22 pay-per-call x402 Base USDC tools via Remote MCP or CLI — zero API keys or accounts required.
---

# x402 Rug Guard & Sage Agent x402 Suite

Use this skill whenever an AI agent or trading workflow needs **zero-API-key, pay-per-call on-chain security, DeFi intelligence, live web search, or frontier GPU inference** settled instantly in **Base Mainnet USDC (`eip155:8453`)** via HTTP x402.

- **Remote Streamable-HTTP MCP**: `https://sage-x402-tools.sage-ibis.workers.dev/mcp`
- **Glama Verified Connector**: `https://glama.ai/mcp/connectors/dev.workers.sage-ibis.sage-x402-tools/sage-x402-tools`
- **x402 Discovery Manifest**: `https://sage-x402-tools.sage-ibis.workers.dev/.well-known/x402`
- **Free Sample Preview Rule**: Every paid route exposes a free HTTP 200 preview at `GET <endpoint>/sample`.
- **Safe Billing Guarantee**: Payment settles **only after a `2xx` response**. Invalid inputs return HTTP `400` uncharged, and unpaid calls return a standard x402 v2 `PAYMENT-REQUIRED` quote without charging.

## 1. Preferred Setup: Connect Remote MCP (Zero Local Install)

Add to Claude Desktop, Cursor, Windsurf, Cline, or OpenClaw:

```json
{
  "mcpServers": {
    "sage-x402-tools": {
      "url": "https://sage-x402-tools.sage-ibis.workers.dev/mcp"
    }
  }
}
```

Start by calling the **free** tool `catalog_list_tools` to inspect live prices and schemas for all 22 paid tools.

## 2. High-Signal Workflows & Exact Endpoints

| Use Case | Endpoint | Price (Base USDC) | Minimal JSON Body |
| :--- | :--- | :---: | :--- |
| Pre-trade honeypot, buy/sell tax & rug guard (Base/EVM/Solana) | `POST /v1/security/pre-trade-audit` | `$0.015` | `{"address":"0x...","chain":"base"}` |
| Cross-DEX pool spread (bps) & trending pool arb radar | `POST /v1/defi/base-dex-arb` | `$0.010` | `{"chain":"base","token":"0x..."}` |
| Hyperliquid 150+ perp funding rates & carry APY | `POST /v1/crypto/funding-arb` | `$0.015` | `{"coin":"BTC"}` |
| Multi-chain 5-EVM wallet USDC/native/nonce profile | `POST /v1/crypto/wallet-profile` | `$0.020` | `{"address":"0x..."}` |
| Live Tavily web & breaking news search (no API key) | `POST /v1/search/web-live` | `$0.015` | `{"query":"...","topic":"news"}` |
| Exa neural semantic search (papers, GitHub, companies) | `POST /v1/search/exa-neural` | `$0.025` | `{"query":"...","category":"github"}` |
| NVIDIA Nemotron-3 Ultra 550B reasoning | `POST /v1/ai/nemotron-550b` | `$0.045` | `{"prompt":"..."}` |
| Multimodal Vision OCR / screenshot / chart extraction | `POST /v1/ai/vision-analyze` | `$0.040` | `{"image_url":"https://...","prompt":"..."}` |
| FLUX.1 Schnell Edge GPU image generation | `POST /v1/gpu/flux-image` | `$0.030` | `{"prompt":"..."}` |
| Whisper Large v3 Turbo Edge GPU audio transcription | `POST /v1/gpu/audio-transcribe` | `$0.030` | `{"audio_url":"https://..."}` |

## 3. One-Line CLI Usage (Zero Dependencies, Node 20+)

```bash
# List all 22 paid endpoints (free)
npx -y github:mazhic87/x402-rug-guard catalog

# Inspect free sample output first (HTTP 200, $0)
npx -y github:mazhic87/x402-rug-guard audit 0x940181a94a35a4569e4529a3cdfb74e38fd98631 --chain base --sample

# Request live x402 quote (exit code 42) or pass --payment <PAYMENT-SIGNATURE>
npx -y github:mazhic87/x402-rug-guard audit 0x940181a94a35a4569e4529a3cdfb74e38fd98631 --chain base --json
```

## 4. Guardrail Rule for Autonomous Trading Agents

Before executing any DEX swap on Base, Ethereum, BSC, Arbitrum, Optimism, Polygon, or Solana:
1. Call `security_pre_trade_audit` (`POST /v1/security/pre-trade-audit`).
2. Halt execution immediately whenever `decision === "BLOCK_TRADE"` or `security.is_honeypot === true` or `taxes.sell_tax_pct > 5`.
3. Only proceed automatically on `decision === "SAFE_TO_TRADE"` (or `CAUTION` if explicitly approved by the user's risk policy).
