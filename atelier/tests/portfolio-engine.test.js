'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadEngine() {
  const context = vm.createContext({window:{}});
  const source = fs.readFileSync(path.join(__dirname,'..','js','portfolio-engine.js'),'utf8');
  vm.runInContext(source,context,{filename:'portfolio-engine.js'});
  return context.window.AtlasPortfolioEngine;
}

test('creates a valid portfolio with the chosen starting capital',()=>{
  const engine=loadEngine();
  const portfolio=engine.createPortfolio('10000');
  assert.equal(portfolio.initialCapitalMicro,'10000000000');
  assert.equal(portfolio.cashMicro,'10000000000');
  assert.equal(engine.safePortfolio(portfolio),true);
});

test('buy debits gross amount plus simulated fee and records a position',()=>{
  const engine=loadEngine();
  const start=engine.createPortfolio('10000');
  const preview=engine.previewBuy(start,'BTC','1000','60000');
  const bought=engine.applyTrade(start,preview).portfolio;
  assert.equal(bought.cashMicro,'8999000400');
  assert.equal(bought.totalFeesMicro,'1000000');
  assert.equal(Boolean(bought.assets.BTC),true);
  assert.equal(bought.assets.BTC.costBasisMicro,'1000999600');
  assert.equal(engine.safePortfolio(bought),true);
});

test('partial sale updates cash, remaining units and realized P&L',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','1000','60000')).portfolio;
  const quantity=engine.unitsToString(BigInt(portfolio.assets.BTC.quantityUnits)/2n,8,8);
  portfolio=engine.applyTrade(portfolio,engine.previewSell(portfolio,'BTC',quantity,'66000')).portfolio;
  assert.ok(BigInt(portfolio.cashMicro)>BigInt('8999000401'));
  assert.ok(BigInt(portfolio.assets.BTC.quantityUnits)>0n);
  assert.ok(BigInt(portfolio.realizedPnlMicro)>0n);
  assert.equal(engine.safePortfolio(portfolio),true);
});

test('full sale closes a position and reconciles cash with realized P&L',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'ETH','1000','2000')).portfolio;
  const quantity=engine.unitsToString(portfolio.assets.ETH.quantityUnits,8,8);
  portfolio=engine.applyTrade(portfolio,engine.previewSell(portfolio,'ETH',quantity,'1800')).portfolio;
  assert.equal(Boolean(portfolio.assets.ETH),false);
  assert.equal(BigInt(portfolio.cashMicro)-BigInt(portfolio.initialCapitalMicro),BigInt(portfolio.realizedPnlMicro));
  assert.ok(BigInt(portfolio.realizedPnlMicro)<0n);
  assert.equal(engine.safePortfolio(portfolio),true);
});

test('rejects overspending and selling unavailable units',()=>{
  const engine=loadEngine();
  const portfolio=engine.createPortfolio('10000');
  assert.throws(()=>engine.previewBuy(portfolio,'BTC','10001','60000'));
  assert.throws(()=>engine.previewSell(portfolio,'BTC','0.01','60000'));
});

test('ledger validation rejects edited balances and inconsistent transactions',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','1000','60000')).portfolio;
  assert.equal(engine.safePortfolio(portfolio),true);
  const wrongCash=JSON.parse(JSON.stringify(portfolio));
  wrongCash.cashMicro='8888000000';
  assert.equal(engine.safePortfolio(wrongCash),false);
  const wrongTransaction=JSON.parse(JSON.stringify(portfolio));
  wrongTransaction.transactions[0].netMicro='1';
  assert.equal(engine.safePortfolio(wrongTransaction),false);
});

