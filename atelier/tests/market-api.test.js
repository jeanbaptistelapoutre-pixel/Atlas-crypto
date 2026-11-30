'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const tickerHandler = require('../../api/market/ticker');
const klinesHandler = require('../../api/market/klines');

function makeResponse(payload, status = 200, headers = {}) {
  const normalized = Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), String(value)])
  );
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: name => normalized[String(name).toLowerCase()] ?? null },
    json: async () => payload
  };
}

function makeRes() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    setHeader(name, value) { this.headers[String(name).toLowerCase()] = String(value); return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

async function invoke(handler, { method = 'GET', url, fetchImpl }) {
  const previousFetch = global.fetch;
  global.fetch = fetchImpl;
  const res = makeRes();
  try {
    await handler({ method, url, headers: {} }, res);
    return res;
  } finally {
    global.fetch = previousFetch;
  }
}

function tickerPayload() {
  return [
    ['BTCUSDC', '60000', '1.2'],
    ['ETHUSDC', '3000', '-0.5'],
    ['SOLUSDC', '150', '2'],
    ['XRPUSDC', '0.6', '0'],
    ['BNBUSDC', '600', '0.2'],
    ['DOGEUSDC', '0.2', '3'],
    ['ADAUSDC', '0.5', '-1'],
    ['LINKUSDC', '15', '0.1'],
    ['FAKEUSDC', '1', '99']
  ].map(([symbol, lastPrice, priceChangePercent]) => ({ symbol, lastPrice, priceChangePercent }));
}

test('ticker endpoint fetches one fixed allow-listed batch and returns sanitized public data', async () => {
  const calls = [];
  const res = await invoke(tickerHandler, {
    url: '/api/market/ticker',
    fetchImpl: async url => {
      calls.push(String(url));
      return makeResponse(tickerPayload());
    }
  });
  assert.equal(res.statusCode, 200);
  assert.equal(calls.length, 1);
  const upstream = new URL(calls[0]);
  assert.equal(upstream.origin, 'https://data-api.binance.vision');
  assert.equal(upstream.pathname, '/api/v3/ticker/24hr');
  assert.deepEqual(JSON.parse(upstream.searchParams.get('symbols')), [
    'BTCUSDC', 'ETHUSDC', 'SOLUSDC', 'XRPUSDC', 'BNBUSDC', 'DOGEUSDC', 'ADAUSDC', 'LINKUSDC'
  ]);
  assert.equal(res.body.items.length, 8);
  assert.equal(res.body.items.some(item => item.symbol === 'FAKEUSDC'), false);
  assert.deepEqual(Object.keys(res.body.items[0]).sort(), ['lastPrice', 'priceChangePercent', 'symbol']);
  assert.equal(res.body.source, 'Binance Spot');
  assert.ok(Number.isFinite(Date.parse(res.body.updatedAt)));
  assert.equal(res.headers['vercel-cdn-cache-control'], 'public, s-maxage=20, stale-while-revalidate=40');
  assert.equal(res.headers['cache-control'], 'public, max-age=0, must-revalidate');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
});

test('ticker endpoint rejects methods and caller-supplied query strings without upstream calls', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return makeResponse(tickerPayload()); };
  const methodRes = await invoke(tickerHandler, { method: 'POST', url: '/api/market/ticker', fetchImpl });
  const queryRes = await invoke(tickerHandler, { url: '/api/market/ticker?symbols=FAKEUSDC', fetchImpl });
  assert.equal(methodRes.statusCode, 405);
  assert.equal(methodRes.headers.allow, 'GET');
  assert.equal(queryRes.statusCode, 400);
  assert.equal(calls, 0);
});

test('ticker endpoint forwards upstream 429 and Retry-After without making the error cacheable', async () => {
  const res = await invoke(tickerHandler, {
    url: '/api/market/ticker',
    fetchImpl: async () => makeResponse({ message: 'limited' }, 429, { 'Retry-After': '120' })
  });
  assert.equal(res.statusCode, 429);
  assert.equal(res.headers['retry-after'], '120');
  assert.equal(res.headers['cache-control'], 'no-store, max-age=0');
  assert.equal(res.headers['vercel-cdn-cache-control'], undefined);
  assert.deepEqual(res.body, { error: 'upstream_rate_limited' });
});

test('ticker endpoint does not expose unsupported or malformed upstream records', async () => {
  const res = await invoke(tickerHandler, {
    url: '/api/market/ticker',
    fetchImpl: async () => makeResponse([
      { symbol: 'BTCUSDC', lastPrice: '0', priceChangePercent: '1' },
      { symbol: 'FAKEUSDC', lastPrice: '100', priceChangePercent: '1' }
    ])
  });
  assert.equal(res.statusCode, 502);
  assert.equal(res.body.error, 'market_data_unavailable');
});

test('klines endpoint accepts one supported symbol and fixes Binance interval and limit server-side', async () => {
  const calls = [];
  const now = Date.UTC(2026, 10, 30, 0, 0, 0);
  const rows = [
    [now - 2 * 86400000, '1', '2', '1', '1.5', '10', now - 86400001, '0', 0, '0', '0', '0'],
    [now - 86400000, '1', '2', '1', '1.7', '10', now - 1, '0', 0, '0', '0', '0']
  ];
  const res = await invoke(klinesHandler, {
    url: '/api/market/klines?symbol=BTC',
    fetchImpl: async url => { calls.push(String(url)); return makeResponse(rows); }
  });
  assert.equal(res.statusCode, 200);
  assert.equal(calls.length, 1);
  const upstream = new URL(calls[0]);
  assert.equal(upstream.origin, 'https://data-api.binance.vision');
  assert.equal(upstream.pathname, '/api/v3/klines');
  assert.equal(upstream.searchParams.get('symbol'), 'BTCUSDC');
  assert.equal(upstream.searchParams.get('interval'), '1d');
  assert.equal(upstream.searchParams.get('limit'), '1000');
  assert.equal(upstream.searchParams.has('startTime'), false);
  assert.equal(upstream.searchParams.has('endTime'), false);
  assert.deepEqual(res.body.candles, [[now - 86400000 - 1, '1.5'], [now - 1, '1.7']]);
  assert.equal(res.body.source, 'Binance Spot · clôtures journalières UTC');
  assert.ok(Number.isFinite(Date.parse(res.body.updatedAt)));
  assert.equal(res.headers['vercel-cdn-cache-control'], 'public, s-maxage=1800, stale-while-revalidate=3600');
});

test('klines endpoint rejects unsupported symbols and arbitrary parameters before fetching', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return makeResponse([]); };
  const unsupported = await invoke(klinesHandler, {
    url: '/api/market/klines?symbol=FAKE',
    fetchImpl
  });
  const injected = await invoke(klinesHandler, {
    url: '/api/market/klines?symbol=BTC&interval=1m',
    fetchImpl
  });
  assert.equal(unsupported.statusCode, 400);
  assert.equal(unsupported.body.error, 'unsupported_market_symbol');
  assert.equal(injected.statusCode, 400);
  assert.equal(injected.body.error, 'invalid_market_symbol');
  assert.equal(calls, 0);
});

test('klines endpoint forwards upstream 418 and Retry-After', async () => {
  const res = await invoke(klinesHandler, {
    url: '/api/market/klines?symbol=ETH',
    fetchImpl: async () => makeResponse({ message: 'banned' }, 418, { 'Retry-After': '3600' })
  });
  assert.equal(res.statusCode, 418);
  assert.equal(res.headers['retry-after'], '3600');
  assert.equal(res.headers['cache-control'], 'no-store, max-age=0');
});
