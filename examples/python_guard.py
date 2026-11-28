"""
Zero-dependency Python 3 pre-trade rug guard & x402 Base USDC client example.

Usage:
  # 1. Free static preview (HTTP 200, $0)
  python examples/python_guard.py --sample

  # 2. Inspect live x402 v2 Base USDC quote (HTTP 402)
  python examples/python_guard.py 0x940181a94a35a4569e4529a3cdfb74e38fd98631

  # 3. Live paid audit using pre-signed PAYMENT-SIGNATURE header (or integrate with x402 Python SDK)
  X402_PAYMENT_HEADER="..." python examples/python_guard.py 0x940181a94a35a4569e4529a3cdfb74e38fd98631
"""

import base64
import json
import os
import sys
import urllib.error
import urllib.request

BASE_URL = os.environ.get("SAGE_X402_BASE_URL", "https://sage-x402-tools.sage-ibis.workers.dev").rstrip("/")


def pre_trade_audit(address: str, chain: str = "base", sample: bool = False, payment_header: str | None = None) -> dict:
    if sample:
        req = urllib.request.Request(
            f"{BASE_URL}/v1/security/pre-trade-audit/sample",
            headers={"Accept": "application/json", "User-Agent": "x402-rug-guard-py/1.0"},
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            return {"status": resp.status, "data": json.loads(resp.read().decode("utf-8"))}

    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "x402-rug-guard-py/1.0",
    }
    sig = payment_header or os.environ.get("X402_PAYMENT_HEADER")
    if sig:
        headers["PAYMENT-SIGNATURE"] = sig
        headers["X-PAYMENT"] = sig

    payload = json.dumps({"address": address, "chain": chain}).encode("utf-8")
    req = urllib.request.Request(f"{BASE_URL}/v1/security/pre-trade-audit", data=payload, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return {"status": resp.status, "data": json.loads(resp.read().decode("utf-8"))}
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        if exc.code == 402:
            raw_hdr = exc.headers.get("PAYMENT-REQUIRED") or exc.headers.get("payment-required")
            v2 = json.loads(base64.b64decode(raw_hdr).decode("utf-8")) if raw_hdr else None
            return {"status": 402, "payment_required": True, "quote_v2": v2, "body": json.loads(body)}
        raise


def assert_safe(audit_response: dict) -> dict:
    data = audit_response.get("data", audit_response)
    if isinstance(data, dict) and "data" in data:
        data = data["data"]
    decision = str(data.get("decision", "")).upper()
    if decision != "SAFE_TO_TRADE":
        raise RuntimeError(f"Trade halted: decision={decision}, hard_blocks={data.get('hard_blocks')}")
    return data


if __name__ == "__main__":
    use_sample = "--sample" in sys.argv
    token = next((a for a in sys.argv[1:] if not a.startswith("--")), "0x940181a94a35a4569e4529a3cdfb74e38fd98631")
    result = pre_trade_audit(token, chain="base", sample=use_sample)
    if result.get("payment_required"):
        acc = (result.get("quote_v2") or {}).get("accepts", [{}])[0]
        print(json.dumps({
            "status": 402,
            "network": acc.get("network"),
            "payTo": acc.get("payTo"),
            "amount_atomic": acc.get("amount"),
            "hint": "Re-run with --sample for free preview or attach x402 Base USDC payment signature.",
        }, indent=2))
        sys.exit(42)
    verdict = assert_safe(result["data"])
    print(json.dumps({"ok": True, "symbol": verdict.get("symbol"), "decision": verdict.get("decision"), "risk": verdict.get("risk_score_0_100")}, indent=2))
