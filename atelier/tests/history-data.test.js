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
function loadHistory({now,fetchImpl,initialStorage={}}) {
  const storage={...initialStorage};
  const localStorage={
    getItem:key=>Object.prototype.hasOwnProperty.call(storage,key)?storage[key]:null,
    setItem:(key,value)=>{storage[key]=String(value);},
    removeItem:key=>{delete storage[key];}
  };
  const window={AtlasMarketData:{assets}};
  const context=vm.createContext({
    window,localStorage,fetch:fetchImpl,AbortController,setTimeout,clearTimeout,console,
    Date:makeDate(now),URL
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','history-data.js'),'utf8'),context);
  return {api:window.AtlasHistoryData,storage};
}
function portfolio(createdAt,transactions=[]) {
  return {createdAt,transactions};
}

test('sanitizes the history cache: sorts closes, deduplicates timestamps and rejects invalid or future prices',async()=>{
  const now=Date.UTC(2026,10,28,14,0,0);
  const createdAt=new Date(now-5*DAY).toISOString();
  const key='atlas-atelier-history-v1';
  const close0=now-4*DAY+DAY-1;
  const close1=now-3*DAY+DAY-1;
  const close2=now-2*DAY+DAY-1;
  const seed={
    version:1,createdAt,checkedDay:Math.floor(now/DAY)*DAY,checkedAt:now,
    checkedWithErrors:false,lastSuccessAt:new Date(now-1000).toISOString(),
    candles:{
      BTC:[[close2,'61000'],[close0,'0.12345678'],[close1,'60000'],[close2,'62000'],[now+DAY,'63000'],[now-5000,'0'],[now-4000,'0.000000001']],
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
  const close=now-DAY+DAY-1;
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
  await loaded.api.getDailyHistory(portfolio(createdAt));
  assert.equal(calls,0,'a recent failed check is not retried on every page load');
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
