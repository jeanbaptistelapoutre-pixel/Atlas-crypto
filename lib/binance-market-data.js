'use strict';

const BINANCE_BASE = 'https://data-api.binance.vision/api/v3';
const REQUEST_TIMEOUT_MS = 10000;
const ASSETS = Object.freeze([
  { symbol: 'BTC', pair: 'BTCUSDC' },
  { symbol: 'ETH', pair: 'ETHUSDC' },
  { symbol: 'SOL', pair: 'SOLUSDC' },
  { symbol: 'XRP', pair: 'XRPUSDC' },
  { symbol: 'BNB', pair: 'BNBUSDC' },
  { symbol: 'DOGE', pair: 'DOGEUSDC' },
  { symbol: 'ADA', pair: 'ADAUSDC' },
  { symbol: 'LINK', pair: 'LINKUSDC' }
]);
const ASSET_BY_SYMBOL = new Map(ASSETS.map(asset => [asset.symbol, asset]));

function parseRequestUrl(req) {
  if (!req || typeof req.url !== 'string') return new URL('/', 'https://atlas.invalid');
  return new URL(req.url, 'https://atlas.invalid');
}

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

function setPublicCacheHeaders(res, sMaxAge, staleWhileRevalidate) {
  // The browser must revalidate; only Vercel's CDN should retain shared public data.
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  res.setHeader(
    'Vercel-CDN-Cache-Control',
    'public, s-maxage=' + sMaxAge + ', stale-while-revalidate=' + staleWhileRevalidate
  );
}

function setNoStoreHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
}

function methodNotAllowed(res) {
  res.setHeader('Allow', 'GET');
  setNoStoreHeaders(res);
  return res.status(405).json({ error: 'method_not_allowed' });
}

function badRequest(res, code) {
  setNoStoreHeaders(res);
  return res.status(400).json({ error: code });
}

function retryAfterSeconds(value) {
  const text = String(value || '').trim();
  if (!text) return null;
  const seconds = Number(text);
  if (Number.isFinite(seconds) && seconds >= 0) return String(Math.ceil(seconds));
  const timestamp = Date.parse(text);
  if (!Number.isFinite(timestamp)) return null;
  return String(Math.max(0, Math.ceil((timestamp - Date.now()) / 1000)));
}

async function requestBinance(path) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(BINANCE_BASE + path, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'omit',
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    });
    if (!response.ok) {
      const error = new Error('Binance market-data request failed.');
      error.upstreamStatus = response.status;
      error.retryAfter = response.headers?.get?.('Retry-After') || null;
      throw error;
    }
    return await response.json();
  } catch (error) {
    if (error?.name === 'AbortError') {
      const timeoutError = new Error('Binance market-data request timed out.');
      timeoutError.code = 'UPSTREAM_TIMEOUT';
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function upstreamFailure(res, error) {
  setNoStoreHeaders(res);
  const upstreamStatus = Number(error?.upstreamStatus);
  const status = upstreamStatus === 418 || upstreamStatus === 429
    ? upstreamStatus
    : error?.code === 'UPSTREAM_TIMEOUT' ? 504 : 502;
  const retry = retryAfterSeconds(error?.retryAfter);
  if ((status === 418 || status === 429) && retry !== null) {
    res.setHeader('Retry-After', retry);
  }
  const code = status === 418
    ? 'upstream_ip_banned'
    : status === 429
      ? 'upstream_rate_limited'
      : status === 504
        ? 'upstream_timeout'
        : 'market_data_unavailable';
  return res.status(status).json({ error: code });
}

function getAsset(symbol) {
  return typeof symbol === 'string' ? ASSET_BY_SYMBOL.get(symbol) || null : null;
}

function sanitizeTickerPayload(payload) {
  if (!Array.isArray(payload)) throw new Error('Unexpected Binance ticker payload.');
  const bySymbol = new Map(payload
    .filter(item => item && typeof item.symbol === 'string')
    .map(item => [item.symbol, item]));
  const result = [];
  for (const asset of ASSETS) {
    const ticker = bySymbol.get(asset.pair);
    if (!ticker) continue;
    const price = String(ticker.lastPrice ?? '');
    if (!/^[0-9]+(?:\.[0-9]{1,8})?$/.test(price) || Number(price) <= 0) continue;
    const rawChange = ticker.priceChangePercent;
    const changeText = typeof rawChange === 'string'
      ? rawChange.trim()
      : typeof rawChange === 'number' && Number.isFinite(rawChange)
        ? String(rawChange) : '';
    const change = /^[+-]?[0-9]+(?:\.[0-9]+)?$/.test(changeText) ? changeText : null;
    result.push({
      symbol: asset.pair,
      lastPrice: price,
      priceChangePercent: change
    });
  }
  return result;
}

function sanitizeKlinePayload(payload) {
  if (!Array.isArray(payload)) throw new Error('Unexpected Binance kline payload.');
  const byCloseTime = new Map();
  for (const row of payload) {
    if (!Array.isArray(row) || row.length < 7) continue;
    const closeTime = Number(row[6]);
    const closePrice = String(row[4] ?? '');
    if (!Number.isSafeInteger(closeTime) || closeTime <= 0) continue;
    if (!/^[0-9]+(?:\.[0-9]{1,8})?$/.test(closePrice) || Number(closePrice) <= 0) continue;
    byCloseTime.set(closeTime, [closeTime, closePrice]);
  }
  return [...byCloseTime.values()]
    .sort((a, b) => a[0] - b[0])
    .slice(-1000);
}

module.exports = {
  ASSETS,
  getAsset,
  parseRequestUrl,
  setSecurityHeaders,
  setPublicCacheHeaders,
  setNoStoreHeaders,
  methodNotAllowed,
  badRequest,
  requestBinance,
  upstreamFailure,
  sanitizeTickerPayload,
  sanitizeKlinePayload
};