test('reconstructs daily portfolio value from transactions and UTC closing prices',()=>{
  const engine=loadEngine();
  const day=86400000;
  const now=Date.now();
  const currentDay=Math.floor(now/day)*day;
  const creation=currentDay-2*day+60*60*1000;
  const closeOne=currentDay-day-1;
  const closeTwo=currentDay-1;
  let portfolio=engine.createPortfolio('10000');
  portfolio.createdAt=new Date(creation).toISOString();
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','1000','10000')).portfolio;
  portfolio.transactions[0].timestamp=new Date(creation+12*60*60*1000).toISOString();
  portfolio=engine.applyTrade(portfolio,engine.previewSell(portfolio,'BTC','0.05','12000')).portfolio;
  portfolio.transactions[0].timestamp=new Date(closeOne+12*60*60*1000).toISOString();

  const points=engine.buildDailyPerformance(portfolio,{
    BTC:[[closeOne,'10000'],[closeTwo,'11000']]
  },currentDay-2*day);
  const values=Array.from(points,point=>(Number(BigInt(point.valueMicro))/1e6).toFixed(2));
  assert.deepEqual(values,['10000.00','9999.00','10148.40']);
});

test('does not fabricate a valuation when a held asset has no closing price',()=>{
  const engine=loadEngine();
  const day=86400000;
  const now=Date.now();
  const currentDay=Math.floor(now/day)*day;
  const creation=currentDay-2*day+1000;
  let portfolio=engine.createPortfolio('10000');
  portfolio.createdAt=new Date(creation).toISOString();
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','1000','10000')).portfolio;
  portfolio.transactions[0].timestamp=new Date(creation+10000).toISOString();
  const points=engine.buildDailyPerformance(portfolio,{BTC:[]},currentDay-2*day);
  assert.equal(points.length,1);
  assert.equal(points[0].kind,'start');
});

test('daily performance summary ignores the initial start marker and requires two complete closes',()=>{
  const engine=loadEngine();
  const points=[
    {timestamp:1000,valueMicro:'10000000000',kind:'start'},
    {timestamp:2000,valueMicro:'10010000000',kind:'daily-close'}
  ];
  const single=engine.summarizeDailyPerformance(points);
  assert.equal(single.count,1);
  assert.equal(single.periodReturnPct,null);
  assert.equal(single.maxDrawdownPct,null);

  const complete=engine.summarizeDailyPerformance([
    {timestamp:3000,valueMicro:'10100000000',kind:'daily-close'},
    {timestamp:1000,valueMicro:'10000000000',kind:'daily-close'},
    {timestamp:2000,valueMicro:'9800000000',kind:'daily-close'},
    {timestamp:500,valueMicro:'11000000000',kind:'start'}
  ]);
  assert.equal(complete.count,3);
  assert.equal(complete.firstTimestamp,1000);
  assert.equal(complete.lastTimestamp,3000);
  assert.ok(Math.abs(complete.periodReturnPct-1)<1e-9);
  assert.ok(Math.abs(complete.maxDrawdownPct-(-2))<1e-9);
});

test('builds BTC and ETH buy-and-hold benchmarks from the first common daily close',()=>{
  const engine=loadEngine();
  const firstClose=Date.UTC(2026,0,2,23,59,59,999);
  const secondClose=Date.UTC(2026,0,3,23,59,59,999);
  const capital='10000000000';
  const portfolioPoints=[
    {timestamp:firstClose-3600000,valueMicro:capital,kind:'start'},
    {timestamp:firstClose,valueMicro:'9900000000',kind:'daily-close'},
    {timestamp:secondClose,valueMicro:'10100000000',kind:'daily-close'}
  ];
  const candles={
    BTC:[[firstClose,'50000'],[secondClose,'60000']],
    ETH:[[firstClose,'2500'],[secondClose,'2000']]
  };
  const btc=engine.buildBenchmarkPerformance(portfolioPoints,candles,capital,'BTC');
  const eth=engine.buildBenchmarkPerformance(portfolioPoints,candles,capital,'ETH');
  assert.equal(btc.baseTimestamp,firstClose);
  assert.equal(eth.baseTimestamp,firstClose);
  assert.deepEqual(Array.from(btc.points,point=>point.valueMicro),['10000000000','12000000000']);
  assert.deepEqual(Array.from(eth.points,point=>point.valueMicro),['10000000000','8000000000']);
});

