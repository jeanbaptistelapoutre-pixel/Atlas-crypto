function assertEquals<T>(actual: T, expected: T, label: string): void {
  if (actual !== expected) {
    throw new Error(label + ": expected " + String(expected) + ", received " + String(actual));
  }
}

function assertThrows(work: () => unknown, label: string): void {
  let thrown = false;
  try {
    work();
  } catch {
    thrown = true;
  }
  if (!thrown) throw new Error(label + ": expected the operation to throw");
}

Deno.test("market-data cache RPC outages return controlled 503 responses for tickers and history", async () => {
  const keys = ["SUPABASE_URL", "SUPABASE_SECRET_KEYS"] as const;
  const previous = new Map<string, string | undefined>(
    keys.map((key) => [key, Deno.env.get(key)]),
  );
  const originalFetch = globalThis.fetch;
  let cacheReadCalls = 0;

  Deno.env.set("SUPABASE_URL", "https://atlas-unit-test.supabase.co");
  Deno.env.set("SUPABASE_SECRET_KEYS", JSON.stringify({ default: "sb_secret_unit_test" }));

  try {
    const { handleRequest } = await import("./index.ts");
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.endsWith("/auth/v1/user")) {
        return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.endsWith("/rest/v1/rpc/market_data_cache_read")) {
        cacheReadCalls += 1;
        return new Response(JSON.stringify({ message: "simulated database outage" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw new Error("Unexpected upstream request in cache-outage test: " + url);
    }) as typeof fetch;

    const headers = {
      "Authorization": "Bearer unit-test-user-token",
      "Origin": "https://atlas-crypto-three.vercel.app",
      "Content-Type": "application/json",
    };

    const tickerResponse = await handleRequest(new Request(
      "https://atlas-unit-test.supabase.co/functions/v1/market-data",
      {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "ticker" }),
      },
    ));
    const tickerBody = await tickerResponse.json() as Record<string, unknown>;
    assertEquals(tickerResponse.status, 503, "ticker status on cache outage");
    assertEquals(tickerBody.error, "market_data_service_unavailable", "ticker error code");
    assertEquals(tickerResponse.headers.get("Retry-After"), "5", "ticker retry hint");

    const historyResponse = await handleRequest(new Request(
      "https://atlas-unit-test.supabase.co/functions/v1/market-data",
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "history",
          symbols: ["BTC"],
          startTimeBySymbol: { BTC: Date.now() - 10 * 86_400_000 },
        }),
      },
    ));
    const historyBody = await historyResponse.json() as Record<string, unknown>;
    assertEquals(historyResponse.status, 503, "history status on cache outage");
    assertEquals(historyBody.error, "market_data_service_unavailable", "history error code");
    assertEquals(cacheReadCalls, 2, "cache RPC attempts");
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of keys) {
      const value = previous.get(key);
      if (value === undefined) Deno.env.delete(key);
      else Deno.env.set(key, value);
    }
  }
});

Deno.test("cached ticker and candle validators reject malformed rows safely", async () => {
  const { validateCachedTickers, cachePayloadRows, parseHistoryRequest } = await import("./index.ts");
  const fetchedAt = new Date().toISOString();
  const valid = validateCachedTickers([
    { symbol: "BTC", price: "60000.12345678", change24h: 1.25, fetchedAt },
    { symbol: "ETH", price: "0", change24h: 2, fetchedAt },
    { symbol: "FAKE", price: "100", change24h: 0, fetchedAt },
    { symbol: "SOL", price: "not-a-price", change24h: null, fetchedAt },
  ], fetchedAt);
  assertEquals(valid?.length, 1, "number of valid cached tickers");
  assertEquals(valid?.[0].symbol, "BTC", "valid cached ticker symbol");

  const rows = cachePayloadRows([
    [0, "1"],
    [-1, "1"],
    [Date.now() - 1_000, "1.25"],
    [Date.now(), "0"],
    [Date.now(), "bad"],
    ["not-a-timestamp", "10"],
  ]);
  assertEquals(rows.length, 1, "number of valid cached candles");

  assertThrows(
    () => parseHistoryRequest({ symbols: ["BTC", "FAKE"] }),
    "unsupported history symbol",
  );
  const { validateCachedTickers, cachePayloadRows, parseHistoryRequest } = await import("./index.ts");
  const fetchedAt = new Date().toISOString();
  const valid = validateCachedTickers([
    { symbol: "BTC", price: "60000.12345678", change24h: 1.25, fetchedAt },
    { symbol: "ETH", price: "0", change24h: 2, fetchedAt },
    { symbol: "FAKE", price: "100", change24h: 0, fetchedAt },
    { symbol: "SOL", price: "not-a-price", change24h: null, fetchedAt },
  ], fetchedAt);
  assertEquals(valid?.length, 1, "number of valid cached tickers");
  assertEquals(valid?.[0].symbol, "BTC", "valid cached ticker symbol");

  const rows = cachePayloadRows([
    [0, "1"],
    [-1, "1"],
    [Date.now() - 1_000, "1.25"],
    [Date.now(), "0"],
    [Date.now(), "bad"],
    ["not-a-timestamp", "10"],
  ]);
  assertEquals(rows.length, 1, "number of valid cached candles");

  assertThrows(
    () => parseHistoryRequest({ symbols: ["BTC", "FAKE"] }),
    "unsupported history symbol",
  );
});
