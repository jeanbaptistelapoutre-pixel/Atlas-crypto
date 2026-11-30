'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const DAY=86400000;
const assets=[{symbol:'BTC',pair:'BTCUSDC'},{symbol:'ETH',pair:'ETHUSDC'}];

function makeDate(now) {
  return class TestDate extends Date {
    constructor(...args){super(...(args.length?args:[now]));}
    static now(){return now;}
  };
}
function loadHistory({now,fetchImpl,initialStorage={},edgeUpdatedAt}={}) {
  const storage={...initialStorage};
  const localStorage={
    getItem:key=>Object.prototype.hasOwnProperty.call(storage,key)?storage[key]:null,
    setItem:(key,value)=>{storage[key]=String(value);},
    removeItem:key=>{delete storage[key];}
  };
  const window={AtlasMarketData:{assets}};
  window.AtlasSupabaseClient={functions:{invoke:async(name,{body})=>{
    assert.equal(name,'market-data');
    assert.equal(body.action,'history');
    const symbol=body.symbols[0];
    const asset=assets.find(item=>item.symbol===symbol);
    assert.ok(asset,'requested asset must be supported');
    const startTime=body.startTimeBySymbol[symbol];
    const url='https://data-api.binance.vision/api/v3/klines?symbol='+encodeURIComponent(asset.pair)+
      '&interval=1d&startTime='+Math.floor(startTime)+'&endTime='+Math.floor(now)+'&limit=1000';
    const response=await fetchImpl(url);
    if(!response.ok) {
      const header=response.headers?.get?.('Retry-After')||'';
      const seconds=header?Number(header):NaN;
      const date=header?Date.parse(header):NaN;
      const retryAfterMs=Number.isFinite(seconds)&&seconds>=0?seconds*1000:
        Number.isFinite(date)?Math.max(0,date-now):null;
      const message=response.status===429
        ?'La source historique limite temporairement les requêtes.'
        :response.status===418
          ?'Binance a temporairement bloqué les requêtes historiques depuis cette adresse IP.'
          :'La source historique a répondu avec une erreur ('+response.status+').';
      return {data:{
        candlesBySymbol:{},
        symbols:[symbol],
        errors:[{symbol,message,status:response.status,retryAfterMs}],
        sources:{[symbol]:'unavailable'},
        updatedAt:null,
        checkedAt:new Date(now).toISOString()
      },error:null};
    }
    const payload=await response.json();
    if(!Array.isArray(payload)) {
      return {data:{
        candlesBySymbol:{},
        symbols:[symbol],
        errors:[{symbol,message:'Format de données historiques inattendu.',status:null,retryAfterMs:null}],
        sources:{[symbol]:'unavailable'},
        updatedAt:null,
        checkedAt:new Date(now).toISOString()
      },error:null};
    }
    const rows=payload.filter(row=>Array.isArray(row)&&row.length>=7)
      .map(row=>[Number(row[6]),String(row[4])])
      .filter(row=>Number.isSafeInteger(row[0])&&row[0]>0&&row[0]<=now-1&&/^[0-9]+(?:[.][0-9]{1,8})?$/.test(row[1])&&Number(row[1])>0);
    return {data:{
      candlesBySymbol:{[symbol]:rows},
      symbols:[symbol],
      errors:[],
      sources:{[symbol]:'refreshed'},
      updatedAt:edgeUpdatedAt===undefined?new Date(now).toISOString():edgeUpdatedAt,
      checkedAt:new Date(now).toISOString()
    },error:null};
  }}};
  const context=vm.createContext({
    window,localStorage,fetch:fetchImpl,AbortController,setTimeout,clearTimeout,console,
    Date:makeDate(now),URL
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','binance-rate-limit.js'),'utf8'),context);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','history-data.js'),'utf8'),context);
  return {api:window.AtlasHistoryData,storage};
}
function portfolio(createdAt,transactions=[]) {
  return {createdAt,transactions};
}
function response(payload,status=200,headers={}) {
  const normalized=Object.fromEntries(Object.entries(headers).map(([key,value])=>[key.toLowerCase(),String(value)]));
  return {ok:status>=200&&status<300,status,json:async()=>payload,headers:{get:name=>normalized[String(name).toLowerCase()]??null}};
}

