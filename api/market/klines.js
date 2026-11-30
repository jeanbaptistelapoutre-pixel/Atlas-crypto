'use strict';

const {
  getAsset,
  parseRequestUrl,
  setSecurityHeaders,
  setPublicCacheHeaders,
  methodNotAllowed,
  badRequest,
  requestBinance,
  upstreamFailure,
  sanitizeKlinePayload
} = require('../../lib/binance-market-data');

async function handler(req, res) {
  setSecurityHeaders(res);
  if (!req || req.method !== 'GET') return methodNotAllowed(res);

  const url = parseRequestUrl(req);
  const entries = [...url.searchParams.entries()];
  if (entries.length !== 1 || entries[0][0] !== 'symbol') {
    return badRequest(res, 'invalid_market_symbol');
  }

  const asset = getAsset(entries[0][1]);
  if (!asset) return badRequest(res, 'unsupported_market_symbol');

  try {
    // All callers share the same query/cache key. The server owns the interval and limit.
    const path = '/klines?symbol=' + encodeURIComponent(asset.pair) + '&interval=1d&limit=1000';
    const payload = await requestBinance(path);
    const candles = sanitizeKlinePayload(payload);

    setPublicCacheHeaders(res, 1800, 3600);
    return res.status(200).json({ candles, updatedAt: new Date().toISOString(), source: 'Binance Spot · clôtures journalières UTC' });
  } catch (error) {
    return upstreamFailure(res, error);
  }
}

module.exports = handler;
