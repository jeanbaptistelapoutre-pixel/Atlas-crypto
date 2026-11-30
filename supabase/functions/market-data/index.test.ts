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

Deno.test("market-data handles cache outages and validates cached/request payloads", async () => {
  const keys = ["SUPABASE_URL", "SUPABASE_SECRET_KEYS"] as const;
  const previous = new Map<string, string | undefined>(
    keys.map((key) => [key, Deno.env.get(key)]),
  );
  const originalFetch = globalThis.fetch;
  let cacheReadCalls = 0;

  Deno.env.set("SUPABASE_URL", "https://atlas-unit-test.supabase.co");
  Deno.env.set("SUPABASE_SECRET_KEYS", JSON.stringify({ default: "sb_secret_unit_test" }));

  try {
    const { handleRequest, validateCachedTickers, validateCachedHistoryRows, cachePayloadRows, parseHistoryRequest } =
      await import("./index.ts");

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

    const fetchedAt = new Date().toISOString();
    const valid = validateCachedTickers([
      { symbol: "BTC", price: "60000.12345678", change24h: 1.25, fetchedAt },
      { symbol: "ETH", price: "0", change24h: 2, fetchedAt },
      { symbol: "FAKE", price: "100", change24h: 0, fetchedAt },
      { symbol: "SOL", price: "not-a-price", change24h: null, fetchedAt },
    ], fetchedAt);
    assertEquals(valid?.length, 1, "number of valid cached tickers");
    assertEquals(valid?.[0].symbol, "BTC", "valid cached ticker symbol");

    const rows = cachePayloadRows({
      payload: [
        [0, "1"],
        [-1, "1"],
        [Date.now() - 1_000, "1.25"],
        [Date.now(), "0"],
        [Date.now(), "bad"],
        ["not-a-timestamp", "10"],
      ],
      fetchedAt,
      expiresAt: fetchedAt,
      staleUntil: fetchedAt,
    });
    assertEquals(rows.length, 1, "number of valid cached candles");
    assertEquals(
      validateCachedHistoryRows([[Date.now() - 1_000, "1.25"]]),
      true,
      "valid history cache payload",
    );
    assertEquals(
      validateCachedHistoryRows([[0, "1"]]),
      false,
      "invalid history cache timestamp",
    );
    assertEquals(
      validateCachedHistoryRows([[Date.now() - 1_000, "1.25"], [Date.now() - 1_000, "1.3"]]),
      false,
      "duplicate history cache timestamp",
    );

    assertThrows(
      () => parseHistoryRequest({ symbols: ["BTC", "FAKE"] }),
      "unsupported history symbol",
    );

    // Simulate two users arriving before the first ticker request has filled the shared cache.
    let cachedRecord: Record<string, unknown> | null = null;
    let leaseHeld = false;
    let upstreamTickerCalls = 0;
    let leaseReleaseCalls = 0;
    const leaseToken = "11111111-1111-4111-8111-111111111111";
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.endsWith("/auth/v1/user")) {
        return new Response(JSON.stringify({ id: "unit-test-user" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/rest/v1/rpc/market_data_cache_read")) {
        return new Response(JSON.stringify(cachedRecord), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/rest/v1/rpc/market_data_acquire_upstream_slot")) {
        if (leaseHeld) {
          return new Response(JSON.stringify({
            acquired: false,
            retryAfterMs: 200,
            reason: "lease_busy",
          }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        leaseHeld = true;
        return new Response(JSON.stringify({
          acquired: true,
          token: leaseToken,
          retryAfterMs: 0,
          reason: "acquired",
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.endsWith("/rest/v1/rpc/market_data_cache_write")) {
        const body = JSON.parse(String(init?.body || "{}"));
        const now = Date.now();
        cachedRecord = {
          payload: body.p_payload,
          fetchedAt: new Date(now).toISOString(),
          expiresAt: new Date(now + 60_000).toISOString(),
          staleUntil: new Date(now + 600_000).toISOString(),
        };
        return new Response(JSON.stringify({ fetchedAt: cachedRecord.fetchedAt }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/rest/v1/rpc/market_data_release_upstream_slot")) {
        leaseHeld = false;
        leaseReleaseCalls += 1;
        return new Response("true", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.includes("/api/v3/ticker/24hr")) {
        upstreamTickerCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 350));
        return new Response(JSON.stringify([
          { symbol: "BTCUSDC", lastPrice: "60000", priceChangePercent: "1.25" },
          { symbol: "ETHUSDC", lastPrice: "2000", priceChangePercent: "0.5" },
        ]), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      throw new Error("Unexpected fetch in concurrent cache test: " + url);
    }) as typeof fetch;

    const makeTickerRequest = () => new Request(
      "https://atlas-unit-test.supabase.co/functions/v1/market-data",
      {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "ticker" }),
      },
    );
    const [firstTicker, secondTicker] = await Promise.all([
      handleRequest(makeTickerRequest()),
      handleRequest(makeTickerRequest()),
    ]);
    const firstBody = await firstTicker.json() as Record<string, unknown>;
    const secondBody = await secondTicker.json() as Record<string, unknown>;
    assertEquals(firstTicker.status, 200, "first concurrent ticker status");
    assertEquals(secondTicker.status, 200, "second concurrent ticker status");
    assertEquals(upstreamTickerCalls, 1, "upstream ticker calls for two concurrent users");
    assertEquals(leaseReleaseCalls, 2, "shared lease releases");
    assertEquals(
      [firstBody.cacheStatus, secondBody.cacheStatus].filter((value) => value === "waited-cache-hit").length,
      1,
      "number of requests served from the cache after waiting",
    );

  } finally {
    globalThis.fetch = originalFetch;
    for (const key of keys) {
      const value = previous.get(key);
      if (value === undefined) Deno.env.delete(key);
      else Deno.env.set(key, value);
    }
  }
});