test('sanitizes the history cache: keeps UTC closes and rejects intraday, duplicate, invalid or future rows',async()=>{
  const now=Date.UTC(2026,10,28,14,0,0);
  const createdAt=new Date(now-5*DAY).toISOString();
  const key='atlas-atelier-history-v1';
  const rangeStart=Math.floor(Date.parse(createdAt)/DAY)*DAY;
  const close0=rangeStart+DAY-1;
  const close1=close0+DAY;
  const close2=close1+DAY;
  const seed={
    version:1,createdAt,checkedDay:Math.floor(now/DAY)*DAY,checkedAt:now,
    checkedWithErrors:false,lastSuccessAt:new Date(now-1000).toISOString(),
    candles:{
      BTC:[[close2,'61000'],[close0,'0.12345678'],[close1,'60000'],[close2,'62000'],[close2-30*60*1000,'62001'],[now+DAY,'63000'],[now-5000,'0'],[now-4000,'0.000000001'],[now-3000,'9'.repeat(400)]],
      ETH:[[close1,'3000']]
    }
  };
  let calls=0;
  const loaded=loadHistory({now,initialStorage:{[key]:JSON.stringify(seed)},fetchImpl:async()=>{calls++;return {ok:true,status:200,json:async()=>[]};}});
  const result=await loaded.api.getDailyHistory(portfolio(createdAt));
  assert.equal(calls,0);
  assert.deepEqual(Array.from(result.candlesBySymbol.BTC,row=>[row[0],row[1]]),[[close0,'0.12345678'],[close1,'60000'],[close2,'62000']]);
  const persisted=JSON.parse(loaded.storage[key]);
  assert.deepEqual(persisted.candles.BTC,[[close0,'0.12345678'],[close1,'60000'],[close2,'62000']]);
  assert.equal(persisted.candles.FAKE,undefined);
});

test('retries an incomplete historical fetch after five minutes instead of waiting six hours',async()=>{
  let now=Date.UTC(2026,10,28,14,0,0);
  const createdAt=new Date(now-5*DAY).toISOString();
  const key='atlas-atelier-history-v1';
  const close=Math.floor(now/DAY)*DAY-1;
  const seed={
    version:1,createdAt,checkedDay:Math.floor(now/DAY)*DAY,checkedAt:now-60000,
    checkedWithErrors:true,lastSuccessAt:new Date(now-2*DAY).toISOString(),
    candles:{BTC:[[close,'60000']],ETH:[[close,'3000']]}
  };
  let calls=0;
  const loaded=loadHistory({
    now,
    initialStorage:{[key]:JSON.stringify(seed)},
    fetchImpl:async()=>{calls++;return {ok:true,status:200,json:async()=>[]};}
  });
  const cached=await loaded.api.getDailyHistory(portfolio(createdAt));
  assert.equal(calls,0,'a recent failed check is not retried on every page load');
  assert.equal(cached.errors.length,1,'the previous failure remains visible while cached candles are reused');
  assert.equal(cached.errors[0].symbol,'historique');
  assert.equal(cached.checkedAt,new Date(now-60000).toISOString(),'checkedAt reports the last real network check');
  now+=6*60*1000;
  const refreshed=loadHistory({
    now,
    initialStorage:loaded.storage,
    fetchImpl:async()=>{calls++;return {ok:true,status:200,json:async()=>[]};}
  });
  const result=await refreshed.api.getDailyHistory(portfolio(createdAt));
  assert.equal(calls,2,'BTC and ETH are rechecked after the retry interval');
  assert.equal(result.errors.length,0);
  assert.equal(JSON.parse(refreshed.storage[key]).checkedWithErrors,false);
});

test('returns an explicit partial-history error when every required asset request fails and no cache exists',async()=>{
  const now=Date.UTC(2026,10,28,14,0,0);
  const createdAt=new Date(now-3*DAY).toISOString();
  const loaded=loadHistory({now,fetchImpl:async()=>({ok:false,status:503,json:async()=>({})})});
  await assert.rejects(loaded.api.getDailyHistory(portfolio(createdAt)),/BTC:.*503.*ETH:.*503/);
});


