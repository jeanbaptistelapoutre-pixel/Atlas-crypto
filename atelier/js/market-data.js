(() => {
  'use strict';
  const BASE='https://data-api.binance.vision/api/v3';
  const REFRESH_MS=60000;
  const RATE_LIMIT_FALLBACK_MS=60000;
  const IP_BAN_FALLBACK_MS=120000;
  const ASSETS=[
    {symbol:'BTC',name:'Bitcoin',pair:'BTCUSDC',mark:'₿'},
    {symbol:'ETH',name:'Ethereum',pair:'ETHUSDC',mark:'Ξ'},
    {symbol:'SOL',name:'Solana',pair:'SOLUSDC',mark:'◎'},
    {symbol:'XRP',name:'XRP',pair:'XRPUSDC',mark:'✕'},
    {symbol:'BNB',name:'BNB',pair:'BNBUSDC',mark:'◆'},
    {symbol:'DOGE',name:'Dogecoin',pair:'DOGEUSDC',mark:'Ð'},
    {symbol:'ADA',name:'Cardano',pair:'ADAUSDC',mark:'₳'},
    {symbol:'LINK',name:'Chainlink',pair:'LINKUSDC',mark:'⬡'}
  ];
  let cached=null;
  let lastFetchMonotonic=null;
  let pending=null;
  let rateLimitedUntil=0;
  let consecutiveRateLimits=0;
  let lastRateLimitError=null;
  function readRetryAfterMs(response) {
    let header='';
    try { header=response.headers?.get?.('Retry-After')||''; } catch {}
    const value=String(header).trim();
    if(!value)return null;
    const seconds=Number(value);
    if(Number.isFinite(seconds)&&seconds>=0)return Math.ceil(seconds*1000);
    const date=Date.parse(value);
    return Number.isFinite(date)?Math.max(0,date-Date.now()):null;
  }

  async function fetchWithTimeout(url) {
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),10000);
    try {
      const response=await fetch(url,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',signal:controller.signal,headers:{'Accept':'application/json'}});
      if(!response.ok){
        const message=response.status===429
          ?'La source de marché limite temporairement les requêtes.'
          :response.status===418
            ?'Binance a temporairement bloqué les requêtes depuis cette adresse IP.'
            :response.status===403
              ?'La source de marché a refusé la requête (403).'
              :'La source de marché a répondu avec une erreur ('+response.status+').';
        const error=new Error(message);
        error.status=response.status;
        if(response.status===418||response.status===429)error.retryAfterMs=readRetryAfterMs(response);
        throw error;
      }
      return await response.json();
    } catch(error) {
      if(error.name==='AbortError')throw new Error('La connexion à la source de marché a dépassé le délai autorisé.');
      throw error;
    } finally {clearTimeout(timeout);}
  }
  function normalise(ticker,asset) {
    const price=String(ticker?.lastPrice??'');
    if(!/^[0-9]+(?:\.[0-9]{1,8})?$/.test(price)||Number(price)<=0)return null;
    const rawChange=ticker?.priceChangePercent;
    const changeText=typeof rawChange==='string'?rawChange.trim():typeof rawChange==='number'&&Number.isFinite(rawChange)?String(rawChange):'';
    const change=/^[+-]?[0-9]+(?:\.[0-9]+)?$/.test(changeText)?Number(changeText):NaN;
    return {
      symbol:asset.symbol,name:asset.name,pair:asset.pair,mark:asset.mark,
      price,
      change24h:Number.isFinite(change)?change:null,
      fetchedAt:new Date().toISOString(),
      source:'Binance Spot'
    };
  }
  function monotonicNow() {
    return typeof performance!=='undefined'&&typeof performance.now==='function'?performance.now():Date.now();
  }
  function applyRateLimit(error) {
    consecutiveRateLimits+=1;
    const minimum=error.status===418?IP_BAN_FALLBACK_MS:RATE_LIMIT_FALLBACK_MS;
    const backoff=Math.min(minimum*(2**Math.min(consecutiveRateLimits-1,5)),30*60*1000);
    const retryAfter=error.retryAfterMs;
    const hasRetryAfter=typeof retryAfter==='number'&&Number.isFinite(retryAfter)&&retryAfter>=0;
    const delay=Math.max(minimum,hasRetryAfter?retryAfter:backoff);
    rateLimitedUntil=monotonicNow()+delay;
    lastRateLimitError=error;
  }
  async function fetchBatch() {
    const symbols=ASSETS.map(asset=>asset.pair);
    const url=BASE+'/ticker/24hr?symbols='+encodeURIComponent(JSON.stringify(symbols));
    let payload;
    try {
      payload=await fetchWithTimeout(url);
    } catch(error) {
      // Do not multiply a rate-limit, IP-ban or access-denied response into eight more requests.
      if([403,418,429].includes(error.status))throw error;
      // A batch can fail if a venue has removed or restricted one pair. Retry individually to preserve available assets.
      const results=await Promise.allSettled(ASSETS.map(async asset=>{
        const ticker=await fetchWithTimeout(BASE+'/ticker/24hr?symbol='+encodeURIComponent(asset.pair));
        return normalise(ticker,asset);
      }));
      const blocked=results.find(result=>result.status==='rejected'&&[403,418,429].includes(result.reason?.status));
      if(blocked)throw blocked.reason;
      const partial=results.filter(result=>result.status==='fulfilled'&&result.value).map(result=>result.value);
      if(!partial.length)throw error;
      return partial;
    }
    if(!Array.isArray(payload))throw new Error('Format de réponse inattendu de la source de marché.');
    const byPair=new Map(payload.map(item=>[item.symbol,item]));
    return ASSETS.map(asset=>normalise(byPair.get(asset.pair)||{},asset)).filter(Boolean);
  }
  async function getMarkets({force=false}={}) {
    const now=monotonicNow();
    if(!force&&cached&&lastFetchMonotonic!==null&&now>=lastFetchMonotonic&&now-lastFetchMonotonic<REFRESH_MS)return cached;
    if(pending)return pending;
    if(now<rateLimitedUntil){
      const remaining=Math.max(1,Math.ceil((rateLimitedUntil-now)/1000));
      const error=new Error((lastRateLimitError?.message||'Actualisation temporairement suspendue.')+' Nouvelle tentative possible dans environ '+remaining+' s.');
      error.status=lastRateLimitError?.status;
      error.retryAfterMs=rateLimitedUntil-now;
      throw error;
    }
    pending=fetchBatch().then(items=>{
      if(!items.length)throw new Error('Aucun des actifs suivis ne dispose actuellement d’une paire USDC disponible sur la source.');
      cached={items,updatedAt:new Date().toISOString(),source:'Binance Spot'};
      lastFetchMonotonic=monotonicNow();
      consecutiveRateLimits=0;
      rateLimitedUntil=0;
      lastRateLimitError=null;
      return cached;
    }).catch(error=>{
      if(error.status===418||error.status===429)applyRateLimit(error);
      throw error;
    }).finally(()=>{pending=null;});
    return pending;
  }
  window.AtlasMarketData={assets:ASSETS,getMarkets,refreshInterval:REFRESH_MS,source:'Binance Spot'};
})();