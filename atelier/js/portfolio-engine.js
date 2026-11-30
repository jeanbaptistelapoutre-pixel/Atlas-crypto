(() => {
  'use strict';
  const MONEY_SCALE = 1000000n;
  const ASSET_SCALE = 100000000n;
  const PRICE_SCALE = 100000000n;
  const DAY_MS = 86400000;
  const pow10 = (digits) => 10n ** BigInt(digits);

  function isUtcDailyCloseTimestamp(timestamp) {
    return Number.isSafeInteger(timestamp) && timestamp > 0 && timestamp % DAY_MS === DAY_MS - 1;
  }

  function parseUnits(value, scaleDigits, {allowZero=false}={}) {
    const text = String(value ?? '').trim().replace(',', '.');
    if (!/^\d+(?:\.\d+)?$/.test(text)) throw new Error('Saisissez un nombre valide.');
    const [whole, fraction=''] = text.split('.');
    if (fraction.length > scaleDigits) throw new Error('Nombre de décimales trop élevé.');
    const scale = pow10(scaleDigits);
    const units = BigInt(whole) * scale + BigInt((fraction + '0'.repeat(scaleDigits)).slice(0,scaleDigits) || '0');
    if (!allowZero && units <= 0n) throw new Error('Le montant doit être supérieur à zéro.');
    return units;
  }
  function unitsToString(units, scaleDigits, maxDigits=scaleDigits) {
    let value = BigInt(units);
    const negative = value < 0n;
    if (negative) value = -value;
    const scale = pow10(scaleDigits);
    const whole = value / scale;
    let fraction = (value % scale).toString().padStart(scaleDigits,'0').slice(0,maxDigits).replace(/0+$/,'');
    return (negative?'-':'') + whole.toString() + (fraction ? '.' + fraction : '');
  }
  function notionalMicro(quantityUnits, priceUnits) {
    return (BigInt(quantityUnits) * BigInt(priceUnits) * MONEY_SCALE) / (ASSET_SCALE * PRICE_SCALE);
  }
  function quantityUnits(grossMicro, priceUnits) {
    return (BigInt(grossMicro) * ASSET_SCALE * PRICE_SCALE) / (MONEY_SCALE * BigInt(priceUnits));
  }
  // Fees are rounded to the nearest micro-USDC; exact half-micro ties round upward.
  function feeMicro(grossMicro, feeBps) {
    return (BigInt(grossMicro) * BigInt(feeBps) + 5000n) / 10000n;
  }
  function safePortfolio(portfolio, allowedSymbols=null) {
    const unsigned=value=>typeof value==='string'&&/^[0-9]+$/.test(value);
    const signed=value=>typeof value==='string'&&/^-?[0-9]+$/.test(value);
    const decimal=value=>typeof value==='string'&&/^[0-9]+([.][0-9]{1,8})?$/.test(value);
    const canonicalTimestamp=value=>{
      if(typeof value!=='string')return null;
      const time=Date.parse(value);
      if(!Number.isFinite(time))return null;
      try{return new Date(time).toISOString()===value?time:null;}catch{return null;}
    };
    if (!portfolio || portfolio.schemaVersion !== 1 || !Array.isArray(portfolio.transactions) || portfolio.transactions.length>10000 || !portfolio.assets || typeof portfolio.assets !== 'object' || Array.isArray(portfolio.assets)) return false;
    const createdAt=canonicalTimestamp(portfolio.createdAt);
    const latestAllowedTimestamp=Date.now()+5*60*1000;
    if(createdAt===null||createdAt>latestAllowedTimestamp) return false;
    if (!unsigned(portfolio.cashMicro) || !unsigned(portfolio.initialCapitalMicro) || !signed(portfolio.realizedPnlMicro) || !unsigned(portfolio.totalFeesMicro) || !Number.isInteger(portfolio.feeBps) || portfolio.feeBps<0 || portfolio.feeBps>200) return false;
    const initialCapital=BigInt(portfolio.initialCapitalMicro);
    if(initialCapital<100000000n||initialCapital>100000000000000n)return false;

    const supportedSymbols=Array.isArray(allowedSymbols)?new Set(allowedSymbols):null;
    const transactionIds=new Set();
    let previousTimestamp=null;
    let expectedCash=initialCapital;
    let expectedFees=0n;
    let expectedRealized=0n;
    const expectedAssets={};
    // Stored order is newest-first. Reversing must produce a strictly chronological ledger.
    const chronological=[...portfolio.transactions].reverse();
    try {
      for(const tx of chronological) {
        if(!tx||typeof tx!=='object'||typeof tx.symbol!=='string'||!/^[A-Z0-9]{2,15}$/.test(tx.symbol)||!['buy','sell'].includes(tx.side)) return false;
        if(supportedSymbols&&!supportedSymbols.has(tx.symbol))return false;
        if(typeof tx.id!=='string'||!tx.id||tx.id.length>128||transactionIds.has(tx.id))return false;
        transactionIds.add(tx.id);
        const time=canonicalTimestamp(tx.timestamp);
        if(time===null||time<createdAt||time>latestAllowedTimestamp||(previousTimestamp!==null&&time<=previousTimestamp))return false;
        previousTimestamp=time;
        if(!decimal(tx.quantity)||!decimal(tx.price)||!unsigned(tx.grossMicro)||!unsigned(tx.feeMicro)||!unsigned(tx.netMicro)||!signed(tx.realizedPnlMicro)) return false;
        if(tx.source!==undefined&&(typeof tx.source!=='string'||tx.source.length>100))return false;
        const quantity=parseUnits(tx.quantity,8);
        const price=parseUnits(tx.price,8);
        const gross=BigInt(tx.grossMicro);
        const fee=BigInt(tx.feeMicro);
        const net=BigInt(tx.netMicro);
        if(quantity<=0n||price<=0n||gross<=0n||fee>feeMicro(gross,200)||notionalMicro(quantity,price)!==gross) return false;
        if(tx.feeBps!==undefined&&(!Number.isInteger(tx.feeBps)||tx.feeBps<0||tx.feeBps>200||fee!==feeMicro(gross,tx.feeBps)))return false;
        expectedFees+=fee;
        const holding=expectedAssets[tx.symbol]||(expectedAssets[tx.symbol]={quantityUnits:0n,costBasisMicro:0n});
        if(tx.side==='buy') {
          if(net!==gross+fee||expectedCash<net) return false;
          expectedCash-=net;
          holding.quantityUnits+=quantity;
          holding.costBasisMicro+=gross+fee;
          if(BigInt(tx.realizedPnlMicro)!==0n) return false;
        } else {
          if(net!==gross-fee||quantity<=0n||quantity>holding.quantityUnits) return false;
          const costAllocated=quantity===holding.quantityUnits?holding.costBasisMicro:(holding.costBasisMicro*quantity)/holding.quantityUnits;
          holding.quantityUnits-=quantity;
          holding.costBasisMicro-=costAllocated;
          expectedCash+=net;
          expectedRealized+=net-costAllocated;
          if(BigInt(tx.realizedPnlMicro)!==net-costAllocated) return false;
          if(holding.quantityUnits===0n)delete expectedAssets[tx.symbol];
        }
      }
    } catch { return false; }

    if(expectedCash!==BigInt(portfolio.cashMicro)||expectedFees!==BigInt(portfolio.totalFeesMicro)||expectedRealized!==BigInt(portfolio.realizedPnlMicro)) return false;
    const actualSymbols=Object.keys(portfolio.assets).sort();
    const expectedSymbols=Object.keys(expectedAssets).sort();
    if(actualSymbols.length!==expectedSymbols.length||actualSymbols.some((symbol,index)=>symbol!==expectedSymbols[index]))return false;
    for(const symbol of expectedSymbols) {
      const actual=portfolio.assets[symbol];
      const expected=expectedAssets[symbol];
      if(!actual||!unsigned(actual.quantityUnits)||!unsigned(actual.costBasisMicro))return false;
      if(BigInt(actual.quantityUnits)!==expected.quantityUnits||BigInt(actual.costBasisMicro)!==expected.costBasisMicro)return false;
    }
    return true;
  }
  function createPortfolio(initialCapital) {
    const cash = parseUnits(initialCapital,6);
    if (cash < 100000000n || cash > 100000000000000n) throw new Error('Le capital doit être compris entre 100 et 100 000 000 USDC.');
    return {
      schemaVersion:1,
      createdAt:new Date().toISOString(),
      initialCapitalMicro:cash.toString(),
      cashMicro:cash.toString(),
      realizedPnlMicro:'0',
      totalFeesMicro:'0',
      feeBps:10,
      assets:{},
      transactions:[]
    };
  }
  function assertTradableSymbol(symbol) {
    if(typeof symbol!=='string'||!/^[A-Z0-9]{2,15}$/.test(symbol))throw new Error('Actif non valide.');
  }
  function assertFeeRate(portfolio) {
    if(!Number.isInteger(portfolio?.feeBps)||portfolio.feeBps<0||portfolio.feeBps>200)throw new Error('Commission simulée invalide.');
  }
  function buildTradePreview(portfolio,symbol,side,quantity,price) {
    if(quantity<=0n||price<=0n)throw new Error('Le prix et la quantité doivent être supérieurs à zéro.');
    const gross=notionalMicro(quantity,price);
    if(gross<=0n)throw new Error('Le montant brut est inférieur à la précision monétaire de 0,000001 USDC.');
    const fee=feeMicro(gross,portfolio.feeBps);
    const net=side==='buy'?gross+fee:gross-fee;
    if(side==='buy') {
      if(net>BigInt(portfolio.cashMicro))throw new Error('Solde USDC insuffisant pour couvrir le montant et les frais.');
    } else {
      const holding=portfolio.assets[symbol];
      if(!holding||quantity>BigInt(holding.quantityUnits))throw new Error('La quantité dépasse les actifs disponibles.');
    }
    return {symbol,side,priceUnits:price.toString(),quantityUnits:quantity.toString(),grossMicro:gross.toString(),feeMicro:fee.toString(),netMicro:net.toString()};
  }
  function previewBuy(portfolio, symbol, grossInput, priceInput) {
    assertTradableSymbol(symbol);
    assertFeeRate(portfolio);
    const grossInputMicro=parseUnits(grossInput,6);
    const price=parseUnits(priceInput,8);
    const quantity=quantityUnits(grossInputMicro,price);
    if(quantity<=0n)throw new Error('Le montant est trop faible pour obtenir une quantité négociable à 8 décimales.');
    return buildTradePreview(portfolio,symbol,'buy',quantity,price);
  }
  function previewBuyByQuantity(portfolio,symbol,quantityInput,priceInput) {
    assertTradableSymbol(symbol);
    assertFeeRate(portfolio);
    const quantity=parseUnits(quantityInput,8);
    const price=parseUnits(priceInput,8);
    return buildTradePreview(portfolio,symbol,'buy',quantity,price);
  }
  function previewSell(portfolio, symbol, quantityInput, priceInput) {
    assertTradableSymbol(symbol);
    assertFeeRate(portfolio);
    const quantity=parseUnits(quantityInput,8);
    const price=parseUnits(priceInput,8);
    return buildTradePreview(portfolio,symbol,'sell',quantity,price);
  }
  function previewSellByGross(portfolio,symbol,grossInput,priceInput) {
    assertTradableSymbol(symbol);
    assertFeeRate(portfolio);
    const grossInputMicro=parseUnits(grossInput,6);
    const price=parseUnits(priceInput,8);
    const holding=portfolio.assets[symbol];
    if(!holding)throw new Error('Aucun actif disponible à vendre.');
    const heldQuantity=BigInt(holding.quantityUnits);
    const availableGross=notionalMicro(heldQuantity,price);
    // Preserve the final unit when the user enters the displayed value of the full position.
    const quantity=grossInputMicro===availableGross?heldQuantity:quantityUnits(grossInputMicro,price);
    if(quantity<=0n)throw new Error('Le montant est trop faible pour obtenir une quantité négociable à 8 décimales.');
    return buildTradePreview(portfolio,symbol,'sell',quantity,price);
  }
  function applyTrade(portfolio, preview, metadata={}) {
    if(!Array.isArray(portfolio?.transactions))throw new Error('Historique du portefeuille invalide.');
    if(portfolio.transactions.length>=10000)throw new Error('La limite de 10 000 opérations est atteinte. Exportez votre historique avant de réinitialiser le portefeuille.');
    if(!preview||!['buy','sell'].includes(preview.side))throw new Error('Aperçu d’opération invalide.');
    assertTradableSymbol(preview.symbol);
    assertFeeRate(portfolio);
    let qty,gross,fee,net,price;
    try {
      qty=BigInt(preview.quantityUnits);
      gross=BigInt(preview.grossMicro);
      fee=BigInt(preview.feeMicro);
      net=BigInt(preview.netMicro);
      price=BigInt(preview.priceUnits);
    } catch {
      throw new Error('Aperçu d’opération incomplet ou invalide.');
    }
    if(qty<=0n||price<=0n||gross<=0n||notionalMicro(qty,price)!==gross)throw new Error('Le montant, la quantité ou le prix de l’aperçu est incohérent.');
    const expectedFee=feeMicro(gross,portfolio.feeBps);
    const expectedNet=preview.side==='buy'?gross+expectedFee:gross-expectedFee;
    if(fee!==expectedFee||net!==expectedNet)throw new Error('Les frais ou le montant net de l’aperçu ne correspondent plus aux paramètres du portefeuille.');
    const next = JSON.parse(JSON.stringify(portfolio));
    const symbol = preview.symbol;
    const current = next.assets[symbol] || {quantityUnits:'0',costBasisMicro:'0'};
    let realized = 0n;
    if(preview.side==='buy') {
      const cashAfter = BigInt(next.cashMicro)-net;
      if(cashAfter<0n)throw new Error('Solde insuffisant : opération annulée.');
      current.quantityUnits=(BigInt(current.quantityUnits)+qty).toString();
      current.costBasisMicro=(BigInt(current.costBasisMicro)+gross+fee).toString();
      next.assets[symbol]=current;
      next.cashMicro=cashAfter.toString();
    } else if(preview.side==='sell') {
      const held = BigInt(current.quantityUnits);
      if(qty<=0n||qty>held)throw new Error('Quantité disponible insuffisante : opération annulée.');
      const cost = BigInt(current.costBasisMicro);
      const costAllocated = qty===held ? cost : (cost*qty)/held;
      current.quantityUnits=(held-qty).toString();
      current.costBasisMicro=(cost-costAllocated).toString();
      next.cashMicro=(BigInt(next.cashMicro)+net).toString();
      realized=net-costAllocated;
      next.realizedPnlMicro=(BigInt(next.realizedPnlMicro)+realized).toString();
      if(BigInt(current.quantityUnits)===0n)delete next.assets[symbol];
      else next.assets[symbol]=current;
    } else {
      throw new Error('Type d’opération inconnu.');
    }
    next.totalFeesMicro=(BigInt(next.totalFeesMicro)+fee).toString();
    const lastTransactionTime=next.transactions.length?Date.parse(next.transactions[0].timestamp):0;
    const transactionTimestamp=new Date(Math.max(Date.now(),Number.isFinite(lastTransactionTime)?lastTransactionTime+1:0)).toISOString();
    const transaction = {
      id:(globalThis.crypto&&crypto.randomUUID)?crypto.randomUUID():'tx-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),
      timestamp:transactionTimestamp,
      symbol,side:preview.side,
      price:unitsToString(price,8,8),
      quantity:unitsToString(qty,8,8),
      grossMicro:gross.toString(),
      feeMicro:fee.toString(),
      netMicro:net.toString(),
      realizedPnlMicro:realized.toString(),
      feeBps:next.feeBps,
      source:typeof metadata.source==='string'&&metadata.source.trim()?metadata.source.trim().slice(0,100):'Binance Spot'
    };
    next.transactions.unshift(transaction);
    return {portfolio:next,transaction};
  }
  function valuePortfolio(portfolio, prices) {
    const positions = [];
    let marketValue=0n;
    let unrealized=0n;
    let complete=true;
    for(const [symbol,holding] of Object.entries(portfolio.assets)){
      const mark=prices[symbol]?.price;
      if(typeof mark!=='string'||!Number.isFinite(Number(mark))||Number(mark)<=0) {
        complete=false;
        positions.push({symbol,quantityUnits:holding.quantityUnits,costBasisMicro:holding.costBasisMicro,missingPrice:true});
        continue;
      }
      const price=parseUnits(mark,8);
      const value=notionalMicro(BigInt(holding.quantityUnits),price);
      const cost=BigInt(holding.costBasisMicro);
      const pnl=value-cost;
      marketValue+=value;unrealized+=pnl;
      positions.push({symbol,quantityUnits:holding.quantityUnits,costBasisMicro:holding.costBasisMicro,priceUnits:price.toString(),marketValueMicro:value.toString(),unrealizedPnlMicro:pnl.toString(),missingPrice:false});
    }
    const cash=BigInt(portfolio.cashMicro);
    const totalValue=complete?cash+marketValue:null;
    const totalPnl=complete?totalValue-BigInt(portfolio.initialCapitalMicro):null;
    return {positions,marketValueMicro:marketValue.toString(),cashMicro:cash.toString(),totalValueMicro:totalValue?.toString()??null,realizedPnlMicro:portfolio.realizedPnlMicro,unrealizedPnlMicro:unrealized.toString(),totalPnlMicro:totalPnl?.toString()??null,complete};
  }
  function buildDailyPerformance(portfolio, candlesBySymbol, rangeStart=0) {
    const txs=[...portfolio.transactions].sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
    const priceMaps={};
    const timestamps=new Set();
    for(const [symbol,candles] of Object.entries(candlesBySymbol||{})) {
      const map=new Map();
      for(const candle of candles||[]) {
        const closeTime=Number(candle[0]);
        const closePrice=String(candle[1]);
        if(isUtcDailyCloseTimestamp(closeTime)&&/^\d+(?:[.]\d{1,8})?$/.test(closePrice)&&Number.isFinite(Number(closePrice))&&Number(closePrice)>0&&parseUnits(closePrice,8,{allowZero:true})>0n) {
          map.set(closeTime,closePrice);
          timestamps.add(closeTime);
        }
      }
      priceMaps[symbol]=map;
    }
    const orderedTimes=[...timestamps].sort((a,b)=>a-b);
    let cash=BigInt(portfolio.initialCapitalMicro);
    const holdings={};
    let txIndex=0;
    const points=[];
    const createdAt=Date.parse(portfolio.createdAt);
    if(Number.isFinite(createdAt)&&createdAt>=rangeStart&&createdAt<=Date.now()) {
      points.push({timestamp:createdAt,valueMicro:portfolio.initialCapitalMicro,kind:'start'});
    }
    for(const timestamp of orderedTimes) {
      while(txIndex<txs.length&&Date.parse(txs[txIndex].timestamp)<=timestamp) {
        const tx=txs[txIndex++];
        const qty=parseUnits(tx.quantity,8);
        const net=BigInt(tx.netMicro);
        if(tx.side==='buy') {
          cash-=net;
          holdings[tx.symbol]=(holdings[tx.symbol]||0n)+qty;
        } else {
          cash+=net;
          const current=holdings[tx.symbol]||0n;
          if(qty>current)throw new Error('L’historique des ventes dépasse les quantités acquises dans le journal des opérations.');
          holdings[tx.symbol]=current-qty;
        }
      }
      if(timestamp<rangeStart||timestamp>Date.now())continue;
      let value=cash;
      let complete=true;
      for(const [symbol,qty] of Object.entries(holdings)) {
        if(qty<=0n)continue;
        const price=priceMaps[symbol]?.get(timestamp);
        if(!price) {
          complete=false;
          break;
        }
        value+=notionalMicro(qty,parseUnits(price,8));
      }
      if(complete)points.push({timestamp,valueMicro:value.toString(),kind:'daily-close'});
    }
    return points.filter((point,index,array)=>index===0||point.timestamp>array[index-1].timestamp);
  }
  function summarizeDailyPerformance(points) {
    const daily=(Array.isArray(points)?points:[])
      .filter(point=>point&&point.kind==='daily-close'&&Number.isFinite(point.timestamp)&&/^\d+$/.test(String(point.valueMicro))&&BigInt(point.valueMicro)>0n)
      .slice()
      .sort((a,b)=>a.timestamp-b.timestamp);
    const count=daily.length;
    if(count<2)return {count,periodReturnPct:null,maxDrawdownPct:null,firstTimestamp:daily[0]?.timestamp??null,lastTimestamp:daily[count-1]?.timestamp??null};
    const firstValue=Number(BigInt(daily[0].valueMicro))/1e6;
    const lastValue=Number(BigInt(daily[count-1].valueMicro))/1e6;
    let peak=0;
    let maxDrawdown=0;
    for(const point of daily) {
      const value=Number(BigInt(point.valueMicro))/1e6;
      peak=Math.max(peak,value);
      if(peak>0)maxDrawdown=Math.min(maxDrawdown,(value/peak-1)*100);
    }
    return {
      count,
      periodReturnPct:firstValue>0?(lastValue/firstValue-1)*100:null,
      maxDrawdownPct:maxDrawdown,
      firstTimestamp:daily[0].timestamp,
      lastTimestamp:daily[count-1].timestamp
    };
  }

  function buildBenchmarkPerformance(portfolioPoints, candlesBySymbol, initialCapitalMicro, symbol) {
    if(!Array.isArray(portfolioPoints))throw new Error('Historique du portefeuille invalide.');
    if(!['BTC','ETH'].includes(symbol))throw new Error('Benchmark non pris en charge.');
    const capital=BigInt(initialCapitalMicro);
    if(capital<=0n)throw new Error('Le capital de référence doit être positif.');
    const buildPriceMap=candles=>{
      const map=new Map();
      for(const candle of candles||[]) {
        if(!Array.isArray(candle)||candle.length<2)continue;
        const timestamp=Number(candle[0]);
        const price=String(candle[1]);
        if(isUtcDailyCloseTimestamp(timestamp)&&/^\d+(?:[.]\d{1,8})?$/.test(price)&&Number.isFinite(Number(price))&&Number(price)>0&&parseUnits(price,8,{allowZero:true})>0n)map.set(timestamp,price);
      }
      return map;
    };
    const priceMap=buildPriceMap(candlesBySymbol?.[symbol]);
    // Each optional benchmark is independent. A missing ETH close must not
    // erase an otherwise valid BTC observation (or the reverse).
    const dailyPoints=portfolioPoints
      .filter(point=>point&&point.kind==='daily-close'&&Number.isFinite(point.timestamp))
      .slice()
      .sort((a,b)=>a.timestamp-b.timestamp)
      .filter(point=>priceMap.has(point.timestamp));
    const first=dailyPoints[0];
    if(!first)return {symbol,baseTimestamp:null,basePrice:null,points:[]};
    const basePrice=parseUnits(priceMap.get(first.timestamp),8);
    if(basePrice<=0n)return {symbol,baseTimestamp:null,basePrice:null,points:[]};
    const points=dailyPoints.map(point=>{
      const price=parseUnits(priceMap.get(point.timestamp),8);
      return {timestamp:point.timestamp,valueMicro:((capital*price)/basePrice).toString(),kind:'benchmark'};
    });
    return {symbol,baseTimestamp:first.timestamp,basePrice:priceMap.get(first.timestamp),points};
  }
  function buildPortfolioAllocation(portfolio, valuation) {
    if(!valuation||valuation.complete!==true||valuation.totalValueMicro===null||valuation.totalValueMicro===undefined) {
      return {complete:false,totalValueMicro:null,items:[]};
    }
    const total=BigInt(valuation.totalValueMicro);
    if(total<=0n)return {complete:false,totalValueMicro:null,items:[]};
    const raw=[];
    const cash=BigInt(portfolio.cashMicro);
    if(cash<0n)throw new Error('Le solde disponible ne peut pas être négatif.');
    if(cash>0n)raw.push({symbol:'USDC',valueMicro:cash.toString()});
    for(const position of valuation.positions||[]) {
      if(position.missingPrice)return {complete:false,totalValueMicro:null,items:[]};
      const value=BigInt(position.marketValueMicro);
      if(value<0n)throw new Error('La valeur d’une position ne peut pas être négative.');
      if(value>0n)raw.push({symbol:position.symbol,valueMicro:value.toString()});
    }
    const sum=raw.reduce((acc,item)=>acc+BigInt(item.valueMicro),0n);
    if(sum!==total)throw new Error('La répartition ne correspond pas à la valeur totale du portefeuille.');
    const weighted=raw.map((item,index)=>{
      const numerator=BigInt(item.valueMicro)*10000n;
      return {...item,index,shareBps:numerator/total,remainder:numerator%total};
    });
    const allocated=weighted.reduce((acc,item)=>acc+item.shareBps,0n);
    let remaining=10000n-allocated;
    const ranked=[...weighted].sort((a,b)=>{
      if(a.remainder===b.remainder)return a.index-b.index;
      return a.remainder>b.remainder?-1:1;
    });
    for(let index=0;remaining>0n&&index<ranked.length;index++,remaining--)ranked[index].shareBps+=1n;
    if(remaining!==0n)throw new Error('Impossible d’arrondir précisément la répartition du portefeuille.');
    return {
      complete:true,
      totalValueMicro:total.toString(),
      items:weighted.map(({symbol,valueMicro,shareBps})=>({symbol,valueMicro,shareBps:Number(shareBps)}))
    };
  }
  function isMarketQuoteTradable(updatedAt, stale=false, now=Date.now(), maxAgeMs=120000) {
    if(stale!==false||!Number.isSafeInteger(now)||!Number.isSafeInteger(maxAgeMs)||maxAgeMs<=0)return false;
    if(typeof updatedAt!=='string')return false;
    const timestamp=Date.parse(updatedAt);
    if(!Number.isFinite(timestamp)||timestamp<=0||timestamp>now)return false;
    const age=now-timestamp;
    return age>=0&&age<maxAgeMs;
  }

  function buildCurrentPortfolioPoint(valuation, timestamp, {stale=false}={}) {
    const time=typeof timestamp==='string'?Date.parse(timestamp):Number(timestamp);
    if(!valuation||valuation.complete!==true||valuation.totalValueMicro===null||valuation.totalValueMicro===undefined)return null;
    const value=String(valuation.totalValueMicro);
    if(!/^\d+$/.test(value)||BigInt(value)<=0n)return null;
    if(!Number.isSafeInteger(time)||time<=0||time>Date.now())return null;
    return {
      timestamp:time,
      valueMicro:value,
      kind:'spot-current',
      stale:Boolean(stale),
      source:'Binance Spot'
    };
  }

  function buildCurrentBenchmarkPoint(initialCapitalMicro, basePrice, spotPrice, timestamp, {stale=false}={}) {
    const time=typeof timestamp==='string'?Date.parse(timestamp):Number(timestamp);
    if(!Number.isSafeInteger(time)||time<=0||time>Date.now())return null;
    try {
      const capital=BigInt(initialCapitalMicro);
      const base=parseUnits(String(basePrice),8);
      const current=parseUnits(String(spotPrice),8);
      if(capital<=0n||base<=0n||current<=0n)return null;
      const value=(capital*current)/base;
      if(value<=0n)return null;
      return {
        timestamp:time,
        valueMicro:value.toString(),
        kind:'spot-current',
        stale:Boolean(stale),
        source:'Binance Spot'
      };
    } catch {
      return null;
    }
  }

  function setFeeBps(portfolio, value) {
    const percent=parseUnits(value,2,{allowZero:true});
    if(percent>200n)throw new Error('La commission doit être comprise entre 0 et 2 %.');
    return {...portfolio,feeBps:Number(percent)};
  }
  window.AtlasPortfolioEngine={MONEY_SCALE,ASSET_SCALE,PRICE_SCALE,parseUnits,unitsToString,notionalMicro,quantityUnits,feeMicro,createPortfolio,previewBuy,previewBuyByQuantity,previewSell,previewSellByGross,applyTrade,valuePortfolio,buildDailyPerformance,summarizeDailyPerformance,buildBenchmarkPerformance,buildPortfolioAllocation,buildCurrentPortfolioPoint,buildCurrentBenchmarkPoint,isMarketQuoteTradable,setFeeBps,safePortfolio};
})();