test('honours Retry-After for historical 429 responses and does not let force bypass the cooldown',async()=>{
  let now=Date.UTC(2026,10,28,14,0,0);
  const createdAt=new Date(now-5*DAY).toISOString();
  const key='atlas-atelier-history-v1';
  const close=Math.floor(now/DAY)*DAY-1;
  const seed={
    version:1,createdAt,checkedDay:Math.floor(now/DAY)*DAY,checkedAt:now-7*60*60*1000,
    checkedWithErrors:false,lastSuccessAt:new Date(now-2*DAY).toISOString(),
    candles:{BTC:[[close,'60000']],ETH:[[close,'3000']]}
  };
  let calls=0;
  const first=loadHistory({
    now,
    initialStorage:{[key]:JSON.stringify(seed)},
    fetchImpl:async()=>{calls++;return response({message:'limited'},429,{'Retry-After':'600'});}
  });
  const failed=await first.api.getDailyHistory(portfolio(createdAt),{force:true});
  assert.equal(calls,1,'stop after the first rate-limit response');
  assert.equal(failed.errors.length,1,'only BTC was requested and returned HTTP 429; ETH remains served from cache');
  const afterFailure=JSON.parse(first.storage[key]);
  assert.equal(afterFailure.checkedWithErrors,true);
  assert.equal(afterFailure.retryAfterAt,new Date(now+600000).toISOString());
  assert.equal(afterFailure.lastErrors[0].status,429);

  now+=5*60*1000;
  const duringCooldown=loadHistory({
    now,
    initialStorage:first.storage,
    fetchImpl:async()=>{calls++;return response([],200);}
  });
  const cached=await duringCooldown.api.getDailyHistory(portfolio(createdAt),{force:true});
  assert.equal(calls,1,'forced refresh must not bypass the Retry-After deadline');
  assert.equal(cached.errors.length,1,'the failed BTC refresh remains visible while ETH is served from cache');
  assert.equal(cached.checkedAt,new Date(now-5*60*1000).toISOString());

  now+=5*60*1000+1;
  const afterCooldown=loadHistory({
    now,
    initialStorage:duringCooldown.storage,
    fetchImpl:async()=>{calls++;return response([],200);}
  });
  const recovered=await afterCooldown.api.getDailyHistory(portfolio(createdAt),{force:true});
  assert.equal(calls,3,'both assets are retried after Retry-After has elapsed');
  assert.equal(recovered.errors.length,0);
  const recoveredCache=JSON.parse(afterCooldown.storage[key]);
  assert.equal(recoveredCache.checkedWithErrors,false);
  assert.equal(recoveredCache.retryAfterAt,null);
  assert.deepEqual(recoveredCache.lastErrors,[]);
});


test('keeps an empty historical cache inside the persisted Retry-After cooldown after reload',async()=>{
  let now=Date.UTC(2026,10,28,14,0,0);
  const createdAt=new Date(now-3*DAY).toISOString(),key='atlas-atelier-history-v1';
  let calls=0;
  const first=loadHistory({now,fetchImpl:async()=>{calls++;return response({message:'limited'},429,{'Retry-After':'600'});}});
  await assert.rejects(first.api.getDailyHistory(portfolio(createdAt),{force:true}),/limite temporairement/);
  assert.equal(calls,1,'do not send the next asset request after HTTP 429');
  const firstCache=JSON.parse(first.storage[key]);
  assert.equal(firstCache.candles.BTC,undefined);assert.equal(firstCache.candles.ETH,undefined);
  now+=5*60*1000;
  const reloaded=loadHistory({now,initialStorage:first.storage,fetchImpl:async()=>{calls++;return response([],200);}});
  await assert.rejects(reloaded.api.getDailyHistory(portfolio(createdAt),{force:true}),/limite temporairement/);
  assert.equal(calls,1,'empty candle cache must not override the shared IP cooldown');
  now+=5*60*1000+1;
  const afterCooldown=loadHistory({now,initialStorage:reloaded.storage,fetchImpl:async()=>{calls++;return response([],200);}});
  await assert.rejects(afterCooldown.api.getDailyHistory(portfolio(createdAt),{force:true}),/Aucune clôture journalière/);
  assert.equal(calls,3,'history requests resume after Retry-After expires');
});

