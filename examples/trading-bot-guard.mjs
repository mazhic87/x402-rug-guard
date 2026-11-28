/**
 * Drop-in DeFi Trading Bot Pre-Trade Guard using x402-rug-guard + x402-fetch (Base Mainnet USDC).
 *
 * Prerequisites (only if executing paid live calls):
 *   npm install x402-fetch viem
 *   export BOT_PRIVATE_KEY=0x...   # Base wallet funded with a few cents of USDC
 *
 * Run free sample simulation without any private key:
 *   node examples/trading-bot-guard.mjs --sample
 */

import { createSageClient, assertSafeToTrade } from "../src/client.mjs";

const TOKEN_TO_BUY = process.argv.find((a) => a.startsWith("0x")) || "0x940181a94a35a4569e4529a3cdfb74e38fd98631";
const USE_SAMPLE = process.argv.includes("--sample") || !process.env.BOT_PRIVATE_KEY;

async function buildFetch() {
  if (USE_SAMPLE) return globalThis.fetch;

  // Dynamically load x402-fetch + viem only when a live Base wallet key is provided.
  const [{ wrapFetchWithPayment }, { privateKeyToAccount }] = await Promise.all([
    import("x402-fetch"),
    import("viem/accounts"),
  ]);
  const account = privateKeyToAccount(process.env.BOT_PRIVATE_KEY);
  return wrapFetchWithPayment(globalThis.fetch, account);
}

async function main() {
  const fetchImpl = await buildFetch();
  const sage = createSageClient({ fetch: fetchImpl });

  console.log(`[1/2] Auditing token ${TOKEN_TO_BUY} on Base (${USE_SAMPLE ? "FREE SAMPLE" : "$0.015 Base USDC"})...`);
  const auditRes = await sage.preTradeAudit(
    { address: TOKEN_TO_BUY, chain: "base" },
    { sample: USE_SAMPLE }
  );

  if (auditRes.paymentRequired) {
    console.log("Payment quote returned (set BOT_PRIVATE_KEY to auto-pay):", auditRes.quote);
    process.exit(42);
  }

  // Hard gate: throws RUG_GUARD_BLOCKED / RUG_GUARD_CAUTION if unsafe
  const verdict = assertSafeToTrade(auditRes.data, {
    allowCaution: false,
    maxBuyTaxPct: 5,
    maxSellTaxPct: 5,
  });

  console.log(`[PASS] ${verdict.symbol} verdict=${verdict.decision}, risk=${verdict.risk_score_0_100}/100`);

  console.log(`[2/2] Checking cross-DEX spread (${USE_SAMPLE ? "FREE SAMPLE" : "$0.010 Base USDC"})...`);
  const arbRes = await sage.dexArb(
    { chain: "base", token: TOKEN_TO_BUY, min_liquidity_usd: 25000 },
    { sample: USE_SAMPLE }
  );
  console.log("DEX Arb Radar:", JSON.stringify(arbRes.data?.data || arbRes.data, null, 2));
}

main().catch((err) => {
  console.error(`[HALT] ${err.code || "ERROR"}: ${err.message}`);
  process.exit(1);
});
