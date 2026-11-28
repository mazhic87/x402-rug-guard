# x402 Rug Guard (`x402-rug-guard`)

[![Protocol: x402 Base USDC](https://img.shields.io/badge/x402-Base_USDC-0052FF)](https://sage-x402-tools.sage-ibis.workers.dev/.well-known/x402)
[![Glama MCP Verified](https://glama.ai/mcp/connectors/dev.workers.sage-ibis.sage-x402-tools/sage-x402-tools/badge.svg)](https://glama.ai/mcp/connectors/dev.workers.sage-ibis.sage-x402-tools/sage-x402-tools)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-10B981)](./package.json)
[![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-339933)](./package.json)

**Zero-API-key, zero-dependency CLI, SDK, and AI Agent Skill** for pre-trade honeypot/rug-pull checks, cross-DEX arbitrage scanning, live Tavily/Exa web search, and 22 pay-per-call **Base Mainnet USDC (`eip155:8453`)** x402 APIs powered by [Sage Agent x402 & Remote MCP Suite](https://github.com/mazhic87/sage-x402-mcp-tools).

- **No accounts, no API keys, no subscriptions** — pay pennies per call over HTTP x402 (`$0.002`–`$0.050` Base USDC)
- **Pay-after-success** — settlement completes only on `2xx` responses; invalid inputs return `400` uncharged
- **Free static previews** — test every schema locally with `--sample` (`HTTP 200`, `$0`)
- **Works everywhere** — `npx` CLI, Node.js trading bots (`x402-fetch` / AgentKit), Python 3 bots, Claude Desktop, Cursor, Windsurf, Cline & OpenClaw (`SKILL.md` + Streamable-HTTP MCP)

---

## Try in 5 Seconds (No Install, No API Key)

```bash
# 1. List all 22 live x402 endpoints & Base USDC prices (100% free via Remote MCP)
npx -y github:mazhic87/x402-rug-guard catalog

# 2. Preview pre-trade honeypot/tax/rug-check output (free HTTP 200 sample)
npx -y github:mazhic87/x402-rug-guard audit 0x940181a94a35a4569e4529a3cdfb74e38fd98631 --chain base --sample

# 3. Inspect live x402 v2 Base USDC quote (exits 42 with decoded PAYMENT-REQUIRED terms)
npx -y github:mazhic87/x402-rug-guard audit 0x940181a94a35a4569e4529a3cdfb74e38fd98631 --chain base

# 4. Preview cross-DEX arbitrage radar on Base / Solana
npx -y github:mazhic87/x402-rug-guard arb --chain base --sample

# 5. Print ready-to-paste Remote MCP config for Claude / Cursor / OpenClaw
npx -y github:mazhic87/x402-rug-guard mcp-config
```

---

## Drop-In Pre-Trade Guard for DeFi Trading Bots (Node.js)

Halt honeypots, hidden >5% buy/sell taxes, and low-liquidity rugs **before** broadcasting a Base, Ethereum, BSC, Arbitrum, Optimism, Polygon, or Solana swap — for **`$0.015` USDC** per check:

```js
import { wrapFetchWithPayment } from "x402-fetch";
import { privateKeyToAccount } from "viem/accounts";
import { createSageClient, assertSafeToTrade } from "x402-rug-guard";

const account = privateKeyToAccount(process.env.BOT_PRIVATE_KEY);
const sage = createSageClient({ fetch: wrapFetchWithPayment(globalThis.fetch, account) });

// 4-source atomic audit: GoPlus + Honeypot.is swap simulation + RugCheck + DexScreener
const res = await sage.preTradeAudit({
  address: "0x940181a94a35a4569e4529a3cdfb74e38fd98631",
  chain: "base",
});

// Throws RUG_GUARD_BLOCKED or RUG_GUARD_CAUTION if unsafe
const verdict = assertSafeToTrade(res.data, { maxBuyTaxPct: 5, maxSellTaxPct: 5 });
console.log("Safe to swap:", verdict.symbol, verdict.decision, verdict.risk_score_0_100);
```

See full runnable scripts in [`examples/trading-bot-guard.mjs`](./examples/trading-bot-guard.mjs) and [`examples/python_guard.py`](./examples/python_guard.py).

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

This repository ships a standard [`SKILL.md`](./SKILL.md) compatible with OpenClaw, Claude Code, Codex, and Antigravity agent skill loaders:

```bash
npx skills add mazhic87/x402-rug-guard
```

---

## CLI Reference

| Command | Endpoint | Price (USDC) | Purpose |
| :--- | :--- | :---: | :--- |
| `audit <address> [--chain base]` | `POST /v1/security/pre-trade-audit` | `$0.015` | 4-source honeypot, tax & rug-pull guard (`SAFE_TO_TRADE` / `CAUTION` / `BLOCK_TRADE`) |
| `arb [--chain base] [--token ...]` | `POST /v1/defi/base-dex-arb` | `$0.010` | Cross-DEX spread (bps) & trending pool arbitrage radar |
| `search "<query>" [--mode live\|deep\|exa]` | `POST /v1/search/*` | `$0.015`–`$0.040` | Live Tavily web/news search & Exa neural semantic search |
| `funding [coin]` | `POST /v1/crypto/funding-arb` | `$0.015` | Hyperliquid 150+ perp funding rates & carry APY |
| `call <path> [--body '{...}']` | Any of 22 `/v1/*` endpoints | `$0.002`–`$0.050` | Call Nemotron 550B, Vision OCR, FLUX.1, Whisper, KYB & more |
| `catalog` | `POST /mcp` (`catalog_list_tools`) | **Free** | List all 22 live endpoints, schemas & Base USDC prices |
| `mcp-config` | Local | **Free** | Emit Remote MCP JSON config |

### Deterministic Exit Codes (CI & Shell Pipelines)

- `0`: Success / `SAFE_TO_TRADE` / `--sample`
- `2`: Verdict is `CAUTION`
- `3`: Verdict is `BLOCK_TRADE` (honeypot / rug risk detected)
- `42`: HTTP `402 Payment Required` (prints structured Base USDC x402 quote)

---

## Run Live Self-Test

```bash
npm test
```

## Related

- **Backend & Full 22-Tool Server Repo**: [`mazhic87/sage-x402-mcp-tools`](https://github.com/mazhic87/sage-x402-mcp-tools)
- **Live Edge Service**: [`https://sage-x402-tools.sage-ibis.workers.dev`](https://sage-x402-tools.sage-ibis.workers.dev)
- **Glama Verified Listing**: [`glama.ai/mcp/connectors/.../sage-x402-tools`](https://glama.ai/mcp/connectors/dev.workers.sage-ibis.sage-x402-tools/sage-x402-tools)
- **Creator Studio / 爱发电主页（LUMEN创意工坊）**: [https://ifdian.net/a/lumenstudio](https://ifdian.net/a/lumenstudio) ([afdian.com/a/lumenstudio](https://afdian.com/a/lumenstudio))

## License

MIT — see [LICENSE](./LICENSE).
