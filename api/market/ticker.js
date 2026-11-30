'use strict';

const {
  ASSETS,
  parseRequestUrl,
  setSecurityHeaders,
  setPublicCacheHeaders,
  methodNotAllowed,
  badRequest,
  requestBinance,
  upstreamFailure,
  sanitizeTickerPayload
} = require('../../lib/binance-market-data');

async function handler(req, res) {
  setSecurityHeaders(res);
  if (!req || req.method !== 'GET') return methodNotAllowed(res);

  const url = parseRequestUrl(req);
  if (url.search) return badRequest(res, 'unexpected_query_parameters');

  try {
    const symbols = ASSETS.map(asset => asset.pair);
    const path = '/ticker/24hr?symbols=' + encodeURIComponent(JSON.stringify(symbols));
    const payload = await requestBinance(path);
    const tickers = sanitizeTickerPayload(payload);
    if (!tickers.length) throw new Error('No supported market tickers were returned.');

    setPublicCacheHeaders(res, 20, 40);
    return res.status(200).json({ items: tickers, updatedAt: new Date().toISOString(), source: 'Binance Spot' });
  } catch (error) {
    return upstreamFailure(res, error);
  }
}

module.exports = handler;
