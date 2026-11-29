# x402 Rug Guard & High-Frequency Bot Suite (`x402-rug-guard`)

[![npm version](https://img.shields.io/npm/v/x402-rug-guard)](https://www.npmjs.com/package/x402-rug-guard)
[![Protocol: x402 Base USDC](https://img.shields.io/badge/x402-Base_USDC-0052FF)](https://sage-x402-tools.sage-ibis.workers.dev/.well-known/x402)
[![Glama MCP Verified](https://glama.ai/mcp/connectors/dev.workers.sage-ibis.sage-x402-tools/sage-x402-tools/badge.svg)](https://glama.ai/mcp/connectors/dev.workers.sage-ibis.sage-x402-tools/sage-x402-tools)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-10B981)](./package.json)
[![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-339933)](./package.json)

**Zero-API-key, zero-dependency CLI, SDK, Bot Starters, and AI Agent Skill** for **29 pay-per-call Base Mainnet USDC (`eip155:8453`) x402 APIs** powered by [Sage Agent x402 & Remote MCP Suite v6.0](https://github.com/mazhic87/sage-x402-mcp-tools):

- **`$0.001` Drop-In OpenAI Edge LLM** (`POST /v1/chat/completions` — Llama 3.1 8B / Llama 3.3 70B / Qwen 2.5 Coder on Cloudflare Workers AI)
- **`$0.001` Sub-50ms Multi-Venue Crypto Price Oracle** (`POST /v1/crypto/fast-price` — Coinbase + Kraken + OKX + Hyperliquid median & spread bps)
- **`$0.002` Polymarket Multi-Model Weather Consensus** (`POST /v1/weather/polymarket-consensus` — ECMWF + GFS + ICON + GEM + NOAA NWS normal-CDF bracket probabilities)
- **`$0.005` Polymarket + Kalshi Prediction Edge Scanner** (`POST /v1/markets/prediction-edge` — live orderbook spreads, MM opportunities & cross-venue divergences)
- **`$0.008` 4-Source Pre-Trade Honeypot & Rug Guard** (`POST /v1/security/pre-trade-audit` — GoPlus + Honeypot.is + RugCheck + DexScreener)
- **`$0.005` Cross-DEX Arbitrage & Hyperliquid Funding Radars** + Live Tavily/Exa Search + GPU Inference
- **Zero accounts, zero API keys, pay-after-success** — settlement only completes on `2xx`; every endpoint offers a free `--sample` (`HTTP 200`, `$0`).

---

## Try in 5 Seconds (No Install, No API Key)

```bash
# 1. List all 29 live x402 endpoints & Base USDC prices (100% free via Remote MCP)
npx -y x402-rug-guard catalog

# 2. Preview multi-venue crypto fast-price oracle ($0.001 live / free --sample)
npx -y x402-rug-guard price BTC ETH SOL --sample

# 3. Preview Polymarket multi-model weather consensus ($0.002 live / free --sample)
npx -y x402-rug-guard weather nyc --threshold 60 --sample

# 4. Preview Polymarket + Kalshi prediction-market edge scanner ($0.005 live / free --sample)
npx -y x402-rug-guard predict bitcoin --sample

# 5. Preview pre-trade honeypot/tax/rug-check guard ($0.008 live / free --sample)
npx -y x402-rug-guard audit 0x940181a94a35a4569e4529a3cdfb74e38fd98631 --chain base --sample

# 6. Inspect live x402 v2 Base USDC quote (exits 42 with decoded PAYMENT-REQUIRED terms)
npx -y x402-rug-guard price BTC ETH SOL --json
```

---

## Ready-to-Run Autonomous Bot Starters (`examples/`)

### 1. Polymarket Weather & Prediction-Market Edge Bot (`$0.002` + `$0.005` / cycle)

```bash
# Free dry-run (--sample)
node examples/polymarket-weather-edge-bot.mjs --sample

# Live continuous polling loop (requires x402-fetch + viem + Base USDC wallet)
BOT_PRIVATE_KEY=0x... node examples/polymarket-weather-edge-bot.mjs --cities nyc,chicago,london --interval 300
```

### 2. Drop-In `$0.001` OpenAI-Compatible x402 LLM (`POST /v1/chat/completions`)

```bash
node examples/openai-dropin-x402.mjs --sample
BOT_PRIVATE_KEY=0x... node examples/openai-dropin-x402.mjs "Explain EIP-3009 in 2 lines"
```

### 3. Pre-Trade DeFi Rug Guard (`$0.008` / check)

```js
import { wrapFetchWithPayment } from "x402-fetch";
import { privateKeyToAccount } from "viem/accounts";
import { createSageClient, assertSafeToTrade } from "x402-rug-guard";

const account = privateKeyToAccount(process.env.BOT_PRIVATE_KEY);
const sage = createSageClient({ fetch: wrapFetchWithPayment(globalThis.fetch, account) });

const res = await sage.preTradeAudit({
  address: "0x940181a94a35a4569e4529a3cdfb74e38fd98631",
  chain: "base",
});
const verdict = assertSafeToTrade(res.data, { maxBuyTaxPct: 5, maxSellTaxPct: 5 });
console.log("Safe to swap:", verdict.symbol, verdict.decision, verdict.risk_score_0_100);
```

Also see [`examples/trading-bot-guard.mjs`](./examples/trading-bot-guard.mjs) and [`examples/python_guard.py`](./examples/python_guard.py).

---

## Connect as a Remote MCP Server or Agent Skill

### Streamable-HTTP MCP (Claude Desktop, Cursor, Windsurf, Cline, OpenClaw)

```json
{
  "mcpServers": {
    "sage-x402-tools": {
      "url": "https://sage-x402-tools.sage-ibis.workers.dev/mcp"
    }
  }
}
```

### AI Agent Skill (`SKILL.md`)

```bash
npx skills add mazhic87/x402-rug-guard
```

---

## CLI Reference (v2.0.0)

| Command | Endpoint | Price (USDC) | Purpose |
| :--- | :--- | :---: | :--- |
| `price [BTC ETH SOL ...]` | `POST /v1/crypto/fast-price` | `$0.001` | Sub-50ms multi-venue spot price oracle & spread bps |
| `chat "<prompt>" [--model ...]` | `POST /v1/chat/completions` | `$0.001` | Drop-in OpenAI-compatible Cloudflare Edge AI inference |
| `weather [city] [--threshold 60]` | `POST /v1/weather/polymarket-consensus` | `$0.002` | ECMWF+GFS+ICON+GEM+NOAA Polymarket temp probabilities |
| `predict [query] [--limit 10]` | `POST /v1/markets/prediction-edge` | `$0.005` | Polymarket + Kalshi spreads & cross-venue divergence |
| `arb [--chain base] [--token ...]` | `POST /v1/defi/base-dex-arb` | `$0.005` | Cross-DEX spread (bps) & trending pool arbitrage radar |
| `funding [coin]` | `POST /v1/crypto/funding-arb` | `$0.005` | Hyperliquid 150+ perp funding rates & carry APY |
| `audit <address> [--chain base]` | `POST /v1/security/pre-trade-audit` | `$0.008` | 4-source honeypot, tax & rug-pull guard |
| `search "<query>" [--mode live\|deep\|exa]` | `POST /v1/search/*` | `$0.010`–`$0.040` | Live Tavily web/news search & Exa neural semantic search |
| `call <path> [--body '{...}']` | Any of 29 `/v1/*` endpoints | `$0.001`–`$0.050` | Access all 29 x402 APIs (Nemotron 550B, Vision, FLUX, etc.) |
| `catalog` | `POST /mcp` (`catalog_list_tools`) | **Free** | List all 29 live endpoints, schemas & Base USDC prices |
| `mcp-config` | Local | **Free** | Emit Remote MCP JSON config |

### Deterministic Exit Codes

- `0`: Success / `SAFE_TO_TRADE` / `--sample`
- `2`: Audit verdict is `CAUTION`
- `3`: Audit verdict is `BLOCK_TRADE`
- `42`: HTTP `402 Payment Required` (prints structured Base USDC x402 quote)

---

## Run Live Self-Test

```bash
npm test
```

## Related

- **Live Edge Service (29 x402 APIs)**: [`https://sage-x402-tools.sage-ibis.workers.dev`](https://sage-x402-tools.sage-ibis.workers.dev)
- **Backend Repo**: [`mazhic87/sage-x402-mcp-tools`](https://github.com/mazhic87/sage-x402-mcp-tools)
- **Glama Verified Listing**: [`glama.ai/mcp/connectors/.../sage-x402-tools`](https://glama.ai/mcp/connectors/dev.workers.sage-ibis.sage-x402-tools/sage-x402-tools)
- **Creator Studio / 爱发电主页（LUMEN创意工坊）**: [https://ifdian.net/a/lumenstudio](https://ifdian.net/a/lumenstudio) ([afdian.com/a/lumenstudio](https://afdian.com/a/lumenstudio))

## License

MIT — see [LICENSE](./LICENSE).
