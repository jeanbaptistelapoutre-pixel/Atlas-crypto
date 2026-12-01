import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";

function readServerKey(): string {
  const rawSecretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (rawSecretKeys) {
    try {
      const keys = JSON.parse(rawSecretKeys) as Record<string, unknown>;
      if (typeof keys.default === "string" && keys.default.startsWith("sb_secret_")) {
        return keys.default;
      }
    } catch {
      console.error("market-data could not parse the Supabase secret-key environment.");
    }
  }
  // Compatibility fallback while the project finishes migrating its server keys.
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

const SERVER_API_KEY = readServerKey();
const BINANCE_BASE = "https://data-api.binance.vision/api/v3";
const DAY_MS = 86_400_000;
const MAX_DAYS = 1_000;
const MAX_BODY_BYTES = 32_768;
const LEASE_MS = 45_000;

function isUtcDailyCloseTimestamp(timestamp: number): boolean {
  return Number.isSafeInteger(timestamp) && timestamp > 0 &&
    timestamp % DAY_MS === DAY_MS - 1;
}

const ASSETS = [
  { symbol: "BTC", name: "Bitcoin", pair: "BTCUSDC", mark: "₿" },
  { symbol: "ETH", name: "Ethereum", pair: "ETHUSDC", mark: "Ξ" },
  { symbol: "SOL", name: "Solana", pair: "SOLUSDC", mark: "◎" },
  { symbol: "XRP", name: "XRP", pair: "XRPUSDC", mark: "✕" },
  { symbol: "BNB", name: "BNB", pair: "BNBUSDC", mark: "◆" },
  { symbol: "DOGE", name: "Dogecoin", pair: "DOGEUSDC", mark: "Ð" },
  { symbol: "ADA", name: "Cardano", pair: "ADAUSDC", mark: "₳" },
  { symbol: "LINK", name: "Chainlink", pair: "LINKUSDC", mark: "⬡" },
] as const;

const ASSET_BY_SYMBOL = new Map(ASSETS.map((asset) => [asset.symbol, asset]));

type CacheEntry = {
  payload: unknown;
  fetchedAt: string;
  expiresAt: string;
  staleUntil: string;
};

type UpstreamError = Error & {
  status?: number;
  retryAfterMs?: number | null;
};

class MarketDataServiceError extends Error {
  constructor() {
    super("Le service centralisé de données de marché est temporairement indisponible.");
    this.name = "MarketDataServiceError";
  }
}

function isAllowedOrigin(origin: string): boolean {
  return origin === "https://atlas-crypto-three.vercel.app" ||
    /^https:\/\/atlas-crypto-[a-z0-9-]+-jeanbaptistelapoutre-6483\.vercel\.app$/.test(origin);
}

function corsHeaders(origin: string | null): Headers {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (origin && isAllowedOrigin(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}

function jsonResponse(
  body: unknown,
  status: number,
  headers: Headers,
  extra: Record<string, string> = {},
): Response {
  const responseHeaders = new Headers(headers);
  responseHeaders.set("Content-Type", "application/json; charset=utf-8");
  for (const [key, value] of Object.entries(extra)) responseHeaders.set(key, value);
  return new Response(JSON.stringify(body), { status, headers: responseHeaders });
}

function parseRetryAfter(response: Response): number | null {
  const value = response.headers.get("Retry-After")?.trim() ?? "";
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(Math.ceil(seconds * 1_000), 30 * 60 * 1_000);
  }
  const timestamp = Date.parse(value);
  if (Number.isFinite(timestamp)) {
    return Math.min(Math.max(0, timestamp - Date.now()), 30 * 60 * 1_000);
  }
  return null;
}

function makeUpstreamError(message: string, status?: number, retryAfterMs?: number | null): UpstreamError {
  const error = new Error(message) as UpstreamError;
  if (Number.isInteger(status)) error.status = status;
  if (retryAfterMs !== undefined) error.retryAfterMs = retryAfterMs;
  return error;
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
  timeoutMs = 10_000,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // Keep the timeout active until the entire response body has been read.
    // fetch() alone resolves at headers; parsing JSON afterwards was previously
    // able to wait indefinitely on a stalled upstream or database response.
    const response = await fetch(input, { ...init, signal: controller.signal });
    const body = response.body ? await response.arrayBuffer() : null;
    // The fetched body may have been transparently decompressed by the runtime.
    // Do not carry over length/encoding or hop-by-hop headers from the original
    // wire response when constructing a new Response around those bytes.
    const headers = new Headers(response.headers);
    for (const name of [
      "content-encoding",
      "content-length",
      "transfer-encoding",
      "connection",
      "keep-alive",
      "proxy-authenticate",
      "proxy-authorization",
      "te",
      "trailer",
      "upgrade",
    ]) {
      headers.delete(name);
    }
    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw makeUpstreamError("La source de marché a dépassé le délai autorisé.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  let response: Response;
  try {
    response = await fetchWithTimeout(
      SUPABASE_URL + "/rest/v1/rpc/" + name,
      {
        method: "POST",
        headers: {
          "apikey": SERVER_API_KEY,
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify(args),
      },
      8_000,
    );
  } catch (error) {
    console.error(
      "market-data database RPC transport failed",
      name,
      error instanceof Error ? error.name : "unknown_error",
    );
    throw new MarketDataServiceError();
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("market-data database RPC failed", name, response.status, detail.slice(0, 500));
    throw new MarketDataServiceError();
  }
  try {
    return await response.json() as T;
  } catch {
    console.error("market-data database RPC returned invalid JSON", name);
    throw new MarketDataServiceError();
  }
}

function validateCachedHistoryRows(payload: unknown): boolean {
  if (!Array.isArray(payload) || payload.length > MAX_DAYS) return false;
  const seen = new Set<number>();
  const now = Date.now();
  for (const row of payload) {
    if (!Array.isArray(row) || row.length !== 2 ||
      !isUtcDailyCloseTimestamp(row[0]) || row[0] > now - 1 ||
      typeof row[1] !== "string" ||
      !/^[0-9]+(?:\.[0-9]{1,8})?$/.test(row[1]) || !Number.isFinite(Number(row[1])) || Number(row[1]) <= 0 ||
      seen.has(row[0])) return false;
    seen.add(row[0]);
  }
  return true;
}

function validCacheMetadata(value: unknown, now = Date.now()): value is CacheEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  if (typeof entry.fetchedAt !== "string" || typeof entry.expiresAt !== "string" ||
    typeof entry.staleUntil !== "string") return false;
  const fetchedAt = Date.parse(entry.fetchedAt);
  const expiresAt = Date.parse(entry.expiresAt);
  const staleUntil = Date.parse(entry.staleUntil);
  return Number.isFinite(fetchedAt) && fetchedAt > 0 && fetchedAt <= now &&
    Number.isFinite(expiresAt) && expiresAt > fetchedAt &&
    Number.isFinite(staleUntil) && staleUntil >= expiresAt &&
    "payload" in entry;
}

async function readCache(cacheKey: string): Promise<CacheEntry | null> {
  const result = await rpc<CacheEntry | null>("market_data_cache_read", {
    p_cache_key: cacheKey,
  });
  if (result === null) return null;
  if (!validCacheMetadata(result)) {
    console.error("market-data discarded malformed cache metadata", cacheKey);
    // A corrupt cache entry is a miss, not a database outage. The next
    // successful refresh will overwrite this key and restore a valid record.
    return null;
  }
  const payloadValid = cacheKey === "ticker:all"
    ? validateCachedTickers(result.payload, result.fetchedAt) !== null
    : validateCachedHistoryRows(result.payload);
  if (!payloadValid) {
    console.error("market-data discarded malformed cache payload", cacheKey);
    return null;
  }
  return result;
}

async function writeCache(
  cacheKey: string,
  payload: unknown,
  ttlSeconds: number,
  staleSeconds: number,
): Promise<string> {
  const result = await rpc<{ fetchedAt?: unknown }>("market_data_cache_write", {
    p_cache_key: cacheKey,
    p_payload: payload,
    p_ttl_seconds: ttlSeconds,
    p_stale_seconds: staleSeconds,
  });
  const fetchedAt = typeof result?.fetchedAt === "string" ? Date.parse(result.fetchedAt) : NaN;
  if (!Number.isFinite(fetchedAt) || fetchedAt <= 0 || fetchedAt > Date.now()) {
    throw new MarketDataServiceError();
  }
  return new Date(fetchedAt).toISOString();
}

type UpstreamSlot = {
  acquired: boolean;
  token?: string;
  retryAfterMs: number;
  reason?: "acquired" | "lease_busy" | "spacing" | "cooldown" | "unavailable";
};

async function acquireSlot(): Promise<UpstreamSlot> {
  return await rpc<UpstreamSlot>("market_data_acquire_upstream_slot", { p_lease_ms: LEASE_MS });
}

async function releaseSlot(
  token: string,
  status: number | null,
  retryAfterMs: number | null,
  minIntervalMs: number,
): Promise<void> {
  await rpc("market_data_release_upstream_slot", {
    p_lease_token: token,
    p_http_status: status,
    p_retry_after_ms: retryAfterMs,
    p_min_interval_ms: minIntervalMs,
  });
}

function oldestVerifiedTimestamp(current: string | null, candidate: string | null): string | null {
  if (!candidate || !Number.isFinite(Date.parse(candidate)) || Date.parse(candidate) > Date.now()) return current;
  if (!current || !Number.isFinite(Date.parse(current)) || Date.parse(candidate) < Date.parse(current)) return candidate;
  return current;
}

function historyCacheNeedsBackfill(rows: Array<[number, string]>, requestedStart: number): boolean {
  if (!rows.length) return false;
  const firstExpectedClose = Math.floor(requestedStart / DAY_MS) * DAY_MS + DAY_MS - 1;
  if (rows[0][0] > firstExpectedClose) return true;
  return rows.some((row, index) => index > 0 && row[0] - rows[index - 1][0] > DAY_MS + 60_000);
}

function historyCacheNeedsLatestClose(rows: Array<[number, string]>, createdAt: number, now = Date.now()): boolean {
  const latestExpectedClose = Math.floor(now / DAY_MS) * DAY_MS - 1;
  return createdAt <= latestExpectedClose &&
    (!rows.length || rows[rows.length - 1][0] < latestExpectedClose);
}

function historyCacheTtlSeconds(rows: Array<[number, string]>, rangeStart: number, now = Date.now()): number {
  if (historyCacheNeedsBackfill(rows, rangeStart) ||
    historyCacheNeedsLatestClose(rows, rangeStart, now)) {
    return 300;
  }
  const nextClosePlusGrace = Math.floor(now / DAY_MS) * DAY_MS + DAY_MS - 1 + 120_000;
  return Math.min(21_600, Math.max(300, Math.ceil((nextClosePlusGrace - now) / 1000)));
}

function cacheFresh(entry: CacheEntry | null, now = Date.now()): boolean {
  return !!entry && Date.parse(entry.expiresAt) > now;
}

function cacheStaleUsable(entry: CacheEntry | null, now = Date.now()): boolean {
  return !!entry && Date.parse(entry.staleUntil) > now;
}

function cachePayloadRows(entry: CacheEntry | null): Array<[number, string]> {
  if (!entry || !Array.isArray(entry.payload)) return [];
  return entry.payload.filter((row): row is [number, string] =>
    Array.isArray(row) && row.length === 2 &&
    isUtcDailyCloseTimestamp(row[0]) && typeof row[1] === "string" &&
    /^[0-9]+(?:\.[0-9]{1,8})?$/.test(row[1]) && Number.isFinite(Number(row[1])) && Number(row[1]) > 0
  ).sort((a, b) => a[0] - b[0]);
}

function normaliseTickers(payload: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(payload)) throw new Error("Format de réponse inattendu de Binance Spot.");
  const byPair = new Map(payload.filter((item) => item && typeof item === "object")
    .map((item) => [(item as Record<string, unknown>).symbol, item]));
  const fetchedAt = new Date().toISOString();
  const items = ASSETS.flatMap((asset) => {
    const ticker = byPair.get(asset.pair) as Record<string, unknown> | undefined;
    const price = String(ticker?.lastPrice ?? "");
    if (!/^[0-9]+(?:\.[0-9]{1,8})?$/.test(price) || !Number.isFinite(Number(price)) || Number(price) <= 0) return [];
    const rawChange = ticker?.priceChangePercent;
    const changeText = typeof rawChange === "string" ? rawChange.trim() :
      typeof rawChange === "number" && Number.isFinite(rawChange) ? String(rawChange) : "";
    const change = /^[+-]?[0-9]+(?:\.[0-9]+)?$/.test(changeText) ? Number(changeText) : null;
    return [{
      symbol: asset.symbol, name: asset.name, pair: asset.pair, mark: asset.mark,
      price, change24h: change, fetchedAt, source: "Binance Spot",
    }];
  });
  if (!items.length) throw new Error("Binance Spot n’a fourni aucun cours valide.");
  return items;
}

async function fetchTickers(): Promise<Array<Record<string, unknown>>> {
  const pairs = ASSETS.map((asset) => asset.pair);
  const url = BINANCE_BASE + "/ticker/24hr?symbols=" + encodeURIComponent(JSON.stringify(pairs));
  const response = await fetchWithTimeout(url, {
    method: "GET",
    headers: { "Accept": "application/json" },
  });
  if (!response.ok) {
    const retryAfterMs = response.status === 418 || response.status === 429 ? parseRetryAfter(response) : null;
    throw makeUpstreamError(
      response.status === 418 ? "Binance a temporairement bloqué la source de marché." :
      response.status === 429 ? "La source de marché limite temporairement les requêtes." :
      "Binance Spot a répondu avec une erreur (" + response.status + ").",
      response.status,
      retryAfterMs,
    );
  }
  return normaliseTickers(await response.json());
}

async function acquireWithShortWait(): Promise<UpstreamSlot> {
  const startedAt = Date.now();
  const maxWaitMs = 5_000;
  let result = await acquireSlot();
  if (result.acquired) return result;

  while (Date.now() - startedAt < maxWaitMs) {
    // A real Binance 418/429 cooldown must never be polled around or bypassed.
    if (result.reason === "cooldown") return result;

    const retryAfterMs = Number.isFinite(result.retryAfterMs)
      ? Math.max(100, result.retryAfterMs)
      : 250;
    // For ordinary spacing, honor the server's estimate. For an active lease,
    // poll briefly because the current upstream call may finish before lease expiry.
    const waitMs = result.reason === "spacing"
      ? Math.min(retryAfterMs, 750)
      : 250;
    const remainingMs = maxWaitMs - (Date.now() - startedAt);
    await new Promise((resolve) => setTimeout(resolve, Math.min(waitMs, remainingMs)));
    result = await acquireSlot();
    if (result.acquired) return result;
  }
  return result;
}

async function runUpstream<T>(
  work: () => Promise<T>,
  minIntervalMs: number,
  readFreshCache?: () => Promise<T | null>,
): Promise<{ value: T; cacheHit: boolean }> {
  const slot = await acquireWithShortWait();
  if (!slot.acquired || !slot.token) {
    throw makeUpstreamError(
      "Une autre actualisation de marché est déjà en cours. Les données en cache sont privilégiées.",
      503,
      slot.retryAfterMs,
    );
  }
  let status: number | null = null;
  let retryAfterMs: number | null = null;
  let cacheHit = false;
  try {
    // Double-check after acquiring the global lease. A concurrent caller may
    // have refreshed this exact cache key while this request was waiting.
    const cached = readFreshCache ? await readFreshCache() : null;
    if (cached !== null) {
      cacheHit = true;
      return { value: cached, cacheHit: true };
    }
    const result = await work();
    status = 200;
    return { value: result, cacheHit: false };
  } catch (error) {
    const upstreamError = error as UpstreamError;
    status = Number.isInteger(upstreamError.status) ? upstreamError.status! : null;
    retryAfterMs = Number.isFinite(upstreamError.retryAfterMs) ? upstreamError.retryAfterMs! : null;
    throw error;
  } finally {
    try {
      // A cache hit consumed a lease but made no upstream request; apply only
      // the lowest supported spacing instead of the endpoint's full weight.
      await releaseSlot(slot.token, cacheHit ? null : status, retryAfterMs, cacheHit ? 250 : minIntervalMs);
    } catch (error) {
      console.error("market-data could not release its upstream lease", error);
    }
  }
}

function validateCachedTickers(payload: unknown, fetchedAt: string): Array<Record<string, unknown>> | null {
  if (!Array.isArray(payload)) return null;
  const bySymbol = new Map<string, Record<string, unknown>>();
  for (const raw of payload) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    if (typeof item.symbol !== "string") continue;
    const asset = ASSET_BY_SYMBOL.get(item.symbol as never);
    const price = typeof item.price === "string" ? item.price : "";
    if (!asset || !/^[0-9]+(?:\.[0-9]{1,8})?$/.test(price) || !Number.isFinite(Number(price)) || Number(price) <= 0) continue;
    const itemFetchedAt = typeof item.fetchedAt === "string" ? Date.parse(item.fetchedAt) : NaN;
    const rawFetchedAt = Number.isFinite(itemFetchedAt) && itemFetchedAt > 0 && itemFetchedAt <= Date.now()
      ? new Date(itemFetchedAt).toISOString()
      : fetchedAt;
    const change = typeof item.change24h === "number" && Number.isFinite(item.change24h)
      ? item.change24h
      : null;
    bySymbol.set(asset.symbol, {
      symbol: asset.symbol,
      name: asset.name,
      pair: asset.pair,
      mark: asset.mark,
      price,
      change24h: change,
      fetchedAt: rawFetchedAt,
      source: "Binance Spot",
    });
  }
  return bySymbol.size ? [...bySymbol.values()] : null;
}

function staleTicker(entry: CacheEntry, error: unknown): Response {
  const message = error instanceof Error ? error.message : "Actualisation temporairement indisponible.";
  return jsonResponse({
    items: entry.payload,
    updatedAt: entry.fetchedAt,
    source: "Binance Spot",
    stale: true,
    error: message,
    cacheStatus: "stale",
  }, 200, new Headers());
}

async function getTickers(force: boolean): Promise<Response> {
  const key = "ticker:all";
  let entry: CacheEntry | null;
  try {
    entry = await readCache(key);
  } catch (error) {
    if (error instanceof MarketDataServiceError) {
      return jsonResponse({
        error: "market_data_service_unavailable",
        message: "Le service de données de marché est temporairement indisponible. Réessayez dans quelques instants.",
      }, 503, new Headers(), { "Retry-After": "5" });
    }
    throw error;
  }
  if (entry) {
    const cachedItems = validateCachedTickers(entry.payload, entry.fetchedAt);
    if (cachedItems) entry = { ...entry, payload: cachedItems };
    else {
      console.error("market-data discarded malformed ticker cache payload");
      entry = null;
    }
  }
  if (!force && cacheFresh(entry)) {
    return jsonResponse({
      items: entry?.payload ?? [],
      updatedAt: entry?.fetchedAt ?? null,
      source: "Binance Spot",
      stale: false,
      cacheStatus: "hit",
    }, 200, new Headers());
  }
  try {
    const result = await runUpstream(async () => {
      const items = await fetchTickers();
      const fetchedAt = new Date().toISOString();
      const datedItems = items.map((item) => ({ ...item, fetchedAt }));
      await writeCache(key, datedItems, 60, 600);
      return { items: datedItems, updatedAt: fetchedAt };
    }, 2_000, async () => {
      const latest = await readCache(key);
      const initialFetchedAt = entry?.fetchedAt ?? "";
      const latestFetchedAt = latest?.fetchedAt ?? "";
      const newerThanObserved = !force || !initialFetchedAt || latestFetchedAt !== initialFetchedAt;
      if (!newerThanObserved || !cacheFresh(latest)) return null;
      const latestItems = latest ? validateCachedTickers(latest.payload, latest.fetchedAt) : null;
      return latest && latestItems
        ? { items: latestItems, updatedAt: latest.fetchedAt }
        : null;
    });
    return jsonResponse({
      items: result.value.items,
      updatedAt: result.value.updatedAt,
      source: "Binance Spot",
      stale: false,
      cacheStatus: result.cacheHit ? "waited-cache-hit" : "refreshed",
    }, 200, new Headers());
  } catch (error) {
    if (cacheStaleUsable(entry)) return staleTicker(entry!, error);
    if (error instanceof MarketDataServiceError) {
      return jsonResponse({
        error: "market_data_service_unavailable",
        message: "Le service de données de marché est temporairement indisponible. Réessayez dans quelques instants.",
      }, 503, new Headers(), { "Retry-After": "5" });
    }
    const upstreamStatus = (error as UpstreamError).status;
    const status = upstreamStatus === 429 || upstreamStatus === 503 ? 503 : 502;
    const retryAfterMs = (error as UpstreamError).retryAfterMs;
    return jsonResponse({
      error: "market_data_unavailable",
      message: error instanceof Error ? error.message : "Données de marché indisponibles.",
      retryAfterMs: Number.isFinite(retryAfterMs) ? retryAfterMs : null,
    }, status, new Headers(), {
      "Retry-After": String(Math.max(1, Math.ceil((Number(retryAfterMs) || 1000) / 1000))),
    });
  }
}

function parseHistoryRequest(body: Record<string, unknown>): {
  symbols: string[];
  startTimeBySymbol: Record<string, number>;
} {
  const inputSymbols = body.symbols;
  if (!Array.isArray(inputSymbols) || inputSymbols.length < 1 ||
    inputSymbols.length > ASSETS.length ||
    inputSymbols.some((symbol) => typeof symbol !== "string" || !ASSET_BY_SYMBOL.has(symbol as never))) {
    throw new Error("La liste des actifs demandés est invalide.");
  }
  const symbols = [...new Set(inputSymbols as string[])];
  const rawStarts = body.startTimeBySymbol;
  const starts = rawStarts && typeof rawStarts === "object" && !Array.isArray(rawStarts)
    ? rawStarts as Record<string, unknown> : {};
  const now = Date.now();
  const minimum = Math.floor(now / DAY_MS) * DAY_MS - MAX_DAYS * DAY_MS;
  const startTimeBySymbol: Record<string, number> = {};
  for (const symbol of symbols) {
    const raw = starts[symbol];
    const start = raw === undefined ? minimum : typeof raw === "number" ? raw : Number.NaN;
    if (!Number.isSafeInteger(start) || start < 0 || start > now) {
      throw new Error("Une date de début d’historique est invalide.");
    }
    startTimeBySymbol[symbol] = Math.max(minimum, start);
  }
  return { symbols, startTimeBySymbol };
}

async function fetchHistory(symbol: string, startTime: number): Promise<Array<[number, string]>> {
  const asset = ASSET_BY_SYMBOL.get(symbol as never);
  if (!asset) throw new Error("Actif non autorisé.");
  const now = Date.now();
  const url = BINANCE_BASE + "/klines?symbol=" + encodeURIComponent(asset.pair) +
    "&interval=1d&startTime=" + Math.floor(startTime) + "&endTime=" +
    Math.floor(now) + "&limit=" + MAX_DAYS;
  const response = await fetchWithTimeout(url, {
    method: "GET",
    headers: { "Accept": "application/json" },
  }, 12_000);
  if (!response.ok) {
    const retryAfterMs = response.status === 418 || response.status === 429 ? parseRetryAfter(response) : null;
    throw makeUpstreamError(
      response.status === 418 ? "Binance a temporairement bloqué les requêtes historiques." :
      response.status === 429 ? "La source historique limite temporairement les requêtes." :
      "La source historique a répondu avec une erreur (" + response.status + ").",
      response.status,
      retryAfterMs,
    );
  }
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("Format de données historiques inattendu.");
  const currentTime = Date.now();
  return rows.filter((row) => Array.isArray(row) && row.length >= 7)
    .map((row) => [Number(row[6]), String(row[4])] as [number, string])
    .filter((row) => isUtcDailyCloseTimestamp(row[0]) &&
      row[0] <= currentTime - 1 &&
      /^[0-9]+(?:\.[0-9]{1,8})?$/.test(row[1]) && Number.isFinite(Number(row[1])) && Number(row[1]) > 0);
}

async function getHistory(
  symbols: string[],
  startTimeBySymbol: Record<string, number>,
  force: boolean,
): Promise<Response> {
  const candlesBySymbol: Record<string, Array<[number, string]>> = {};
  const errors: Array<Record<string, unknown>> = [];
  const sources: Record<string, string> = {};
  let newestFetchedAt: string | null = null;
  let latestCheckAt: string | null = null;

  for (const symbol of symbols) {
    const cacheKey = "history:" + symbol + ":1d";
    const requestedStart = startTimeBySymbol[symbol];
    let entry: CacheEntry | null = await readCache(cacheKey);
    let rows = cachePayloadRows(entry);
    const now = Date.now();
    const needsBackfill = historyCacheNeedsBackfill(rows, requestedStart);
    const needsLatestClose = historyCacheNeedsLatestClose(rows, requestedStart, now);
    const incompleteCacheCheckIsRecent = !!entry && now - Date.parse(entry.fetchedAt) < 300_000;
    const emptyRangeIsRecent = rows.length === 0 && now - requestedStart < DAY_MS;

    if (!force && cacheFresh(entry) && ((!needsBackfill && !needsLatestClose) || incompleteCacheCheckIsRecent) &&
      (rows.length > 0 || emptyRangeIsRecent)) {
      candlesBySymbol[symbol] = rows.filter((row) => row[0] >= requestedStart);
      sources[symbol] = "hit";
      newestFetchedAt = oldestVerifiedTimestamp(newestFetchedAt, entry!.fetchedAt);
      continue;
    }

    try {
      const startTime = rows.length > 0 && !needsBackfill
        ? Math.max(requestedStart, rows[rows.length - 1][0] + 1)
        : requestedStart;
      const result = await runUpstream(async () => {
        const fresh = await fetchHistory(symbol, startTime);
        const byTime = new Map(rows.map((row) => [row[0], row]));
        fresh.forEach((row) => byTime.set(row[0], row));
        const mergedRows = [...byTime.values()]
          .filter((row) => row[0] >= Date.now() - MAX_DAYS * DAY_MS && row[0] <= Date.now() - 1)
          .sort((a, b) => a[0] - b[0])
          .slice(-MAX_DAYS);
        const fetchedAt = await writeCache(
          cacheKey,
          mergedRows,
          historyCacheTtlSeconds(mergedRows, requestedStart),
          2_592_000,
        );
        return { rows: mergedRows, fetchedAt };
      }, 500, async () => {
        const latest = await readCache(cacheKey);
        const latestRows = cachePayloadRows(latest);
        const latestBackfill = historyCacheNeedsBackfill(latestRows, requestedStart);
        const latestNeedsLatestClose = historyCacheNeedsLatestClose(latestRows, requestedStart);
        const latestCheckIsRecent = !!latest && Date.now() - Date.parse(latest.fetchedAt) < 300_000;
        const latestEmptyRangeIsRecent = latestRows.length === 0 && Date.now() - requestedStart < DAY_MS;
        const latestFetchedAt = latest?.fetchedAt ?? "";
        const originalFetchedAt = entry?.fetchedAt ?? "";
        const newerThanObserved = !force || !originalFetchedAt || latestFetchedAt !== originalFetchedAt;
        if (!newerThanObserved || !cacheFresh(latest) ||
          ((latestBackfill || latestNeedsLatestClose) && !latestCheckIsRecent) ||
          (latestRows.length === 0 && !latestEmptyRangeIsRecent)) return null;
        return { rows: latestRows, fetchedAt: latestFetchedAt };
      });
      rows = result.value.rows;
      candlesBySymbol[symbol] = rows.filter((row) => row[0] >= requestedStart);
      sources[symbol] = result.cacheHit ? "waited-cache-hit" : "refreshed";
      newestFetchedAt = oldestVerifiedTimestamp(newestFetchedAt, result.value.fetchedAt);
      if (!result.cacheHit) latestCheckAt = new Date().toISOString();
    } catch (error) {
      if (error instanceof MarketDataServiceError) throw error;
      const upstreamError = error as UpstreamError;
      const message = error instanceof Error ? error.message : "Historique indisponible.";
      if (cacheStaleUsable(entry)) {
        candlesBySymbol[symbol] = rows.filter((row) => row[0] >= requestedStart);
        sources[symbol] = "stale";
      }
      errors.push({
        symbol,
        message,
        status: Number.isInteger(upstreamError.status) ? upstreamError.status : null,
        retryAfterMs: Number.isFinite(upstreamError.retryAfterMs) ? upstreamError.retryAfterMs : null,
      });
    }
  }

  return jsonResponse({
    candlesBySymbol,
    symbols,
    errors,
    sources,
    updatedAt: newestFetchedAt,
    checkedAt: latestCheckAt,
    source: "Binance Spot · clôtures journalières UTC",
  }, 200, new Headers());
}

async function authenticateUser(authorization: string | null): Promise<boolean> {
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) return false;
  const response = await fetchWithTimeout(SUPABASE_URL + "/auth/v1/user", {
    method: "GET",
    headers: {
      "apikey": SERVER_API_KEY,
      "Authorization": authorization,
      "Accept": "application/json",
    },
  }, 5_000);
  return response.ok;
}