test('benchmark series omits dates without a close for the selected asset',()=>{
  const engine=loadEngine();
  const firstClose=Date.UTC(2026,1,2,23,59,59,999);
  const missingClose=Date.UTC(2026,1,3,23,59,59,999);
  const lastClose=Date.UTC(2026,1,4,23,59,59,999);
  const portfolioPoints=[
    {timestamp:firstClose,valueMicro:'10000000000',kind:'daily-close'},
    {timestamp:missingClose,valueMicro:'10000000000',kind:'daily-close'},
    {timestamp:lastClose,valueMicro:'10000000000',kind:'daily-close'}
  ];
  const benchmark=engine.buildBenchmarkPerformance(
    portfolioPoints,
    {BTC:[[firstClose,'40000'],[lastClose,'42000']],ETH:[[firstClose,'2000'],[missingClose,'2050'],[lastClose,'2100']]},
    '10000000000','BTC'
  );
  assert.deepEqual(Array.from(benchmark.points,point=>point.timestamp),[firstClose,lastClose]);
  assert.equal(benchmark.points.length,2);
});

test('BTC and ETH benchmarks keep independent dates when the other asset has a missing close',()=>{
  const engine=loadEngine();
  const firstClose=Date.UTC(2026,1,2,23,59,59,999);
  const middleClose=Date.UTC(2026,1,3,23,59,59,999);
  const lastClose=Date.UTC(2026,1,4,23,59,59,999);
  const portfolioPoints=[
    {timestamp:firstClose,valueMicro:'10000000000',kind:'daily-close'},
    {timestamp:middleClose,valueMicro:'10100000000',kind:'daily-close'},
    {timestamp:lastClose,valueMicro:'10200000000',kind:'daily-close'}
  ];
  const candles={
    BTC:[[firstClose,'40000'],[middleClose,'41000'],[lastClose,'42000']],
    ETH:[[firstClose,'2000'],[lastClose,'2100']]
  };
  const btc=engine.buildBenchmarkPerformance(portfolioPoints,candles,'10000000000','BTC');
  const eth=engine.buildBenchmarkPerformance(portfolioPoints,candles,'10000000000','ETH');
  assert.deepEqual(Array.from(btc.points,point=>point.timestamp),[firstClose,middleClose,lastClose]);
  assert.deepEqual(Array.from(eth.points,point=>point.timestamp),[firstClose,lastClose]);
});

test('builds a complete allocation including cash and rounds shares to exactly 100 percent',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','2000','20000')).portfolio;
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'ETH','1000','2000')).portfolio;
  const valuation=engine.valuePortfolio(portfolio,{
    BTC:{price:'22000'},
    ETH:{price:'1800'}
  });
  const allocation=engine.buildPortfolioAllocation(portfolio,valuation);
  assert.equal(allocation.complete,true);
  assert.equal(allocation.items.reduce((sum,item)=>sum+item.shareBps,0),10000);
  assert.equal(allocation.items.reduce((sum,item)=>sum+BigInt(item.valueMicro),0n).toString(),valuation.totalValueMicro);
  assert.ok(allocation.items.some(item=>item.symbol==='USDC'));
  assert.ok(allocation.items.some(item=>item.symbol==='BTC'));
  assert.ok(allocation.items.some(item=>item.symbol==='ETH'));
});

test('does not present a complete allocation while a held asset has no reference price',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','1000','20000')).portfolio;
  const valuation=engine.valuePortfolio(portfolio,{});
  const allocation=engine.buildPortfolioAllocation(portfolio,valuation);
  assert.equal(allocation.complete,false);
  assert.deepEqual(Array.from(allocation.items),[]);
});

test('fee setting accepts zero through two percent and rejects larger values',()=>{
  const engine=loadEngine();
  const portfolio=engine.createPortfolio('10000');
  assert.equal(engine.setFeeBps(portfolio,'0.25').feeBps,25);
  assert.equal(engine.setFeeBps(portfolio,'0').feeBps,0);
  assert.throws(()=>engine.setFeeBps(portfolio,'2.01'));
});