test('uses a conservative shared cooldown when the historical Retry-After header is unavailable',async()=>{
  let now=Date.UTC(2026,10,28,14,0,0);
  const createdAt=new Date(now-3*DAY).toISOString();let calls=0;
  const first=loadHistory({now,fetchImpl:async()=>{calls++;return response({message:'limited'},429);}});
  await assert.rejects(first.api.getDailyHistory(portfolio(createdAt),{force:true}),/limite temporairement/);
  assert.equal(calls,1,'stop after the first rate-limit response');
  const lock=JSON.parse(first.storage['atlas-atelier-binance-rate-limit-v1']);
  assert.equal(lock.retryAt,now+5*60*1000,'missing Retry-After must not be interpreted as zero');
  now+=60*1000;
  const reloaded=loadHistory({now,initialStorage:first.storage,fetchImpl:async()=>{calls++;return response([],200);}});
  await assert.rejects(reloaded.api.getDailyHistory(portfolio(createdAt),{force:true}),/limite temporairement/);
  assert.equal(calls,1,'history module must respect the shared fallback');
});

test('filters zero and unsafe historical close values from fresh responses',async()=>{
  const now=Date.UTC(2026,10,28,14,0,0);
  const createdAt=new Date(now-5*DAY).toISOString();
  const loaded=loadHistory({
    now,
    fetchImpl:async()=>response([
      [1,0,0,0,'0',0,Math.floor(now/DAY)*DAY-1],
      [1,0,0,0,'0.00000001',0,Math.floor(now/DAY)*DAY-1],
      [1,0,0,0,'64000',0,Math.floor(now/DAY)*DAY-1-30*60*1000]
    ],200)
  });
  const result=await loaded.api.getDailyHistory(portfolio(createdAt));
  assert.equal(result.candlesBySymbol.BTC.some(row=>Number(row[1])===0),false);
  assert.equal(result.candlesBySymbol.ETH.some(row=>Number(row[1])===0),false);
  assert.equal(
    result.candlesBySymbol.BTC.some(row=>row[0]===Math.floor(now/DAY)*DAY-1-30*60*1000),
    false,
    'an intraday response timestamp must not be stored as a daily close',
  );
});


test('requests the full 1,000 completed UTC closes without spending the limit on today\'s unfinished candle',async()=>{
  const now=Date.UTC(2026,10,28,14,0,0);
  const createdAt=new Date(now-1500*DAY).toISOString();
  const requested=[];
  const loaded=loadHistory({
    now,
    fetchImpl:async url=>{
      requested.push(new URL(url));
      return response([],200);
    }
  });
  await assert.rejects(loaded.api.getDailyHistory(portfolio(createdAt)),/Aucune clôture journalière/);
  assert.equal(requested.length,2,'one history request per BTC and ETH benchmark');
  const expectedStart=Math.floor(now/DAY)*DAY-1000*DAY;
  for(const url of requested) {
    assert.equal(Number(url.searchParams.get('startTime')),expectedStart);
    assert.equal(Number(url.searchParams.get('limit')),1000);
    assert.equal(url.searchParams.get('interval'),'1d');
  }
});

test('stops the historical request sequence immediately after the first HTTP 429 response',async()=>{
  const now=Date.UTC(2026,10,28,14,0,0);
  const createdAt=new Date(now-3*DAY).toISOString();
  const requested=[];
  const loaded=loadHistory({
    now,
    fetchImpl:async url=>{
      const symbol=new URL(url).searchParams.get('symbol');
      requested.push(symbol);
      if(symbol==='BTCUSDC')return response({message:'limited'},429,{'Retry-After':'300'});
      return response([],200);
    }
  });
  await assert.rejects(loaded.api.getDailyHistory(portfolio(createdAt),{force:true}),/limite temporairement/);
  assert.deepEqual(requested,['BTCUSDC'],'the ETH request must not be sent after BTC returns 429');
  const shared=JSON.parse(loaded.storage['atlas-atelier-binance-rate-limit-v1']);
  assert.equal(shared.status,429);
  assert.equal(shared.retryAt,now+300000);
});

test('does not fabricate a successful history reception timestamp when the Edge response omits it',async()=>{
  const now=Date.UTC(2026,10,28,14,0,0);
  const createdAt=new Date(now-5*DAY).toISOString();
  const close1=Math.floor(now/DAY)*DAY-1;
  const close0=close1-DAY;
  const fetchImpl=async()=>response([
    [close0,0,0,0,'60000',0,close0],
    [close1,0,0,0,'61000',0,close1]
  ]);
  const loaded=loadHistory({now,fetchImpl,edgeUpdatedAt:null});
  const result=await loaded.api.getDailyHistory(portfolio(createdAt));
  assert.equal(result.candlesBySymbol.BTC.length,2);
  assert.equal(result.candlesBySymbol.ETH.length,2);
  assert.equal(result.errors.length,2,'missing server timestamps remain visible for both required assets');
  assert.match(result.errors[0].message,/sans horodatage de réception vérifiable/);
  const persisted=JSON.parse(loaded.storage['atlas-atelier-history-v1']);
  assert.equal(persisted.lastSuccessAt,null,'the client must not stamp its local clock as a server reception time');
  assert.equal(persisted.checkedWithErrors,true);
  assert.ok(persisted.checkedAt<=now);
});