async function readBodyLimited(req: Request, maxBytes: number): Promise<{ text: string; tooLarge: boolean }> {
  const reader = req.body?.getReader();
  if (!reader) return { text: "", tooLarge: false };

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      if (!result.value) continue;
      totalBytes += result.value.byteLength;
      if (totalBytes > maxBytes) {
        try { await reader.cancel(); } catch { /* the size limit already decides the response */ }
        return { text: "", tooLarge: true };
      }
      chunks.push(result.value);
    }
  } finally {
    try { reader.releaseLock(); } catch { /* reader may already be released */ }
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), tooLarge: false };
}

async function handleRequest(req: Request): Promise<Response> {
  const origin = req.headers.get("Origin");
  const headers = corsHeaders(origin);
  if (origin && !isAllowedOrigin(origin)) return jsonResponse({ error: "origin_not_allowed" }, 403, headers);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") {
    headers.set("Allow", "POST, OPTIONS");
    return jsonResponse({ error: "method_not_allowed" }, 405, headers);
  }
  if (!SUPABASE_URL || !SERVER_API_KEY) {
    console.error("market-data required server environment is missing");
    return jsonResponse({ error: "service_unavailable" }, 503, headers);
  }
  try {
    if (!await authenticateUser(req.headers.get("Authorization"))) {
      return jsonResponse({ error: "unauthorized" }, 401, headers);
    }
  } catch {
    return jsonResponse({ error: "authentication_unavailable" }, 503, headers);
  }

  const contentLengthHeader = req.headers.get("Content-Length")?.trim() ?? "";
  if (/^[0-9]+$/.test(contentLengthHeader) && Number(contentLengthHeader) > MAX_BODY_BYTES) {
    return jsonResponse({ error: "request_too_large" }, 413, headers);
  }
  let rawBody: string;
  try {
    const bodyResult = await readBodyLimited(req, MAX_BODY_BYTES);
    if (bodyResult.tooLarge) return jsonResponse({ error: "request_too_large" }, 413, headers);
    rawBody = bodyResult.text;
  } catch {
    return jsonResponse({ error: "invalid_request_body" }, 400, headers);
  }
  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400, headers);
  }

  if (body.action === "ticker") {
    const response = await getTickers(body.force === true);
    const responseHeaders = new Headers(response.headers);
    headers.forEach((value, key) => responseHeaders.set(key, value));
    return new Response(response.body, { status: response.status, headers: responseHeaders });
  }
  if (body.action === "history") {
    try {
      const input = parseHistoryRequest(body);
      const response = await getHistory(input.symbols, input.startTimeBySymbol, body.force === true);
      const responseHeaders = new Headers(response.headers);
      headers.forEach((value, key) => responseHeaders.set(key, value));
      return new Response(response.body, { status: response.status, headers: responseHeaders });
    } catch (error) {
      if (error instanceof MarketDataServiceError) {
        return jsonResponse({
          error: "market_data_service_unavailable",
          message: "Le service centralisé de données de marché est temporairement indisponible. Les données en cache locales sont conservées.",
        }, 503, headers, { "Retry-After": "5" });
      }
      return jsonResponse({
        error: "invalid_history_request",
        message: error instanceof Error ? error.message : "Paramètres historiques invalides.",
      }, 400, headers);
    }
  }
  return jsonResponse({ error: "unsupported_action" }, 400, headers);
}

if (import.meta.main) {
  Deno.serve(handleRequest);
}

export { handleRequest, parseHistoryRequest, validateCachedTickers, validateCachedHistoryRows, cachePayloadRows, oldestVerifiedTimestamp, validCacheMetadata, readBodyLimited, fetchWithTimeout, historyCacheNeedsBackfill, historyCacheNeedsLatestClose, historyCacheTtlSeconds };
