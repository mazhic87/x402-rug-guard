/**
 * x402-rug-guard — Zero-dependency client for Sage Agent x402 & Remote MCP Suite.
 * Works natively on Node 20+ with any x402-capable fetch wrapper (x402-fetch, @x402/fetch, AgentKit)
 * or pre-signed PAYMENT-SIGNATURE / X-PAYMENT headers.
 */

export const DEFAULT_BASE_URL = "https://sage-x402-tools.sage-ibis.workers.dev";
export const DEFAULT_MCP_URL = `${DEFAULT_BASE_URL}/mcp`;

/**
 * Normalize base URL by trimming trailing slashes.
 * @param {string} [baseUrl]
 * @returns {string}
 */
export function normalizeBaseUrl(baseUrl = DEFAULT_BASE_URL) {
  return String(baseUrl || DEFAULT_BASE_URL).trim().replace(/\/+$/, "");
}

/**
 * Format 6-decimal USDC atomic units (e.g. "15000") into USD string (e.g. "0.015").
 * @param {string|number|undefined|null} atomic
 * @returns {string|null}
 */
export function formatAtomicUsdc(atomic) {
  if (atomic === undefined || atomic === null || atomic === "") return null;
  const n = Number(atomic);
  if (!Number.isFinite(n)) return null;
  return (n / 1_000_000).toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
}

/**
 * Decode an x402 HTTP 402 challenge from PAYMENT-REQUIRED header (v2) and/or JSON body (v1/v2).
 * @param {Headers|Record<string,string>} headers
 * @param {any} [body]
 */
export function decodePaymentRequired(headers, body = null) {
  let rawHeader = null;
  if (headers && typeof headers.get === "function") {
    rawHeader = headers.get("payment-required") || headers.get("PAYMENT-REQUIRED");
  } else if (headers && typeof headers === "object") {
    rawHeader = headers["payment-required"] || headers["PAYMENT-REQUIRED"] || null;
  }

  let v2 = null;
  if (rawHeader) {
    try {
      v2 = JSON.parse(Buffer.from(String(rawHeader), "base64").toString("utf8"));
    } catch {
      v2 = null;
    }
  }

  const acceptV2 = v2?.accepts?.[0] || null;
  const acceptV1 = body?.accepts?.[0] || null;
  const amountAtomic = acceptV2?.amount ?? acceptV1?.maxAmountRequired ?? null;

  return {
    paymentRequired: true,
    x402Version: v2?.x402Version ?? body?.x402Version ?? null,
    network: acceptV2?.network || acceptV1?.network || "eip155:8453",
    asset: acceptV2?.asset || acceptV1?.asset || null,
    payTo: acceptV2?.payTo || acceptV1?.payTo || null,
    amountAtomic: amountAtomic !== null ? String(amountAtomic) : null,
    priceUsdc: formatAtomicUsdc(amountAtomic),
    resourceUrl: v2?.resource?.url || acceptV1?.resource || null,
    serviceName: v2?.resource?.serviceName || null,
    description: v2?.resource?.description || acceptV1?.description || null,
    bazaarInput: v2?.extensions?.bazaar?.info?.input || null,
    rawV2: v2,
    rawBody: body,
  };
}

/**
 * Deterministic guard helper for trading bots.
 * Throws an Error with `code` ("RUG_GUARD_BLOCKED" | "RUG_GUARD_CAUTION") when trade should be halted.
 *
 * @param {any} auditPayload Response object or `.data` from /v1/security/pre-trade-audit
 * @param {{ allowCaution?: boolean, maxRiskScore?: number, maxBuyTaxPct?: number, maxSellTaxPct?: number }} [opts]
 */
export function assertSafeToTrade(auditPayload, opts = {}) {
  const data = auditPayload?.data || auditPayload;
  if (!data || typeof data !== "object") {
    const err = new Error("Invalid pre-trade audit payload");
    err.code = "RUG_GUARD_INVALID";
    throw err;
  }

  const {
    allowCaution = false,
    maxRiskScore = allowCaution ? 64 : 29,
    maxBuyTaxPct = 5,
    maxSellTaxPct = 5,
  } = opts;

  const decision = String(data.decision || "").toUpperCase();
  const riskScore = Number(data.risk_score_0_100 ?? 100);
  const buyTax = Number(data.taxes?.buy_tax_pct ?? 0);
  const sellTax = Number(data.taxes?.sell_tax_pct ?? 0);
  const reasons = [];

  if (decision === "BLOCK_TRADE" || data.security?.is_honeypot === true) {
    reasons.push(`decision=${decision || "BLOCK_TRADE"}`);
  }
  if (Array.isArray(data.hard_blocks) && data.hard_blocks.length > 0) {
    reasons.push(`hard_blocks=${data.hard_blocks.join(",")}`);
  }
  if (!allowCaution && decision === "CAUTION") {
    reasons.push("decision=CAUTION");
  }
  if (Number.isFinite(riskScore) && riskScore > maxRiskScore) {
    reasons.push(`risk_score=${riskScore}>${maxRiskScore}`);
  }
  if (Number.isFinite(buyTax) && buyTax > maxBuyTaxPct) {
    reasons.push(`buy_tax=${buyTax}%>${maxBuyTaxPct}%`);
  }
  if (Number.isFinite(sellTax) && sellTax > maxSellTaxPct) {
    reasons.push(`sell_tax=${sellTax}%>${maxSellTaxPct}%`);
  }

  if (reasons.length > 0) {
    const err = new Error(
      `Trade blocked for ${data.symbol || data.address || "token"} (${data.chain || "unknown"}): ${reasons.join("; ")}`
    );
    err.code = decision === "CAUTION" && !reasons.some(r => r.startsWith("hard_blocks") || r.includes("BLOCK_TRADE"))
      ? "RUG_GUARD_CAUTION"
      : "RUG_GUARD_BLOCKED";
    err.audit = data;
    throw err;
  }

  return data;
}

