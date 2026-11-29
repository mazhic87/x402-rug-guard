#!/usr/bin/env node
/**
 * Zero-API-Key Polymarket Weather & Prediction-Market Edge Bot Starter
 *
 * Polls Sage x402 multi-model weather consensus (ECMWF + GFS + ICON + GEM + NOAA, $0.002/call)
 * and live Polymarket + Kalshi orderbook spreads ($0.005/call) over HTTP x402 (Base USDC).
 *
 * Quick dry-run (free HTTP 200 sample mode, no wallet needed):
 *   node examples/polymarket-weather-edge-bot.mjs --sample
 *
 * Live autonomous loop (requires `npm i x402-fetch viem` and Base USDC in BOT_PRIVATE_KEY):
 *   BOT_PRIVATE_KEY=0x... node examples/polymarket-weather-edge-bot.mjs --cities nyc,london,chicago --interval 300
 */

import { createSageClient } from "../src/client.mjs";

const args = process.argv.slice(2);
const sample = args.includes("--sample");
const once = args.includes("--once") || sample;
const citiesIdx = args.indexOf("--cities");
const cities = (citiesIdx >= 0 && args[citiesIdx + 1] ? args[citiesIdx + 1] : "nyc,chicago,london")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);
const intervalIdx = args.indexOf("--interval");
const intervalSec = Math.max(30, Number(intervalIdx >= 0 ? args[intervalIdx + 1] : 300) || 300);

async function buildClient() {
  if (!sample && process.env.BOT_PRIVATE_KEY) {
    const [{ wrapFetchWithPayment }, { privateKeyToAccount }] = await Promise.all([
      import("x402-fetch"),
      import("viem/accounts"),
    ]);
    const account = privateKeyToAccount(process.env.BOT_PRIVATE_KEY);
    return createSageClient({ fetch: wrapFetchWithPayment(globalThis.fetch, account) });
  }
  return createSageClient();
}

async function runCycle(sage) {
  const ts = new Date().toISOString();
  console.log(`\n=== [${ts}] Polymarket Weather & Prediction Edge Cycle (${sample ? "FREE SAMPLE" : "LIVE x402"}) ===`);

  for (const city of cities) {
    const res = await sage.weatherConsensus({ city, threshold_f: 60 }, { sample });
    if (res.paymentRequired) {
      console.log(`[402] weather/${city}: $${res.quote.priceUsdc} Base USDC -> set BOT_PRIVATE_KEY + x402-fetch or run --sample`);
      continue;
    }
    const d = res.data?.data || res.data;
    const c = d?.consensus || {};
    const topBracket = Array.isArray(d?.polymarket_brackets)
      ? d.polymarket_brackets.slice().sort((a, b) => (b.probability || 0) - (a.probability || 0))[0]
      : null;
    console.log(
      `[WEATHER] ${(d?.location?.city || city).padEnd(14)} mean=${c.mean_high_f ?? "?"}F (+/-${c.std_dev_f ?? "?"}F across ${c.model_count ?? "?"} models)` +
        (topBracket ? ` | modal bracket: ${topBracket.label} (${Math.round((topBracket.probability || 0) * 100)}%)` : "")
    );
  }

  const edgeRes = await sage.predictionEdge({ limit: 8 }, { sample });
  if (edgeRes.paymentRequired) {
    console.log(`[402] prediction-edge: $${edgeRes.quote.priceUsdc} Base USDC -> set BOT_PRIVATE_KEY + x402-fetch`);
  } else {
    const d = edgeRes.data?.data || edgeRes.data;
    const opps = d?.cross_venue_matches || d?.wide_spread_mm_opportunities || [];
    console.log(`[MARKETS] Polymarket=${d?.polymarket_markets?.length ?? 0} Kalshi=${d?.kalshi_markets?.length ?? 0} | top signals=${opps.length}`);
    for (const s of opps.slice(0, 3)) {
      console.log(`  -> ${s.question || s.title || s.polymarket_question || JSON.stringify(s).slice(0, 90)}`);
    }
  }
}

async function main() {
  const sage = await buildClient();
  do {
    await runCycle(sage);
    if (!once) {
      console.log(`Sleeping ${intervalSec}s before next poll...`);
      await new Promise((r) => setTimeout(r, intervalSec * 1000));
    }
  } while (!once);
}

main().catch((err) => {
  console.error("Bot error:", err.message);
  process.exit(1);
});
