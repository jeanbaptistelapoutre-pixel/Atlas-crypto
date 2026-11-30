(() => {
  'use strict';
  const REFRESH_MS=60000;
  const MEMORY_STALE_RETRY_MS=15000;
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
  const ASSET_BY_SYMBOL=new Map(ASSETS.map(asset=>[asset.symbol,asset]));
  let cached=null;
  let lastFetchMonotonic=null;
  let pending=null;

  function monotonicNow(){
    return typeof performance!=='undefined'&&typeof performance.now==='function'?performance.now():Date.now();
  }

  async function invokeMarketData(body){
    const client=window.AtlasSupabaseClient;
    if(!client?.functions||typeof client.functions.invoke!=='function'){
      throw new Error('La session Atelier n’est pas encore prête pour accéder aux données de marché.');
    }
    const {data,error}=await client.functions.invoke('market-data',{body});
    if(error){
      let payload=null;
      try{
        if(error.context&&typeof error.context.json==='function')payload=await error.context.json();
      }catch{}
      const message=typeof payload?.message==='string'?payload.message:
        error.message||'Le service centralisé de données de marché est indisponible.';
      const wrapped=new Error(message);
      const status=Number(error.context?.status||payload?.status);
      if(Number.isInteger(status))wrapped.status=status;
      const retry=Number(payload?.retryAfterMs);
      if(Number.isFinite(retry)&&retry>=0)wrapped.retryAfterMs=retry;
      throw wrapped;
    }
    if(!data||typeof data!=='object')throw new Error('Réponse invalide du service centralisé de marché.');
    return data;
  }

  function normaliseResponse(data){
    if(!Array.isArray(data.items))throw new Error('Le service centralisé n’a retourné aucun cours exploitable.');
    const verifiedTimestamp=value=>{
      if(typeof value!=='string')return null;
      const time=Date.parse(value);
      return Number.isFinite(time)&&time>0&&time<=Date.now()?new Date(time).toISOString():null;
    };
    const fetchedAt=verifiedTimestamp(data.updatedAt);
    const items=data.items.flatMap(item=>{
      if(!item||typeof item!=='object'||typeof item.symbol!=='string')return [];
      const asset=ASSET_BY_SYMBOL.get(item.symbol);
      const price=String(item.price??'');
      const numericPrice=Number(price);
      const itemTime=verifiedTimestamp(item.fetchedAt)||fetchedAt;
      if(!asset||!/^[0-9]+(?:[.][0-9]{1,8})?$/.test(price)||!Number.isFinite(numericPrice)||numericPrice<=0||!itemTime)return [];
      const change=typeof item.change24h==='number'&&Number.isFinite(item.change24h)?item.change24h:null;
      return [{
        ...asset,
        price,
        change24h:change,
        fetchedAt:itemTime,
        source:'Binance Spot'
      }];
    });
    if(!items.length)throw new Error('Aucun cours de marché valide avec horodatage vérifiable n’a été reçu.');
    // Use the oldest verified timestamp in the combined snapshot. A single
    // older asset must never make the entire portfolio look fresher.
    const snapshotTimes=items.map(item=>Date.parse(item.fetchedAt));
    if(fetchedAt)snapshotTimes.push(Date.parse(fetchedAt));
    const updatedAt=new Date(Math.min(...snapshotTimes)).toISOString();
    return {
      items,
      updatedAt,
      source:'Binance Spot',
      stale:data.stale===true,
      error:typeof data.error==='string'?data.error:null,
      cacheStatus:typeof data.cacheStatus==='string'?data.cacheStatus:'unknown'
    };
  }

  async function fetchMarkets(force){
    const data=await invokeMarketData({action:'ticker',force:force===true});
    return normaliseResponse(data);
  }

  async function getMarkets({force=false}={}){
    const now=monotonicNow();
    const cacheDuration=cached?.stale?MEMORY_STALE_RETRY_MS:REFRESH_MS;
    if(!force&&cached&&lastFetchMonotonic!==null&&now>=lastFetchMonotonic&&now-lastFetchMonotonic<cacheDuration){
      return cached;
    }
    if(pending)return pending;
    pending=fetchMarkets(force).then(result=>{
      cached=result;
      lastFetchMonotonic=monotonicNow();
      return result;
    }).finally(()=>{pending=null;});
    return pending;
  }

  window.AtlasMarketData={
    assets:ASSETS,
    getMarkets,
    refreshInterval:REFRESH_MS,
    source:'Binance Spot · service centralisé Atlas'
  };
})();
