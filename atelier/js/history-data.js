(() => {
  'use strict';
  const DAY=86400000;
  const MAX_DAYS=1000;
  const CACHE_KEY='atlas-atelier-history-v1';
  const RETRY_AFTER_ERROR_MS=5*60*1000;
  const SUCCESS_RECHECK_MS=6*60*60*1000;

  function isUtcDailyCloseTimestamp(timestamp) {
    return Number.isSafeInteger(timestamp)&&timestamp>0&&timestamp%DAY===DAY-1;
  }

  function emptyCache(portfolio) {
    return {version:1,createdAt:portfolio.createdAt,checkedDay:0,checkedAt:0,checkedWithErrors:false,lastSuccessAt:null,retryAfterAt:null,rateLimitCount:0,lastErrors:[],candles:{}};
  }

  function readCache(portfolio) {
    try {
      const raw=localStorage.getItem(CACHE_KEY);
      if(!raw)return emptyCache(portfolio);
      const data=JSON.parse(raw);
      if(!data||data.version!==1||data.createdAt!==portfolio.createdAt||!data.candles||typeof data.candles!=='object'||Array.isArray(data.candles))return emptyCache(portfolio);
      const now=Date.now();
      const candles={};
      for(const asset of window.AtlasMarketData.assets) {
        const rows=Array.isArray(data.candles[asset.symbol])?data.candles[asset.symbol]:[];
        const byTime=new Map();
        for(const row of rows) {
          if(!Array.isArray(row)||row.length!==2)continue;
          const timestamp=Number(row[0]);
          const price=String(row[1]);
          if(!isUtcDailyCloseTimestamp(timestamp)||timestamp>now-1||!/^[0-9]+(?:\.[0-9]{1,8})?$/.test(price)||!Number.isFinite(Number(price))||Number(price)<=0)continue;
          byTime.set(timestamp,[timestamp,price]);
        }
        const clean=[...byTime.values()].sort((a,b)=>a[0]-b[0]).slice(-MAX_DAYS);
        if(clean.length)candles[asset.symbol]=clean;
      }
      const checkedDay=Number.isSafeInteger(data.checkedDay)&&data.checkedDay>=0&&data.checkedDay<=now?data.checkedDay:0;
      const rawCheckedAt=Number(data.checkedAt);
      const checkedAt=Number.isFinite(rawCheckedAt)&&rawCheckedAt>=0&&rawCheckedAt<=now?rawCheckedAt:0;
      const lastTime=typeof data.lastSuccessAt==='string'?Date.parse(data.lastSuccessAt):NaN;
      const lastSuccessAt=Number.isFinite(lastTime)&&lastTime<=now?new Date(lastTime).toISOString():null;
      const retryTime=typeof data.retryAfterAt==='string'?Date.parse(data.retryAfterAt):NaN;
      const retryAfterAt=Number.isFinite(retryTime)&&retryTime>now?new Date(retryTime).toISOString():null;
      const rateLimitCount=Number.isSafeInteger(data.rateLimitCount)&&data.rateLimitCount>=0&&data.rateLimitCount<=32?data.rateLimitCount:0;
      const lastErrors=Array.isArray(data.lastErrors)?data.lastErrors.filter(item=>item&&typeof item.symbol==='string'&&item.symbol.length<=16&&typeof item.message==='string').slice(0,20).map(item=>({
        symbol:item.symbol,
        message:item.message.slice(0,300),
        status:Number.isInteger(item.status)&&item.status>=100&&item.status<=599?item.status:null
      })):[];
      return {version:1,createdAt:portfolio.createdAt,checkedDay,checkedAt,checkedWithErrors:data.checkedWithErrors===true,lastSuccessAt,retryAfterAt,rateLimitCount,lastErrors,candles};
    } catch { return emptyCache(portfolio); }
  }

  function writeCache(cache) {
    try { localStorage.setItem(CACHE_KEY,JSON.stringify(cache)); return true; }
    catch(error) { console.warn('Atelier : cache historique non enregistré.',error); return false; }
  }

  function historyCacheNeedsBackfill(rows,rangeStart) {
    if(!Array.isArray(rows)||!rows.length)return false;
    const ordered=rows.slice().sort((a,b)=>Number(a[0])-Number(b[0]));
    const firstExpectedClose=Math.floor(rangeStart/DAY)*DAY+DAY-1;
    if(Number(ordered[0][0])>firstExpectedClose)return true;
    return ordered.some((row,index)=>index>0&&Number(row[0])-Number(ordered[index-1][0])>DAY+60000);
  }

  async function fetchAssetHistory(asset,startTime,now,force=false) {
    const client=window.AtlasSupabaseClient;
    if(!client?.functions||typeof client.functions.invoke!=='function') {
      throw new Error('La session Atelier n’est pas prête pour récupérer l’historique de marché.');
    }
    const {data,error}=await client.functions.invoke('market-data',{
      body:{
        action:'history',
        symbols:[asset.symbol],
        startTimeBySymbol:{[asset.symbol]:Math.max(0,Math.floor(startTime))},
        force:force===true
      }
    });
    if(error) {
      let payload=null;
      try { if(error.context&&typeof error.context.json==='function')payload=await error.context.json(); } catch {}
      const wrapped=new Error(typeof payload?.message==='string'?payload.message:
        'Le service centralisé ne peut pas récupérer l’historique de marché.');
      const status=Number(error.context?.status||payload?.status);
      if(Number.isInteger(status))wrapped.status=status;
      const retry=Number(payload?.retryAfterMs);
      if(Number.isFinite(retry)&&retry>=0)wrapped.retryAfterMs=retry;
      throw wrapped;
    }
    if(!data||typeof data!=='object'||!data.candlesBySymbol||typeof data.candlesBySymbol!=='object') {
      throw new Error('Réponse historique invalide du service centralisé.');
    }
    const rawRows=data.candlesBySymbol[asset.symbol];
    const rows=Array.isArray(rawRows)?rawRows
      .filter(row=>Array.isArray(row)&&row.length===2)
      .map(row=>[Number(row[0]),String(row[1])])
      .filter(row=>isUtcDailyCloseTimestamp(row[0])&&row[0]<=now-1&&/^[0-9]+(?:[.][0-9]{1,8})?$/.test(row[1])&&Number.isFinite(Number(row[1]))&&Number(row[1])>0):[];
    const itemErrors=Array.isArray(data.errors)?data.errors.filter(item=>item&&item.symbol===asset.symbol):[];
    return {
      rows,
      errors:itemErrors.map(item=>({
        symbol:asset.symbol,
        message:typeof item.message==='string'?item.message:'Échec de récupération de l’historique.',
        status:Number.isInteger(item.status)?item.status:null,
        retryAfterMs:Number.isFinite(item.retryAfterMs)?item.retryAfterMs:null
      })),
      source:data.sources?.[asset.symbol]||'unknown',
      updatedAt:typeof data.updatedAt==='string'&&Number.isFinite(Date.parse(data.updatedAt))&&Date.parse(data.updatedAt)<=now
        ?new Date(Date.parse(data.updatedAt)).toISOString():null,
      checkedAt:typeof data.checkedAt==='string'&&Number.isFinite(Date.parse(data.checkedAt))&&Date.parse(data.checkedAt)<=now
        ?new Date(Date.parse(data.checkedAt)).toISOString():null
    };
  }

  async function getDailyHistory(portfolio,{force=false}={}) {
    // BTC and ETH are always loaded as buy-and-hold benchmarks, even when not held in the portfolio.
    const symbols=[...new Set([...portfolio.transactions.map(tx=>tx.symbol),'BTC','ETH'])];
    const allAssets=window.AtlasMarketData.assets;
    const assetBySymbol=Object.fromEntries(allAssets.map(asset=>[asset.symbol,asset]));
    const unknown=symbols.filter(symbol=>!assetBySymbol[symbol]);
    if(unknown.length)throw new Error('Historique indisponible pour les actifs suivants : '+unknown.join(', ')+'.');

    const now=Date.now();
    const todayStart=Math.floor(now/DAY)*DAY;
    const createdAt=Date.parse(portfolio.createdAt);
    if(!Number.isFinite(createdAt))throw new Error('La date de création du portefeuille est invalide.');
    // The current UTC candle is incomplete and filtered below; start 1,000 full UTC days back.
    const maxStart=todayStart-MAX_DAYS*DAY;
    const rangeStart=Math.max(Math.floor(createdAt/DAY)*DAY,maxStart);
    const truncated=createdAt<rangeStart;
    const cache=readCache(portfolio);
    const elapsedSinceCheck=now-Number(cache.checkedAt||0);
    const retryRemaining=cache.retryAfterAt?Math.max(0,Date.parse(cache.retryAfterAt)-now):0;
    const retryDue=cache.checkedWithErrors===true
      ?(elapsedSinceCheck<0||elapsedSinceCheck>=Math.max(RETRY_AFTER_ERROR_MS,retryRemaining))
      :(elapsedSinceCheck<0||elapsedSinceCheck>=SUCCESS_RECHECK_MS);
    const sharedRateLimit=window.AtlasBinanceRateLimit?.getState?.();
    const sharedRetryAt=Number.isSafeInteger(sharedRateLimit?.retryAt)?sharedRateLimit.retryAt:0;
    const cachedRetryAt=cache.retryAfterAt?Date.parse(cache.retryAfterAt):0;
    const rateLimitCooldownUntil=Math.max(Number.isFinite(cachedRetryAt)?cachedRetryAt:0,sharedRetryAt);
    const rateLimitCooldownActive=rateLimitCooldownUntil>now;
    const shouldCheckToday=!rateLimitCooldownActive&&(force||Number(cache.checkedDay)!==todayStart||retryDue);
    const errors=[];
    const results={};
    let attemptedRefresh=false;

    // Fetch sequentially so a 418/429 response stops the remaining requests immediately.
    // Promise.all would already have sent every asset request before the first limit is observed.
    const updates=[];
    let rateLimitDetected=false;
    for(const symbol of symbols) {
      const asset=assetBySymbol[symbol];
      const existing=Array.isArray(cache.candles[symbol])?cache.candles[symbol].filter(row=>Array.isArray(row)&&row.length===2&&isUtcDailyCloseTimestamp(Number(row[0]))&&Number(row[0])<=now-1&&/^\d+(?:[.]\d{1,8})?$/.test(String(row[1]))&&Number.isFinite(Number(row[1]))&&Number(row[1])>0).sort((a,b)=>Number(a[0])-Number(b[0])):[];
      let merged=existing.filter(row=>Number(row[0])>=rangeStart&&Number(row[0])<=now-1);
      const lastClose=merged.length?Number(merged[merged.length-1][0]):0;
      const needsBackfill=historyCacheNeedsBackfill(merged,rangeStart);
      const latestExpectedClose=todayStart-1;
      const needsLatestClose=createdAt<=latestExpectedClose&&(!merged.length||lastClose<latestExpectedClose);
      const repairRetryDue=(needsBackfill||needsLatestClose)&&(elapsedSinceCheck<0||elapsedSinceCheck>=RETRY_AFTER_ERROR_MS);
      const startTime=needsBackfill?rangeStart:lastClose?lastClose+1:rangeStart;
      if(!rateLimitDetected&&!rateLimitCooldownActive&&(shouldCheckToday||!merged.length||repairRetryDue)) {
        attemptedRefresh=true;
        try {
          const response=await fetchAssetHistory(asset,startTime,now,force);
          const byTime=new Map(merged.map(row=>[Number(row[0]),row]));
          response.rows.forEach(row=>byTime.set(Number(row[0]),row));
          merged=[...byTime.values()].sort((a,b)=>a[0]-b[0]).slice(-MAX_DAYS);
          if(response.errors.length) {
            errors.push(...response.errors);
            if(response.errors.some(item=>item.status===418||item.status===429))rateLimitDetected=true;
          } else if(response.rows.length) {
            if(response.updatedAt) {
              cache.lastSuccessAt=response.updatedAt;
            } else {
              errors.push({
                symbol,
                message:'Le service historique a retourné des clôtures sans horodatage de réception vérifiable.',
                status:null,
                retryAfterMs:null
              });
            }
          }
        } catch(error) {
          errors.push({symbol,message:error.message,status:Number.isInteger(error.status)?error.status:null,retryAfterMs:Number.isFinite(error.retryAfterMs)?error.retryAfterMs:null});
          if(error.status===418||error.status===429)rateLimitDetected=true;
        }
      }
      updates.push([symbol,merged]);
    }
    updates.forEach(([symbol,rows])=>{
      results[symbol]=rows;
      if(rows.length)cache.candles[symbol]=rows;
    });
    cache.version=1;
    cache.createdAt=portfolio.createdAt;
    // Reuse the last real check time and keep its failure visible while cached rows are served.
    if(!attemptedRefresh&&cache.checkedWithErrors) {
      if(cache.lastErrors.length)errors.push(...cache.lastErrors);
      else errors.push({symbol:'historique',message:'La dernière actualisation historique a échoué. Les données en cache sont conservées ; une nouvelle tentative sera effectuée dès que possible.'});
    }

    const missing=symbols.filter(symbol=>!results[symbol]?.length);
    if(missing.length&&now-createdAt>DAY) {
      for(const symbol of missing) {
        if(!errors.some(error=>error.symbol===symbol))errors.push({symbol,message:'Aucune clôture journalière complète n’a été reçue pour cet actif.'});
      }
    }
    if(attemptedRefresh) {
      cache.checkedDay=todayStart;
      cache.checkedAt=now;
      cache.checkedWithErrors=errors.length>0;
      cache.lastErrors=errors.map(error=>({
        symbol:String(error.symbol||'historique').slice(0,16),
        message:String(error.message||'Échec de récupération historique.').slice(0,300),
        status:Number.isInteger(error.status)?error.status:null
      })).slice(0,20);
      const rateLimitErrors=errors.filter(error=>error.status===418||error.status===429);
      if(rateLimitErrors.length) {
        const minimum=rateLimitErrors.some(error=>error.status===418)?120000:60000;
        const backoff=Math.min(minimum*(2**Math.min(cache.rateLimitCount,5)),30*60*1000);
        const retryAfterValues=rateLimitErrors.map(error=>error.retryAfterMs).filter(value=>typeof value==='number'&&Number.isFinite(value)&&value>=0);
        const retryAfter=retryAfterValues.length?Math.max(...retryAfterValues):null;
        cache.rateLimitCount=Math.min((cache.rateLimitCount||0)+1,32);
        const rateLimitError={status:rateLimitErrors.some(error=>error.status===418)?418:429,retryAfterMs:retryAfter};
        const sharedState=window.AtlasBinanceRateLimit?.record?.(rateLimitError);
        const sharedRetryAt=Number.isSafeInteger(sharedState?.retryAt)?sharedState.retryAt:0;
        cache.retryAfterAt=new Date(Math.max(now+Math.max(RETRY_AFTER_ERROR_MS,minimum,backoff,retryAfter??0),sharedRetryAt)).toISOString();
      } else {
        cache.retryAfterAt=null;
        cache.rateLimitCount=0;
        if(attemptedRefresh)window.AtlasBinanceRateLimit?.onSuccess?.();
      }
      if(!errors.length)cache.lastErrors=[];
    }
    if(cache.lastSuccessAt===undefined)cache.lastSuccessAt=null;
    writeCache(cache);

    if(missing.length&&!Object.values(results).some(rows=>rows.length)&&now-createdAt>DAY) {
      throw new Error(errors.map(e=>e.symbol+': '+e.message).join(' · ')||'Aucune clôture journalière disponible pour ce portefeuille.');
    }
    return {
      candlesBySymbol:results,
      symbols,
      rangeStart,
      truncated,
      errors,
      // updatedAt is the last successful market-data fetch; checkedAt is only the latest check.
      updatedAt:cache.lastSuccessAt,
      checkedAt:cache.checkedAt?new Date(cache.checkedAt).toISOString():null,
      source:'Binance Spot · clôtures journalières UTC'
    };
  }

  window.AtlasHistoryData={getDailyHistory,source:'Binance Spot · clôtures journalières UTC',maxDays:MAX_DAYS};
})();