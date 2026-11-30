(() => {
  'use strict';
  const REFRESH_MS=60000;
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
  function normalise(ticker,asset,fetchedAt) {
    const price=String(ticker?.lastPrice??'');
    if(!/^[0-9]+(?:\.[0-9]{1,8})?$/.test(price)||Number(price)<=0)return null;
    const rawChange=ticker?.priceChangePercent;
    const changeText=typeof rawChange==='string'?rawChange.trim():typeof rawChange==='number'&&Number.isFinite(rawChange)?String(rawChange):'';
    const change=/^[+-]?[0-9]+(?:\.[0-9]+)?$/.test(changeText)?Number(changeText):NaN;
    return {
      symbol:asset.symbol,name:asset.name,pair:asset.pair,mark:asset.mark,
      price,
      change24h:Number.isFinite(change)?change:null,
      fetchedAt,
      source:'Binance Spot'
    };
  }
  function monotonicNow() {
    return typeof performance!=='undefined'&&typeof performance.now==='function'?performance.now():Date.now();
  }
  function syncRateLimit() {
    const state=window.AtlasBinanceRateLimit?.getState?.();
    if(state&&state.retryAt>Date.now()) {
      rateLimitedUntil=monotonicNow()+Math.max(0,state.retryAt-Date.now());
      lastRateLimitError=new Error(state.status===418?'Binance a temporairement bloqué les requêtes depuis cette adresse IP.':'La source de marché limite temporairement les requêtes.');
      lastRateLimitError.status=state.status;return state;
    }
    rateLimitedUntil=0;lastRateLimitError=null;return null;
  }
  function applyRateLimit(error) {
    const state=window.AtlasBinanceRateLimit?.record?.(error);
    if(state){rateLimitedUntil=monotonicNow()+Math.max(0,state.retryAt-Date.now());lastRateLimitError=error;}
  }
  async function fetchBatch() {
    // The gateway's timestamp is generated at the upstream fetch and cached with the payload.
    // Do not replace it with the browser response time: a CDN HIT may intentionally be older.
    const payload=await fetchWithTimeout('/api/market/ticker');
    if(!payload||!Array.isArray(payload.items))throw new Error('Format de réponse inattendu de la passerelle de marché.');
    const timestamp=Date.parse(payload.updatedAt);
    if(!Number.isFinite(timestamp))throw new Error('Horodatage de la source de marché invalide.');
    const updatedAt=new Date(timestamp).toISOString();
    const byPair=new Map(payload.items.filter(item=>item&&typeof item.symbol==='string').map(item=>[item.symbol,item]));
    const items=ASSETS.map(asset=>normalise(byPair.get(asset.pair)||{},asset,updatedAt)).filter(Boolean);
    return {items,updatedAt};
  }
  async function getMarkets({force=false}={}) {
    syncRateLimit();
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
    pending=fetchBatch().then(result=>{
      if(!result.items.length)throw new Error('Aucun des actifs suivis ne dispose actuellement d’une paire USDC disponible sur la source.');
      cached={items:result.items,updatedAt:result.updatedAt,source:'Binance Spot'};
      lastFetchMonotonic=monotonicNow();
      const activeRateLimit=window.AtlasBinanceRateLimit?.onSuccess?.();
      if(!activeRateLimit){rateLimitedUntil=0;lastRateLimitError=null;}
      return cached;
    }).catch(error=>{
      if(error.status===418||error.status===429)applyRateLimit(error);
      throw error;
    }).finally(()=>{pending=null;});
    return pending;
  }
  window.AtlasMarketData={assets:ASSETS,getMarkets,refreshInterval:REFRESH_MS,source:'Binance Spot'};
})();