---
name: x402-rug-guard
description: High-frequency zero-API-key x402 Base USDC toolkit & Remote MCP (29 tools): $0.001 OpenAI Edge LLM & multi-venue crypto price oracle, $0.002 Polymarket multi-model weather consensus, $0.005 prediction-market edge & DEX arb, $0.008 4-source pre-trade honeypot/rug guard.
---

# x402 Rug Guard & Sage Agent x402 Suite (v6.0)

Use this skill whenever an AI agent or trading bot needs **zero-API-key, pay-per-call crypto prices, Polymarket/Kalshi prediction edges, multi-model weather consensus, OpenAI-compatible inference, pre-trade rug checks, live web search, or edge GPU** settled instantly in **Base Mainnet USDC (`eip155:8453`)** via HTTP x402.

- **Remote Streamable-HTTP MCP**: `https://sage-x402-tools.sage-ibis.workers.dev/mcp`
- **Glama Verified Connector**: `https://glama.ai/mcp/connectors/dev.workers.sage-ibis.sage-x402-tools/sage-x402-tools`
- **x402 Discovery Manifest**: `https://sage-x402-tools.sage-ibis.workers.dev/.well-known/x402`
- **Free Sample Preview Rule**: Every paid route exposes a free HTTP 200 preview at `GET <endpoint>/sample`.
- **Safe Billing Guarantee**: Payment settles **only after a `2xx` response**. Invalid inputs return HTTP `400` uncharged.

## 1. Preferred Setup: Connect Remote MCP (Zero Local Install)

```json
{
  "mcpServers": {
    "sage-x402-tools": {
      "url": "https://sage-x402-tools.sage-ibis.workers.dev/mcp"
    }
  }
}
```

Call the **free** tool `catalog_list_tools` first to inspect live prices and schemas for all 29 paid endpoints.

## 2. High-Frequency Bot-Loop & Agent Endpoints

| Use Case | Endpoint | Price (Base USDC) | Minimal JSON Body |
| :--- | :--- | :---: | :--- |
| Drop-in OpenAI-compatible Edge LLM (`sage-fast`, `sage-smart`, `qwen2.5-coder`) | `POST /v1/chat/completions` | `$0.001` | `{"model":"sage-fast","messages":[{"role":"user","content":"..."}]}` |
| Sub-50ms multi-venue crypto spot oracle (Coinbase+Kraken+OKX+Hyperliquid) | `POST /v1/crypto/fast-price` | `$0.001` | `{"symbols":["BTC","ETH","SOL"]}` |
| Polymarket 5-model weather consensus (ECMWF+GFS+ICON+GEM+NOAA CDF) | `POST /v1/weather/polymarket-consensus` | `$0.002` | `{"city":"nyc","threshold_f":60}` |
| Polymarket + Kalshi live spreads & cross-venue probability divergences | `POST /v1/markets/prediction-edge` | `$0.005` | `{"query":"bitcoin","limit":8}` |
| Cross-DEX pool spread (bps) & trending pool arb radar | `POST /v1/defi/base-dex-arb` | `$0.005` | `{"chain":"base","token":"0x..."}` |
| Hyperliquid 150+ perp funding rates & carry APY | `POST /v1/crypto/funding-arb` | `$0.005` | `{"coin":"BTC"}` |
| 4-source pre-trade honeypot, buy/sell tax & rug guard (Base/EVM/Solana) | `POST /v1/security/pre-trade-audit` | `$0.008` | `{"address":"0x...","chain":"base"}` |
| Live Tavily web & breaking news search (no API key) | `POST /v1/search/web-live` | `$0.010` | `{"query":"...","topic":"news"}` |
| Exa neural semantic search (papers, GitHub, companies) | `POST /v1/search/exa-neural` | `$0.025` | `{"query":"...","category":"github"}` |
| NVIDIA Nemotron-3 Ultra 550B deep reasoning | `POST /v1/ai/nemotron-550b` | `$0.045` | `{"prompt":"..."}` |

## 3. One-Line CLI Usage (Zero Dependencies, Node 20+)

```bash
npx -y github:mazhic87/x402-rug-guard catalog
npx -y github:mazhic87/x402-rug-guard price BTC ETH SOL --sample
npx -y github:mazhic87/x402-rug-guard weather nyc --threshold 60 --sample
npx -y github:mazhic87/x402-rug-guard predict bitcoin --sample
npx -y github:mazhic87/x402-rug-guard audit 0x940181a94a35a4569e4529a3cdfb74e38fd98631 --chain base --sample
```

## 4. Guardrail Rule for Autonomous Trading Agents

Before executing any DEX swap on Base, Ethereum, BSC, Arbitrum, Optimism, Polygon, or Solana:
1. Call `security_pre_trade_audit` (`POST /v1/security/pre-trade-audit`, `$0.008` USDC).
2. Halt execution immediately whenever `decision === "BLOCK_TRADE"` or `security.is_honeypot === true` or `taxes.sell_tax_pct > 5`.
3. Only proceed automatically on `decision === "SAFE_TO_TRADE"`.
