'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function response(payload,status=200,headers={}) {
  const normalized=Object.fromEntries(Object.entries(headers).map(([key,value])=>[key.toLowerCase(),String(value)]));
  return {ok:status>=200&&status<300,status,json:async()=>payload,headers:{get:name=>normalized[String(name).toLowerCase()]??null}};
}
function loadMarketData(fetchImpl,clock={value:1000},storage={}) {
  const window={};
  const localStorage={getItem:key=>Object.prototype.hasOwnProperty.call(storage,key)?storage[key]:null,setItem:(key,value)=>{storage[key]=String(value);},removeItem:key=>{delete storage[key];}};
  const RealDate=Date,initialMonotonic=clock.value,initialWall=clock.wallNow??RealDate.now();
  class TestDate extends RealDate{constructor(...args){super(...(args.length?args:[TestDate.now()]));}static now(){return initialWall+(clock.value-initialMonotonic);}}
  const context=vm.createContext({window,localStorage,fetch:fetchImpl,AbortController,setTimeout,clearTimeout,console,performance:{now:()=>clock.value},Date:TestDate});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','binance-rate-limit.js'),'utf8'),context);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','market-data.js'),'utf8'),context);
  return {api:window.AtlasMarketData,clock,storage};
}
function validTickers() {
  const prices={BTCUSDC:'60000',ETHUSDC:'3000',SOLUSDC:'150',XRPUSDC:'0.6',BNBUSDC:'600',DOGEUSDC:'0.2',ADAUSDC:'0.5',LINKUSDC:'15'};
  const items=Object.entries(prices).map(([symbol,lastPrice])=>({symbol,lastPrice,priceChangePercent:'1.25'}));
  return {items,updatedAt:'2026-11-30T17:00:00.000Z',source:'Binance Spot'};
}

test('loads ticker data through the same-origin market gateway and caches it in memory',async()=>{
  let calls=0;
  const loaded=loadMarketData(async url=>{
    calls++;
    assert.equal(String(url),'/api/market/ticker');
    return response(validTickers());
  });
  const first=await loaded.api.getMarkets();
  const second=await loaded.api.getMarkets();
  assert.equal(calls,1);
  assert.equal(Array.isArray(first),false);
  assert.equal(Array.isArray(second),false);
  assert.deepEqual(Object.keys(second).sort(),['items','source','updatedAt']);
  assert.equal(second.items.length,8);
  assert.equal(second.source,'Binance Spot');
  assert.equal(second.updatedAt,'2026-11-30T17:00:00.000Z');
  assert.equal(second.items[0].fetchedAt,'2026-11-30T17:00:00.000Z');
});

test('refreshes after sixty monotonic seconds even if wall-clock time changes',async()=>{
  let calls=0;
  const loaded=loadMarketData(async url=>{
    calls++;
    assert.equal(String(url),'/api/market/ticker');
    return response(validTickers());
  },{value:1000});
  await loaded.api.getMarkets();
  loaded.clock.value=60999;
  await loaded.api.getMarkets();
  assert.equal(calls,1);
  loaded.clock.value=61001;
  await loaded.api.getMarkets();
  assert.equal(calls,2);
});

test('ignores unsupported price precision and does not invent a zero daily change',async()=>{
  const payload=[
    {symbol:'BTCUSDC',lastPrice:'60000',priceChangePercent:'not-a-number'},
    {symbol:'XRPUSDC',lastPrice:'0.6',priceChangePercent:'1.2'},
    {symbol:'ETHUSDC',lastPrice:'0.123456789',priceChangePercent:'1.2'},
    {symbol:'SOLUSDC',lastPrice:'0',priceChangePercent:'2'}
  ];
  const loaded=loadMarketData(async url=>{
    assert.equal(String(url),'/api/market/ticker');
    return response({items:payload,updatedAt:'2026-11-30T17:00:00.000Z',source:'Binance Spot'});
  });
  const result=await loaded.api.getMarkets();
  assert.equal(result.items.length,2);
  assert.equal(Array.from(result.items,item=>item.symbol).sort().join(','),'BTC,XRP');
  assert.equal(result.items.find(item=>item.symbol==='BTC').change24h,null);
  assert.equal(result.items.find(item=>item.symbol==='XRP').price,'0.6');
});

test('does not retry or fan out when the server gateway returns an upstream failure',async()=>{
  let calls=0;
  const loaded=loadMarketData(async url=>{
    calls++;
    assert.equal(String(url),'/api/market/ticker');
    return response({error:'market_data_unavailable'},502);
  });
  await assert.rejects(loaded.api.getMarkets(),/502/);
  assert.equal(calls,1,'the browser must not bypass the shared gateway with direct exchange calls');
});