test('rejects transaction arrays that are not stored newest-first',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','500','60000')).portfolio;
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'ETH','300','2000')).portfolio;
  const reordered=JSON.parse(JSON.stringify(portfolio));
  reordered.transactions.reverse();
  assert.equal(engine.safePortfolio(reordered),false);
});

test('rejects duplicate transaction identifiers',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','500','60000')).portfolio;
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'ETH','300','2000')).portfolio;
  const duplicate=JSON.parse(JSON.stringify(portfolio));
  duplicate.transactions[1].id=duplicate.transactions[0].id;
  assert.equal(engine.safePortfolio(duplicate),false);
});

test('rejects initial capital outside the limits enforced at portfolio creation',()=>{
  const engine=loadEngine();
  const portfolio=engine.createPortfolio('10000');
  portfolio.initialCapitalMicro='100000000000001';
  portfolio.cashMicro=portfolio.initialCapitalMicro;
  assert.equal(engine.safePortfolio(portfolio),false);
});

test('validates asset symbols against the supplied market catalogue',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','500','60000')).portfolio;
  const unsupported=JSON.parse(JSON.stringify(portfolio));
  unsupported.assets.FAKE=unsupported.assets.BTC;
  delete unsupported.assets.BTC;
  unsupported.transactions[0].symbol='FAKE';
  assert.equal(engine.safePortfolio(unsupported,['BTC','ETH']),false);
  assert.equal(engine.safePortfolio(portfolio,['BTC','ETH']),true);
});

test('trade execution rejects previews whose fee or net amount was altered',()=>{
  const engine=loadEngine();
  const portfolio=engine.createPortfolio('10000');
  const preview=engine.previewBuy(portfolio,'BTC','1000','60000');
  const altered={...preview,feeMicro:'0',netMicro:preview.grossMicro};
  assert.throws(()=>engine.applyTrade(portfolio,altered));
  assert.equal(engine.safePortfolio(engine.applyTrade(portfolio,preview).portfolio),true);
});

test('ignores zero-price historical candles instead of treating them as market values',()=>{
  const engine=loadEngine();
  const firstClose=Date.UTC(2026,2,2,23,59,59,999);
  const secondClose=Date.UTC(2026,2,3,23,59,59,999);
  let portfolio=engine.createPortfolio('10000');
  portfolio.createdAt=new Date(firstClose-86400000).toISOString();
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','1000','10000')).portfolio;
  const points=engine.buildDailyPerformance(portfolio,{
    BTC:[[firstClose,'0'],[secondClose,'10000']]
  },firstClose-86400000);
  assert.deepEqual(Array.from(points,point=>point.timestamp),[Date.parse(portfolio.createdAt),secondClose]);
});

test('portfolio store refuses backups containing symbols outside its live catalogue',()=>{
  const engine=loadEngine();
  const localValues=new Map();
  const localStorage={
    getItem:key=>localValues.has(key)?localValues.get(key):null,
    setItem:(key,value)=>localValues.set(key,value),
    removeItem:key=>localValues.delete(key)
  };
  const context=vm.createContext({
    window:{
      AtlasPortfolioEngine:engine,
      AtlasMarketData:{assets:[{symbol:'BTC'},{symbol:'ETH'}]}
    },
    localStorage,
    console:{warn(){}}
  });
  const storeSource=fs.readFileSync(path.join(__dirname,'..','js','portfolio-store.js'),'utf8');
  vm.runInContext(storeSource,context,{filename:'portfolio-store.js'});
  const store=context.window.AtlasPortfolioStore;
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','500','60000')).portfolio;
  assert.equal(store.save(portfolio),undefined);
  const unsupported=JSON.parse(JSON.stringify(portfolio));
  unsupported.assets.FAKE=unsupported.assets.BTC;
  delete unsupported.assets.BTC;
  unsupported.transactions[0].symbol='FAKE';
  assert.throws(()=>store.save(unsupported));
  assert.throws(()=>store.parseBackup(JSON.stringify(unsupported)));
});