test('backfills the first missing UTC close even after today was already checked',async()=>{
  const now=Date.UTC(2026,10,30,12,0,0);
  const createdAt=new Date(now-5*DAY).toISOString();
  const rangeStart=Math.floor(Date.parse(createdAt)/DAY)*DAY;
  const todayStart=Math.floor(now/DAY)*DAY;
  const latestClose=todayStart-1;
  const missingFirstClose=rangeStart+DAY-1;
  const seedRows=[
    [missingFirstClose+DAY,'61000'],
    [missingFirstClose+2*DAY,'62000'],
    [missingFirstClose+3*DAY,'63000'],
    [latestClose,'64000']
  ];
  const key='atlas-atelier-history-v1';
  const seed={
    version:1,createdAt,checkedDay:todayStart,checkedAt:now-6*60*1000,
    checkedWithErrors:false,lastSuccessAt:new Date(now-6*60*1000).toISOString(),
    candles:{BTC:seedRows,ETH:seedRows.map(row=>[row[0],String(Number(row[1])/20)])}
  };
  const requests=[];
  const loaded=loadHistory({
    now,
    initialStorage:{[key]:JSON.stringify(seed)},
    fetchImpl:async url=>{
      const parsed=new URL(url);
      const start=Number(parsed.searchParams.get('startTime'));
      requests.push(start);
      const rows=[];
      for(let open=Math.floor(start/DAY)*DAY;open<todayStart;open+=DAY) {
        rows.push([open,0,0,0,'65000',0,open+DAY-1]);
      }
      return response(rows,200);
    }
  });
  const result=await loaded.api.getDailyHistory(portfolio(createdAt));
  assert.equal(requests.length,2,'BTC and ETH are backfilled once');
  assert.deepEqual(requests,[rangeStart,rangeStart]);
  assert.ok(result.candlesBySymbol.BTC.some(row=>row[0]===missingFirstClose));
  assert.ok(result.candlesBySymbol.ETH.some(row=>row[0]===missingFirstClose));
});

test('retries a missing latest daily close after five minutes even when the day was already checked',async()=>{
  const now=Date.UTC(2026,10,30,12,0,0);
  const createdAt=new Date(now-5*DAY).toISOString();
  const rangeStart=Math.floor(Date.parse(createdAt)/DAY)*DAY;
  const todayStart=Math.floor(now/DAY)*DAY;
  const latestClose=todayStart-1;
  const priorClose=latestClose-DAY;
  const seedRows=[
    [rangeStart+DAY-1,'60000'],
    [rangeStart+2*DAY-1,'61000'],
    [rangeStart+3*DAY-1,'62000'],
    [priorClose,'63000']
  ].filter(row=>row[0]<=priorClose);
  const key='atlas-atelier-history-v1';
  const seed={
    version:1,createdAt,checkedDay:todayStart,checkedAt:now-6*60*1000,
    checkedWithErrors:false,lastSuccessAt:new Date(now-6*60*1000).toISOString(),
    candles:{BTC:seedRows,ETH:seedRows.map(row=>[row[0],String(Number(row[1])/20)])}
  };
  const requests=[];
  const loaded=loadHistory({
    now,
    initialStorage:{[key]:JSON.stringify(seed)},
    fetchImpl:async url=>{
      const parsed=new URL(url);
      const start=Number(parsed.searchParams.get('startTime'));
      requests.push(start);
      return response([[priorClose,0,0,0,'64000',0,latestClose]],200);
    }
  });
  const result=await loaded.api.getDailyHistory(portfolio(createdAt));
  assert.equal(requests.length,2,'the missing latest close is retried for BTC and ETH');
  assert.deepEqual(requests,[priorClose+1,priorClose+1]);
  assert.ok(result.candlesBySymbol.BTC.some(row=>row[0]===latestClose));
  assert.ok(result.candlesBySymbol.ETH.some(row=>row[0]===latestClose));
});