test('persists Retry-After across module reloads and shares the cooldown through local storage',async()=>{
  const storage={};let calls=0;const wallNow=Date.UTC(2026,10,28,14,0,0);
  const fetchImpl=async url=>{
    calls++;assert.equal(String(url),'/api/market/ticker');
    if(calls===1)return response({error:'upstream_rate_limited'},429,{'Retry-After':'600'});
    return response(validTickers());
  };
  const first=loadMarketData(fetchImpl,{value:1000,wallNow},storage);
  await assert.rejects(first.api.getMarkets(),/limite temporairement/);assert.equal(calls,1);
  assert.equal(JSON.parse(storage['atlas-atelier-binance-rate-limit-v1']).retryAt,wallNow+600000);
  const reloaded=loadMarketData(fetchImpl,{value:10,wallNow:wallNow+5*60*1000},storage);
  await assert.rejects(reloaded.api.getMarkets({force:true}),/Nouvelle tentative possible/);assert.equal(calls,1,'reload must not erase Retry-After');
  const afterCooldown=loadMarketData(fetchImpl,{value:20,wallNow:wallNow+600001},storage);
  const recovered=await afterCooldown.api.getMarkets({force:true});
  assert.equal(calls,2);assert.equal(recovered.items.length,8);
  assert.equal(storage['atlas-atelier-binance-rate-limit-v1'],undefined,'expired cooldown is removed');
});

test('deduplicates concurrent requests to the public market gateway',async()=>{
  let calls=0,release;
  const loaded=loadMarketData(url=>{
    calls++;assert.equal(String(url),'/api/market/ticker');
    return new Promise(resolve=>{release=()=>resolve(response(validTickers()));});
  });
  const one=loaded.api.getMarkets();
  const two=loaded.api.getMarkets();
  assert.equal(calls,1);
  release();
  const [a,b]=await Promise.all([one,two]);
  assert.equal(a.updatedAt,b.updatedAt);
  assert.equal(a.items.length,8);
});

for(const status of [418,429]) {
  test('honours upstream HTTP '+status+' and Retry-After without bypassing the gateway',async()=>{
    let calls=0,limited=true;
    const loaded=loadMarketData(async url=>{
      calls++;assert.equal(String(url),'/api/market/ticker');
      if(limited)return response({error:status===418?'upstream_ip_banned':'upstream_rate_limited'},status,{'Retry-After':'120'});
      return response(validTickers());
    });
    await assert.rejects(loaded.api.getMarkets(),status===429?/limite temporairement/:/bloqué/);
    assert.equal(calls,1);
    loaded.clock.value+=119999;
    await assert.rejects(loaded.api.getMarkets({force:true}),/Nouvelle tentative possible/);
    assert.equal(calls,1,'a forced refresh must not bypass Retry-After');
    loaded.clock.value+=2;limited=false;
    const result=await loaded.api.getMarkets({force:true});
    assert.equal(calls,2);
    assert.equal(result.items.length,8);
  });
}

test('does not retry a failed market gateway response',async()=>{
  let calls=0;
  const loaded=loadMarketData(async()=>{calls++;return response({error:'market_data_unavailable'},502);});
  await assert.rejects(loaded.api.getMarkets(),/502/);
  assert.equal(calls,1);
});

test('keeps a missing or null daily percentage change as unavailable, not zero',async()=>{
  const loaded=loadMarketData(async url=>{
    assert.equal(String(url),'/api/market/ticker');
    return response({items:[
      {symbol:'BTCUSDC',lastPrice:'1',priceChangePercent:null},
      {symbol:'ETHUSDC',lastPrice:'1',priceChangePercent:''},
      {symbol:'SOLUSDC',lastPrice:'1',priceChangePercent:'0'}
    ],updatedAt:'2026-11-30T17:00:00.000Z',source:'Binance Spot'});
  });
  const result=await loaded.api.getMarkets();
  assert.equal(result.items.find(item=>item.symbol==='BTC').change24h,null);
  assert.equal(result.items.find(item=>item.symbol==='ETH').change24h,null);
  assert.equal(result.items.find(item=>item.symbol==='SOL').change24h,0);
});

test('uses conservative increasing backoff when Retry-After is not exposed',async()=>{
  let calls=0,limited=true;
  const loaded=loadMarketData(async url=>{
    calls++;assert.equal(String(url),'/api/market/ticker');
    if(limited)return response({error:'upstream_rate_limited'},429);
    return response(validTickers());
  });
  await assert.rejects(loaded.api.getMarkets(),/limite temporairement/);
  loaded.clock.value+=5*60*1000-1;
  await assert.rejects(loaded.api.getMarkets({force:true}),/Nouvelle tentative possible/);
  assert.equal(calls,1,'pause conservatively for five minutes without the exposed header');
  loaded.clock.value+=2;await assert.rejects(loaded.api.getMarkets({force:true}),/limite temporairement/);assert.equal(calls,2);
  loaded.clock.value+=10*60*1000-1;await assert.rejects(loaded.api.getMarkets({force:true}),/Nouvelle tentative possible/);
  assert.equal(calls,2,'second no-header 429 extends fallback to ten minutes');
  loaded.clock.value+=2;limited=false;const result=await loaded.api.getMarkets({force:true});
  assert.equal(calls,3);assert.equal(result.items.length,8);
});