test('rejects duplicate transaction timestamps in the ordered ledger',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','500','60000')).portfolio;
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'ETH','300','2000')).portfolio;
  const duplicate=JSON.parse(JSON.stringify(portfolio));
  duplicate.transactions[1].timestamp=duplicate.transactions[0].timestamp;
  assert.equal(engine.safePortfolio(duplicate),false);
});

test('benchmark series never turns a zero reference price into a 100 percent loss',()=>{
  const engine=loadEngine();
  const firstClose=Date.UTC(2026,4,2,23,59,59,999);
  const secondClose=Date.UTC(2026,4,3,23,59,59,999);
  const points=[
    {timestamp:firstClose,valueMicro:'10000000000',kind:'daily-close'},
    {timestamp:secondClose,valueMicro:'10000000000',kind:'daily-close'}
  ];
  const benchmark=engine.buildBenchmarkPerformance(
    points,
    {BTC:[[firstClose,'40000'],[secondClose,'0']],ETH:[[firstClose,'2000'],[secondClose,'2100']]},
    '10000000000','BTC'
  );
  assert.deepEqual(Array.from(benchmark.points,point=>point.timestamp),[firstClose]);
});

test('rounds simulated fees to the nearest micro-USDC with half ties upward',()=>{
  const engine=loadEngine();
  assert.equal(engine.feeMicro(499n,10).toString(),'0');
  assert.equal(engine.feeMicro(500n,10).toString(),'1');
  assert.equal(engine.feeMicro(1500n,10).toString(),'2');
  assert.equal(engine.feeMicro(999999600n,10).toString(),'1000000');
});

test('stores and validates the exact fee rate applied to each new transaction',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','1000','60000')).portfolio;
  assert.equal(portfolio.transactions[0].feeBps,10);
  assert.equal(engine.safePortfolio(portfolio),true);
  const tampered=JSON.parse(JSON.stringify(portfolio));
  tampered.transactions[0].feeBps=11;
  assert.equal(engine.safePortfolio(tampered),false);
});

test('supports buy entry by asset quantity and calculates quote amount plus fee',()=>{
  const engine=loadEngine();
  const portfolio=engine.createPortfolio('10000');
  const preview=engine.previewBuyByQuantity(portfolio,'BTC','0.01','60000');
  assert.equal(preview.quantityUnits,'1000000');
  assert.equal(preview.grossMicro,'600000000');
  assert.equal(preview.feeMicro,'600000');
  assert.equal(preview.netMicro,'600600000');
});

test('supports sell entry by target USDC gross and rounds resulting quantity down',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuyByQuantity(portfolio,'BTC','0.02','60000')).portfolio;
  const preview=engine.previewSellByGross(portfolio,'BTC','600','60000');
  assert.equal(preview.quantityUnits,'1000000');
  assert.equal(preview.grossMicro,'600000000');
  assert.equal(preview.feeMicro,'600000');
  assert.equal(preview.netMicro,'599400000');
  const lower=engine.previewSellByGross(portfolio,'BTC','1','60000');
  assert.ok(BigInt(lower.grossMicro)<=1000000n);
});

test('rejects a sale whose calculated gross amount is below one micro-USDC',()=>{
  const engine=loadEngine();
  const portfolio={...engine.createPortfolio('10000'),assets:{BTC:{quantityUnits:'1',costBasisMicro:'1'}}};
  assert.throws(()=>engine.previewSell(portfolio,'BTC','0.00000001','0.00000001'),/précision monétaire/);
});

test('selling the displayed full position value closes the entire position',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuyByQuantity(portfolio,'BTC','0.01234567','60000')).portfolio;
  const held=BigInt(portfolio.assets.BTC.quantityUnits);
  const sellable=engine.notionalMicro(held,engine.parseUnits('60000',8));
  const preview=engine.previewSellByGross(portfolio,'BTC',engine.unitsToString(sellable,6,6),'60000');
  assert.equal(BigInt(preview.quantityUnits),held);
});

test('rejects sell-by-value requests smaller than one tradable quantity unit',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuyByQuantity(portfolio,'BTC','0.00000001','60000')).portfolio;
  assert.throws(()=>engine.previewSellByGross(portfolio,'BTC','0.000001','60000'),/quantité négociable/);
});

