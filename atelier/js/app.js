(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const engine = window.AtlasPortfolioEngine;
  const store = window.AtlasPortfolioStore;
  const fmt = window.AtlasFormat;
  let portfolio = Object.prototype.hasOwnProperty.call(window,'AtlasInitialPortfolio') ? window.AtlasInitialPortfolio : store.load();
  let markets = [];
  let marketBySymbol = {};
  let marketsUpdatedAt = null;
  let marketsStale = false;
  let currentSpotSnapshot = null;
  let marketBusy = false;
  let marketRefreshQueued = false;
  let marketRefreshQueuedForce = false;
  let tradeSide = 'buy';
  let tradeInputMode = 'quote';
  let currentPreview = null;
  let historyInfo = null;
  let historyPoints = [];
  let historyBenchmarks = {BTC:[],ETH:[]};
  let historyComparisons = {BTC:false,ETH:false};
  let historyChartInteraction = null;
  let historyChartPinned = false;
  let historyChartPointerActive = false;
  let historyChartSelectedIndex = -1;
  let historyRange = '30';
  let historyBusy = false;
  let historyRefreshQueued = false;
  let historyRefreshQueuedForce = false;
  let historyError = null;
  let historyFilterSymbol = 'all';
  let historyFilterSide = 'all';
  let historyVisibleCount = 50;
  let expandedHoldingSymbol = null;
  let currentValuation = null;
  let allocationItems = [];
  let allocationHoveredSymbol = null;
  let allocationPinnedSymbol = null;

  const setupPanel = $('#portfolio-setup');
  const dashboard = $('#portfolio-dashboard');
  const marketState = $('#market-state');
  const marketStateText = $('#market-state-text');
  const tradeDialog = $('#trade-dialog');
  const settingsDialog = $('#settings-dialog');
  const confirmDialog = $('#confirm-dialog');

  function formatSignedMicro(value) {
    const n = Number(BigInt(value)) / 1e6;
    const abs = fmt.formatMoney(Math.abs(n));
    if (n > 0) return '+' + abs;
    if (n < 0) return '−' + abs;
    return abs;
  }
  function pnlClass(value) {
    const n = BigInt(value);
    return n > 0n ? 'positive' : n < 0n ? 'negative' : '';
  }
  function percentFromMicro(pnl, base) {
    const denominator = BigInt(base);
    if (denominator === 0n) return null;
    return Number(BigInt(pnl)) / Number(denominator) * 100;
  }
  function setMarketState(type, message) {
    marketState.className = 'market-state ' + type;
    marketStateText.textContent = message;
  }
  function canTrade() {
    return markets.length>0&&engine.isMarketQuoteTradable(marketsUpdatedAt,marketsStale);
  }
  let portfolioSaveBusy=false;
  async function save(nextPortfolio=portfolio) {
    if(portfolioSaveBusy)throw new Error('Une sauvegarde est déjà en cours. Patientez quelques secondes.');
    portfolioSaveBusy=true;
    try { return await window.AtlasCloudPortfolioStore.save(nextPortfolio); }
    finally { portfolioSaveBusy=false; }
  }
  function download(filename, content, type) {
    const blob = new Blob([content], {type});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  function renderMode() {
    setupPanel.hidden = Boolean(portfolio);
    dashboard.hidden = !portfolio;
    const localStorageIssue=store.getLoadIssue();
    const cloudStorageIssue=window.AtlasCloudPortfolioStore?.getState?.().localCopyWarning||null;
    const storageIssue=localStorageIssue||cloudStorageIssue;
    const storageUnavailable=store.isStorageUnavailable?.()===true;
    $('#storage-warning').hidden=!storageIssue;
    $('#storage-warning-text').textContent=storageIssue||'';
    // Corrupt local data must be recovered explicitly. An unavailable local
    // backup is only a warning: the cloud portfolio can still be created/used.
    // Cloud initialization can also report a failed best-effort copy cleanup.
    $('#setup-form').hidden=Boolean(localStorageIssue&&!storageUnavailable);
    if (portfolio) renderDashboard();
  }

  function renderMarketList() {
    const target = $('#market-list');
    if (!markets.length) {
      target.innerHTML = '<div class="market-loading">Aucun cours disponible pour le moment. Vérifiez votre connexion ou réessayez plus tard.</div>';
      return;
    }
    target.innerHTML = markets.map(item => {
      const changeClass = fmt.formatChangeClass(item.change24h);
      return '<div class="market-row"><div class="market-asset"><span class="asset-icon">'+fmt.escapeHtml(item.mark)+'</span><div><strong>'+fmt.escapeHtml(item.name)+'</strong><small>'+fmt.escapeHtml(item.symbol)+'/USDC</small></div></div><span class="market-price">'+fmt.formatPrice(item.price)+'</span><span class="market-change '+changeClass+'">'+fmt.formatPct(item.change24h)+'</span><button class="text-button market-buy" type="button" data-market-buy="'+fmt.escapeHtml(item.symbol)+'">Acheter</button></div>';
    }).join('');
  }

  function renderHoldings(valuation) {
    currentValuation=valuation;
    const body=$('#holdings-body'),empty=$('#holdings-empty');
    if(!valuation.positions.length){body.innerHTML='';expandedHoldingSymbol=null;empty.hidden=false;return;}
    empty.hidden=true;
    const bySymbol=Object.fromEntries(markets.map(item=>[item.symbol,item])),rows=[];
    valuation.positions.forEach(position=>{
      const asset=bySymbol[position.symbol]||{name:position.symbol,mark:'◈'};
      const qtyUnits=BigInt(position.quantityUnits),qty=engine.unitsToString(position.quantityUnits,8,8);
      const avgPriceUnits=qtyUnits>0n?(BigInt(position.costBasisMicro)*10000000000n)/qtyUnits:0n;
      const averagePrice=fmt.formatPrice(engine.unitsToString(avgPriceUnits,8,8));
      const price=position.missingPrice?'Indisponible':fmt.formatPrice(engine.unitsToString(position.priceUnits,8,8));
      const value=position.missingPrice?'—':fmt.formatUsdc(position.marketValueMicro);
      const pnl=position.missingPrice?'—':formatSignedMicro(position.unrealizedPnlMicro);
      const cls=position.missingPrice?'':pnlClass(position.unrealizedPnlMicro);
      const expanded=expandedHoldingSymbol===position.symbol,safeSymbol=fmt.escapeHtml(position.symbol);
      rows.push('<tr><td><div class="asset-cell"><span class="asset-icon">'+fmt.escapeHtml(asset.mark)+'</span><span><strong>'+fmt.escapeHtml(asset.name)+'</strong><small>'+safeSymbol+'</small></span></div></td><td>'+fmt.formatQty(qty,8)+' '+safeSymbol+'</td><td>'+averagePrice+'</td><td>'+price+'</td><td>'+value+'</td><td class="'+cls+'">'+pnl+'</td><td class="holding-actions"><button class="text-button" type="button" data-holding-details="'+safeSymbol+'" aria-expanded="'+String(expanded)+'" aria-controls="holding-details-'+safeSymbol+'">'+(expanded?'Masquer':'Détails')+'</button><button class="text-button" type="button" data-holding-sell="'+safeSymbol+'">Vendre</button></td></tr>');
      if(expanded){
        const related=portfolio.transactions.filter(tx=>tx.symbol===position.symbol),visibleRelated=related.slice(0,50);
        const txRows=visibleRelated.map(tx=>'<tr><td>'+fmt.escapeHtml(fmt.formatDate(tx.timestamp))+'</td><td class="'+(tx.side==='buy'?'side-buy':'side-sell')+'">'+(tx.side==='buy'?'ACHAT':'VENTE')+'</td><td>'+fmt.formatQty(tx.quantity,8)+' '+safeSymbol+'</td><td>'+fmt.formatPrice(tx.price)+'</td><td>'+fmt.formatUsdc(tx.feeMicro)+'</td><td>'+(tx.side==='sell'?formatSignedMicro(tx.realizedPnlMicro):'—')+'</td></tr>').join('');
        rows.push('<tr class="holding-details-row"><td colspan="7"><div class="holding-details" id="holding-details-'+safeSymbol+'"><div class="holding-detail-summary"><span><small>PRIX MOYEN D’ACQUISITION</small><strong>'+averagePrice+'</strong></span><span><small>PRIX DE REVIENT RESTANT</small><strong>'+fmt.formatUsdc(position.costBasisMicro)+'</strong></span><span><small>OPÉRATIONS ASSOCIÉES</small><strong>'+related.length+'</strong></span></div><div class="holding-detail-history"><table><thead><tr><th>DATE</th><th>TYPE</th><th>QUANTITÉ</th><th>PRIX</th><th>FRAIS</th><th>P&L RÉALISÉ</th></tr></thead><tbody>'+(txRows||'<tr><td colspan="6">Aucune opération associée.</td></tr>')+'</tbody></table></div>'+(related.length>50?'<p class="holding-detail-note">Affichage des 50 opérations les plus récentes sur '+related.length+'. L’export CSV conserve l’historique complet.</p>':'')+'</div></td></tr>');
      }
    });
    body.innerHTML=rows.join('');
  }
  function renderHistory() {
    const body=$('#history-body'),empty=$('#transactions-empty'),symbolSelect=$('#history-filter-asset'),sideSelect=$('#history-filter-side'),countLabel=$('#history-count'),moreButton=$('#history-load-more');
    const symbols=[...new Set(portfolio.transactions.map(tx=>tx.symbol))].sort();
    const options='<option value="all">Tous les actifs</option>'+symbols.map(symbol=>'<option value="'+fmt.escapeHtml(symbol)+'">'+fmt.escapeHtml(symbol)+'</option>').join('');
    if(symbolSelect.innerHTML!==options)symbolSelect.innerHTML=options;
    if(!symbols.includes(historyFilterSymbol))historyFilterSymbol='all';
    symbolSelect.value=historyFilterSymbol;sideSelect.value=historyFilterSide;
    const filtered=portfolio.transactions.filter(tx=>(historyFilterSymbol==='all'||tx.symbol===historyFilterSymbol)&&(historyFilterSide==='all'||tx.side===historyFilterSide));
    const rows=filtered.slice(0,historyVisibleCount);
    empty.hidden=rows.length>0;
    empty.textContent=portfolio.transactions.length?'Aucune opération ne correspond aux filtres sélectionnés.':'Vos transactions apparaîtront ici après votre première opération.';
    body.innerHTML=rows.map(tx=>{
      const sideLabel=tx.side==='buy'?'ACHAT':'VENTE',sideClass=tx.side==='buy'?'side-buy':'side-sell';
      return '<tr><td>'+fmt.escapeHtml(fmt.formatDate(tx.timestamp))+'</td><td class="'+sideClass+'">'+sideLabel+'</td><td><strong>'+fmt.escapeHtml(tx.symbol)+'</strong></td><td>'+fmt.formatQty(tx.quantity,8)+'</td><td>'+fmt.formatPrice(tx.price)+'</td><td>'+fmt.formatUsdc(tx.feeMicro)+'</td></tr>';
    }).join('');
    countLabel.textContent=filtered.length?('Affichage de '+rows.length+' sur '+filtered.length+' opération'+(filtered.length>1?'s':'')):'0 opération';
    moreButton.hidden=rows.length>=filtered.length;
  }

  function allocationColor(symbol) {
    const colors={
      USDC:'#8792a2',
      BTC:'#f7931a',
      ETH:'#8b5cf6',
      SOL:'#14b8a6',
      XRP:'#38bdf8',
      BNB:'#f0b90b',
      DOGE:'#ef6a6a',
      ADA:'#6366f1',
      LINK:'#ec4899'
    };
    return colors[symbol]||'#91a8c7';
  }

  function activeAllocationSymbol() {
    return allocationHoveredSymbol||allocationPinnedSymbol;
  }

  function updateAllocationHighlight() {
    const symbol=activeAllocationSymbol();
    const item=allocationItems.find(candidate=>candidate.symbol===symbol)||null;
    document.querySelectorAll('[data-allocation-symbol]').forEach(node=>{
      const active=node.dataset.allocationSymbol===symbol;
      node.classList.toggle('is-highlighted',active);
      node.setAttribute('aria-pressed',String(node.dataset.allocationSymbol===allocationPinnedSymbol));
    });
    const centerShare=$('#allocation-donut-share');
    const centerCaption=$('#allocation-donut-caption');
    const centerDetail=$('#allocation-donut-detail');
    const status=$('#allocation-status');
    if(!item) {
      centerShare.textContent='100 %';
      centerCaption.textContent='DU PORTEFEUILLE';
      centerDetail.textContent='';
      status.textContent='Répartition calculée sur la valeur de marché actuelle, liquidités incluses. Survolez, sélectionnez ou touchez un actif pour voir son détail.';
      return;
    }
    centerShare.textContent=fmt.formatPct(item.shareBps/100);
    centerCaption.textContent=item.symbol;
    centerDetail.textContent=item.quantityText;
    status.textContent=item.name+' · '+item.quantityText+' · '+fmt.formatUsdc(item.valueMicro)+' · '+fmt.formatPct(item.shareBps/100)+' du portefeuille.';
  }

  function handleAllocationPointerOver(event) {
    const node=event.target.closest?.('[data-allocation-symbol]');
    if(!node||node.contains(event.relatedTarget))return;
    allocationHoveredSymbol=node.dataset.allocationSymbol;
    updateAllocationHighlight();
  }

  function handleAllocationPointerOut(event) {
    const node=event.target.closest?.('[data-allocation-symbol]');
    if(!node||node.contains(event.relatedTarget))return;
    allocationHoveredSymbol=null;
    updateAllocationHighlight();
  }

  function handleAllocationFocusIn(event) {
    const node=event.target.closest?.('[data-allocation-symbol]');
    if(!node)return;
    allocationHoveredSymbol=node.dataset.allocationSymbol;
    updateAllocationHighlight();
  }

  function handleAllocationFocusOut(event) {
    const node=event.target.closest?.('[data-allocation-symbol]');
    if(!node||node.contains(event.relatedTarget))return;
    allocationHoveredSymbol=null;
    updateAllocationHighlight();
  }

  function handleAllocationClick(event) {
    const node=event.target.closest?.('[data-allocation-symbol]');
    if(!node)return;
    const symbol=node.dataset.allocationSymbol;
    allocationPinnedSymbol=allocationPinnedSymbol===symbol?null:symbol;
    allocationHoveredSymbol=null;
    updateAllocationHighlight();
  }

  function renderAllocation(valuation) {
    const svg=$('#allocation-donut');
    const slices=$('#allocation-donut-slices');
    const list=$('#allocation-list');
    const total=$('#allocation-total');
    const centerShare=$('#allocation-donut-share');
    const centerCaption=$('#allocation-donut-caption');
    const centerDetail=$('#allocation-donut-detail');
    const status=$('#allocation-status');
    const allocation=engine.buildPortfolioAllocation(portfolio,valuation);
    if(!allocation.complete) {
      allocationItems=[];
      allocationPinnedSymbol=null;allocationHoveredSymbol=null;
      slices.innerHTML='';
      centerShare.textContent='—';
      centerCaption.textContent='COURS INCOMPLETS';
      centerDetail.textContent='';
      list.innerHTML='<div class="allocation-unavailable">Répartition indisponible tant que tous les cours nécessaires ne sont pas reçus.</div>';
      total.textContent='Indisponible';
      svg.setAttribute('aria-label','Répartition indisponible : valorisation partielle.');
      status.textContent='Aucune pondération approximative n’est affichée. Les positions dont le cours manque restent exclues jusqu’à la réception de données complètes.';
      return;
    }
    const names=Object.fromEntries(window.AtlasMarketData.assets.map(asset=>[asset.symbol,asset.name]));
    const items=[...allocation.items].sort((a,b)=>{
      const left=BigInt(a.valueMicro),right=BigInt(b.valueMicro);
      return left===right?0:left>right?-1:1;
    });
    allocationHoveredSymbol=null;
    allocationItems=items.map(item=>{
      const holding=portfolio.assets[item.symbol];
      const quantityText=item.symbol==='USDC'
        ?fmt.formatUsdc(item.valueMicro)+' disponibles'
        :fmt.formatQty(engine.unitsToString(holding?.quantityUnits||'0',8,8),8)+' '+item.symbol;
      return {
        ...item,
        name:item.symbol==='USDC'?'Liquidités':(names[item.symbol]||item.symbol),
        color:allocationColor(item.symbol),
        quantityText
      };
    });
    if(!allocationItems.some(item=>item.symbol===allocationPinnedSymbol))allocationPinnedSymbol=null;
    if(!allocationItems.some(item=>item.symbol===allocationHoveredSymbol))allocationHoveredSymbol=null;
    const aria=allocationItems.map(item=>item.name+' '+fmt.formatPct(item.shareBps/100)).join(', ');
    const radius=79;
    const circumference=2*Math.PI*radius;
    const separator=1.8;
    let offset=0;
    slices.innerHTML=allocationItems.map(item=>{
      const length=circumference*item.shareBps/10000;
      const visibleLength=Math.max(0.12,length-separator);
      const circle='<circle class="allocation-donut-slice" data-allocation-symbol="'+fmt.escapeHtml(item.symbol)+'" role="button" tabindex="0" aria-label="'+fmt.escapeHtml(item.name+' · '+item.quantityText+' · '+fmt.formatUsdc(item.valueMicro)+' · '+fmt.formatPct(item.shareBps/100))+'" aria-pressed="'+String(item.symbol===allocationPinnedSymbol)+'" cx="110" cy="110" r="'+radius+'" fill="none" stroke="'+item.color+'" stroke-width="27" stroke-linecap="butt" stroke-dasharray="'+visibleLength.toFixed(3)+' '+(circumference-visibleLength).toFixed(3)+'" stroke-dashoffset="'+(-offset).toFixed(3)+'"><title>'+fmt.escapeHtml(item.name+' · '+fmt.formatPct(item.shareBps/100))+'</title></circle>';
      offset+=length;
      return circle;
    }).join('');
    centerShare.textContent='100 %';
    centerCaption.textContent='DU PORTEFEUILLE';
    centerDetail.textContent='';
    list.innerHTML=allocationItems.map(item=>
      '<button class="allocation-item" type="button" data-allocation-symbol="'+fmt.escapeHtml(item.symbol)+'" aria-pressed="'+String(item.symbol===allocationPinnedSymbol)+'" title="'+fmt.escapeHtml(item.name+' · '+item.quantityText)+'">'+
        '<span class="allocation-dot" style="background:'+item.color+'" aria-hidden="true"></span>'+
        '<span class="allocation-name"><strong>'+fmt.escapeHtml(item.name)+'</strong><small>'+fmt.escapeHtml(item.symbol)+'</small><small class="allocation-quantity">'+fmt.escapeHtml(item.quantityText)+'</small></span>'+
        '<span class="allocation-values"><strong>'+fmt.formatPct(item.shareBps/100)+'</strong><small>'+fmt.formatUsdc(item.valueMicro)+'</small></span>'+
      '</button>'
    ).join('');
    total.textContent=fmt.formatUsdc(allocation.totalValueMicro);
    svg.setAttribute('aria-label','Répartition interactive du portefeuille : '+aria+'. Total : '+fmt.formatUsdc(allocation.totalValueMicro)+'.');
    updateAllocationHighlight();
  }

  function renderDashboard() {
    if (!portfolio) return;
    marketBySymbol = Object.fromEntries(markets.map(item => [item.symbol,item]));
    const valuation = engine.valuePortfolio(portfolio,marketBySymbol);
    currentSpotSnapshot=engine.buildCurrentPortfolioPoint(
      valuation,
      marketsUpdatedAt,
      {stale:marketsStale||!canTrade()}
    );
    $('#cash-balance').textContent = fmt.formatUsdc(portfolio.cashMicro);
    $('#realized-pnl').textContent = formatSignedMicro(portfolio.realizedPnlMicro);
    $('#realized-pnl').className = pnlClass(portfolio.realizedPnlMicro);
    $('#unrealized-pnl').textContent = valuation.complete ? formatSignedMicro(valuation.unrealizedPnlMicro) : 'Indisponible';
    $('#unrealized-pnl').className = valuation.complete ? pnlClass(valuation.unrealizedPnlMicro) : '';
    $('#portfolio-value').textContent = valuation.complete ? fmt.formatUsdc(valuation.totalValueMicro) : 'Cours incomplets';
    const pnl = valuation.totalPnlMicro;
    if (valuation.complete && pnl !== null) {
      const percent = percentFromMicro(pnl,portfolio.initialCapitalMicro);
      $('#portfolio-performance').textContent = formatSignedMicro(pnl)+' · '+fmt.formatPct(percent)+' depuis la création';
      $('#portfolio-performance').className = pnlClass(pnl);
    } else {
      $('#portfolio-performance').textContent = 'Valorisation partielle : un ou plusieurs cours sont indisponibles.';
      $('#portfolio-performance').className = '';
    }
    renderAllocation(valuation);
    renderHoldings(valuation);
    renderHistory();
    const updated = marketsUpdatedAt ? fmt.formatDate(marketsUpdatedAt) : 'Aucune donnée reçue';
    $('#last-updated').textContent = marketsUpdatedAt ? 'Dernière réception : '+updated+(canTrade()?'':' · données possiblement périmées') : 'Cours en attente…';
    const cloudState=window.AtlasCloudPortfolioStore.getState();
    const syncLabel=cloudState.localCopyWarning?'Synchronisé en ligne · copie locale indisponible':'Synchronisé avec votre compte Atelier';
    $('#portfolio-storage-note').textContent='◈ '+syncLabel+' · Capital initial : '+fmt.formatUsdc(portfolio.initialCapitalMicro);
    if(historyPoints.some(point=>point.kind==='daily-close'))renderPerformancePanel();
  }

  function historyRangeLatestTimestamp() {
    const latestHistory=historyPoints[historyPoints.length-1]?.timestamp||0;
    return Math.max(latestHistory,currentSpotSnapshot?.timestamp||0);
  }

  function visibleHistoryPoints() {
    if(historyRange==='all'||!historyPoints.length)return historyPoints;
    const latest=historyRangeLatestTimestamp();
    const cutoff=latest-Number(historyRange)*86400000;
    const filtered=historyPoints.filter(point=>point.timestamp>=cutoff);
    return filtered.length?filtered:[historyPoints[historyPoints.length-1]];
  }

  function visibleBenchmarkPoints(points) {
    if(!points?.length||!historyPoints.length)return [];
    if(historyRange==='all')return points;
    const latest=historyRangeLatestTimestamp();
    const cutoff=latest-Number(historyRange)*86400000;
    return points.filter(point=>point.timestamp>=cutoff&&point.timestamp<=latest);
  }

  function clearHistoryChartSelection() {
    const tooltip=$('#performance-chart-tooltip');
    const crosshair=$('#history-chart-crosshair');
    if(tooltip)tooltip.hidden=true;
    if(crosshair)crosshair.style.display='none';
    historyChartSelectedIndex=-1;
  }

  function renderHistoryChartSelection(index) {
    const state=historyChartInteraction;
    if(!state||!state.portfolioPoints.length)return;
    const selectedIndex=Math.max(0,Math.min(state.portfolioPoints.length-1,index));
    const point=state.portfolioPoints[selectedIndex];
    const x=state.xAt(point.timestamp);
    const value=Number(BigInt(point.valueMicro))/1e6;
    const y=state.yAt(value);
    const svg=$('#performance-chart');
    const wrap=$('.performance-chart-wrap');
    const tooltip=$('#performance-chart-tooltip');
    const crosshair=$('#history-chart-crosshair');
    if(!svg||!wrap||!tooltip||!crosshair)return;

    const vertical=crosshair.querySelector('#history-chart-crosshair-line');
    const atlasDot=crosshair.querySelector('[data-crosshair-series="portfolio"]');
    if(vertical){vertical.setAttribute('x1',x.toFixed(2));vertical.setAttribute('x2',x.toFixed(2));}
    if(atlasDot){atlasDot.setAttribute('cx',x.toFixed(2));atlasDot.setAttribute('cy',y.toFixed(2));atlasDot.style.display='';}

    const isSpot=point.kind==='spot-current';
    const rows=['<div class="chart-tooltip-row atlas"><span>Portefeuille Atlas'+(isSpot?' · Spot':'')+'</span><strong>'+fmt.escapeHtml(fmt.formatUsdc(point.valueMicro))+'</strong></div>'];
    for(const symbol of ['BTC','ETH']) {
      const dot=crosshair.querySelector('[data-crosshair-series="'+symbol.toLowerCase()+'"]');
      const benchmark=state.benchmarkByTime[symbol].get(point.timestamp);
      if(dot) {
        if(historyComparisons[symbol]&&benchmark!==undefined) {
          const benchmarkY=state.yAt(Number(BigInt(benchmark))/1e6);
          dot.setAttribute('cx',x.toFixed(2));dot.setAttribute('cy',benchmarkY.toFixed(2));dot.style.display='';
        } else dot.style.display='none';
      }
      if(historyComparisons[symbol]&&benchmark!==undefined) {
        const name=symbol==='BTC'?'Bitcoin':'Ethereum';
        rows.push('<div class="chart-tooltip-row '+symbol.toLowerCase()+'"><span>'+name+' · achat-conservation</span><strong>'+fmt.escapeHtml(fmt.formatUsdc(benchmark))+'</strong></div>');
      }
    }
    const initialCapital=BigInt(state.initialCapitalMicro);
    const changePct=initialCapital>0n
      ?Number(BigInt(point.valueMicro)-initialCapital)/Number(initialCapital)*100
      :null;
    const changeClass=changePct===null?'':changePct>0?'positive':changePct<0?'negative':'';
    const dateText=isSpot
      ?state.localDateFormatter.format(new Date(point.timestamp))
      :state.dateFormatter.format(new Date(point.timestamp));
    const dateLabel=isSpot
      ?(point.stale?'Dernière valorisation disponible · cours en cache':'Dernière valorisation Spot reçue')
      :dateText+' · clôture UTC';
    const dateDetail=isSpot?dateText+' · heure locale':'';
    tooltip.innerHTML='<div class="chart-tooltip-date">'+fmt.escapeHtml(dateLabel)+'</div>'+
      (dateDetail?'<div class="chart-tooltip-date chart-tooltip-subdate">'+fmt.escapeHtml(dateDetail)+'</div>':'')+rows.join('')+
      '<div class="chart-tooltip-change '+changeClass+'">Évolution depuis la création : '+(changePct===null?'—':fmt.escapeHtml(fmt.formatPct(changePct)))+'</div>';
    tooltip.hidden=false;

    const svgRect=svg.getBoundingClientRect();
    const wrapRect=wrap.getBoundingClientRect();
    const screenX=svgRect.left+x/state.width*svgRect.width;
    const screenY=svgRect.top+y/state.height*svgRect.height;
    const localX=screenX-wrapRect.left+wrap.scrollLeft;
    const localY=screenY-wrapRect.top+wrap.scrollTop;
    const minLeft=wrap.scrollLeft+8;
    const maxLeft=Math.max(minLeft,wrap.scrollLeft+wrap.clientWidth-tooltip.offsetWidth-8);
    let left=localX+14;
    if(left>maxLeft)left=localX-tooltip.offsetWidth-14;
    left=Math.max(minLeft,Math.min(left,maxLeft));
    const minTop=wrap.scrollTop+8;
    const maxTop=Math.max(minTop,wrap.scrollTop+wrap.clientHeight-tooltip.offsetHeight-8);
    let top=localY-tooltip.offsetHeight-14;
    if(top<minTop)top=localY+14;
    top=Math.max(minTop,Math.min(top,maxTop));
    tooltip.style.left=Math.round(left)+'px';
    tooltip.style.top=Math.round(top)+'px';
    historyChartSelectedIndex=selectedIndex;
  }

  function selectHistoryChartAt(clientX) {
    const state=historyChartInteraction;
    const svg=$('#performance-chart');
    if(!state||!svg)return false;
    const rect=svg.getBoundingClientRect();
    if(!rect.width)return false;
    const viewX=(clientX-rect.left)/rect.width*state.width;
    if(viewX<state.left||viewX>state.width-state.right)return false;
    const ratio=(viewX-state.left)/state.plotWidth;
    const targetTime=state.firstTimestamp+ratio*(state.lastTimestamp-state.firstTimestamp);
    let nearestIndex=0,nearestDistance=Infinity;
    state.portfolioPoints.forEach((point,index)=>{
      const distance=Math.abs(point.timestamp-targetTime);
      if(distance<nearestDistance){nearestDistance=distance;nearestIndex=index;}
    });
    renderHistoryChartSelection(nearestIndex);
    return true;
  }

  function formatSeriesReturn(points) {
    if(!points||points.length<2)return null;
    const first=Number(BigInt(points[0].valueMicro));
    const last=Number(BigInt(points[points.length-1].valueMicro));
    return first>0?(last/first-1)*100:null;
  }

  function renderBenchmarkReturn(id, points) {
    const value=$(id);
    const pct=formatSeriesReturn(points);
    value.textContent=pct===null?'—':fmt.formatPct(pct);
    value.className=pct===null?'':pct>0?'positive':pct<0?'negative':'';
    const detail=$(id+'-detail');
    if(detail)detail.textContent=points.length>1?points.length+' clôtures · achat-conservation simulé':'Historique comparable insuffisant';
  }

  function renderPerformancePanel() {
    const panel=$('#performance-panel');
    const empty=$('#history-empty');
    const statusLabel=$('#history-status-label');
    const status=$('#history-status');
    const svg=$('#performance-chart');
    const chartState=$('#history-chart-state');
    const chartWrap=$('.performance-chart-wrap');
    historyChartInteraction=null;historyChartPinned=false;historyChartPointerActive=false;clearHistoryChartSelection();

    const visible=visibleHistoryPoints();
    const visibleDaily=visible.filter(point=>point.kind==='daily-close');
    const maturity=$('#history-maturity');
    const maturityLabel=$('#history-maturity-label');
    const maturityCount=$('#history-maturity-count');
    const maturityDetail=$('#history-maturity-detail');
    const maturityTrack=$('#history-maturity-track');
    const maturityBar=$('#history-maturity-bar');
    const hasDailyClose=visibleDaily.length>0;
    const hasTwoDailyCloses=visibleDaily.length>=2;

    maturity.hidden=!hasDailyClose;
    const maturityValue=Math.min(visibleDaily.length,2);
    if(hasDailyClose) {
      maturityLabel.textContent=hasTwoDailyCloses?'Seuil minimum atteint pour la série Atlas':'Historique en construction';
      maturityCount.textContent=hasTwoDailyCloses?visibleDaily.length+' clôtures complètes':visibleDaily.length+' / 2 clôtures minimum';
      maturityTrack.setAttribute('aria-valuenow',String(maturityValue));
      maturityTrack.setAttribute('aria-valuetext',visibleDaily.length+' clôture(s) complète(s) sur la période sélectionnée');
      maturityBar.style.width=(maturityValue/2*100)+'%';
      maturityDetail.textContent=hasTwoDailyCloses
        ?'Le rendement et le drawdown Atlas sont calculés sur les clôtures disponibles. Le dernier point Spot est un instantané distinct, actualisé avec les cours reçus. Les comparaisons BTC et ETH restent facultatives.'
        :'Une deuxième clôture journalière complète est nécessaire pour calculer le rendement et le drawdown Atlas. Le dernier point Spot, lorsqu’il est disponible, reste distinct des clôtures.';
    }

    const visibleBtc=visibleBenchmarkPoints(historyBenchmarks.BTC?.points||[]);
    const visibleEth=visibleBenchmarkPoints(historyBenchmarks.ETH?.points||[]);
    panel.hidden=!hasDailyClose;
    empty.hidden=hasDailyClose;
    chartState.hidden=!hasDailyClose||hasTwoDailyCloses;
    chartWrap.hidden=!hasTwoDailyCloses;
    $('#export-track-record').disabled=!historyPoints.some(point=>point.kind==='daily-close');

    const legendAvailability={BTC:hasTwoDailyCloses&&visibleBtc.length>=2,ETH:hasTwoDailyCloses&&visibleEth.length>=2};
    document.querySelectorAll('[data-toggle-series]').forEach(button=>{
      const symbol=button.dataset.toggleSeries;
      const available=Boolean(legendAvailability[symbol]);
      button.hidden=!available;
      button.disabled=!available;
      button.setAttribute('aria-pressed',String(Boolean(historyComparisons[symbol])));
    });
    document.querySelectorAll('[data-benchmark-stat]').forEach(card=>{
      const symbol=card.dataset.benchmarkStat.toUpperCase();
      card.hidden=!historyComparisons[symbol]||!legendAvailability[symbol];
    });
    document.querySelectorAll('[data-history-range]').forEach(button=>{
      const active=button.dataset.historyRange===historyRange;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    });

    if(!hasDailyClose) {
      historyChartInteraction=null;historyChartPinned=false;clearHistoryChartSelection();
      $('#history-points').textContent='0';
      $('#history-return').textContent='—';
      $('#history-return').className='';
      $('#history-range-label').textContent='En attente de clôtures journalières';
      $('#history-drawdown').textContent='—';
      $('#history-drawdown').className='';
      $('#history-drawdown-label').textContent='Indisponible';
      $('#benchmark-btc-return').textContent='—';
      $('#benchmark-eth-return').textContent='—';
      $('#benchmark-btc-return-detail').textContent='Historique comparable insuffisant';
      $('#benchmark-eth-return-detail').textContent='Historique comparable insuffisant';
      svg.innerHTML='';
      chartState.hidden=true;
      const issue=historyError||(historyInfo?.errors?.length
        ?'La dernière récupération historique est incomplète : '+historyInfo.errors.map(item=>item.symbol+' ('+item.message+')').join(' · ')
        :null);
      if(issue) {
        empty.querySelector('strong').textContent='Historique temporairement indisponible.';
        empty.querySelector('p').textContent=issue+' Vos transactions restent enregistrées ; les données en cache sont conservées et une nouvelle tentative sera effectuée selon le délai de la source.';
        statusLabel.textContent='SOURCE INDISPONIBLE';
      } else {
        empty.querySelector('strong').textContent='Votre historique se construit.';
        empty.querySelector('p').textContent='Une valeur de départ seule ne constitue pas un historique de performance. La première courbe apparaîtra après réception de clôtures journalières complètes pour les actifs détenus.';
        statusLabel.textContent='EN ATTENTE';
      }
      return;
    }

    const selectedBenchmarks=[
      {symbol:'BTC',label:'Bitcoin',points:visibleBtc},
      {symbol:'ETH',label:'Ethereum',points:visibleEth}
    ].filter(item=>historyComparisons[item.symbol]&&item.points.length>=2);
    const commonBenchmarkDates=new Set(visibleDaily.map(point=>point.timestamp));
    selectedBenchmarks.forEach(item=>{
      const dates=new Set(item.points.map(point=>point.timestamp));
      for(const timestamp of commonBenchmarkDates)if(!dates.has(timestamp))commonBenchmarkDates.delete(timestamp);
    });
    const comparablePortfolio=visibleDaily.filter(point=>commonBenchmarkDates.has(point.timestamp));
    const hasComparableWindow=selectedBenchmarks.length>0&&comparablePortfolio.length>=2;
    const comparisonNames=selectedBenchmarks.map(item=>item.label).join(' et ');
    const returnPoints=hasComparableWindow?comparablePortfolio:visibleDaily;
    const summary=engine.summarizeDailyPerformance(returnPoints);
    const periodReturn=summary.periodReturnPct;
    $('#history-return').textContent=periodReturn===null?'—':fmt.formatPct(periodReturn);
    $('#history-return').className=periodReturn===null?'':periodReturn>0?'positive':periodReturn<0?'negative':'';

    const rangeLabel=historyRange==='all'
      ?(historyInfo?.truncated?'Période disponible · 1 000 jours maximum':'Depuis la première clôture complète')
      :'Sur les '+historyRange+' derniers jours';
    const preciseRangeLabel=historyRange==='all'&&hasComparableWindow&&!historyInfo?.truncated
      ?'Depuis la première clôture UTC commune'
      :rangeLabel;
    $('#history-range-label').textContent=preciseRangeLabel+(hasComparableWindow?' · clôtures UTC communes avec '+comparisonNames:' · clôtures UTC du portefeuille Atlas')+(periodReturn===null?' · deux clôtures complètes requises':'');
    $('#history-points').textContent=String(visibleDaily.length);

    const drawdownAvailable=summary.maxDrawdownPct!==null;
    $('#history-drawdown').textContent=drawdownAvailable?fmt.formatPct(summary.maxDrawdownPct):'—';
    $('#history-drawdown').className=drawdownAvailable&&summary.maxDrawdownPct<0?'negative':'';
    $('#history-drawdown-label').textContent=drawdownAvailable?(hasComparableWindow?'Même période UTC que '+comparisonNames:'Sur les clôtures journalières affichées'):'Deux clôtures complètes requises';
    if(historyComparisons.BTC&&visibleBtc.length>=2)renderBenchmarkReturn('#benchmark-btc-return',visibleBtc);
    if(historyComparisons.ETH&&visibleEth.length>=2)renderBenchmarkReturn('#benchmark-eth-return',visibleEth);

    const liveSpot= currentSpotSnapshot&&currentSpotSnapshot.timestamp>visibleDaily[visibleDaily.length-1].timestamp
      ?currentSpotSnapshot:null;
    const buildLiveBenchmarkPoint=symbol=>{
      if(!liveSpot)return null;
      const reference=historyBenchmarks[symbol];
      const market=marketBySymbol[symbol];
      if(!reference?.basePrice||!market?.price)return null;
      return engine.buildCurrentBenchmarkPoint(
        portfolio.initialCapitalMicro,
        reference.basePrice,
        market.price,
        liveSpot.timestamp,
        {stale:liveSpot.stale}
      );
    };
    const liveBtc=historyComparisons.BTC?buildLiveBenchmarkPoint('BTC'):null;
    const liveEth=historyComparisons.ETH?buildLiveBenchmarkPoint('ETH'):null;
    const visibleBtcChart=liveBtc?[...visibleBtc,liveBtc]:visibleBtc;
    const visibleEthChart=liveEth?[...visibleEth,liveEth]:visibleEth;
    const chartPortfolioPoints=liveSpot?[...visibleDaily,liveSpot]:visibleDaily;

    $('#history-method-note').textContent=(liveSpot
      ?'La courbe Atlas montre les clôtures UTC complètes. Le dernier point, relié en pointillés, correspond à la dernière valorisation calculée avec les cours Spot reçus'+(liveSpot.stale?' (cours en cache).':'.')+' '
      :'La courbe Atlas représente la valeur totale du portefeuille aux clôtures UTC complètes. ')+
      (selectedBenchmarks.length
        ?'Comparaison : '+selectedBenchmarks.map(item=>item.label+' · achat-conservation fictif').join(' et ')+'. Les derniers points Spot des comparaisons sont également indiqués lorsqu’ils sont disponibles.'
        :'Les comparaisons BTC et ETH restent facultatives et masquées par défaut.');

    if(!hasTwoDailyCloses) {
      svg.innerHTML='';
      chartState.querySelector('strong').textContent='La courbe apparaîtra après la prochaine clôture UTC complète.';
      chartState.querySelector('p').textContent='La série Atlas représente la valeur totale du portefeuille à chaque clôture journalière. Le dernier instantané Spot, lorsqu’il est disponible, sera affiché séparément et relié en pointillés. Aucun point intermédiaire n’est inventé.';
    } else {
      const series=[
        {symbol:'portfolio',points:visibleDaily,livePoint:liveSpot,lineClass:'chart-line',pointClass:'chart-last-point',label:'Portefeuille Atlas',liveLinkClass:'chart-live-link',livePointClass:'chart-current-point'},
        ...(historyComparisons.BTC?[{symbol:'btc',points:visibleBtc,livePoint:liveBtc,lineClass:'chart-line-btc',pointClass:'chart-last-point-btc',label:'Bitcoin · achat-conservation',liveLinkClass:'chart-live-link-btc',livePointClass:'chart-current-point-btc'}]:[]),
        ...(historyComparisons.ETH?[{symbol:'eth',points:visibleEth,livePoint:liveEth,lineClass:'chart-line-eth',pointClass:'chart-last-point-eth',label:'Ethereum · achat-conservation',liveLinkClass:'chart-live-link-eth',livePointClass:'chart-current-point-eth'}]:[])
      ].filter(item=>item.points.length>=2);
      const allPoints=series.flatMap(item=>[...item.points,...(item.livePoint?[item.livePoint]:[])]);
      const firstTimestamp=visibleDaily[0].timestamp;
      const lastTimestamp=Math.max(
        visibleDaily[visibleDaily.length-1].timestamp,
        ...series.map(item=>item.livePoint?.timestamp||0)
      );
      const width=1000,height=310,left=150,right=30,top=24,bottom=48;
      const plotWidth=width-left-right,plotHeight=height-top-bottom;
      const xAt=timestamp=>left+(lastTimestamp===firstTimestamp?plotWidth/2:(timestamp-firstTimestamp)/(lastTimestamp-firstTimestamp)*plotWidth);
      const values=allPoints.map(point=>Number(BigInt(point.valueMicro))/1e6);
      const dataMin=Math.min(...values),dataMax=Math.max(...values);
      const spread=dataMax-dataMin;
      const padding=spread>0?Math.max(spread*.15,Math.max(Math.abs(dataMax),Math.abs(dataMin),1)*.001):Math.max(Math.abs(dataMax)*.002,1);
      const paddedMin=dataMin-padding,paddedMax=dataMax+padding;
      const rawStep=(paddedMax-paddedMin)/4;
      const magnitude=Math.pow(10,Math.floor(Math.log10(rawStep)));
      const normalized=rawStep/magnitude;
      const niceFactor=normalized<=1?1:normalized<=2?2:normalized<=2.5?2.5:normalized<=5?5:10;
      const step=niceFactor*magnitude;
      const axisMin=Math.floor(paddedMin/step)*step;
      const axisMax=Math.ceil(paddedMax/step)*step;
      const yAt=value=>top+(axisMax-value)/(axisMax-axisMin)*plotHeight;
      const ticks=[];
      for(let value=axisMin;value<=axisMax+step*.000001&&ticks.length<7;value+=step)ticks.push(value);
      const grid=ticks.map(value=>{
        const y=yAt(value);
        const label=fmt.formatUsdc(String(Math.round(value*1e6)));
        return '<line x1="'+left+'" y1="'+y.toFixed(2)+'" x2="'+(width-right)+'" y2="'+y.toFixed(2)+'" class="chart-grid"/><text x="'+(left-14)+'" y="'+(y+4).toFixed(2)+'" class="chart-axis-label" text-anchor="end">'+label+'</text>';
      }).join('');
      const pathFor=points=>points.map((point,index)=>{
        const previous=points[index-1];
        const newSegment=!previous||point.timestamp-previous.timestamp>129600000;
        return (newSegment?'M':'L')+xAt(point.timestamp).toFixed(2)+' '+yAt(Number(BigInt(point.valueMicro))/1e6).toFixed(2);
      }).join(' ');

      const axisPoints=[];
      const dateIndexes=new Map();
      for(const point of visibleDaily) {
        const dateKey=new Date(point.timestamp).toISOString().slice(0,10);
        if(!dateIndexes.has(dateKey)) {
          dateIndexes.set(dateKey,axisPoints.length);
          axisPoints.push(point);
        }
      }
      if(liveSpot) {
        const dateKey=new Date(liveSpot.timestamp).toISOString().slice(0,10);
        if(dateIndexes.has(dateKey))axisPoints[dateIndexes.get(dateKey)]=liveSpot;
        else axisPoints.push(liveSpot);
      }
      const tickIndexes=[...new Set([0,Math.floor((axisPoints.length-1)/3),Math.floor((axisPoints.length-1)*2/3),axisPoints.length-1])].sort((a,b)=>a-b);
      const crossesYear=new Date(firstTimestamp).getUTCFullYear()!==new Date(lastTimestamp).getUTCFullYear();
      const dateFormatter=new Intl.DateTimeFormat('fr-FR',{day:'2-digit',month:'short',...(crossesYear?{year:'numeric'}:{}),timeZone:'UTC'});
      const dates=tickIndexes.map(index=>{
        const point=axisPoints[index];
        const label=dateFormatter.format(new Date(point.timestamp))+(point.kind==='spot-current'?' · Spot':'');
        return '<text x="'+xAt(point.timestamp).toFixed(2)+'" y="'+(height-12)+'" class="chart-axis-label" text-anchor="middle">'+fmt.escapeHtml(label)+'</text>';
      }).join('');

      let chart='<title>Valeur du portefeuille aux clôtures UTC et dernier instantané Spot</title><defs><linearGradient id="atelier-history-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2962ff" stop-opacity=".22"/><stop offset="100%" stop-color="#2962ff" stop-opacity="0"/></linearGradient></defs>'+grid;
      const firstPortfolio=visibleDaily[0],lastPortfolio=visibleDaily[visibleDaily.length-1];
      const portfolioPath=pathFor(visibleDaily);
      const portfolioHasGaps=visibleDaily.some((point,index)=>index>0&&point.timestamp-visibleDaily[index-1].timestamp>129600000);
      if(!portfolioHasGaps) {
        const area=portfolioPath+' L '+xAt(lastPortfolio.timestamp).toFixed(2)+' '+(top+plotHeight)+' L '+xAt(firstPortfolio.timestamp).toFixed(2)+' '+(top+plotHeight)+' Z';
        chart+='<path d="'+area+'" fill="url(#atelier-history-fill)"/>';
      }

      const tooltipDateFormatter=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeZone:'UTC'});
      const tooltipLocalDateFormatter=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short'});
      historyChartInteraction={
        portfolioPoints:chartPortfolioPoints,
        benchmarkByTime:{
          BTC:new Map(visibleBtcChart.map(point=>[point.timestamp,point.valueMicro])),
          ETH:new Map(visibleEthChart.map(point=>[point.timestamp,point.valueMicro]))
        },
        width,height,left,right,top,bottom,plotWidth,plotHeight,firstTimestamp,lastTimestamp,xAt,yAt,
        dateFormatter:tooltipDateFormatter,
        localDateFormatter:tooltipLocalDateFormatter,
        initialCapitalMicro:portfolio.initialCapitalMicro
      };
      historyChartPinned=false;historyChartPointerActive=false;clearHistoryChartSelection();

      for(const item of series) {
        const linePath=pathFor(item.points);
        const latest=item.points[item.points.length-1];
        chart+='<path d="'+linePath+'" class="'+item.lineClass+'"><title>'+item.label+' · clôtures UTC</title></path>';
        chart+=item.points.map(point=>{
          const x=xAt(point.timestamp).toFixed(2);
          const y=yAt(Number(BigInt(point.valueMicro))/1e6).toFixed(2);
          const detail=item.label+' · '+tooltipDateFormatter.format(new Date(point.timestamp))+' : '+fmt.formatUsdc(point.valueMicro);
          return '<circle cx="'+x+'" cy="'+y+'" r="7" class="chart-hit-area"><title>'+fmt.escapeHtml(detail)+'</title></circle>';
        }).join('');
        chart+='<circle cx="'+xAt(latest.timestamp).toFixed(2)+'" cy="'+yAt(Number(BigInt(latest.valueMicro))/1e6).toFixed(2)+'" r="4" class="'+item.pointClass+'"/>';
        if(item.livePoint) {
          const previous=item.points[item.points.length-1];
          const linkClass=item.livePoint.stale?item.liveLinkClass+' chart-live-link-stale':item.liveLinkClass;
          const liveX=xAt(item.livePoint.timestamp),liveY=yAt(Number(BigInt(item.livePoint.valueMicro))/1e6);
          chart+='<path d="M '+xAt(previous.timestamp).toFixed(2)+' '+yAt(Number(BigInt(previous.valueMicro))/1e6).toFixed(2)+' L '+liveX.toFixed(2)+' '+liveY.toFixed(2)+'" class="'+linkClass+'"><title>Liaison visuelle vers le dernier cours Spot reçu · aucune valeur intermédiaire calculée</title></path>';
          chart+='<circle cx="'+liveX.toFixed(2)+'" cy="'+liveY.toFixed(2)+'" r="7" class="'+item.livePointClass+(item.livePoint.stale?' chart-current-point-stale':'')+'"><title>Dernière valorisation Spot : '+fmt.escapeHtml(fmt.formatUsdc(item.livePoint.valueMicro))+'</title></circle>';
        }
      }

      chart+='<rect x="'+left+'" y="'+top+'" width="'+plotWidth+'" height="'+plotHeight+'" class="chart-interaction-surface"/>';
      chart+='<g id="history-chart-crosshair" class="chart-crosshair" style="display:none" aria-hidden="true"><line id="history-chart-crosshair-line" x1="0" x2="0" y1="'+top+'" y2="'+(top+plotHeight)+'" class="chart-crosshair-line"/><circle data-crosshair-series="portfolio" r="6" class="chart-crosshair-point"/>'+
        (historyComparisons.BTC&&visibleBtcChart.length>=2?'<circle data-crosshair-series="btc" r="5" class="chart-crosshair-point-btc"/>':'')+
        (historyComparisons.ETH&&visibleEthChart.length>=2?'<circle data-crosshair-series="eth" r="5" class="chart-crosshair-point-eth"/>':'')+
        '</g>';
      svg.innerHTML=chart+dates;
      svg.setAttribute('aria-label','Graphique interactif de la valeur totale du portefeuille Atlas aux clôtures UTC et au dernier instantané Spot'+(selectedBenchmarks.length?' avec comparaison '+comparisonNames:'')+', en USDC.');
    }

    const notices=[];
    if(historyInfo?.truncated)notices.push('Affichage limité aux 1 000 dernières clôtures journalières.');
    if(historyInfo?.errors?.length)notices.push('Données historiques manquantes pour '+historyInfo.errors.map(item=>item.symbol).join(', ')+'. Certains jours peuvent être absents.');
    if(!notices.length)notices.push('La courbe Atlas est reconstruite à partir des transactions et des clôtures Binance Spot UTC.');
    if(liveSpot) {
      notices.push('Dernier instantané Spot : '+fmt.formatUsdc(liveSpot.valueMicro)+' · '+fmt.formatDate(new Date(liveSpot.timestamp).toISOString())+(liveSpot.stale?' · cours en cache, valeur non garantie à cet instant.':' · cours reçus récemment.'));
      notices.push('Le trait en pointillés relie la dernière clôture complète au dernier instantané reçu ; aucun prix intermédiaire n’est inventé.');
    } else if(currentSpotSnapshot&&currentSpotSnapshot.timestamp<=visibleDaily[visibleDaily.length-1].timestamp) {
      notices.push('Le dernier cours Spot reçu ne succède pas à la dernière clôture affichée ; aucun point actuel distinct n’est ajouté.');
    } else {
      notices.push('Le dernier instantané Spot apparaîtra lorsque les cours nécessaires à la valorisation complète seront reçus.');
    }
    if(selectedBenchmarks.length)notices.push('Comparaison : achat-conservation fictif du capital initial au premier cours de clôture UTC commun disponible. Les points Spot BTC/ETH utilisent les mêmes cours récents que le portefeuille lorsqu’ils sont disponibles.');
    notices.push('Une interruption de courbe signale une clôture manquante : aucun point ni rendement n’est interpolé.');
    if(historyInfo?.updatedAt)notices.push('Dernière réception de l’historique : '+fmt.formatDate(historyInfo.updatedAt)+'.');
    if(historyInfo?.checkedAt)notices.push('Dernier contrôle historique : '+fmt.formatDate(historyInfo.checkedAt)+'.');
    status.textContent=notices.join(' ');
    statusLabel.textContent=(historyInfo?.truncated||historyInfo?.errors?.length)?'HISTORIQUE PARTIEL':'CLÔTURES UTC + SPOT';
    $('#history-source-label').textContent=historyInfo?.source||'Binance Spot · clôtures UTC + dernier instantané Spot';
  }

  async function refreshPerformanceHistory(force=false) {
    if(!portfolio)return;
    if(historyBusy) {
      historyRefreshQueued=true;
      historyRefreshQueuedForce=historyRefreshQueuedForce||force;
      return;
    }
    historyBusy=true;
    historyError=null;
    const requestedPortfolio=portfolio;
    $('#history-status-label').textContent='CHARGEMENT…';
    try {
      const loadedHistory=await window.AtlasHistoryData.getDailyHistory(requestedPortfolio,{force});
      if(portfolio!==requestedPortfolio) {
        historyRefreshQueued=true;
        historyRefreshQueuedForce=historyRefreshQueuedForce||force;
        return;
      }
      historyInfo=loadedHistory;
      historyPoints=engine.buildDailyPerformance(requestedPortfolio,historyInfo.candlesBySymbol,historyInfo.rangeStart);
      historyBenchmarks={
        BTC:engine.buildBenchmarkPerformance(historyPoints,historyInfo.candlesBySymbol,requestedPortfolio.initialCapitalMicro,'BTC'),
        ETH:engine.buildBenchmarkPerformance(historyPoints,historyInfo.candlesBySymbol,requestedPortfolio.initialCapitalMicro,'ETH')
      };
      renderPerformancePanel();
    } catch(error) {
      if(portfolio!==requestedPortfolio) {
        historyRefreshQueued=true;
        historyRefreshQueuedForce=historyRefreshQueuedForce||force;
        return;
      }
      console.warn('Atelier : historique de valorisation indisponible.',error);
      historyError=error.message;
      historyPoints=[];
      historyBenchmarks={BTC:[],ETH:[]};
      historyInfo=null;
      renderPerformancePanel();
    } finally {
      historyBusy=false;
      if(historyRefreshQueued) {
        const queuedForce=historyRefreshQueuedForce;
        historyRefreshQueued=false;
        historyRefreshQueuedForce=false;
        refreshPerformanceHistory(queuedForce);
      }
    }
  }

  function renderTradeAssetOptions(preferred) {
    const select = $('#trade-asset');
    const available = markets.length ? markets : window.AtlasMarketData.assets;
    select.innerHTML = available.map(asset => '<option value="'+fmt.escapeHtml(asset.symbol)+'">'+fmt.escapeHtml(asset.name)+' ('+fmt.escapeHtml(asset.symbol)+')</option>').join('');
    if(preferred && available.some(asset => asset.symbol===preferred)) select.value=preferred;
  }

  function openTrade(symbol) {
    if (!portfolio) return;
    if (!canTrade()) {
      setMarketState('error','Les cours ne sont pas suffisamment récents pour simuler une opération. Actualisez les données avant de réessayer.');
      return;
    }
    renderTradeAssetOptions(symbol);
    tradeSide='buy';
    tradeInputMode='quote';
    $('#trade-amount').value='';
    $('#trade-error').textContent='';
    updateTradeSide();
    renderTradePreview();
    tradeDialog.showModal();
  }

  function updateTradeSide() {
    document.querySelectorAll('[data-side]').forEach(button => {
      const active=button.dataset.side===tradeSide;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    });
    document.querySelectorAll('[data-input-mode]').forEach(button=>{
      const active=button.dataset.inputMode===tradeInputMode;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    });
    const symbol=$('#trade-asset').value;
    const quoteMode=tradeInputMode==='quote';
    $('#trade-amount-label').textContent=tradeSide==='buy'
      ?(quoteMode?'Montant à investir (hors frais)':'Quantité à acheter')
      :(quoteMode?'Montant brut à vendre (estimé)':'Quantité à vendre');
    $('#trade-amount-unit').textContent=quoteMode?'USDC':symbol;
    $('#trade-amount').placeholder=quoteMode?'0.00':'0.00000000';
    $('#trade-amount').step=quoteMode?'0.000001':'0.00000001';
    $('#trade-mode-asset').textContent='En '+symbol;
    $('#trade-balance-label').textContent=tradeSide==='buy'
      ?'Solde disponible'
      :(quoteMode?'Valeur vendable estimée':'Quantité disponible');
    $('#preview-total-label').textContent=tradeSide==='buy'?'Total débité':'Net crédité';
    $('#preview-gross-label').textContent=tradeSide==='sell'&&quoteMode?'Montant brut obtenu':'Montant brut';
    const submit=$('#trade-submit');
    submit.classList.toggle('buy-action',tradeSide==='buy');
    submit.classList.toggle('sell-action',tradeSide==='sell');
    submit.textContent=tradeSide==='buy'?'Confirmer l’achat simulé':'Confirmer la vente simulée';
    const warning='Exécution simulée au dernier prix public reçu. Le spread et le slippage réels ne sont pas modélisés dans cette première version.';
    const precision=' Les quantités sont limitées à 8 décimales et les montants USDC à 6 décimales.';
    $('#trade-warning').textContent=warning+(tradeSide==='sell'&&quoteMode?' Le montant saisi sert de cible : la quantité est arrondie à l’inférieur, le montant brut réel peut donc être légèrement inférieur.':'')+precision;
    const holding=portfolio.assets[symbol];
    if(tradeSide==='buy') {
      $('#trade-balance').textContent=fmt.formatUsdc(portfolio.cashMicro);
    } else if(quoteMode) {
      const market=marketBySymbol[symbol];
      if(holding&&market) {
        const value=engine.notionalMicro(BigInt(holding.quantityUnits),engine.parseUnits(market.price,8));
        $('#trade-balance').textContent=fmt.formatUsdcPrecise(value.toString());
      } else $('#trade-balance').textContent='Indisponible';
    } else {
      $('#trade-balance').textContent=holding?fmt.formatQty(engine.unitsToString(holding.quantityUnits,8,8),8)+' '+symbol:'0 '+symbol;
    }
  }

  function renderTradePreview() {
    currentPreview=null;
    const symbol=$('#trade-asset').value;
    const market=marketBySymbol[symbol];
    const amount=$('#trade-amount').value;
    const submit=$('#trade-submit');
    $('#trade-error').textContent='';
    if(!market||!amount) {
      $('#preview-price').textContent=market?fmt.formatPrice(market.price):'—';
      $('#preview-quantity').textContent='—';
      $('#preview-gross').textContent='—';
      $('#preview-fee').textContent='—';
      $('#preview-total').textContent='—';
      submit.disabled=true;
      return;
    }
    try {
      let preview;
      if(tradeSide==='buy') {
        preview=tradeInputMode==='quote'
          ?engine.previewBuy(portfolio,symbol,amount,market.price)
          :engine.previewBuyByQuantity(portfolio,symbol,amount,market.price);
      } else {
        preview=tradeInputMode==='quote'
          ?engine.previewSellByGross(portfolio,symbol,amount,market.price)
          :engine.previewSell(portfolio,symbol,amount,market.price);
      }
      currentPreview=preview;
      $('#preview-price').textContent=fmt.formatPrice(market.price);
      $('#preview-quantity').textContent=fmt.formatQty(engine.unitsToString(preview.quantityUnits,8,8),8)+' '+symbol;
      $('#preview-gross').textContent=fmt.formatUsdc(preview.grossMicro);
      $('#preview-fee').textContent=fmt.formatUsdc(preview.feeMicro);
      $('#preview-total').textContent=fmt.formatUsdc(preview.netMicro);
      submit.disabled=!canTrade();
    } catch(error) {
      $('#preview-price').textContent=fmt.formatPrice(market.price);
      $('#preview-quantity').textContent='—';
      $('#preview-gross').textContent='—';
      $('#preview-fee').textContent='—';
      $('#preview-total').textContent='—';
      $('#trade-error').textContent=error.message;
      submit.disabled=true;
    }
  }

  async function refreshMarkets(force=false) {
    if(marketBusy) {
      if(force) {
        marketRefreshQueued=true;
        marketRefreshQueuedForce=true;
      }
      return;
    }
    marketBusy=true;
    if(!markets.length)setMarketState('loading','Connexion à la source publique Binance Spot…');
    try {
      const result=await window.AtlasMarketData.getMarkets({force});
      markets=result.items;
      marketsUpdatedAt=result.updatedAt;
      marketsStale=result.stale===true;
      marketBySymbol=Object.fromEntries(markets.map(item=>[item.symbol,item]));
      renderMarketList();
      if(portfolio)renderDashboard();
      if(result.stale) {
        setMarketState('error','Cours en cache du '+fmt.formatDate(marketsUpdatedAt)+'. Actualisation temporairement indisponible : '+(result.error||'source de marché indisponible')+'. Les nouveaux ordres restent soumis à la fraîcheur des cours.');
      } else {
        setMarketState('success','Cours de référence reçus depuis le service centralisé Atlas · '+fmt.formatDate(marketsUpdatedAt)+'.');
      }
      if(tradeDialog.open) {updateTradeSide();renderTradePreview();}
    } catch(error) {
      console.error('Atelier market data:',error);
      const hasOld=markets.length>0;
      setMarketState(hasOld?'error':'error',hasOld?'Actualisation impossible. Derniers cours reçus : '+fmt.formatDate(marketsUpdatedAt)+'. Les nouvelles opérations sont suspendues si les données ont plus de 2 minutes.':error.message+' Aucune transaction ne peut être simulée sans cours vérifiable.');
      if(!hasOld)renderMarketList();
      if(portfolio)renderDashboard();
      if(tradeDialog.open)renderTradePreview();
    } finally {
      marketBusy=false;
      if(marketRefreshQueued) {
        const queuedForce=marketRefreshQueuedForce;
        marketRefreshQueued=false;
        marketRefreshQueuedForce=false;
        refreshMarkets(queuedForce);
      }
    }
  }

  function exportJson() {
    if(!portfolio)return;
    download('atlas-atelier-portefeuille-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(portfolio,null,2),'application/json;charset=utf-8');
  }
  function csvCell(value) {
    const text=String(value??'');
    return '"'+text.replace(/"/g,'""')+'"';
  }
  function exportCsv() {
    if(!portfolio||!portfolio.transactions.length)return;
    const rows=[['Date','Opération','Actif','Quantité','Prix de référence (USDC)','Montant brut (USDC)','Taux de commission (pb)','Frais (USDC)','Débit/crédit net (USDC)','P&L réalisé (USDC)','Source']];
    for(const tx of [...portfolio.transactions].reverse()) {
      rows.push([tx.timestamp,tx.side==='buy'?'Achat':'Vente',tx.symbol,tx.quantity,tx.price,engine.unitsToString(tx.grossMicro,6,6),tx.feeBps===undefined?'':tx.feeBps,engine.unitsToString(tx.feeMicro,6,6),engine.unitsToString(tx.netMicro,6,6),engine.unitsToString(tx.realizedPnlMicro||'0',6,6),fmt.sanitizeCsvText(tx.source||'')]);
    }
    const csv='\uFEFF'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n');
    download('atlas-atelier-transactions-'+new Date().toISOString().slice(0,10)+'.csv',csv,'text/csv;charset=utf-8');
  }

  function exportTrackRecordCsv() {
    if(!historyPoints.length)return;
    const portfolioByTime=new Map(historyPoints.map(point=>[point.timestamp,point.valueMicro]));
    const pointTypes=new Map(historyPoints.map(point=>[point.timestamp,point.kind==='start'?'Capital initial':'Clôture UTC']));
    const btcByTime=new Map((historyBenchmarks.BTC?.points||[]).map(point=>[point.timestamp,point.valueMicro]));
    const ethByTime=new Map((historyBenchmarks.ETH?.points||[]).map(point=>[point.timestamp,point.valueMicro]));
    const latestDaily=historyPoints.filter(point=>point.kind==='daily-close').at(-1);
    if(currentSpotSnapshot&&latestDaily&&currentSpotSnapshot.timestamp>latestDaily.timestamp) {
      portfolioByTime.set(currentSpotSnapshot.timestamp,currentSpotSnapshot.valueMicro);
      pointTypes.set(currentSpotSnapshot.timestamp,currentSpotSnapshot.stale?'Instantané Spot · cours en cache':'Instantané Spot');
      for(const symbol of ['BTC','ETH']) {
        const reference=historyBenchmarks[symbol];
        const market=marketBySymbol[symbol];
        if(!reference?.basePrice||!market?.price)continue;
        const point=engine.buildCurrentBenchmarkPoint(
          portfolio.initialCapitalMicro,
          reference.basePrice,
          market.price,
          currentSpotSnapshot.timestamp,
          {stale:currentSpotSnapshot.stale}
        );
        if(point)(symbol==='BTC'?btcByTime:ethByTime).set(point.timestamp,point.valueMicro);
      }
    }
    const timestamps=[...new Set([...portfolioByTime.keys(),...btcByTime.keys(),...ethByTime.keys()])].sort((a,b)=>a-b);
    const rows=[[
      'Date et heure',
      'Type de point',
      'Portefeuille Atlas (USDC)',
      'Benchmark BTC · achat-conservation (USDC)',
      'Benchmark ETH · achat-conservation (USDC)',
      'Drawdown portefeuille (%)'
    ]];
    let peak=null;
    for(const timestamp of timestamps) {
      const portfolioValue=portfolioByTime.get(timestamp);
      let drawdown='';
      if(portfolioValue!==undefined) {
        const value=BigInt(portfolioValue);
        peak=peak===null||value>peak?value:peak;
        drawdown=peak>0n?((Number(value)/Number(peak)-1)*100).toFixed(4):'';
      }
      rows.push([
        new Date(timestamp).toISOString(),
        pointTypes.get(timestamp)||'Benchmark UTC',
        portfolioValue===undefined?'':engine.unitsToString(portfolioValue,6,6),
        btcByTime.has(timestamp)?engine.unitsToString(btcByTime.get(timestamp),6,6):'',
        ethByTime.has(timestamp)?engine.unitsToString(ethByTime.get(timestamp),6,6):'',
        drawdown
      ]);
    }
    const csv='\uFEFF'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n');
    download('atlas-atelier-track-record-'+new Date().toISOString().slice(0,10)+'.csv',csv,'text/csv;charset=utf-8');
  }

  function openConfirm(title,message,callback) {
    $('#confirm-title').textContent=title;
    $('#confirm-text').textContent=message;
    confirmDialog.callback=callback;
    confirmDialog.showModal();
  }
  confirmDialog.addEventListener('close',()=>{
    if(confirmDialog.returnValue==='confirm'&&typeof confirmDialog.callback==='function')confirmDialog.callback();
    confirmDialog.callback=null;
  });

  // Initial setup / onboarding
  $('#setup-form').addEventListener('submit',async event=>{
    event.preventDefault();
    if(store.getLoadIssue()&&!store.isStorageUnavailable?.()) {
      $('#setup-error').textContent='Les anciennes données doivent d’abord être récupérées ou supprimées explicitement.';
      return;
    }
    $('#setup-error').textContent='';
    try {
      const created=engine.createPortfolio($('#initial-capital').value);
      await save(created);
      portfolio=created;
      renderMode();
      refreshPerformanceHistory();
      setMarketState(markets.length?'success':'loading',markets.length?'Portefeuille créé et sauvegardé dans votre compte. Les cours de référence sont disponibles.':'Portefeuille créé et sauvegardé dans votre compte. En attente des cours de référence.');
    } catch(error) {
      alert(error.message);
    }
  });
  document.querySelectorAll('[data-capital]').forEach(button=>button.addEventListener('click',()=>{
    $('#initial-capital').value=button.dataset.capital;
    document.querySelectorAll('[data-capital]').forEach(item=>item.classList.toggle('selected',item===button));
  }));
  $('#initial-capital').addEventListener('input',()=>{
    document.querySelectorAll('[data-capital]').forEach(item=>item.classList.toggle('selected',item.dataset.capital===$('#initial-capital').value));
  });

  // Trade ticket
  $('#trade-open').addEventListener('click',()=>openTrade());
  $('#first-trade').addEventListener('click',()=>openTrade());
  $('#market-list').addEventListener('click',event=>{
    const button=event.target.closest('[data-market-buy]');
    if(button)openTrade(button.dataset.marketBuy);
  });
  $('#holdings-body').addEventListener('click',event=>{
    const detailsButton=event.target.closest('[data-holding-details]');
    if(detailsButton){expandedHoldingSymbol=expandedHoldingSymbol===detailsButton.dataset.holdingDetails?null:detailsButton.dataset.holdingDetails;if(currentValuation)renderHoldings(currentValuation);return;}
    const button=event.target.closest('[data-holding-sell]');
    if(button){openTrade(button.dataset.holdingSell);tradeSide='sell';tradeInputMode='asset';updateTradeSide();$('#trade-amount').value='';renderTradePreview();}
  });
  document.querySelectorAll('[data-side]').forEach(button=>button.addEventListener('click',()=>{
    tradeSide=button.dataset.side;
    tradeInputMode=tradeSide==='buy'?'quote':'asset';
    $('#trade-amount').value='';
    updateTradeSide();
    renderTradePreview();
  }));
  $('#trade-asset').addEventListener('change',()=>{updateTradeSide();renderTradePreview();});
  document.querySelectorAll('[data-input-mode]').forEach(button=>button.addEventListener('click',()=>{
    tradeInputMode=button.dataset.inputMode;
    $('#trade-amount').value='';
    updateTradeSide();
    renderTradePreview();
    $('#trade-amount').focus();
  }));
  $('#trade-amount').addEventListener('input',renderTradePreview);
  $('#trade-form').addEventListener('submit',async event=>{
    event.preventDefault();
    if(!currentPreview||!canTrade())return;
    try {
      const result=engine.applyTrade(portfolio,currentPreview,{source:'Binance Spot'});
      await save(result.portfolio);
      portfolio=result.portfolio;
      tradeDialog.close();
      renderDashboard();
      refreshPerformanceHistory();
      setMarketState('success',(tradeSide==='buy'?'Achat':'Vente')+' simulé(e) enregistré(e) et synchronisé(e) avec votre compte.');
    } catch(error) {
      $('#trade-error').textContent=error.message;
    }
  });
  $('#trade-close').addEventListener('click',()=>tradeDialog.close());

  // Settings
  $('#settings-open').addEventListener('click',()=>{
    $('#fee-rate').value=(portfolio.feeBps/100).toFixed(2);
    settingsDialog.showModal();
  });
  $('#settings-close').addEventListener('click',()=>settingsDialog.close());
  $('#settings-form').addEventListener('submit',async event=>{
    event.preventDefault();
    try {
      const updated=engine.setFeeBps(portfolio,$('#fee-rate').value);
      await save(updated);
      portfolio=updated;
      settingsDialog.close();renderDashboard();
      setMarketState('success','Paramètres enregistrés. La nouvelle commission s’appliquera aux prochaines opérations.');
    } catch(error) {alert(error.message);}
  });

  // Backup, restore and reset
  $('#history-filter-asset').addEventListener('change',event=>{historyFilterSymbol=event.target.value;historyVisibleCount=50;renderHistory();});
  $('#history-filter-side').addEventListener('change',event=>{historyFilterSide=event.target.value;historyVisibleCount=50;renderHistory();});
  $('#history-load-more').addEventListener('click',()=>{historyVisibleCount+=50;renderHistory();});
  $('#export-json').addEventListener('click',exportJson);
  $('#export-csv').addEventListener('click',exportCsv);
  $('#export-track-record').addEventListener('click',exportTrackRecordCsv);
  $('#import-json').addEventListener('click',()=>$('#import-file').click());
  $('#setup-import-json').addEventListener('click',()=>$('#import-file').click());
  $('#discard-corrupt-storage').addEventListener('click',()=>openConfirm(
    'Supprimer les données illisibles ?',
    'Les données locales illisibles seront supprimées. Cette action ne peut pas les réparer. Vérifiez d’abord que vous disposez d’une sauvegarde.',
    async()=>{
      try {
        const removal=await window.AtlasCloudPortfolioStore.remove();
        portfolio=null;renderMode();
        setMarketState(
          markets.length?'success':'loading',
          removal.localCleared
            ?'Les données illisibles ont été supprimées du cloud et de la copie locale. Vous pouvez créer un nouveau portefeuille.'
            :'Les données illisibles ont été supprimées du cloud, mais la copie locale n’a pas pu être entièrement nettoyée. Vérifiez le stockage du navigateur avant de réutiliser cet appareil.'
        );
      } catch(error) { alert(error.message); }
    }
  ));
  $('#import-file').addEventListener('change',async event=>{
    const file=event.target.files?.[0];
    if(!file)return;
    try {
      if(Number.isFinite(file.size)&&file.size>5_000_000)throw new Error('Le fichier de sauvegarde est trop volumineux ou invalide.');
      const imported=store.parseBackup(await file.text());
      openConfirm('Remplacer le portefeuille actuel ?', 'La sauvegarde importée remplacera le portefeuille et son historique actuels sur votre compte Atelier.',async()=>{
        try {
          await save(imported);portfolio=imported;renderMode();refreshPerformanceHistory();
          setMarketState('success','Sauvegarde importée et synchronisée avec votre compte Atelier.');
        } catch(error) { alert(error.message); }
      });
    } catch(error) {alert(error.message);}
    finally {event.target.value='';}
  });
  $('#reset-portfolio').addEventListener('click',()=>openConfirm('Réinitialiser le portefeuille ?', 'Cette action supprimera le portefeuille, ses positions et tout son historique dans votre compte Atelier. Pensez à exporter une sauvegarde avant de continuer.',async()=>{
    try {
      const removal=await window.AtlasCloudPortfolioStore.remove();
      portfolio=null;historyInfo=null;historyPoints=[];historyBenchmarks={BTC:[],ETH:[]};historyError=null;
      renderMode();$('#initial-capital').value='10000';
      setMarketState(
        markets.length?'success':'loading',
        removal.localCleared
          ?'Portefeuille supprimé du cloud et de la copie locale. Vous pouvez en créer un nouveau.'
          :'Portefeuille supprimé du cloud. La copie locale de secours n’a pas pu être entièrement nettoyée ; vérifiez le stockage du navigateur avant de réutiliser cet appareil.'
      );
    } catch(error) { alert(error.message); }
  }));
  $('#refresh-prices').addEventListener('click',()=>refreshMarkets(true));
  $('#refresh-history').addEventListener('click',()=>refreshPerformanceHistory(true));
  document.querySelectorAll('[data-toggle-series]').forEach(button=>button.addEventListener('click',()=>{
    const symbol=button.dataset.toggleSeries;
    if(!['BTC','ETH'].includes(symbol))return;
    historyComparisons[symbol]=!historyComparisons[symbol];
    renderPerformancePanel();
  }));
  const allocationList=$('#allocation-list');
  const allocationDonut=$('#allocation-donut');
  [allocationList,allocationDonut].forEach(root=>{
    root.addEventListener('pointerover',handleAllocationPointerOver);
    root.addEventListener('pointerout',handleAllocationPointerOut);
    root.addEventListener('focusin',handleAllocationFocusIn);
    root.addEventListener('focusout',handleAllocationFocusOut);
    root.addEventListener('click',handleAllocationClick);
  });
  allocationDonut.addEventListener('keydown',event=>{
    if(event.key!=='Enter'&&event.key!==' ')return;
    const node=event.target.closest?.('[data-allocation-symbol]');
    if(!node)return;
    event.preventDefault();
    handleAllocationClick(event);
  });

  const historyChartSvg=$('#performance-chart');
  historyChartSvg.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'||event.pointerType==='pen') {
      if(!historyChartPointerActive)return;
    } else historyChartPinned=false;
    const found=selectHistoryChartAt(event.clientX);
    if(!found&&!historyChartPinned)clearHistoryChartSelection();
  });
  historyChartSvg.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch'||event.pointerType==='pen') {
      historyChartPointerActive=true;historyChartPinned=true;
      try{historyChartSvg.setPointerCapture(event.pointerId);}catch{}
      selectHistoryChartAt(event.clientX);
    }
  });
  historyChartSvg.addEventListener('pointerup',event=>{
    if(event.pointerType==='touch'||event.pointerType==='pen') {
      historyChartPointerActive=false;historyChartPinned=true;
    }
  });
  historyChartSvg.addEventListener('pointercancel',()=>{
    historyChartPointerActive=false;
  });
  historyChartSvg.addEventListener('pointerleave',()=>{
    if(!historyChartPinned)clearHistoryChartSelection();
  });
  historyChartSvg.addEventListener('keydown',event=>{
    if(event.key==='Escape') {
      historyChartPinned=false;clearHistoryChartSelection();return;
    }
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
    if(!historyChartInteraction?.portfolioPoints?.length)return;
    event.preventDefault();historyChartPinned=true;
    const lastIndex=historyChartInteraction.portfolioPoints.length-1;
    const next=historyChartSelectedIndex<0?(event.key==='ArrowRight'?0:lastIndex):historyChartSelectedIndex+(event.key==='ArrowRight'?1:-1);
    renderHistoryChartSelection(Math.max(0,Math.min(lastIndex,next)));
  });
  document.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch'&&!historyChartSvg.contains(event.target)) {
      historyChartPinned=false;clearHistoryChartSelection();
    }
  });
  document.querySelectorAll('[data-history-range]').forEach(button=>button.addEventListener('click',()=>{
    historyRange=button.dataset.historyRange;
    renderPerformancePanel();
  }));

  // First render and public market data refresh. No price is fabricated when the source is unavailable.
  renderMode();
  refreshMarkets(false);
  if(portfolio)refreshPerformanceHistory();
  window.setInterval(()=>refreshMarkets(false),window.AtlasMarketData.refreshInterval);
  window.setInterval(()=>{if(portfolio)refreshPerformanceHistory();},60*60*1000);
})();