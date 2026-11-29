#!/usr/bin/env node
/**
 * Drop-In OpenAI /v1/chat/completions over x402 Base USDC ($0.001 / call, Zero API Keys)
 *
 * Works with any x402-enabled fetch client (`x402-fetch`, `@x402/fetch`, `@coinbase/agentkit`)
 * or standard OpenAI SDK by pointing `baseURL` to `https://sage-x402-tools.sage-ibis.workers.dev/v1`.
 *
 * Free dry-run preview:
 *   node examples/openai-dropin-x402.mjs --sample
 *
 * Live x402 paid inference ($0.001 Base USDC per call):
 *   BOT_PRIVATE_KEY=0x... node examples/openai-dropin-x402.mjs "Explain Base L2 EIP-3009 in 2 lines"
 */

import { createSageClient } from "../src/client.mjs";

const args = process.argv.slice(2);
const sample = args.includes("--sample");
const prompt = args.filter((a) => !a.startsWith("--")).join(" ").trim() || "Summarize why x402 micropayments fit autonomous bots in 2 bullet points.";

async function main() {
  let fetchImpl = globalThis.fetch;
  if (!sample && process.env.BOT_PRIVATE_KEY) {
    const [{ wrapFetchWithPayment }, { privateKeyToAccount }] = await Promise.all([
      import("x402-fetch"),
      import("viem/accounts"),
    ]);
    const account = privateKeyToAccount(process.env.BOT_PRIVATE_KEY);
    fetchImpl = wrapFetchWithPayment(globalThis.fetch, account);
  }

  const sage = createSageClient({ fetch: fetchImpl });
  const res = await sage.chatCompletions(
    {
      model: "sage-fast",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 180,
    },
    { sample }
  );

  if (res.paymentRequired) {
    console.log(`[402] Drop-in OpenAI x402 quote: $${res.quote.priceUsdc} Base USDC per call -> payTo ${res.quote.payTo}`);
    console.log("Set BOT_PRIVATE_KEY (Base USDC wallet) + install x402-fetch & viem, or pass --sample.");
    return;
  }

  const msg = res.data?.choices?.[0]?.message?.content || JSON.stringify(res.data, null, 2);
  console.log(`[LLM OK${sample ? " SAMPLE" : ""}] model=${res.data?.model || "sage-fast"}`);
  console.log(msg);
}

main().catch((err) => {
  console.error("LLM example error:", err.message);
  process.exit(1);
});