test('refuses trades once the 10,000 transaction history limit is reached',()=>{
  const engine=loadEngine();
  const portfolio=engine.createPortfolio('10000');
  portfolio.transactions=Array.from({length:10000},(_,index)=>({id:String(index)}));
  assert.throws(()=>engine.applyTrade(portfolio,{}),/10 000 opérations/);
});


test('keeps the portfolio creation marker distinct from a daily close when no candles exist',()=>{
  const engine=loadEngine();
  const portfolio=engine.createPortfolio('10000');
  const points=engine.buildDailyPerformance(portfolio,{},0);
  assert.equal(points.length,1);
  assert.equal(points[0].kind,'start');
  assert.equal(points[0].valueMicro,portfolio.initialCapitalMicro);
  assert.equal(points.some(point=>point.kind==='daily-close'),false);
});

test('long mixed buy/sell sequences preserve every portfolio accounting invariant',()=>{
  const engine=loadEngine();
  const prices={
    BTC:'60000.12345678',
    ETH:'2100.87654321',
    SOL:'145.12345678',
    XRP:'0.54321098',
    BNB:'590.12345678',
    DOGE:'0.12345678',
    ADA:'0.65432109',
    LINK:'14.12345678'
  };
  const symbols=Object.keys(prices);
  let portfolio=engine.createPortfolio('10000');
  for(let step=0;step<180;step++) {
    const buy=(step%5)<3||!Object.keys(portfolio.assets).length;
    if(buy) {
      const symbol=symbols[(step*7+3)%symbols.length];
      const cash=BigInt(portfolio.cashMicro);
      const spend=Math.min(25+(step*37)%76,Number(cash/1000000n)-1);
      if(spend>0) {
        const preview=engine.previewBuy(portfolio,symbol,String(spend),prices[symbol]);
        portfolio=engine.applyTrade(portfolio,preview,{source:'deterministic regression'}).portfolio;
      }
    } else {
      const held=Object.keys(portfolio.assets);
      if(held.length) {
        const symbol=held[(step*11+1)%held.length];
        const quantity=BigInt(portfolio.assets[symbol].quantityUnits);
        const sellUnits=quantity>2000n?quantity/2n:quantity;
        const preview=engine.previewSell(portfolio,symbol,engine.unitsToString(sellUnits,8,8),prices[symbol]);
        portfolio=engine.applyTrade(portfolio,preview,{source:'deterministic regression'}).portfolio;
      }
    }

    assert.equal(engine.safePortfolio(portfolio),true,'invalid ledger at sequence step '+step);
    const valuation=engine.valuePortfolio(portfolio,Object.fromEntries(
      Object.entries(prices).map(([symbol,price])=>[symbol,{price}])
    ));
    assert.equal(valuation.complete,true,'incomplete valuation at sequence step '+step);
    assert.equal(
      valuation.totalPnlMicro,
      (BigInt(valuation.totalValueMicro)-BigInt(portfolio.initialCapitalMicro)).toString(),
      'total P&L must reconcile exactly to current value minus initial capital at sequence step '+step
    );
    const allocation=engine.buildPortfolioAllocation(portfolio,valuation);
    assert.equal(allocation.complete,true,'incomplete allocation at sequence step '+step);
    assert.equal(
      allocation.items.reduce((sum,item)=>sum+item.shareBps,0),
      10000,
      'allocation does not total 100% at sequence step '+step
    );
    assert.equal(
      allocation.items.reduce((sum,item)=>sum+BigInt(item.valueMicro),0n).toString(),
      valuation.totalValueMicro,
      'allocation does not reconcile to portfolio value at sequence step '+step
    );
    for(const holding of valuation.positions) {
      assert.ok(BigInt(holding.quantityUnits)>0n,'nonpositive held quantity at sequence step '+step);
      assert.ok(BigInt(holding.costBasisMicro)>0n,'nonpositive cost basis at sequence step '+step);
    }
  }
  assert.equal(portfolio.transactions.length,180);
});

