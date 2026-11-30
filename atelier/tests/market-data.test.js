'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function loadMarketData(invokeImpl,clock={value:1000,wallNow:Date.UTC(2026,10,30,12,0,0)}) {
  const calls=[];
  const window={AtlasSupabaseClient:{functions:{invoke:async(name,options)=>{
    calls.push({name,options});
    return await invokeImpl(name,options);
  }}}};
  const RealDate=Date,initialMonotonic=clock.value,initialWall=clock.wallNow??RealDate.now();
  class TestDate extends RealDate {
    constructor(...args){super(...(args.length?args:[TestDate.now()]));}
    static now(){return initialWall+(clock.value-initialMonotonic);}
  }
  const context=vm.createContext({
    window,Date:TestDate,performance:{now:()=>clock.value}
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','market-data.js'),'utf8'),context);
  return {api:window.AtlasMarketData,clock,calls,window};
}

function validItems() {
  const values=[
    ['BTC','Bitcoin','BTCUSDC','₿','60000','1.25'],
    ['ETH','Ethereum','ETHUSDC','Ξ','3000','2'],
    ['SOL','Solana','SOLUSDC','◎','150','-1'],
    ['XRP','XRP','XRPUSDC','✕','0.6','0'],
    ['BNB','BNB','BNBUSDC','◆','600','0.5'],
    ['DOGE','Dogecoin','DOGEUSDC','Ð','0.2','1'],
    ['ADA','Cardano','ADAUSDC','₳','0.5','-0.2'],
    ['LINK','Chainlink','LINKUSDC','⬡','15','0.1']
  ];
  return values.map(([symbol,name,pair,mark,price,change24h])=>({
    symbol,name,pair,mark,price,change24h:Number(change24h),fetchedAt:'2026-11-30T12:00:00.000Z',source:'Binance Spot'
  }));
}
function payload(items=validItems(),extra={}) {
  return {items,updatedAt:'2026-11-30T12:00:00.000Z',source:'Binance Spot',stale:false,cacheStatus:'refreshed',...extra};
}

test('loads ticker data through the authenticated Edge Function and preserves the stable market shape',async()=>{
  let calls=0;
  const loaded=loadMarketData(async(name,options)=>{
    calls++;
    assert.equal(name,'market-data');
    assert.equal(JSON.stringify(options.body),JSON.stringify({action:'ticker',force:false}));
    return {data:payload(),error:null};
  });
  const first=await loaded.api.getMarkets();
  const second=await loaded.api.getMarkets();
  assert.equal(calls,1,'in-memory cache prevents duplicate function calls');
  assert.equal(first.items.length,8);
  assert.equal(first.source,'Binance Spot');
  assert.equal(first.updatedAt,'2026-11-30T12:00:00.000Z');
  assert.equal(first.stale,false);
  assert.equal(first.items.find(item=>item.symbol==='BTC').price,'60000');
  assert.equal(first.items.find(item=>item.symbol==='BTC').name,'Bitcoin');
  assert.equal(second.cacheStatus,'refreshed');
});

test('refreshes after sixty monotonic seconds even if wall-clock time changes',async()=>{
  let calls=0;
  const loaded=loadMarketData(async()=>{calls++;return {data:payload(),error:null};},{value:1000,wallNow:Date.UTC(2026,10,30,12)});
  await loaded.api.getMarkets();
  loaded.clock.value=60999;
  await loaded.api.getMarkets();
  assert.equal(calls,1);
  loaded.clock.value=61001;
  await loaded.api.getMarkets();
  assert.equal(calls,2);
});

test('forced refresh bypasses the in-memory cache but still uses the shared Edge Function',async()=>{
  let calls=0;
  const loaded=loadMarketData(async(name,options)=>{
    calls++;
    assert.equal(name,'market-data');
    assert.equal(options.body.action,'ticker');
    assert.equal(options.body.force,calls===2);
    return {data:payload(),error:null};
  });
  await loaded.api.getMarkets();
  await loaded.api.getMarkets({force:true});
  assert.equal(calls,2);
});

test('rejects invalid prices and never fabricates zero percentage changes',async()=>{
  const items=validItems().map(item=>({...item}));
  items[0].price='0';
  items[1].price='0.123456789';
  items[4].price='9'.repeat(400);
  items[2].change24h=null;
  items[3].change24h='not-a-number';
  const loaded=loadMarketData(async()=>({data:payload(items),error:null}));
  const result=await loaded.api.getMarkets();
  assert.equal(result.items.length,5,'zero, excessive precision and non-finite prices are discarded');
  assert.equal(result.items.some(item=>item.symbol==='BTC'||item.symbol==='ETH'),false);
  assert.equal(result.items.find(item=>item.symbol==='SOL').change24h,null);
  assert.equal(result.items.find(item=>item.symbol==='XRP').change24h,null);
});

test('surfaces stale server cache data and retains its original timestamp',async()=>{
  const loaded=loadMarketData(async()=>({
    data:payload(validItems(),{stale:true,error:'Binance rate limited the refresh.',cacheStatus:'stale'}),
    error:null
  }));
  const result=await loaded.api.getMarkets();
  assert.equal(result.stale,true);
  assert.equal(result.error,'Binance rate limited the refresh.');
  assert.equal(result.updatedAt,'2026-11-30T12:00:00.000Z');
  assert.equal(result.items.length,8);
  loaded.clock.value+=14999;
  const reused=await loaded.api.getMarkets();
  assert.equal(reused.stale,true);
});

test('surfaces HTTP function errors without issuing direct Binance requests',async()=>{
  const loaded=loadMarketData(async()=>({
    data:null,
    error:{message:'Service unavailable',context:{status:503,json:async()=>({message:'Cache indisponible.',retryAfterMs:2000})}}
  }));
  await assert.rejects(loaded.api.getMarkets(),/Cache indisponible/);
  assert.equal(loaded.calls.length,1);
  assert.equal(loaded.calls[0].name,'market-data');
});

test('deduplicates concurrent calls to the shared Edge Function',async()=>{
  let release,calls=0;
  const loaded=loadMarketData(async()=>{
    calls++;
    return await new Promise(resolve=>{release=()=>resolve({data:payload(),error:null});});
  });
  const one=loaded.api.getMarkets();
  const two=loaded.api.getMarkets();
  assert.equal(calls,1);
  release();
  const [a,b]=await Promise.all([one,two]);
  assert.equal(a.updatedAt,b.updatedAt);
  assert.equal(a.items.length,8);
});

test('refuses market data without a verifiable server timestamp instead of stamping it locally',async()=>{
  const items=validItems().map(item=>{const copy={...item};delete copy.fetchedAt;return copy;});
  const loaded=loadMarketData(async()=>({
    data:payload(items,{updatedAt:null}),
    error:null
  }));
  await assert.rejects(loaded.api.getMarkets(),/horodatage vérifiable/);
});

test('rejects future server and item timestamps instead of presenting future market data as current',async()=>{
  const future=new Date(Date.now()+60_000).toISOString();
  const items=validItems().map(item=>({...item,fetchedAt:future}));
  const loaded=loadMarketData(async()=>({
    data:payload(items,{updatedAt:future}),
    error:null
  }));
  await assert.rejects(loaded.api.getMarkets(),/horodatage vérifiable/);
});