/**
 * Create a lightweight Sage x402 API & Remote MCP client.
 *
 * @param {{
 *   baseUrl?: string,
 *   fetch?: typeof globalThis.fetch,
 *   paymentHeader?: string,
 *   timeoutMs?: number
 * }} [options]
 */
export function createSageClient(options = {}) {
  const baseUrl = normalizeBaseUrl(options.baseUrl || process.env.SAGE_X402_BASE_URL || DEFAULT_BASE_URL);
  const fetchImpl = options.fetch || globalThis.fetch;
  const paymentHeader = options.paymentHeader || process.env.X402_PAYMENT_HEADER || null;
  const timeoutMs = Number(options.timeoutMs || 25000);

  async function requestEndpoint(endpoint, body = {}, reqOpts = {}) {
    const cleanPath = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
    const sample = Boolean(reqOpts.sample);

    if (sample) {
      const sampleUrl = cleanPath.endsWith("/sample")
        ? `${baseUrl}${cleanPath}`
        : `${baseUrl}${cleanPath}/sample`;
      const res = await fetchImpl(sampleUrl, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
      });
      const json = await res.json().catch(() => null);
      return {
        ok: res.ok,
        status: res.status,
        sample: true,
        endpoint: cleanPath,
        data: json,
      };
    }

    const headers = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    const sig = reqOpts.paymentHeader || paymentHeader;
    if (sig) {
      headers["PAYMENT-SIGNATURE"] = sig;
      headers["X-PAYMENT"] = sig;
    }

    const res = await fetchImpl(`${baseUrl}${cleanPath}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body || {}),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const json = await res.json().catch(() => null);
    if (res.status === 402) {
      return {
        ok: false,
        status: 402,
        paymentRequired: true,
        endpoint: cleanPath,
        quote: decodePaymentRequired(res.headers, json),
      };
    }

    return {
      ok: res.ok,
      status: res.status,
      paymentRequired: false,
      endpoint: cleanPath,
      paymentResponse: res.headers.get("payment-response") || res.headers.get("x-payment-response") || null,
      data: json,
    };
  }

  return {
    baseUrl,
    mcpUrl: `${baseUrl}/mcp`,

    /**
     * Fetch live /health status (free).
     */
    async health() {
      const res = await fetchImpl(`${baseUrl}/health`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
      });
      return { ok: res.ok, status: res.status, data: await res.json() };
    },

    /**
     * Fetch the full 22-tool catalog via free Remote MCP `catalog_list_tools` (falls back to `/.well-known/x402`).
     */
    async catalog() {
      try {
        const res = await fetchImpl(`${baseUrl}/mcp`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/event-stream",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: { name: "catalog_list_tools", arguments: {} },
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (res.ok) {
          const j = await res.json();
          const txt = j?.result?.content?.[0]?.text;
          if (txt) {
            return { ok: true, source: "mcp", data: JSON.parse(txt) };
          }
        }
      } catch {
        // fallback below
      }
      const res = await fetchImpl(`${baseUrl}/.well-known/x402`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
      });
      return { ok: res.ok, source: "well-known", data: await res.json() };
    },

    /**
     * 4-source atomic pre-trade honeypot, tax & rug-pull guard ($0.008 Base USDC).
     * @param {{ address: string, chain?: string }} params
     * @param {{ sample?: boolean, paymentHeader?: string }} [reqOpts]
     */
    preTradeAudit(params, reqOpts = {}) {
      return requestEndpoint(
        "/v1/security/pre-trade-audit",
        { address: params.address, chain: params.chain || "base" },
        reqOpts
      );
    },

    /**
     * Sub-50ms edge-cached multi-venue crypto spot oracle across Coinbase, Kraken, OKX & Hyperliquid ($0.001 Base USDC).
     * @param {{ symbols?: string[] }} [params]
     * @param {{ sample?: boolean, paymentHeader?: string }} [reqOpts]
     */
    fastPrice(params = {}, reqOpts = {}) {
      const symbols = Array.isArray(params.symbols) && params.symbols.length > 0 ? params.symbols : ["BTC", "ETH", "SOL"];
      return requestEndpoint("/v1/crypto/fast-price", { symbols }, reqOpts);
    },

    /**
     * Multi-model ECMWF/GFS/ICON/GEM/NOAA weather consensus & Polymarket high-temp bracket probabilities ($0.002 Base USDC).
     * @param {{ city?: string, lat?: number, lon?: number, threshold_f?: number, date?: string }} [params]
     * @param {{ sample?: boolean, paymentHeader?: string }} [reqOpts]
     */
    weatherConsensus(params = {}, reqOpts = {}) {
      const payload = {};
      if (params.city) payload.city = params.city;
      if (params.lat !== undefined) payload.lat = Number(params.lat);
      if (params.lon !== undefined) payload.lon = Number(params.lon);
      if (params.threshold_f !== undefined) payload.threshold_f = Number(params.threshold_f);
      if (params.date) payload.date = params.date;
      if (!payload.city && payload.lat === undefined) payload.city = "nyc";
      return requestEndpoint("/v1/weather/polymarket-consensus", payload, reqOpts);
    },

    /**
     * Live Polymarket + Kalshi orderbook spreads & cross-venue probability divergence scanner ($0.005 Base USDC).
     * @param {{ query?: string, limit?: number }} [params]
     * @param {{ sample?: boolean, paymentHeader?: string }} [reqOpts]
     */
    predictionEdge(params = {}, reqOpts = {}) {
      const payload = {};
      if (params.query) payload.query = params.query;
      if (params.limit !== undefined) payload.limit = Number(params.limit);
      return requestEndpoint("/v1/markets/prediction-edge", payload, reqOpts);
    },

    /**
     * Drop-in OpenAI /v1/chat/completions over x402 Base USDC ($0.001/call on Cloudflare Edge AI).
     * @param {{ model?: string, messages: Array<{role:string,content:string}>, max_tokens?: number, temperature?: number }} params
     * @param {{ sample?: boolean, paymentHeader?: string }} [reqOpts]
     */
    chatCompletions(params, reqOpts = {}) {
      const payload = {
        model: params.model || "sage-fast",
        messages: Array.isArray(params.messages) ? params.messages : [{ role: "user", content: String(params.prompt || "Hello") }],
      };
      if (params.max_tokens !== undefined) payload.max_tokens = Number(params.max_tokens);
      if (params.temperature !== undefined) payload.temperature = Number(params.temperature);
      return requestEndpoint("/v1/chat/completions", payload, reqOpts);
    },

    /**
     * Cross-DEX price spread & trending pool arbitrage radar ($0.005 Base USDC).
     * @param {{ chain?: string, token?: string, min_liquidity_usd?: number }} [params]
     * @param {{ sample?: boolean, paymentHeader?: string }} [reqOpts]
     */
    dexArb(params = {}, reqOpts = {}) {
      const payload = { chain: params.chain || "base" };
      if (params.token) payload.token = params.token;
      if (params.min_liquidity_usd !== undefined) payload.min_liquidity_usd = Number(params.min_liquidity_usd);
      return requestEndpoint("/v1/defi/base-dex-arb", payload, reqOpts);
    },

    /**
     * Live web search (Tavily basic $0.010, Tavily deep $0.040, Exa neural $0.025).
     * @param {{ query: string, mode?: "live"|"deep"|"exa", topic?: string, max_results?: number }} params
     * @param {{ sample?: boolean, paymentHeader?: string }} [reqOpts]
     */
    search(params, reqOpts = {}) {
      const mode = params.mode || "live";
      const routeMap = {
        live: "/v1/search/web-live",
        deep: "/v1/search/deep-research",
        exa: "/v1/search/exa-neural",
      };
      const route = routeMap[mode] || routeMap.live;
      const payload = { query: params.query };
      if (params.topic) payload.topic = params.topic;
      if (params.max_results) payload.max_results = Number(params.max_results);
      return requestEndpoint(route, payload, reqOpts);
    },

    /**
     * Hyperliquid perpetual funding rates & carry APY scanner ($0.005 Base USDC).
     * @param {{ coin?: string, limit?: number }} [params]
     * @param {{ sample?: boolean, paymentHeader?: string }} [reqOpts]
     */
    fundingArb(params = {}, reqOpts = {}) {
      const payload = {};
      if (params.coin) payload.coin = params.coin;
      if (params.limit) payload.limit = Number(params.limit);
      return requestEndpoint("/v1/crypto/funding-arb", payload, reqOpts);
    },

    /**
     * Generic caller for any of the 29 paid x402 endpoints.
     */
    call: requestEndpoint,
  };
}