test('current Spot chart snapshot uses the exact same total as the live portfolio valuation',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','2500','50000')).portfolio;
  const valuation=engine.valuePortfolio(portfolio,{BTC:{price:'60000'}});
  const timestamp=Date.parse('2026-11-30T19:38:00.000Z');
  const point=engine.buildCurrentPortfolioPoint(valuation,timestamp);
  assert.deepEqual(JSON.parse(JSON.stringify(point)),{
    timestamp,
    valueMicro:valuation.totalValueMicro,
    kind:'spot-current',
    stale:false,
    source:'Binance Spot'
  });
  assert.equal(point.valueMicro,valuation.totalValueMicro);
});

test('current Spot chart snapshot is withheld for incomplete valuations or invalid timestamps',()=>{
  const engine=loadEngine();
  assert.equal(engine.buildCurrentPortfolioPoint({complete:false,totalValueMicro:'10000000000'},Date.now()),null);
  assert.equal(engine.buildCurrentPortfolioPoint({complete:true,totalValueMicro:null},Date.now()),null);
  assert.equal(engine.buildCurrentPortfolioPoint({complete:true,totalValueMicro:'10000000000'},'not-a-date'),null);
  assert.equal(engine.buildCurrentPortfolioPoint({complete:true,totalValueMicro:'10000000000'},Date.now()+60_000),null);
  assert.equal(engine.buildCurrentPortfolioPoint({complete:true,totalValueMicro:'0'},Date.now()),null);
});

test('current BTC/ETH benchmark Spot point uses integer precision and the selected portfolio capital',()=>{
  const engine=loadEngine();
  const timestamp=Date.parse('2026-11-30T19:38:00.000Z');
  const btc=engine.buildCurrentBenchmarkPoint('10000000000','40000','50000',timestamp);
  assert.deepEqual(JSON.parse(JSON.stringify(btc)),{
    timestamp,
    valueMicro:'12500000000',
    kind:'spot-current',
    stale:false,
    source:'Binance Spot'
  });
  const cached=engine.buildCurrentBenchmarkPoint('10000000000','2000','1800',timestamp,{stale:true});
  assert.equal(cached.valueMicro,'9000000000');
  assert.equal(cached.stale,true);
});

test('current benchmark Spot point rejects zero, malformed prices, capital and timestamps',()=>{
  const engine=loadEngine();
  const timestamp=Date.parse('2026-11-30T19:38:00.000Z');
  assert.equal(engine.buildCurrentBenchmarkPoint('10000000000','0','50000',timestamp),null);
  assert.equal(engine.buildCurrentBenchmarkPoint('10000000000','40000','0',timestamp),null);
  assert.equal(engine.buildCurrentBenchmarkPoint('0','40000','50000',timestamp),null);
  assert.equal(engine.buildCurrentBenchmarkPoint('10000000000','invalid','50000',timestamp),null);
  assert.equal(engine.buildCurrentBenchmarkPoint('10000000000','40000','50000','invalid'),null);
  assert.equal(engine.buildCurrentBenchmarkPoint('10000000000','40000','50000',Date.now()+60_000),null);
});

test('treats a non-finite Spot reference as an incomplete valuation instead of contaminating portfolio totals',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','1000','60000')).portfolio;
  const valuation=engine.valuePortfolio(portfolio,{BTC:{price:'9'.repeat(400)}});
  assert.equal(valuation.complete,false);
  assert.equal(valuation.totalValueMicro,null);
  assert.equal(valuation.positions[0].missingPrice,true);
});


