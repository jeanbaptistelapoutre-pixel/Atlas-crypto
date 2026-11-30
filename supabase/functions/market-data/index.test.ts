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
    const { handleRequest, validateCachedTickers, validateCachedHistoryRows, cachePayloadRows, parseHistoryRequest, oldestVerifiedTimestamp, validCacheMetadata, historyCacheNeedsBackfill, historyCacheNeedsLatestClose, historyCacheTtlSeconds } =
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

    const oversizedBody = await handleRequest(new Request(
      "https://atlas-unit-test.supabase.co/functions/v1/market-data",
      { method: "POST", headers, body: " ".repeat(32_769) },
    ));
    assertEquals(oversizedBody.status, 413, "oversized streamed body status");
    assertEquals(cacheReadCalls, 0, "oversized request is rejected before cache RPC");

    const invalidUtf8Body = await handleRequest(new Request(
      "https://atlas-unit-test.supabase.co/functions/v1/market-data",
      { method: "POST", headers, body: new Uint8Array([0xff, 0xfe]) },
    ));
    assertEquals(invalidUtf8Body.status, 400, "invalid UTF-8 request status");
    assertEquals((await invalidUtf8Body.json() as Record<string, unknown>).error, "invalid_request_body", "invalid UTF-8 error code");
    assertEquals(cacheReadCalls, 0, "invalid UTF-8 request is rejected before cache RPC");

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
    assertEquals(validCacheMetadata({
      payload: [],
      fetchedAt,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      staleUntil: new Date(Date.now() + 600_000).toISOString(),
    }), true, "valid cache metadata");
    assertEquals(validCacheMetadata({
      payload: [],
      fetchedAt: new Date(Date.now() + 60_000).toISOString(),
      expiresAt: new Date(Date.now() + 120_000).toISOString(),
      staleUntil: new Date(Date.now() + 600_000).toISOString(),
    }), false, "future cache fetch timestamps are rejected");
    assertEquals(validCacheMetadata({
      payload: [],
      fetchedAt,
      expiresAt: new Date(Date.now() - 1_000).toISOString(),
      staleUntil: new Date(Date.now() + 600_000).toISOString(),
    }), false, "cache expiry cannot precede fetch time");
    const valid = validateCachedTickers([
      { symbol: "BTC", price: "60000.12345678", change24h: 1.25, fetchedAt },
      { symbol: "ETH", price: "3000", change24h: 2, fetchedAt: new Date(Date.now() + 60_000).toISOString() },
      { symbol: "SOL", price: "0", change24h: 2, fetchedAt },
      { symbol: "FAKE", price: "100", change24h: 0, fetchedAt },
      { symbol: "SOL", price: "not-a-price", change24h: null, fetchedAt },
      { symbol: "LINK", price: "9".repeat(400), change24h: 0, fetchedAt },
    ], fetchedAt);
    assertEquals(valid?.length, 2, "number of valid cached tickers");
    assertEquals(valid?.[0].symbol, "BTC", "valid cached ticker symbol");
    assertEquals(
      valid?.find((item) => item.symbol === "ETH")?.fetchedAt,
      fetchedAt,
      "future item timestamp falls back to the verified cache timestamp",
    );

    const validCloseTime = Math.floor(Date.now() / 86_400_000) * 86_400_000 - 1;
    const intradayTimestamp = validCloseTime - 30 * 60 * 1_000;
    const rows = cachePayloadRows({
      payload: [
        [0, "1"],
        [-1, "1"],
        [validCloseTime, "1.25"],
        [intradayTimestamp, "1.3"],
        [Date.now(), "0"],
        [Date.now(), "bad"],
        [Date.now() - 2_000, "9".repeat(400)],
        ["not-a-timestamp", "10"],
      ],
      fetchedAt,
      expiresAt: fetchedAt,
      staleUntil: fetchedAt,
    });
    assertEquals(rows.length, 1, "number of valid cached candles");
    assertEquals(
      validateCachedHistoryRows([[validCloseTime, "1.25"]]),
      true,
      "valid UTC daily close cache payload",
    );
    assertEquals(
      validateCachedHistoryRows([[intradayTimestamp, "1.25"]]),
      false,
      "intraday cache timestamps are not daily closes",
    );
    assertEquals(
      validateCachedHistoryRows([[0, "1"]]),
      false,
      "invalid history cache timestamp",
    );
    assertEquals(
      validateCachedHistoryRows([[validCloseTime, "9".repeat(400)]]),
      false,
      "non-finite history cache price",
    );
    assertEquals(
      validateCachedHistoryRows([[validCloseTime, "1.25"], [validCloseTime, "1.3"]]),
      false,
      "duplicate history cache timestamp",
    );

    assertThrows(
      () => parseHistoryRequest({ symbols: ["BTC", "FAKE"] }),
      "unsupported history symbol",
    );
    assertThrows(
      () => parseHistoryRequest({ symbols: ["BTC"], startTimeBySymbol: { BTC: true } }),
      "boolean history start time",
    );
    assertThrows(
      () => parseHistoryRequest({ symbols: ["BTC"], startTimeBySymbol: { BTC: null } }),
      "null history start time",
    );
    assertThrows(
      () => parseHistoryRequest({ symbols: ["BTC"], startTimeBySymbol: { BTC: "2026-11-30" } }),
      "string date history start time",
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

    const forcedTicker = await handleRequest(new Request(
      "https://atlas-unit-test.supabase.co/functions/v1/market-data",
      {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "ticker", force: true }),
      },
    ));
    const forcedTickerBody = await forcedTicker.json() as Record<string, unknown>;
    assertEquals(forcedTicker.status, 200, "forced ticker refresh status");
    assertEquals(upstreamTickerCalls, 2, "forced ticker refresh must call upstream when the cache did not change");
    assertEquals(forcedTickerBody.cacheStatus, "refreshed", "forced ticker refresh cache status");


    // The same cache double-check must deduplicate concurrent daily-history refreshes.
    let historyCacheRecord: Record<string, unknown> | null = null;
    let historyLeaseHeld = false;
    let upstreamHistoryCalls = 0;
    let historyLeaseReleaseCalls = 0;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.endsWith("/auth/v1/user")) {
        return new Response(JSON.stringify({ id: "unit-test-user" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/rest/v1/rpc/market_data_cache_read")) {
        return new Response(JSON.stringify(historyCacheRecord), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/rest/v1/rpc/market_data_acquire_upstream_slot")) {
        if (historyLeaseHeld) {
          return new Response(JSON.stringify({
            acquired: false,
            retryAfterMs: 200,
            reason: "lease_busy",
          }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        historyLeaseHeld = true;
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
        historyCacheRecord = {
          payload: body.p_payload,
          fetchedAt: new Date(now).toISOString(),
          expiresAt: new Date(now + 21_600_000).toISOString(),
          staleUntil: new Date(now + 2_592_000_000).toISOString(),
        };
        return new Response(JSON.stringify({ fetchedAt: historyCacheRecord.fetchedAt }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/rest/v1/rpc/market_data_release_upstream_slot")) {
        historyLeaseHeld = false;
        historyLeaseReleaseCalls += 1;
        return new Response("true", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.includes("/api/v3/klines?")) {
        upstreamHistoryCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 350));
        const requestUrl = new URL(url);
        const startTime = Number(requestUrl.searchParams.get("startTime"));
        const todayStart = Math.floor(Date.now() / 86_400_000) * 86_400_000;
        const firstDay = Math.floor(startTime / 86_400_000) * 86_400_000;
        const rows: unknown[][] = [];
        for (let openTime = firstDay; openTime < todayStart; openTime += 86_400_000) {
          rows.push([openTime, "100", "100", "100", "100", "1", openTime + 86_400_000 - 1]);
        }
        return new Response(JSON.stringify(rows), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw new Error("Unexpected fetch in concurrent history test: " + url);
    }) as typeof fetch;

    const historyRequestStart = Math.floor(Date.now() / 86_400_000) * 86_400_000 - 10 * 86_400_000;
    const makeHistoryRequest = () => new Request(
      "https://atlas-unit-test.supabase.co/functions/v1/market-data",
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "history",
          symbols: ["BTC"],
          startTimeBySymbol: { BTC: historyRequestStart },
        }),
      },
    );
    const [firstHistory, secondHistory] = await Promise.all([
      handleRequest(makeHistoryRequest()),
      handleRequest(makeHistoryRequest()),
    ]);
    const firstHistoryBody = await firstHistory.json() as Record<string, unknown>;
    const secondHistoryBody = await secondHistory.json() as Record<string, unknown>;
    const firstSources = firstHistoryBody.sources as Record<string, unknown>;
    const secondSources = secondHistoryBody.sources as Record<string, unknown>;
    assertEquals(firstHistory.status, 200, "first concurrent history status");
    assertEquals(secondHistory.status, 200, "second concurrent history status");
    assertEquals(upstreamHistoryCalls, 1, "upstream history calls for two concurrent users");
    assertEquals(historyLeaseReleaseCalls, 2, "history shared lease releases");
    assertEquals(
      [firstSources.BTC, secondSources.BTC].filter((value) => value === "waited-cache-hit").length,
      1,
      "number of history requests served from the cache after waiting",
    );

    // Corrupt persisted cache records must be treated as misses and rebuilt,
    // while RPC transport failures above remain controlled 503 responses.
    const cacheRecords = new Map<string, Record<string, unknown>>([
      ["ticker:all", {
        payload: [{ symbol: "BTC", price: "60000" }],
        fetchedAt: "not-a-timestamp",
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        staleUntil: new Date(Date.now() + 600_000).toISOString(),
      }],
      ["history:BTC:1d", {
        payload: [[0, "100"]],
        fetchedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 21_600_000).toISOString(),
        staleUntil: new Date(Date.now() + 2_592_000_000).toISOString(),
      }],
    ]);
    let rebuildTickerCalls = 0;
    let rebuildHistoryCalls = 0;
    let rebuildLeaseHeld = false;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.endsWith("/auth/v1/user")) {
        return new Response(JSON.stringify({ id: "unit-test-user" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/rest/v1/rpc/market_data_cache_read")) {
        const body = JSON.parse(String(init?.body || "{}"));
        return new Response(JSON.stringify(cacheRecords.get(String(body.p_cache_key)) ?? null), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/rest/v1/rpc/market_data_acquire_upstream_slot")) {
        if (rebuildLeaseHeld) {
          return new Response(JSON.stringify({
            acquired: false,
            retryAfterMs: 200,
            reason: "lease_busy",
          }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        rebuildLeaseHeld = true;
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
        const key = String(body.p_cache_key);
        cacheRecords.set(key, {
          payload: body.p_payload,
          fetchedAt: new Date(now).toISOString(),
          expiresAt: new Date(now + Number(body.p_ttl_seconds) * 1_000).toISOString(),
          staleUntil: new Date(now + Number(body.p_stale_seconds) * 1_000).toISOString(),
        });
        return new Response(JSON.stringify({ fetchedAt: new Date(now).toISOString() }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/rest/v1/rpc/market_data_release_upstream_slot")) {
        rebuildLeaseHeld = false;
        return new Response("true", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.includes("/api/v3/ticker/24hr")) {
        rebuildTickerCalls += 1;
        return new Response(JSON.stringify([
          { symbol: "BTCUSDC", lastPrice: "61000", priceChangePercent: "1.5" },
        ]), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.includes("/api/v3/klines?")) {
        rebuildHistoryCalls += 1;
        const requestUrl = new URL(url);
        const startTime = Number(requestUrl.searchParams.get("startTime"));
        const todayStart = Math.floor(Date.now() / 86_400_000) * 86_400_000;
        const firstDay = Math.floor(startTime / 86_400_000) * 86_400_000;
        const rows: unknown[][] = [];
        for (let openTime = firstDay; openTime < todayStart; openTime += 86_400_000) {
          rows.push([openTime, "100", "100", "100", "101", "1", openTime + 86_400_000 - 1]);
        }
        return new Response(JSON.stringify(rows), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw new Error("Unexpected fetch in malformed cache recovery test: " + url);
    }) as typeof fetch;

    const rebuiltTicker = await handleRequest(new Request(
      "https://atlas-unit-test.supabase.co/functions/v1/market-data",
      {
        method: "POST",
        headers,
        body: JSON.stringify({ action: "ticker" }),
      },
    ));
    const rebuiltTickerBody = await rebuiltTicker.json() as Record<string, unknown>;
    const rebuiltTickerCache = cacheRecords.get("ticker:all");
    assertEquals(rebuiltTicker.status, 200, "malformed ticker cache recovery status");
    assertEquals(rebuiltTickerBody.cacheStatus, "refreshed", "malformed ticker cache recovery status label");
    assertEquals(rebuildTickerCalls, 1, "ticker upstream calls after malformed cache");
    assertEquals(validateCachedTickers(rebuiltTickerCache?.payload, String(rebuiltTickerCache?.fetchedAt))?.length, 1, "rebuilt ticker cache validity");

    const rebuiltHistory = await handleRequest(new Request(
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
    const rebuiltHistoryBody = await rebuiltHistory.json() as Record<string, unknown>;
    const rebuiltHistoryCache = cacheRecords.get("history:BTC:1d");
    assertEquals(rebuiltHistory.status, 200, "malformed history cache recovery status");
    assertEquals(rebuildHistoryCalls, 1, "history upstream calls after malformed cache");
    assertEquals(
      validateCachedHistoryRows(rebuiltHistoryCache?.payload),
      true,
      "rebuilt history cache validity",
    );
    assertEquals(
      Array.isArray((rebuiltHistoryBody.candlesBySymbol as Record<string, unknown>)?.BTC),
      true,
      "rebuilt history response contains valid candles",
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


Deno.test("upstream timeout remains active until the response body is fully consumed", async () => {
  const { fetchWithTimeout } = await import("./index.ts");
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const signal = init?.signal;
      return new Response(new ReadableStream<Uint8Array>({
        start(controller) {
          signal?.addEventListener("abort", () => {
            controller.error(new DOMException("The operation was aborted.", "AbortError"));
          }, { once: true });
        },
      }), { status: 200 });
    }) as typeof fetch;

    let error: unknown = null;
    try {
      await fetchWithTimeout("https://upstream-timeout.test/data", {}, 20);
    } catch (caught) {
      error = caught;
    }
    assertEquals(error instanceof Error, true, "stalled response body is rejected");
    assertEquals((error as Error).message, "La source de marché a dépassé le délai autorisé.", "body timeout message");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


Deno.test("reconstructed upstream responses remove stale transport headers after body buffering", async () => {
  const { fetchWithTimeout } = await import("./index.ts");
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () => new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Encoding": "gzip",
        "Content-Length": "999",
        "X-Upstream-Trace": "preserved",
      },
    })) as typeof fetch;

    const response = await fetchWithTimeout("https://upstream-headers.test/data", {}, 1_000);
    assertEquals(response.status, 200, "buffered response status");
    assertEquals(response.headers.get("content-type"), "application/json", "content type is preserved");
    assertEquals(response.headers.get("x-upstream-trace"), "preserved", "application header is preserved");
    assertEquals(response.headers.get("content-encoding"), null, "content encoding is removed");
    assertEquals(response.headers.get("content-length"), null, "stale content length is removed");
    assertEquals((await response.json() as Record<string, unknown>).ok, true, "buffered JSON remains readable");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("history batch freshness uses the oldest verified source timestamp", async () => {
  const { oldestVerifiedTimestamp } = await import("./index.ts");
  const newer = "2026-11-30T21:00:00.000Z";
  const older = "2026-11-30T19:00:00.000Z";
  assertEquals(oldestVerifiedTimestamp(null, newer), newer, "first batch timestamp");
  assertEquals(oldestVerifiedTimestamp(newer, older), older, "older asset timestamp wins");
  assertEquals(oldestVerifiedTimestamp(older, newer), older, "newer asset cannot make the batch look fresher");
  assertEquals(oldestVerifiedTimestamp(older, new Date(Date.now() + 60_000).toISOString()), older, "future timestamp is ignored");
});

Deno.test("streamed body reader enforces the byte limit without buffering an oversized body", async () => {
  const { readBodyLimited } = await import("./index.ts");
  const small = await readBodyLimited(new Request("https://example.test", {
    method: "POST",
    body: "small",
  }), 10);
  assertEquals(small.tooLarge, false, "small body accepted");
  assertEquals(small.text, "small", "small body text");

  const large = await readBodyLimited(new Request("https://example.test", {
    method: "POST",
    body: "x".repeat(32_769),
  }), 32_768);
  assertEquals(large.tooLarge, true, "large body rejected");
  assertEquals(large.text, "", "oversized body is not returned");
});

Deno.test("daily history cache detects a missing first close, an interior gap and a missing latest close", async () => {
  const {
    historyCacheNeedsBackfill,
    historyCacheNeedsLatestClose,
    historyCacheTtlSeconds,
  } = await import("./index.ts");
  const now = Date.UTC(2026, 10, 30, 12, 0, 0);
  const day = 86_400_000;
  const rangeStart = Date.UTC(2026, 10, 27, 0, 0, 0);
  const close0 = rangeStart + day - 1;
  const close1 = close0 + day;
  const latestClose = Math.floor(now / day) * day - 1;

  assertEquals(historyCacheNeedsBackfill([[close0, "60000"], [close1, "61000"]], rangeStart), false, "complete historical prefix");
  assertEquals(historyCacheNeedsBackfill([[close1, "61000"]], rangeStart), true, "one-day missing historical prefix");
  assertEquals(historyCacheNeedsBackfill([[close0, "60000"], [close0 + 2 * day, "62000"]], rangeStart), true, "interior daily gap");
  assertEquals(historyCacheNeedsLatestClose([[latestClose, "62000"]], rangeStart, now), false, "latest daily close exists");
  assertEquals(historyCacheNeedsLatestClose([[latestClose - day, "61000"]], rangeStart, now), true, "latest daily close missing");
  const completeRows: Array<[number, string]> = [
    [close0, "60000"],
    [close1, "61000"],
    [latestClose, "62000"],
  ];
  assertEquals(historyCacheTtlSeconds(completeRows, rangeStart, now), 21_600, "full history cache TTL before next close");
  assertEquals(historyCacheTtlSeconds(completeRows, rangeStart, now - 60 * 60 * 1000), 21_600, "full history cache TTL");
  assertEquals(historyCacheTtlSeconds([[latestClose - day, "61000"]], rangeStart, now), 300, "incomplete latest close cache TTL");
  assertEquals(historyCacheTtlSeconds([], rangeStart, now), 300, "empty old history cache TTL");
  assertEquals(historyCacheTtlSeconds([], now, now), 21_600, "empty same-day range does not await a close that predates portfolio creation");
});
