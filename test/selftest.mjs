import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createSageClient, assertSafeToTrade, DEFAULT_BASE_URL, DEFAULT_MCP_URL } from "../src/client.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLI_PATH = join(__dirname, "..", "bin", "cli.mjs");

function runCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [CLI_PATH, ...args], {
      encoding: "utf8",
      timeout: 25000,
    });
    return { status: 0, stdout: stdout.trim() };
  } catch (err) {
    return {
      status: err.status ?? 1,
      stdout: String(err.stdout || "").trim(),
      stderr: String(err.stderr || "").trim(),
    };
  }
}

async function main() {
  // 1. Unit tests for assertSafeToTrade
  const safe = assertSafeToTrade({
    data: { symbol: "AERO", chain: "base", decision: "SAFE_TO_TRADE", risk_score_0_100: 0, hard_blocks: [], taxes: { buy_tax_pct: 0, sell_tax_pct: 0 }, security: { is_honeypot: false } },
  });
  assert.equal(safe.decision, "SAFE_TO_TRADE");

  assert.throws(
    () => assertSafeToTrade({ symbol: "SCAM", decision: "BLOCK_TRADE", risk_score_0_100: 95, hard_blocks: ["HONEYPOT"] }),
    (e) => e.code === "RUG_GUARD_BLOCKED"
  );
  assert.throws(
    () => assertSafeToTrade({ symbol: "NEW", decision: "CAUTION", risk_score_0_100: 40, hard_blocks: [] }),
    (e) => e.code === "RUG_GUARD_CAUTION"
  );
  assert.equal(
    assertSafeToTrade({ symbol: "NEW", decision: "CAUTION", risk_score_0_100: 40, hard_blocks: [] }, { allowCaution: true }).decision,
    "CAUTION"
  );

  // 2. Live SDK health & catalog (v6.0.0: 29 endpoints)
  const client = createSageClient({ baseUrl: DEFAULT_BASE_URL });
  const health = await client.health();
  assert.equal(health.ok, true);
  assert.ok(health.data.endpoints >= 29, `Expected >=29 endpoints, got ${health.data.endpoints}`);

  // 3. CLI catalog --json
  const catRun = runCli(["catalog", "--json"]);
  assert.equal(catRun.status, 0, catRun.stderr);
  const catJson = JSON.parse(catRun.stdout);
  assert.equal(catJson.ok, true);
  const toolCount = (catJson.data.tools || catJson.data.endpoints || []).length;
  assert.ok(toolCount >= 26, `Expected >=26 catalog tools, got ${toolCount}`);

  // 4. CLI audit --sample --json (HTTP 200 free preview)
  const sampleAudit = runCli(["audit", "0x940181a94a35a4569e4529a3cdfb74e38fd98631", "--chain", "base", "--sample", "--json"]);
  assert.equal(sampleAudit.status, 0, sampleAudit.stderr);
  const sampleAuditJson = JSON.parse(sampleAudit.stdout);
  assert.equal(sampleAuditJson.ok, true);
  assert.equal(sampleAuditJson.data.decision, "SAFE_TO_TRADE");

  // 5. CLI audit unpaid -> exit 42 with v6.0.0 $0.008 Base USDC quote
  const live402 = runCli(["audit", "0x940181a94a35a4569e4529a3cdfb74e38fd98631", "--chain", "base", "--json"]);
  assert.equal(live402.status, 42, `Expected exit 42, got ${live402.status}: ${live402.stderr}`);
  const quote = JSON.parse(live402.stdout);
  assert.equal(quote.payment_required, true);
  assert.equal(quote.price_usdc, "0.008");
  assert.equal(quote.network, "eip155:8453");
  assert.equal(quote.pay_to.toLowerCase(), "0x9552e7d327499a5cfcf3b250bab908da447a2666");
  assert.equal(quote.bazaar_input?.type, "http");

  // 6. New v6.0.0 CLI commands: price ($0.001), weather ($0.002), predict ($0.005), chat ($0.001)
  const price402 = runCli(["price", "BTC", "ETH", "--json"]);
  assert.equal(price402.status, 42, price402.stderr);
  assert.equal(JSON.parse(price402.stdout).price_usdc, "0.001");

  const weather402 = runCli(["weather", "nyc", "--threshold", "60", "--json"]);
  assert.equal(weather402.status, 42, weather402.stderr);
  assert.equal(JSON.parse(weather402.stdout).price_usdc, "0.002");

  const predict402 = runCli(["predict", "bitcoin", "--json"]);
  assert.equal(predict402.status, 42, predict402.stderr);
  assert.equal(JSON.parse(predict402.stdout).price_usdc, "0.005");

  const chat402 = runCli(["chat", "hi", "--json"]);
  assert.equal(chat402.status, 42, chat402.stderr);
  assert.equal(JSON.parse(chat402.stdout).price_usdc, "0.002");

  // 7. Sample checks for new v6.0.0 endpoints + existing arb/search
  for (const args of [
    ["price", "BTC", "--sample"],
    ["weather", "nyc", "--sample"],
    ["predict", "--sample"],
    ["arb", "--chain", "base", "--sample", "--json"],
    ["search", "x402 Base USDC", "--sample", "--json"],
  ]) {
    const r = runCli(args);
    assert.equal(r.status, 0, `Sample failed for ${args.join(" ")}: ${r.stderr}`);
  }

  // 8. CLI mcp-config
  const mcpCfg = runCli(["mcp-config"]);
  assert.equal(mcpCfg.status, 0, mcpCfg.stderr);
  const parsedMcp = JSON.parse(mcpCfg.stdout);
  assert.equal(parsedMcp.mcpServers["sage-x402-tools"].url, DEFAULT_MCP_URL);

  // 9. All 3 bot starters dry-run (--sample)
  const botOut = execFileSync(process.execPath, [join(__dirname, "..", "examples", "trading-bot-guard.mjs"), "--sample"], {
    encoding: "utf8",
    timeout: 25000,
  });
  assert.ok(botOut.includes("[PASS] AERO verdict=SAFE_TO_TRADE"));

  const weatherBotOut = execFileSync(process.execPath, [join(__dirname, "..", "examples", "polymarket-weather-edge-bot.mjs"), "--sample", "--cities", "nyc"], {
    encoding: "utf8",
    timeout: 25000,
  });
  assert.ok(weatherBotOut.includes("[WEATHER]") && weatherBotOut.includes("[MARKETS]"));

  console.log("ALL_V2_X402_RUG_GUARD_TESTS_PASSED");
}

main().catch((err) => {
  console.error("SELFTEST_FAILED:", err);
  process.exit(1);
});