test('rejects intraday timestamps from daily portfolio and benchmark performance',()=>{
  const engine=loadEngine();
  const day=86400000;
  const currentDay=Math.floor(Date.now()/day)*day;
  const firstClose=currentDay-day-1;
  const secondClose=currentDay-1;
  const intraday=firstClose-30*60*1000;
  let portfolio=engine.createPortfolio('10000');
  portfolio.createdAt=new Date(firstClose-2*day).toISOString();
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','1000','10000')).portfolio;
  portfolio.transactions[0].timestamp=new Date(firstClose-60*60*1000).toISOString();

  const history=engine.buildDailyPerformance(portfolio,{
    BTC:[[intraday,'10000'],[firstClose,'10000'],[secondClose,'11000']]
  },Date.parse(portfolio.createdAt));
  const dailyTimestamps=Array.from(history.filter(point=>point.kind==='daily-close'),point=>point.timestamp);
  assert.deepEqual(dailyTimestamps,[firstClose,secondClose]);

  const benchmark=engine.buildBenchmarkPerformance(history,{
    BTC:[[intraday,'10000'],[firstClose,'10000'],[secondClose,'11000']]
  },portfolio.initialCapitalMicro,'BTC');
  assert.deepEqual(Array.from(benchmark.points,point=>point.timestamp),[firstClose,secondClose]);
});

test('excludes non-finite numeric prices from daily and benchmark history',()=>{
  const engine=loadEngine();
  const firstClose=Date.UTC(2026,10,27,23,59,59,999);
  const secondClose=Date.UTC(2026,10,28,23,59,59,999);
  let portfolio=engine.createPortfolio('10000');
  const dayMs=86400000;
  portfolio.createdAt=new Date(firstClose-dayMs*2).toISOString();
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','1000','60000')).portfolio;
  const history=engine.buildDailyPerformance(portfolio,{
    BTC:[[firstClose,'9'.repeat(400)],[secondClose,'61000']]
  },firstClose-dayMs*2);
  assert.equal(history.some(point=>point.kind==='daily-close'&&point.timestamp===firstClose),false);
  assert.equal(history.some(point=>point.kind==='daily-close'&&point.timestamp===secondClose),true);
  const benchmark=engine.buildBenchmarkPerformance(history,{
    BTC:[[firstClose,'9'.repeat(400)],[secondClose,'61000']],
    ETH:[[firstClose,'2000'],[secondClose,'2100']]
  },portfolio.initialCapitalMicro,'BTC');
  assert.equal(benchmark.points.some(point=>point.timestamp===firstClose),false);
});


test('rejects portfolio creation timestamps too far in the future',()=>{
  const engine=loadEngine();
  const portfolio=engine.createPortfolio('10000');
  const future={...portfolio,createdAt:new Date(Date.now()+6*60*1000).toISOString()};
  assert.equal(engine.safePortfolio(future),false);
  const withinClockTolerance={...portfolio,createdAt:new Date(Date.now()+4*60*1000).toISOString()};
  assert.equal(engine.safePortfolio(withinClockTolerance),true);
});

test('rejects materially future-dated transactions while tolerating small device clock skew',()=>{
  const engine=loadEngine();
  let portfolio=engine.createPortfolio('10000');
  portfolio=engine.applyTrade(portfolio,engine.previewBuy(portfolio,'BTC','1000','60000')).portfolio;
  const future=JSON.parse(JSON.stringify(portfolio));
  future.transactions[0].timestamp=new Date(Date.now()+6*60*1000).toISOString();
  assert.equal(engine.safePortfolio(future),false);
  const withinClockTolerance=JSON.parse(JSON.stringify(portfolio));
  withinClockTolerance.transactions[0].timestamp=new Date(Date.now()+4*60*1000).toISOString();
  assert.equal(engine.safePortfolio(withinClockTolerance),true);
});

test('market quotes are tradable only when the server timestamp is recent, valid and not stale',()=>{
  const engine=loadEngine();
  const now=Date.parse('2026-11-30T21:00:00.000Z');
  assert.equal(engine.isMarketQuoteTradable(new Date(now-119999).toISOString(),false,now),true);
  assert.equal(engine.isMarketQuoteTradable(new Date(now-120000).toISOString(),false,now),false);
  assert.equal(engine.isMarketQuoteTradable(new Date(now-1000).toISOString(),true,now),false);
  assert.equal(engine.isMarketQuoteTradable(new Date(now+1000).toISOString(),false,now),false);
  assert.equal(engine.isMarketQuoteTradable('not-a-date',false,now),false);
  assert.equal(engine.isMarketQuoteTradable(null,false,now),false);
});
