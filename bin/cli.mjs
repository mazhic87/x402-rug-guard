#!/usr/bin/env node
import { createSageClient, DEFAULT_BASE_URL, DEFAULT_MCP_URL } from "../src/client.mjs";

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith("--")) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else if (arg === "-h") {
      flags.help = true;
    } else if (arg === "-v") {
      flags.version = true;
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function printHelp() {
  console.log(`x402-rug-guard v2.0.0 — High-Frequency x402 Base USDC CLI (29 Tools, Zero API Keys)

Usage:
  x402-rug-guard price [BTC ETH SOL ...] [--sample] [--json]                     ($0.001)
  x402-rug-guard weather [city] [--threshold 60] [--date YYYY-MM-DD] [--sample]  ($0.002)
  x402-rug-guard predict [query] [--limit 10] [--sample] [--json]                ($0.005)
  x402-rug-guard chat "<prompt>" [--model sage-fast|sage-smart] [--sample]       ($0.001)
  x402-rug-guard audit <tokenAddress> [--chain base|solana|ethereum|bsc] [--sample] ($0.008)
  x402-rug-guard arb [--chain base|solana|ethereum|arbitrum|bsc] [--token ...]   ($0.005)
  x402-rug-guard search "<query>" [--mode live|deep|exa] [--sample] [--json]     ($0.010+)
  x402-rug-guard funding [coin] [--sample] [--json]                              ($0.005)
  x402-rug-guard call <endpoint> [--body '{"key":"val"}'] [--sample] [--json]
  x402-rug-guard catalog [--json]
  x402-rug-guard mcp-config [--client generic|claude|cursor|openclaw]

Options:
  --sample             Fetch the free static preview (<endpoint>/sample, HTTP 200, $0)
  --payment <header>   Attach pre-signed x402 PAYMENT-SIGNATURE header (or env X402_PAYMENT_HEADER)
  --base-url <url>     Override API base URL (default: ${DEFAULT_BASE_URL})
  --json               Output machine-readable JSON only

Exit Codes:
  0   Success / SAFE_TO_TRADE / --sample
  1   Usage or network error
  2   Audit verdict is CAUTION
  3   Audit verdict is BLOCK_TRADE (honeypot / rug risk)
  42  HTTP 402 Payment Required (x402 Base USDC quote printed)

Remote MCP (Streamable HTTP):
  ${DEFAULT_MCP_URL}
`);
}

function printPaymentQuote(res, asJson) {
  const q = res.quote;
  if (asJson) {
    console.log(JSON.stringify({
      status: 402,
      payment_required: true,
      endpoint: res.endpoint,
      price_usdc: q.priceUsdc,
      amount_atomic: q.amountAtomic,
      network: q.network,
      asset: q.asset,
      pay_to: q.payTo,
      service_name: q.serviceName,
      sample_url: `${DEFAULT_BASE_URL}${res.endpoint}/sample`,
      bazaar_input: q.bazaarInput,
    }, null, 2));
    return;
  }
  console.log(`[402 PAYMENT REQUIRED] ${q.serviceName || res.endpoint}`);
  console.log(`  Price    : $${q.priceUsdc} USDC (${q.amountAtomic} atomic) on ${q.network}`);
  console.log(`  PayTo    : ${q.payTo}`);
  console.log(`  Preview  : re-run with --sample for free schema output`);
  console.log(`  Auto-Pay : wrap with x402-fetch / @coinbase/agentkit or pass --payment <PAYMENT-SIGNATURE>`);
}

function printAuditHuman(payload, isSample) {
  const d = payload?.data || payload;
  const tag = isSample ? " [FREE SAMPLE]" : "";
  console.log(`PRE-TRADE AUDIT${tag}: ${d.symbol || d.address} (${d.chain})`);
  console.log(`  Decision   : ${d.decision} (risk_score: ${d.risk_score_0_100}/100)`);
  if (d.taxes) {
    console.log(`  Taxes      : buy ${d.taxes.buy_tax_pct ?? "?"}% | sell ${d.taxes.sell_tax_pct ?? "?"}%`);
  }
  if (d.security) {
    console.log(`  Security   : honeypot=${d.security.is_honeypot} | swap_sim=${d.security.swap_simulation_passed} | open_source=${d.security.is_open_source}`);
  }
  if (Array.isArray(d.hard_blocks) && d.hard_blocks.length > 0) {
    console.log(`  HardBlocks : ${d.hard_blocks.join(", ")}`);
  }
  if (Array.isArray(d.warnings) && d.warnings.length > 0) {
    console.log(`  Warnings   : ${d.warnings.join(", ")}`);
  }
}

function printCatalogHuman(cat) {
  const data = cat?.data || {};
  const tools = data.tools || data.endpoints || [];
  console.log(`Sage Agent x402 & Remote MCP Suite (${tools.length} paid tools on Base USDC)`);
  console.log(`MCP URL: ${DEFAULT_MCP_URL}\n`);
  for (const t of tools) {
    const rawPath = String(t.endpoint || t.path || t.resource || "");
    const path = rawPath.replace(/^https?:\/\/[^/]+/, "");
    const price = t.price_usdc ?? t.priceUsd ?? t.price ?? "?";
    const name = t.mcp_tool || t.tool || t.name || "";
    console.log(`  $${String(price).padEnd(6)}  ${path.padEnd(32)}  ${name}`);
  }
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  if (flags.version) {
    console.log("2.0.0");
    return;
  }
  const cmd = positional[0];
  if (!cmd || flags.help || cmd === "help") {
    printHelp();
    return;
  }

  const asJson = Boolean(flags.json);
  const sample = Boolean(flags.sample);
  const client = createSageClient({
    baseUrl: flags["base-url"] || DEFAULT_BASE_URL,
    paymentHeader: typeof flags.payment === "string" ? flags.payment : undefined,
  });

  if (cmd === "mcp-config") {
    const clientType = String(flags.client || "generic").toLowerCase();
    const cfg = clientType === "openclaw"
      ? {
          mcpServers: {
            "sage-x402-tools": {
              transport: "streamable-http",
              url: client.mcpUrl,
            },
          },
        }
      : {
          mcpServers: {
            "sage-x402-tools": {
              url: client.mcpUrl,
            },
          },
        };
    console.log(JSON.stringify(cfg, null, 2));
    return;
  }

  if (cmd === "catalog") {
    const cat = await client.catalog();
    if (asJson) {
      console.log(JSON.stringify(cat, null, 2));
    } else {
      printCatalogHuman(cat);
    }
    return;
  }

  if (cmd === "price") {
    const symbols = positional.slice(1).length > 0 ? positional.slice(1) : ["BTC", "ETH", "SOL"];
    const res = await client.fastPrice({ symbols }, { sample });
    if (res.paymentRequired) {
      printPaymentQuote(res, asJson);
      process.exit(42);
    }
    if (!res.ok) {
      console.error(JSON.stringify(res, null, 2));
      process.exit(1);
    }
    console.log(JSON.stringify(res.data, null, 2));
    return;
  }

  if (cmd === "weather") {
    const city = positional[1] || (typeof flags.city === "string" ? flags.city : "nyc");
    const params = { city };
    if (flags.threshold !== undefined && flags.threshold !== true) params.threshold_f = Number(flags.threshold);
    if (typeof flags.date === "string") params.date = flags.date;
    const res = await client.weatherConsensus(params, { sample });
    if (res.paymentRequired) {
      printPaymentQuote(res, asJson);
      process.exit(42);
    }
    if (!res.ok) {
      console.error(JSON.stringify(res, null, 2));
      process.exit(1);
    }
    console.log(JSON.stringify(res.data, null, 2));
    return;
  }

  if (cmd === "predict") {
    const query = positional.slice(1).join(" ").trim() || (typeof flags.query === "string" ? flags.query : undefined);
    const params = {};
    if (query) params.query = query;
    if (flags.limit !== undefined && flags.limit !== true) params.limit = Number(flags.limit);
    const res = await client.predictionEdge(params, { sample });
    if (res.paymentRequired) {
      printPaymentQuote(res, asJson);
      process.exit(42);
    }
    if (!res.ok) {
      console.error(JSON.stringify(res, null, 2));
      process.exit(1);
    }
    console.log(JSON.stringify(res.data, null, 2));
    return;
  }

  if (cmd === "chat") {
    const prompt = positional.slice(1).join(" ").trim() || (sample ? "Say hello in one sentence." : "");
    if (!prompt) {
      console.error('Error: provide a prompt, e.g. x402-rug-guard chat "Summarize Base L2"');
      process.exit(1);
    }
    const model = typeof flags.model === "string" ? flags.model : "sage-fast";
    const max_tokens = flags["max-tokens"] ? Number(flags["max-tokens"]) : 256;
    const res = await client.chatCompletions({ model, messages: [{ role: "user", content: prompt }], max_tokens }, { sample });
    if (res.paymentRequired) {
      printPaymentQuote(res, asJson);
      process.exit(42);
    }
    if (!res.ok) {
      console.error(JSON.stringify(res, null, 2));
      process.exit(1);
    }
    console.log(JSON.stringify(res.data, null, 2));
    return;
  }

  if (cmd === "audit") {
    const address = positional[1] || flags.address || (sample ? "0x940181a94a35a4569e4529a3cdfb74e38fd98631" : "");
    if (!address) {
      console.error("Error: provide a token address (EVM 0x... or Solana mint), or pass --sample.");
      process.exit(1);
    }
    const chain = typeof flags.chain === "string" ? flags.chain : "base";
    const res = await client.preTradeAudit({ address, chain }, { sample });
    if (res.paymentRequired) {
      printPaymentQuote(res, asJson);
      process.exit(42);
    }
    if (!res.ok) {
      console.error(JSON.stringify(res, null, 2));
      process.exit(1);
    }
    if (asJson) {
      console.log(JSON.stringify(res.data, null, 2));
    } else {
      printAuditHuman(res.data, sample);
    }
    const decision = res.data?.data?.decision || res.data?.decision;
    if (!sample) {
      if (decision === "BLOCK_TRADE") process.exit(3);
      if (decision === "CAUTION") process.exit(2);
    }
    return;
  }

  if (cmd === "arb") {
    const params = {
      chain: typeof flags.chain === "string" ? flags.chain : "base",
      token: typeof flags.token === "string" ? flags.token : undefined,
      min_liquidity_usd: flags["min-liq"] ? Number(flags["min-liq"]) : undefined,
    };
    const res = await client.dexArb(params, { sample });
    if (res.paymentRequired) {
      printPaymentQuote(res, asJson);
      process.exit(42);
    }
    if (!res.ok) {
      console.error(JSON.stringify(res, null, 2));
      process.exit(1);
    }
    console.log(JSON.stringify(res.data, null, 2));
    return;
  }

  if (cmd === "search") {
    const query = positional.slice(1).join(" ").trim() || (sample ? "x402 Base USDC" : "");
    if (!query) {
      console.error('Error: provide a search query, e.g. x402-rug-guard search "Base DeFi TVL"');
      process.exit(1);
    }
    const mode = typeof flags.mode === "string" ? flags.mode : "live";
    const res = await client.search({ query, mode }, { sample });
    if (res.paymentRequired) {
      printPaymentQuote(res, asJson);
      process.exit(42);
    }
    if (!res.ok) {
      console.error(JSON.stringify(res, null, 2));
      process.exit(1);
    }
    console.log(JSON.stringify(res.data, null, 2));
    return;
  }

  if (cmd === "funding") {
    const coin = positional[1] || (typeof flags.coin === "string" ? flags.coin : undefined);
    const res = await client.fundingArb({ coin }, { sample });
    if (res.paymentRequired) {
      printPaymentQuote(res, asJson);
      process.exit(42);
    }
    if (!res.ok) {
      console.error(JSON.stringify(res, null, 2));
      process.exit(1);
    }
    console.log(JSON.stringify(res.data, null, 2));
    return;
  }

  if (cmd === "call") {
    const endpoint = positional[1];
    if (!endpoint) {
      console.error("Error: provide an endpoint path, e.g. /v1/crypto/token-intel");
      process.exit(1);
    }
    let body = {};
    if (typeof flags.body === "string") {
      try {
        body = JSON.parse(flags.body);
      } catch (e) {
        console.error(`Error: invalid --body JSON: ${e.message}`);
        process.exit(1);
      }
    }
    const res = await client.call(endpoint, body, { sample });
    if (res.paymentRequired) {
      printPaymentQuote(res, asJson);
      process.exit(42);
    }
    if (!res.ok) {
      console.error(JSON.stringify(res, null, 2));
      process.exit(1);
    }
    console.log(JSON.stringify(res.data, null, 2));
    return;
  }

  console.error(`Unknown command: ${cmd}. Run --help for usage.`);
  process.exit(1);
}

main().catch((err) => {
  console.error(`x402-rug-guard error: ${err.message}`);
  process.exit(1);
});
