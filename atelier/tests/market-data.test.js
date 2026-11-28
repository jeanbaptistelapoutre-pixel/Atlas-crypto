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
function loadMarketData(fetchImpl,clock={value:1000}) {
  const window={};
  const context=vm.createContext({
    window,fetch:fetchImpl,AbortController,setTimeout,clearTimeout,console,
    performance:{now:()=>clock.value},Date
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','market-data.js'),'utf8'),context);
  return {api:window.AtlasMarketData,clock};
}
function validTickers(symbols) {
  const prices={BTCUSDC:'60000',ETHUSDC:'3000',SOLUSDC:'150',XRPUSDC:'0.6',BNBUSDC:'600',DOGEUSDC:'0.2',ADAUSDC:'0.5',LINKUSDC:'15'};
  return symbols.map(symbol=>({symbol,lastPrice:prices[symbol]??'1',priceChangePercent:'1.25'}));
}

test('returns a stable result shape when market data is served from its in-memory cache',async()=>{
  let calls=0;
  const loaded=loadMarketData(async url=>{
    calls++;
    const symbols=JSON.parse(new URL(url).searchParams.get('symbols'));
    return response(validTickers(symbols));
  });
  const first=await loaded.api.getMarkets();
  const second=await loaded.api.getMarkets();
  assert.equal(calls,1);
  assert.equal(Array.isArray(first),false);
  assert.equal(Array.isArray(second),false);
  assert.deepEqual(Object.keys(second).sort(),['items','source','updatedAt']);
  assert.equal(second.items.length,8);
  assert.equal(second.source,'Binance Spot');
});

test('refreshes after sixty monotonic seconds even if wall-clock time changes',async()=>{
  let calls=0;
  const loaded=loadMarketData(async url=>{
    calls++;
    const symbols=JSON.parse(new URL(url).searchParams.get('symbols'));
    return response(validTickers(symbols));
  },{value:1000});
  await loaded.api.getMarkets();
  loaded.clock.value=60999;
  await loaded.api.getMarkets();
  assert.equal(calls,1);
  loaded.clock.value=61001;
  await loaded.api.getMarkets();
  assert.equal(calls,2);
});

test('ignores prices with unsupported precision and does not invent a zero daily change',async()=>{
  const loaded=loadMarketData(async url=>{
    const symbols=JSON.parse(new URL(url).searchParams.get('symbols'));
    return response(symbols.map(symbol=>symbol==='BTCUSDC'
      ?{symbol,lastPrice:'60000',priceChangePercent:'not-a-number'}
      :symbol==='XRPUSDC'
        ?{symbol,lastPrice:'0.6',priceChangePercent:'1.2'}
        :symbol==='ETHUSDC'
          ?{symbol,lastPrice:'0.123456789',priceChangePercent:'1.2'}
          :{symbol,lastPrice:'0',priceChangePercent:'2'}));
  });
  const result=await loaded.api.getMarkets();
  assert.equal(result.items.length,2);
  assert.equal(Array.from(result.items,item=>item.symbol).sort().join(','),'BTC,XRP');
  assert.equal(result.items.find(item=>item.symbol==='BTC').change24h,null);
  assert.equal(result.items.find(item=>item.symbol==='XRP').price,'0.6');
});

test('falls back to individual pair requests when the batch endpoint fails',async()=>{
  const calls=[];
  const loaded=loadMarketData(async url=>{
    const parsed=new URL(url);
    if(parsed.searchParams.has('symbols')) {
      calls.push('batch');
      return response({message:'temporary'},503);
    }
    const symbol=parsed.searchParams.get('symbol');
    calls.push(symbol);
    if(symbol==='BTCUSDC'||symbol==='ETHUSDC')return response({symbol,lastPrice:symbol==='BTCUSDC'?'60000':'3000',priceChangePercent:'1'});
    return response({message:'pair unavailable'},503);
  });
  const result=await loaded.api.getMarkets();
  assert.equal(Array.from(result.items,item=>item.symbol).sort().join(','),'BTC,ETH');
  assert.equal(calls.length,9);
});

test('deduplicates concurrent requests to the public market endpoint',async()=>{
  let calls=0,release;
  const loaded=loadMarketData(url=>{
    calls++;
    const symbols=JSON.parse(new URL(url).searchParams.get('symbols'));
    return new Promise(resolve=>{release=()=>resolve(response(validTickers(symbols)));});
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
  test('does not fan out HTTP '+status+' and honours Retry-After before retrying',async()=>{
    let calls=0,limited=true;
    const loaded=loadMarketData(async url=>{
      calls++;
      if(limited)return response({message:'rate limited'},status,{'Retry-After':'120'});
      const symbols=JSON.parse(new URL(url).searchParams.get('symbols'));
      return response(validTickers(symbols));
    });
    await assert.rejects(loaded.api.getMarkets(),status===429?/limite temporairement/:/bloqué/);
    assert.equal(calls,1,'only the original batch request should be sent');
    loaded.clock.value+=119999;
    await assert.rejects(loaded.api.getMarkets({force:true}),/Nouvelle tentative possible/);
    assert.equal(calls,1,'a forced refresh must not bypass Retry-After');
    loaded.clock.value+=2;limited=false;
    const result=await loaded.api.getMarkets({force:true});
    assert.equal(calls,2,'one batch request is allowed once Retry-After has elapsed');
    assert.equal(result.items.length,8);
  });
}

test('does not fan out a 403 access-denied response',async()=>{
  let calls=0;
  const loaded=loadMarketData(async()=>{calls++;return response({message:'blocked'},403);});
  await assert.rejects(loaded.api.getMarkets(),/403/);
  assert.equal(calls,1);
});

test('keeps a missing or null daily percentage change as unavailable, not zero',async()=>{
  const loaded=loadMarketData(async url=>{
    const symbols=JSON.parse(new URL(url).searchParams.get('symbols'));
    return response(symbols.map(symbol=>{
      const base={symbol,lastPrice:'1'};
      if(symbol==='BTCUSDC')base.priceChangePercent=null;
      if(symbol==='ETHUSDC')base.priceChangePercent='';
      if(symbol==='SOLUSDC')base.priceChangePercent='0';
      return base;
    }));
  });
  const result=await loaded.api.getMarkets();
  assert.equal(result.items.find(item=>item.symbol==='BTC').change24h,null);
  assert.equal(result.items.find(item=>item.symbol==='ETH').change24h,null);
  assert.equal(result.items.find(item=>item.symbol==='SOL').change24h,0);
});

test('propagates a rate limit detected during individual fallback instead of accepting partial data',async()=>{
  let calls=0;
  const loaded=loadMarketData(async url=>{
    calls++;
    const parsed=new URL(url);
    if(parsed.searchParams.has('symbols'))return response({message:'batch unavailable'},503);
    const symbol=parsed.searchParams.get('symbol');
    if(symbol==='BTCUSDC')return response({message:'rate limited'},429,{'Retry-After':'90'});
    if(symbol==='ETHUSDC')return response({symbol,lastPrice:'3000',priceChangePercent:'1'});
    return response({message:'pair unavailable'},503);
  });
  await assert.rejects(loaded.api.getMarkets(),/limite temporairement/);
  assert.equal(calls,9,'the fallback batch was completed, but no second round may be started');
  await assert.rejects(loaded.api.getMarkets({force:true}),/Nouvelle tentative possible/);
  assert.equal(calls,9,'the discovered 429 must activate the cooldown');
});

test('uses increasing backoff when a rate-limit response has no readable Retry-After header',async()=>{
  let calls=0,limited=true;
  const loaded=loadMarketData(async url=>{
    calls++;
    if(limited)return response({message:'rate limited'},429);
    const symbols=JSON.parse(new URL(url).searchParams.get('symbols'));
    return response(validTickers(symbols));
  });
  await assert.rejects(loaded.api.getMarkets(),/limite temporairement/);
  loaded.clock.value+=60001;
  await assert.rejects(loaded.api.getMarkets({force:true}),/limite temporairement/);
  assert.equal(calls,2);
  loaded.clock.value+=60001;
  await assert.rejects(loaded.api.getMarkets({force:true}),/Nouvelle tentative possible/);
  assert.equal(calls,2,'the second 429 should extend the fallback backoff to two minutes');
  loaded.clock.value+=60000;limited=false;
  const result=await loaded.api.getMarkets({force:true});
  assert.equal(calls,3);
  assert.equal(result.items.length,8);
});
