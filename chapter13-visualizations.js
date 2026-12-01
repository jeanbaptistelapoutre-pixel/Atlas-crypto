/* Atlas Crypto — Chapitre 13 : visualisations pédagogiques
 * Toutes les séries ci-dessous sont synthétiques et déterministes.
 * Aucun flux live, appel réseau, ordre réel ou conseil de trading.
 */
(function (global) {
  "use strict";

  const BARS = [
    { time: "09:00", session: 1, open: 100.05, high: 100.20, low: 100.05, close: 100.15, volume: 25, buy: 18, sell: 7, estimatedBuy: 16 },
    { time: "09:05", session: 1, open: 100.15, high: 100.22, low: 100.10, close: 100.18, volume: 180, buy: 105, sell: 75, estimatedBuy: 98 },
    { time: "09:10", session: 1, open: 100.18, high: 100.25, low: 100.12, close: 100.22, volume: 165, buy: 115, sell: 50, estimatedBuy: 108 },
    { time: "09:15", session: 1, open: 100.22, high: 100.23, low: 100.08, close: 100.10, volume: 220, buy: 80, sell: 140, estimatedBuy: 90 },
    { time: "09:20", session: 1, open: 100.10, high: 100.15, low: 99.98, close: 100.04, volume: 190, buy: 70, sell: 120, estimatedBuy: 82 },
    { time: "09:25", session: 1, open: 100.04, high: 100.11, low: 99.90, close: 99.98, volume: 175, buy: 85, sell: 90, estimatedBuy: 95 },
    { time: "09:30", session: 2, open: 99.98, high: 100.09, low: 99.95, close: 100.06, volume: 160, buy: 100, sell: 60, estimatedBuy: 92 },
    { time: "09:35", session: 2, open: 100.06, high: 100.20, low: 100.02, close: 100.17, volume: 205, buy: 135, sell: 70, estimatedBuy: 120 },
    { time: "09:40", session: 2, open: 100.17, high: 100.27, low: 100.13, close: 100.24, volume: 230, buy: 155, sell: 75, estimatedBuy: 140 },
    { time: "09:45", session: 2, open: 100.24, high: 100.32, low: 100.19, close: 100.28, volume: 240, buy: 170, sell: 70, estimatedBuy: 160 },
    { time: "09:50", session: 2, open: 100.28, high: 100.34, low: 100.12, close: 100.30, volume: 210, buy: 55, sell: 155, estimatedBuy: 100 },
    { time: "09:55", session: 2, open: 100.30, high: 100.36, low: 100.02, close: 100.18, volume: 195, buy: 70, sell: 125, estimatedBuy: 92 }
  ];

  // Les deux premières transactions correspondent à l'exemple d'achat de 6 unités
  // du carnet : 4 unités à 100,05 puis 2 unités à 100,10.
  const TAPE_TRADES = [
    { time: "09:00:10.120", price: 100.05, quantity: 4, aggressor: "buy" },
    { time: "09:00:10.121", price: 100.10, quantity: 2, aggressor: "buy" },
    { time: "09:00:11.040", price: 100.10, quantity: 3, aggressor: "buy" },
    { time: "09:00:12.250", price: 100.15, quantity: 5, aggressor: "buy" },
    { time: "09:00:13.610", price: 100.20, quantity: 2, aggressor: "buy" },
    { time: "09:00:14.220", price: 100.15, quantity: 4, aggressor: "sell" },
    { time: "09:00:15.800", price: 100.10, quantity: 3, aggressor: "sell" },
    { time: "09:00:16.900", price: 100.15, quantity: 2, aggressor: "buy" }
  ];

  const FOOTPRINT_OHLC = { open: BARS[0].open, high: BARS[0].high, low: BARS[0].low, close: BARS[0].close };
  const PROFILE_LEVELS = [
    { price: 99.90, volume: 100 },
    { price: 99.95, volume: 160 },
    { price: 100.00, volume: 240 },
    { price: 100.05, volume: 310 },
    { price: 100.10, volume: 360 },
    { price: 100.15, volume: 400 },
    { price: 100.20, volume: 300 },
    { price: 100.25, volume: 200 },
    { price: 100.30, volume: 75 },
    { price: 100.35, volume: 50 }
  ];
  const TPO_BLOCKS = [
    { letter: "A", time: "09:00–09:15", touched: [100.05, 100.10, 100.15, 100.20, 100.25] },
    { letter: "B", time: "09:15–09:30", touched: [99.90, 99.95, 100.00, 100.05, 100.10, 100.15, 100.20] },
    { letter: "C", time: "09:30–09:45", touched: [99.95, 100.00, 100.05, 100.10, 100.15, 100.20, 100.25] },
    { letter: "D", time: "09:45–10:00", touched: [100.05, 100.10, 100.15, 100.20, 100.25, 100.30, 100.35] }
  ];

  // Deux périmètres volontairement distincts : indices normalisés, sans unité commune.
  // Ils illustrent une divergence possible entre Spot et agrégat de dérivés, pas des volumes réels.
  const CVD_SCOPE_EXAMPLE = {
    labels: ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8"],
    spot: [0, 7, 16, 13, 24, 31, 43, 52],
    derivatives: [0, -4, -11, -7, -18, -27, -22, -39]
  };

  // Les clés décrivent la direction du CVD Futures puis celle de la variation d'OI.
  // Les huit observations de chaque scénario partagent le même périmètre et la même unité fictive : le contrat.
  const OI_SCENARIOS = {
    "up-up": {
      title: "CVD Futures en hausse · Open Interest en hausse",
      price: [100.00, 100.18, 100.32, 100.54, 100.73, 100.91, 101.08, 101.25],
      oiInitial: 985,
      oi: [1000, 1020, 1055, 1080, 1115, 1140, 1170, 1205],
      cvdDelta: [12, -3, 18, 9, -2, 15, 11, 14],
      funding: [0.004, 0.006, 0.008, 0.010, 0.011, 0.012, 0.014, 0.015],
      interpretation: "Le CVD Futures progresse tandis que l'OI augmente : le flux net est initié par les acheteurs et le stock de contrats ouverts s'élargit. Cette combinaison est compatible avec des ouvertures de longs agressives, face à des contreparties vendeuses. Elle ne permet pas d'identifier les participants ni de prouver que chaque achat agressif ouvre un long."
    },
    "up-down": {
      title: "CVD Futures en hausse · Open Interest en baisse",
      price: [100.00, 100.16, 100.30, 100.49, 100.66, 100.86, 101.02, 101.18],
      oiInitial: 1225,
      oi: [1200, 1175, 1150, 1128, 1100, 1075, 1040, 1015],
      cvdDelta: [14, 9, -3, 13, 6, -2, 8, 12],
      funding: [0.012, 0.010, 0.008, 0.006, 0.004, 0.003, 0.002, 0.001],
      interpretation: "Le CVD Futures monte alors que l'OI se contracte. Des acheteurs agressifs interviennent pendant que le nombre de contrats ouverts diminue : le scénario est compatible avec des rachats de shorts ou des clôtures vendeuses. Cette lecture ne permet pas d'affirmer que ces achats correspondent tous à des clôtures de shorts : des ouvertures et clôtures opposées peuvent coexister."
    },
    "down-up": {
      title: "CVD Futures en baisse · Open Interest en hausse",
      price: [101.20, 101.02, 100.86, 100.65, 100.43, 100.24, 100.06, 99.88],
      oiInitial: 880,
      oi: [900, 930, 965, 990, 1030, 1065, 1100, 1140],
      cvdDelta: [-11, -5, 4, -16, -9, 3, -13, -17],
      funding: [-0.003, -0.004, -0.005, -0.006, -0.007, -0.008, -0.010, -0.011],
      interpretation: "Le CVD Futures recule tandis que l'OI augmente : le flux net est initié par les vendeurs et le stock de contrats ouverts s'élargit. Cette combinaison est compatible avec des ouvertures de shorts agressives, face à des contreparties acheteuses. Elle ne révèle pas à elle seule les intentions de chaque participant."
    },
    "down-down": {
      title: "CVD Futures en baisse · Open Interest en baisse",
      price: [101.20, 101.02, 100.84, 100.62, 100.45, 100.20, 100.05, 99.90],
      oiInitial: 1280,
      oi: [1250, 1220, 1195, 1160, 1130, 1095, 1060, 1025],
      cvdDelta: [-14, -8, 2, -11, -6, 3, -9, -12],
      funding: [-0.010, -0.009, -0.008, -0.006, -0.005, -0.004, -0.003, -0.002],
      interpretation: "Le CVD Futures recule et l'OI diminue : les vendeurs sont les initiateurs nets du flux pendant que le stock de contrats ouverts se contracte. Cette combinaison est compatible avec des clôtures de longs sous pression. Elle ne permet pas de confirmer des liquidations ni d'identifier quels comptes ferment leurs positions."
    }
  };

  const LIQUIDATION_LEVELS = Array.from({ length: 17 }, (_, index) => Number((100.55 - index * 0.05).toFixed(2)));
  const LIQUIDATION_CLUSTERS = {
    upperCenter: [100.45, 100.45, 100.40, 100.40, 100.35, 100.35, 100.40, 100.45, 100.45, 100.40, 100.35, 100.35],
    lowerCenter: [99.85, 99.85, 99.90, 99.90, 99.95, 100.00, 99.95, 99.90, 99.85, 99.85, 99.90, 99.95],
    midCenter: [100.15, 100.15, 100.15, 100.20, 100.20, 100.20, 100.15, 100.15, 100.10, 100.10, 100.15, 100.15],
    upperStrength: [34, 38, 42, 48, 55, 62, 68, 72, 76, 70, 64, 59],
    lowerStrength: [58, 55, 50, 46, 42, 38, 43, 49, 56, 61, 58, 54],
    midStrength: [17, 18, 21, 20, 23, 24, 20, 18, 16, 18, 20, 22]
  };

  const sum = values => values.reduce((total, value) => total + value, 0);
  const formatPrice = value => Number(value).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const formatNumber = value => Number(value).toLocaleString("fr-FR", { maximumFractionDigits: 0 });
  const formatSigned = value => (value > 0 ? "+" : "") + formatNumber(value);

  function fillTableRows(tbody, rows) {
    if (!tbody) return;
    tbody.replaceChildren();
    rows.forEach(values => {
      const tr = document.createElement("tr");
      values.forEach(value => {
        const td = document.createElement("td");
        td.textContent = String(value);
        tr.append(td);
      });
      tbody.append(tr);
    });
  }

  function computeOISynchronization(key) {
    const scenario = OI_SCENARIOS[key] || OI_SCENARIOS["up-up"];
    let previousOI = scenario.oiInitial;
    let cumulativeCVD = 0;
    return scenario.price.map((price, index) => {
      const oi = scenario.oi[index];
      const oiPrevious = previousOI;
      const deltaOI = oi - oiPrevious;
      const deltaOIPercent = oiPrevious ? deltaOI / oiPrevious * 100 : 0;
      const cvdDelta = scenario.cvdDelta[index];
      cumulativeCVD += cvdDelta;
      previousOI = oi;
      return { index, time: "T" + (index + 1), price, oiPrevious, oi, deltaOI, deltaOIPercent, cvdDelta, cvd: cumulativeCVD, funding: scenario.funding[index] };
    });
  }

  function computeLiquidationHeatmap() {
    const data = LIQUIDATION_LEVELS.map(price => LIQUIDATION_CLUSTERS.upperCenter.map((upper, index) => {
      const gaussian = (distance, width) => Math.exp(-0.5 * (distance / width) ** 2);
      const upperBand = LIQUIDATION_CLUSTERS.upperStrength[index] * gaussian(price - upper, 0.040);
      const lowerBand = LIQUIDATION_CLUSTERS.lowerStrength[index] * gaussian(price - LIQUIDATION_CLUSTERS.lowerCenter[index], 0.045);
      const middleBand = LIQUIDATION_CLUSTERS.midStrength[index] * gaussian(price - LIQUIDATION_CLUSTERS.midCenter[index], 0.035);
      return upperBand + lowerBand + middleBand;
    }));
    const max = Math.max(...data.flat());
    return { levels: LIQUIDATION_LEVELS.slice(), times: BARS.map(bar => bar.time), values: data.map(row => row.map(value => Math.round(value / max * 100))), maxIntensity: 100 };
  }

  function liquidationColor(value) {
    const stops = [
      { at: 0, rgb: [18, 18, 43] }, { at: 0.18, rgb: [45, 49, 148] },
      { at: 0.38, rgb: [30, 104, 190] }, { at: 0.58, rgb: [16, 166, 181] },
      { at: 0.76, rgb: [45, 196, 132] }, { at: 0.90, rgb: [218, 210, 63] },
      { at: 1, rgb: [255, 239, 156] }
    ];
    const t = Math.max(0, Math.min(1, Number(value) / 100));
    let lower = stops[0], upper = stops[stops.length - 1];
    for (let index = 1; index < stops.length; index += 1) {
      if (t <= stops[index].at) { lower = stops[index - 1]; upper = stops[index]; break; }
    }
    const ratio = (t - lower.at) / (upper.at - lower.at || 1);
    const rgb = lower.rgb.map((channel, index) => Math.round(channel + (upper.rgb[index] - channel) * ratio));
    return "#" + rgb.map(channel => channel.toString(16).padStart(2, "0")).join("");
  }

  function computeVWAP(bars, anchor) {
    if (!Array.isArray(bars) || !bars.length) return [];
    if (anchor !== "daily" && anchor !== "weekly") throw new Error("Anchor must be daily or weekly.");
    let weighted = 0;
    let totalVolume = 0;
    let activeSession = null;
    return bars.map((bar, index) => {
      if (anchor === "daily" && bar.session !== activeSession) {
        weighted = 0;
        totalVolume = 0;
        activeSession = bar.session;
      }
      const typicalPrice = (bar.high + bar.low + bar.close) / 3;
      weighted += typicalPrice * bar.volume;
      totalVolume += bar.volume;
      return { index, value: weighted / totalVolume, volume: totalVolume, session: bar.session };
    });
  }

  function computeCVD(bars, anchor, method) {
    if (!Array.isArray(bars) || !bars.length) return [];
    if (anchor !== "daily" && anchor !== "weekly") throw new Error("Anchor must be daily or weekly.");
    if (method !== "provided" && method !== "estimated") throw new Error("Unknown classification method.");
    let cumulative = 0;
    let activeSession = null;
    return bars.map((bar, index) => {
      if (anchor === "daily" && bar.session !== activeSession) {
        cumulative = 0;
        activeSession = bar.session;
      }
      const buy = method === "provided" ? bar.buy : bar.estimatedBuy;
      const sell = bar.volume - buy;
      const delta = buy - sell;
      cumulative += delta;
      return { index, buy, sell, delta, cvd: cumulative, session: bar.session };
    });
  }

  function computeValueArea(levels, percentage) {
    if (!Array.isArray(levels) || !levels.length) throw new Error("At least one price level is required.");
    const pct = Number(percentage);
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) throw new Error("Value-area percentage must be in (0, 100].");
    const rows = levels.map((row, index) => {
      if (!Number.isFinite(row.price) || !Number.isFinite(row.volume) || row.volume < 0) throw new Error("Invalid profile row.");
      return { ...row, index };
    }).sort((a, b) => a.price - b.price);
    const total = sum(rows.map(row => row.volume));
    if (total <= 0) throw new Error("Profile volume must be positive.");
    const pocIndex = rows.reduce((best, row, index) => row.volume > rows[best].volume ? index : best, 0);
    const included = new Set([pocIndex]);
    let includedVolume = rows[pocIndex].volume;
    let low = pocIndex;
    let high = pocIndex;
    const target = total * pct / 100;
    while (includedVolume < target && (low > 0 || high < rows.length - 1)) {
      const below = low > 0 ? rows[low - 1] : null;
      const above = high < rows.length - 1 ? rows[high + 1] : null;
      let chosen;
      if (!below) chosen = above;
      else if (!above) chosen = below;
      else if (above.volume !== below.volume) chosen = above.volume > below.volume ? above : below;
      else {
        const distanceAbove = Math.abs(above.price - rows[pocIndex].price);
        const distanceBelow = Math.abs(rows[pocIndex].price - below.price);
        chosen = distanceAbove <= distanceBelow ? above : below;
      }
      if (!chosen) break;
      included.add(chosen.index);
      includedVolume += chosen.volume;
      low = Math.min(low, chosen.index);
      high = Math.max(high, chosen.index);
    }
    return {
      total,
      target,
      includedVolume,
      coverage: includedVolume / total * 100,
      poc: rows[pocIndex].price,
      vah: rows[high].price,
      val: rows[low].price,
      includedPrices: rows.filter(row => included.has(row.index)).map(row => row.price),
      rows
    };
  }

  function computeTPO(blocks, levels) {
    if (!Array.isArray(blocks) || !Array.isArray(levels)) throw new Error("TPO inputs must be arrays.");
    return levels.slice().sort((a, b) => b - a).map(price => ({
      price,
      letters: blocks.filter(block => block.touched.includes(price)).map(block => block.letter)
    }));
  }

  function computeFootprint(trades) {
    const map = new Map();
    trades.forEach(trade => {
      if (!map.has(trade.price)) map.set(trade.price, { price: trade.price, bid: 0, ask: 0 });
      const row = map.get(trade.price);
      if (trade.aggressor === "buy") row.ask += trade.quantity;
      else if (trade.aggressor === "sell") row.bid += trade.quantity;
      else throw new Error("Unknown aggressor side.");
    });
    return [...map.values()].sort((a, b) => b.price - a.price).map(row => ({
      ...row,
      total: row.bid + row.ask,
      delta: row.ask - row.bid
    }));
  }

  const API = Object.freeze({
    bars: BARS,
    trades: TAPE_TRADES,
    footprintOHLC: FOOTPRINT_OHLC,
    profileLevels: PROFILE_LEVELS,
    tpoBlocks: TPO_BLOCKS,
    cvdScopeExample: CVD_SCOPE_EXAMPLE,
    oiScenarios: OI_SCENARIOS,
    computeOISynchronization,
    computeLiquidationHeatmap,
    liquidationColor,
    computeVWAP,
    computeCVD,
    computeValueArea,
    computeTPO,
    computeFootprint,
    enhanceChapterHtml,
    renderDepthSVG,
    renderFootprintSVG,
    renderCvdSVG,
    renderCVDScopeSVG,
    renderOISVG,
    renderLiquidationHeatmapSVG,
    renderVWAPSVG,
    renderProfileTPO
  });

  const COLORS = {
    bg: "#0b111a", panel: "#111b27", grid: "#2b3a4b", text: "#e5edf5", muted: "#9aabbd",
    green: "#20c997", red: "#ff5b73", gold: "#f5c451", blue: "#39c6f4", purple: "#9b8cff", white: "#f7fbff"
  };

  function svgShell(id, title, description, viewBox, body) {
    return `<svg class="m13x-svg" viewBox="${viewBox}" role="img" aria-labelledby="${id}-title ${id}-desc" xmlns="http://www.w3.org/2000/svg"><title id="${id}-title">${title}</title><desc id="${id}-desc">${description}</desc>${body}</svg>`;
  }

  function chartGrid(width, ys, left, right) {
    return ys.map(y => `<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="${COLORS.grid}" stroke-dasharray="3 5"/>`).join("");
  }

  function renderDepthSVG() {
    const asks = [{ price: 100.15, qty: 10 }, { price: 100.10, qty: 6 }, { price: 100.05, qty: 4 }];
    const bids = [{ price: 100.00, qty: 5 }, { price: 99.95, qty: 8 }, { price: 99.90, qty: 12 }];
    let askCum = 0;
    let bidCum = 0;
    const rows = [
      ...asks.slice().reverse().map(row => ({ ...row, side: "ask", cumulative: (askCum += row.qty) })),
      ...bids.map(row => ({ ...row, side: "bid", cumulative: (bidCum += row.qty) }))
    ];
    const max = 25;
    const body = [
      `<text x="190" y="25" fill="${COLORS.red}" text-anchor="middle" font-size="12" font-weight="700">ASK · VENTES</text>`,
      `<text x="570" y="25" fill="${COLORS.green}" text-anchor="middle" font-size="12" font-weight="700">BID · ACHATS</text>`,
      `<text x="380" y="25" fill="${COLORS.text}" text-anchor="middle" font-size="11">PRIX</text>`,
      ...rows.map((row, index) => {
        const y = 52 + index * 36;
        const barWidth = row.cumulative / max * 140;
        const x = row.side === "ask" ? 330 - barWidth : 430;
        const color = row.side === "ask" ? COLORS.red : COLORS.green;
        const bar = `<rect x="${x}" y="${y - 12}" width="${barWidth}" height="20" rx="4" fill="${color}" opacity=".8"/>`;
        const valueX = row.side === "ask" ? x - 8 : x + barWidth + 8;
        const anchor = row.side === "ask" ? "end" : "start";
        return `<g><title>${row.side === "ask" ? "Vente" : "Achat"} · ${formatPrice(row.price)} USDT · ${formatNumber(row.qty)} unités à ce niveau · ${formatNumber(row.cumulative)} unités cumulées depuis le meilleur prix.</title><line x1="40" y1="${y + 17}" x2="720" y2="${y + 17}" stroke="${COLORS.grid}" opacity=".45"/><text x="380" y="${y + 4}" text-anchor="middle" fill="${COLORS.white}" font-size="12" font-weight="700">${formatPrice(row.price)}</text>${bar}<text x="${valueX}" y="${y + 3}" text-anchor="${anchor}" fill="${COLORS.text}" font-size="11">${formatNumber(row.cumulative)} cumulées</text></g>`;
      }),
      `<text x="380" y="282" fill="${COLORS.muted}" text-anchor="middle" font-size="10">Quantité cumulée à partir du meilleur prix · unités fictives</text>`
    ].join("");
    return svgShell("m13x-depth", "Profondeur cumulée du carnet d'ordres", "Les barres montrent les quantités cumulées visibles du côté vendeur et du côté acheteur, par niveau de prix. Plus la barre s'allonge, plus le volume affiché cumulé est important.", "0 0 760 300", body);
  }

  function renderTape() {
    const panel = document.querySelector("#m13x-tape-visual");
    if (!panel) return;
    const range = panel.querySelector("#m13x-tape-range");
    const count = Number(range.value);
    const visible = TAPE_TRADES.slice(0, count);
    const rows = panel.querySelector("#m13x-tape-rows");
    rows.replaceChildren();
    visible.forEach((trade, index) => {
      const row = document.createElement("div");
      row.className = `m13x-tape-row ${trade.aggressor === "buy" ? "is-buy" : "is-sell"}`;
      row.setAttribute("role", "listitem");
      const time = document.createElement("time"); time.textContent = trade.time;
      const price = document.createElement("strong"); price.textContent = formatPrice(trade.price) + " USDT";
      const quantity = document.createElement("span"); quantity.textContent = formatNumber(trade.quantity) + " unité" + (trade.quantity > 1 ? "s" : "");
      const aggressor = document.createElement("b"); aggressor.textContent = trade.aggressor === "buy" ? "Achat agressif" : "Vente agressive";
      row.append(time, price, quantity, aggressor);
      rows.append(row);
    });
    const buy = sum(visible.filter(trade => trade.aggressor === "buy").map(trade => trade.quantity));
    const sell = sum(visible.filter(trade => trade.aggressor === "sell").map(trade => trade.quantity));
    panel.querySelector("#m13x-tape-count").textContent = `${count} / ${TAPE_TRADES.length} transactions affichées`;
    panel.querySelector("#m13x-tape-buy").textContent = formatNumber(buy);
    panel.querySelector("#m13x-tape-sell").textContent = formatNumber(sell);
    panel.querySelector("#m13x-tape-delta").textContent = formatSigned(buy - sell);
    panel.querySelector("#m13x-tape-caption").textContent = count === TAPE_TRADES.length
      ? "Toutes les transactions de cette séquence fictive sont visibles."
      : `Tu affiches les ${count} première${count > 1 ? "s" : ""} transaction${count > 1 ? "s" : ""}. Les quantités restantes n'apparaissent pas encore dans la liste.`;
  }

  function renderFootprintSVG() {
    const rows = computeFootprint(TAPE_TRADES);
    const poc = rows.reduce((best, row) => row.total > best.total ? row : best, rows[0]);
    const yFor = price => 78 + (FOOTPRINT_OHLC.high - price) / 0.05 * 48;
    const openY = yFor(FOOTPRINT_OHLC.open);
    const closeY = yFor(FOOTPRINT_OHLC.close);
    const highY = yFor(FOOTPRINT_OHLC.high);
    const lowY = yFor(FOOTPRINT_OHLC.low);
    const bodyTop = Math.min(openY, closeY);
    const bodyHeight = Math.max(8, Math.abs(openY - closeY));
    const candleColor = FOOTPRINT_OHLC.close >= FOOTPRINT_OHLC.open ? COLORS.green : COLORS.red;
    const maxQty = Math.max(...rows.map(row => row.total));
    const body = [
      `<text x="28" y="28" fill="${COLORS.muted}" font-size="10">PRIX (USDT)</text>`,
      `<text x="220" y="28" fill="${COLORS.gold}" text-anchor="middle" font-size="11" font-weight="700">BOUGIE</text>`,
      `<text x="365" y="28" fill="${COLORS.red}" text-anchor="middle" font-size="11" font-weight="700">BID · VENTE AGRESSIVE</text>`,
      `<text x="555" y="28" fill="${COLORS.green}" text-anchor="middle" font-size="11" font-weight="700">ASK · ACHAT AGRESSIF</text>`,
      `<text x="760" y="28" fill="${COLORS.text}" text-anchor="middle" font-size="11" font-weight="700">DELTA</text>`,
      ...rows.map(row => {
        const y = yFor(row.price);
        const bidW = row.bid / maxQty * 90;
        const askW = row.ask / maxQty * 90;
        const isPoc = row.price === poc.price;
        return `<g><title>Prix ${formatPrice(row.price)} USDT · Bid ${formatNumber(row.bid)} unités vendues agressivement · Ask ${formatNumber(row.ask)} unités achetées agressivement · Delta ${formatSigned(row.delta)} · Volume total ${formatNumber(row.total)} unités${isPoc ? " · POC de la bougie" : ""}.</title><rect x="280" y="${y - 16}" width="525" height="32" rx="4" fill="${isPoc ? "#9c7b43" : "#1c2a39"}" opacity="${isPoc ? ".24" : ".55"}"/><line x1="280" y1="${y + 17}" x2="805" y2="${y + 17}" stroke="${COLORS.grid}" opacity=".45"/><text x="28" y="${y + 4}" fill="${COLORS.text}" font-size="12">${formatPrice(row.price)}</text><rect x="310" y="${y - 9}" width="${bidW}" height="18" rx="3" fill="${COLORS.red}" opacity=".9"/><text x="420" y="${y + 4}" fill="${COLORS.text}" text-anchor="middle" font-size="12">${formatNumber(row.bid)}</text><rect x="495" y="${y - 9}" width="${askW}" height="18" rx="3" fill="${COLORS.green}" opacity=".9"/><text x="605" y="${y + 4}" fill="${COLORS.text}" text-anchor="middle" font-size="12">${formatNumber(row.ask)}</text><text x="760" y="${y + 4}" fill="${row.delta >= 0 ? COLORS.green : COLORS.red}" text-anchor="middle" font-size="12" font-weight="700">${formatSigned(row.delta)}</text>${isPoc ? `<text x="28" y="${y - 17}" fill="${COLORS.gold}" font-size="9" font-weight="700">POC · volume max.</text>` : ""}</g>`;
      }),
      `<line x1="220" y1="${highY}" x2="220" y2="${lowY}" stroke="${COLORS.white}" stroke-width="3"/><rect x="206" y="${bodyTop}" width="28" height="${bodyHeight}" rx="2" fill="${candleColor}" stroke="${COLORS.white}" stroke-width="1"/><text x="220" y="${Math.max(45, highY - 12)}" fill="${COLORS.muted}" text-anchor="middle" font-size="9">H ${formatPrice(FOOTPRINT_OHLC.high)}</text><text x="220" y="${Math.min(285, lowY + 18)}" fill="${COLORS.muted}" text-anchor="middle" font-size="9">L ${formatPrice(FOOTPRINT_OHLC.low)}</text>`,
      `<text x="28" y="307" fill="${COLORS.muted}" font-size="10">O ${formatPrice(FOOTPRINT_OHLC.open)} · H ${formatPrice(FOOTPRINT_OHLC.high)} · L ${formatPrice(FOOTPRINT_OHLC.low)} · C ${formatPrice(FOOTPRINT_OHLC.close)}</text>`,
      `<text x="805" y="307" fill="${COLORS.gold}" text-anchor="end" font-size="10">Delta total : +11 unités</text>`
    ].join("");
    return svgShell("m13x-footprint", "Footprint représenté à côté d'une bougie", "Une bougie fictive est alignée sur quatre niveaux de prix. À chaque niveau, la colonne Bid montre le volume exécuté par ventes agressives, la colonne Ask le volume exécuté par achats agressifs, et Delta correspond à Ask moins Bid. Le niveau de plus grand volume est marqué POC. Les valeurs d'ouverture, de plus haut, de plus bas et de clôture sont rappelées sous le graphique.", "0 0 830 325", body);
  }

  function renderCvdSVG(method, anchor) {
    const computed = computeCVD(BARS, anchor, method);
    const width = 900;
    const left = 64;
    const right = 858;
    const plotWidth = right - left;
    const xs = BARS.map((_, index) => left + index * plotWidth / (BARS.length - 1));
    const pMin = 99.86, pMax = 100.40;
    const py = value => 48 + (pMax - value) / (pMax - pMin) * 145;
    const maxDelta = Math.max(80, ...computed.map(row => Math.abs(row.delta)));
    const deltaY = value => 286 - value / maxDelta * 54;
    const maxCvd = Math.max(100, ...computed.map(row => Math.abs(row.cvd)));
    const cvdY = value => 414 - (value / maxCvd) * 55;
    const candles = BARS.map((bar, index) => {
      const x = xs[index], bodyTop = Math.min(py(bar.open), py(bar.close)), bodyHeight = Math.max(3, Math.abs(py(bar.open) - py(bar.close)));
      const color = bar.close >= bar.open ? COLORS.green : COLORS.red;
      return `<g><title>${bar.time} · Ouverture ${formatPrice(bar.open)} · Plus haut ${formatPrice(bar.high)} · Plus bas ${formatPrice(bar.low)} · Clôture ${formatPrice(bar.close)} · Volume ${formatNumber(bar.volume)} unités.</title><line x1="${x}" y1="${py(bar.high)}" x2="${x}" y2="${py(bar.low)}" stroke="${color}" stroke-width="2"/><rect x="${x - 11}" y="${bodyTop}" width="22" height="${bodyHeight}" rx="2" fill="${color}"/><text x="${x}" y="214" fill="${COLORS.muted}" text-anchor="middle" font-size="10">${bar.time}</text></g>`;
    }).join("");
    const deltaBars = computed.map((row, index) => {
      const x = xs[index];
      const y = row.delta >= 0 ? deltaY(row.delta) : 286;
      const height = Math.abs(row.delta) / maxDelta * 54;
      return `<g><title>${BARS[index].time} · Volume classé acheteur ${formatNumber(row.buy)} · Volume classé vendeur ${formatNumber(row.sell)} · Delta ${formatSigned(row.delta)} unités.</title><rect x="${x - 12}" y="${y}" width="24" height="${Math.max(2, height)}" rx="2" fill="${row.delta >= 0 ? COLORS.green : COLORS.red}"/><text x="${x}" y="${row.delta >= 0 ? y - 5 : y + height + 12}" fill="${COLORS.text}" text-anchor="middle" font-size="9">${formatSigned(row.delta)}</text></g>`;
    }).join("");
    const cvdPath = computed.map((row, index) => {
      const reset = index > 0 && anchor === "daily" && row.session !== computed[index - 1].session;
      return `${index && !reset ? "L" : "M"}${xs[index].toFixed(1)},${cvdY(row.cvd).toFixed(1)}`;
    }).join(" ");
    const dailySplit = anchor === "daily" ? `<line x1="${(xs[5] + xs[6]) / 2}" y1="36" x2="${(xs[5] + xs[6]) / 2}" y2="472" stroke="${COLORS.gold}" stroke-dasharray="4 5"/><text x="${(xs[5] + xs[6]) / 2 + 6}" y="463" fill="${COLORS.gold}" font-size="9">Remise à zéro</text>` : "";
    const priceTicks = [100.30, 100.10, 99.90];
    const labels = `<text x="16" y="40" fill="${COLORS.muted}" font-size="10">PRIX</text><text x="16" y="254" fill="${COLORS.muted}" font-size="10">DELTA</text><text x="16" y="365" fill="${COLORS.muted}" font-size="10">CVD</text>${priceTicks.map(value=>`<text x="55" y="${py(value)+3}" fill="${COLORS.muted}" font-size="9">${formatPrice(value)}</text>`).join("")}<text x="55" y="286" fill="${COLORS.muted}" font-size="9">0</text><text x="55" y="414" fill="${COLORS.muted}" font-size="9">0</text>`;
    const divergenceX=xs[11];
    const divergenceLabel=`<path d="M${xs[9]} ${py(BARS[9].high)-5} L${divergenceX} ${py(BARS[11].high)-5}" stroke="${COLORS.gold}" stroke-width="1.5" stroke-dasharray="3 4" fill="none"/><text x="850" y="${Math.max(33,py(BARS[11].high)-10)}" fill="${COLORS.gold}" font-size="9" text-anchor="end">Nouveau sommet du prix</text><text x="850" y="${cvdY(computed[11].cvd)+17}" fill="${COLORS.gold}" font-size="9" text-anchor="end">CVD en retrait</text>`;
    const body = `${chartGrid(width, [...priceTicks.map(py), 286, 414], left, right)}${labels}<text x="64" y="18" fill="${COLORS.text}" font-size="11" font-weight="700">PRIX · 12 BOUGIES FICTIVES</text>${candles}${divergenceLabel}<line x1="64" y1="286" x2="858" y2="286" stroke="${COLORS.muted}" opacity=".8"/><text x="64" y="243" fill="${COLORS.text}" font-size="11" font-weight="700">DELTA PAR BOUGIE · VOLUME ACHETEUR CLASSÉ − VOLUME VENDEUR CLASSÉ</text>${deltaBars}<line x1="64" y1="414" x2="858" y2="414" stroke="${COLORS.muted}" opacity=".8"/><text x="64" y="348" fill="${COLORS.text}" font-size="11" font-weight="700">CVD · CUMUL DES DELTAS DEPUIS L'ANCRAGE</text><path d="${cvdPath}" fill="none" stroke="${COLORS.blue}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${computed.map((row,index)=>`<g><title>${BARS[index].time} · CVD ${formatSigned(row.cvd)} unités.</title><circle cx="${xs[index]}" cy="${cvdY(row.cvd)}" r="3.5" fill="${COLORS.blue}"/></g>`).join("")}${dailySplit}<text x="64" y="488" fill="${COLORS.muted}" font-size="9">Séquence illustrative · sessions J1 et J2 · prix en USDT · volumes en unités</text>`;
    return { svg: svgShell("m13x-cvd", "Prix, Delta et CVD sur douze bougies", "Trois panneaux synchronisés : chandeliers de prix en haut, histogramme du Delta par bougie au milieu, courbe du CVD cumulé en bas. La méthode et la période d'ancrage peuvent être modifiées.", "0 0 900 500", body), rows: computed };
  }

  function renderCVDScopeSVG() {
    const width=860, left=78, right=830;
    const xs=CVD_SCOPE_EXAMPLE.labels.map((_,index)=>left+index*(right-left)/(CVD_SCOPE_EXAMPLE.labels.length-1));
    const min=-50, max=60;
    const y=value=>42+(max-value)/(max-min)*145;
    const spotPath=CVD_SCOPE_EXAMPLE.spot.map((value,index)=>`${index?"L":"M"}${xs[index]},${y(value)}`).join(" ");
    const derivativePath=CVD_SCOPE_EXAMPLE.derivatives.map((value,index)=>`${index?"L":"M"}${xs[index]},${y(value)}`).join(" ");
    const ticks=[50,0,-50];
    const grid=ticks.map(value=>`<line x1="${left}" y1="${y(value)}" x2="${right}" y2="${y(value)}" stroke="${COLORS.grid}" stroke-dasharray="3 5"/><text x="20" y="${y(value)+3}" fill="${COLORS.muted}" font-size="9">${value>0?"+":""}${value}</text>`).join("");
    const labels=CVD_SCOPE_EXAMPLE.labels.map((label,index)=>`<text x="${xs[index]}" y="218" fill="${COLORS.muted}" font-size="9" text-anchor="middle">${label}</text>`).join("");
    const spotPoints=CVD_SCOPE_EXAMPLE.spot.map((value,index)=>`<g><title>${CVD_SCOPE_EXAMPLE.labels[index]} · CVD Spot normalisé : ${value>0?"+":""}${value} points d'indice.</title><circle cx="${xs[index]}" cy="${y(value)}" r="4" fill="${COLORS.gold}"/></g>`).join("");
    const derivativesPoints=CVD_SCOPE_EXAMPLE.derivatives.map((value,index)=>`<g><title>${CVD_SCOPE_EXAMPLE.labels[index]} · CVD agrégé dérivés normalisé : ${value>0?"+":""}${value} points d'indice.</title><circle cx="${xs[index]}" cy="${y(value)}" r="4" fill="${COLORS.blue}"/></g>`).join("");
    const body=`<text x="78" y="22" fill="${COLORS.text}" font-size="11" font-weight="700">DEUX PÉRIMÈTRES FICTIFS · INDICES NORMALISÉS</text>${grid}<line x1="${left}" y1="${y(0)}" x2="${right}" y2="${y(0)}" stroke="${COLORS.muted}" opacity=".8"/><path d="${spotPath}" fill="none" stroke="${COLORS.gold}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="${derivativePath}" fill="none" stroke="${COLORS.blue}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${spotPoints}${derivativesPoints}${labels}<text x="78" y="246" fill="${COLORS.muted}" font-size="9">Départ à 0 · échelle illustrative sans unité · ne pas comparer les niveaux comme des volumes bruts</text>`;
    return svgShell("m13x-cvd-scope", "Comparaison illustrative de périmètres CVD Spot et dérivés", "Deux séries fictives, normalisées indépendamment à zéro, illustrent comment un CVD calculé sur un périmètre Spot peut évoluer différemment d'un CVD agrégé de marchés dérivés. Les valeurs sont des indices sans unité et ne représentent pas des volumes comparables.", "0 0 860 265", body);
  }

  function renderOISVG(key) {
    const scenario = OI_SCENARIOS[key] || OI_SCENARIOS["up-up"];
    const rows = computeOISynchronization(key);
    const width = 1060, left = 96, right = 1020;
    const xs = rows.map((row, index) => left + index * (right - left) / (rows.length - 1));
    const priceMin = Math.min(...scenario.price) - 0.12, priceMax = Math.max(...scenario.price) + 0.12;
    const priceY = value => 66 + (priceMax - value) / (priceMax - priceMin) * 82;
    const cvdMax = Math.max(20, ...rows.map(row => Math.abs(row.cvd))) * 1.12, cvdZero = 274;
    const cvdY = value => cvdZero - value / cvdMax * 48;
    const oiMax = Math.max(20, ...rows.map(row => Math.abs(row.deltaOI))) * 1.18, oiZero = 432;
    const oiY = value => oiZero - value / oiMax * 48;
    const fundingMin = Math.min(-0.012, ...scenario.funding) - 0.002, fundingMax = Math.max(0.016, ...scenario.funding) + 0.002;
    const fundingY = value => 548 + (fundingMax - value) / (fundingMax - fundingMin) * 54;

    const candles = rows.map((row, index) => {
      const previous = index === 0 ? row.price - (scenario.price[1] - scenario.price[0]) * 0.45 : rows[index - 1].price;
      const y1 = priceY(previous), y2 = priceY(row.price), top = Math.min(y1, y2), bodyHeight = Math.max(3, Math.abs(y1 - y2));
      const color = row.price >= previous ? COLORS.green : COLORS.red;
      return "<g><title>" + row.time + " · Prix du contrat " + formatPrice(row.price) + " USDT.</title><line x1=\"" + xs[index] + "\" y1=\"" + (top - 7) + "\" x2=\"" + xs[index] + "\" y2=\"" + (top + bodyHeight + 7) + "\" stroke=\"" + color + "\" stroke-width=\"2\"/><rect x=\"" + (xs[index] - 13) + "\" y=\"" + top + "\" width=\"26\" height=\"" + bodyHeight + "\" rx=\"2\" fill=\"" + color + "\"/></g>";
    }).join("");

    const cvdPath = rows.map((row, index) => (index ? "L" : "M") + xs[index] + "," + cvdY(row.cvd)).join(" ");
    const cvdMarks = rows.map((row, index) => "<g><title>" + row.time + " · Delta Futures " + formatSigned(row.cvdDelta) + " contrats · CVD cumulé " + formatSigned(row.cvd) + " contrats.</title><circle cx=\"" + xs[index] + "\" cy=\"" + cvdY(row.cvd) + "\" r=\"4.5\" fill=\"" + COLORS.blue + "\" stroke=\"#0b111a\" stroke-width=\"1.5\"/></g>").join("");

    const oiBars = rows.map((row, index) => {
      const y = row.deltaOI >= 0 ? oiY(row.deltaOI) : oiZero;
      const barHeight = Math.max(2, Math.abs(row.deltaOI) / oiMax * 48);
      const color = row.deltaOI >= 0 ? COLORS.green : COLORS.red;
      const sign = row.deltaOI >= 0 ? "+" : "";
      return "<g><title>" + row.time + " · Variation OI " + sign + formatNumber(row.deltaOI) + " contrats (" + row.deltaOIPercent.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " %). OI après observation : " + formatNumber(row.oi) + " contrats.</title><rect x=\"" + (xs[index] - 18) + "\" y=\"" + y + "\" width=\"36\" height=\"" + barHeight + "\" rx=\"3\" fill=\"" + color + "\" opacity=\".95\"/><text x=\"" + xs[index] + "\" y=\"" + (row.deltaOI >= 0 ? y - 5 : y + barHeight + 12) + "\" text-anchor=\"middle\" fill=\"" + color + "\" font-size=\"9\" font-weight=\"700\">" + sign + formatNumber(row.deltaOI) + "</text></g>";
    }).join("");

    const fundingPath = rows.map((row, index) => (index ? "L" : "M") + xs[index] + "," + fundingY(row.funding)).join(" ");
    const fundingMarks = rows.map((row, index) => "<g><title>" + row.time + " · Funding " + (row.funding > 0 ? "+" : "") + row.funding.toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + " %.</title><circle cx=\"" + xs[index] + "\" cy=\"" + fundingY(row.funding) + "\" r=\"3.5\" fill=\"" + COLORS.purple + "\"/></g>").join("");

    const priceTicks = [priceMax - 0.03, (priceMin + priceMax) / 2, priceMin + 0.03];
    const cvdTicks = [cvdMax * 0.75, 0, -cvdMax * 0.75], oiTicks = [oiMax, 0, -oiMax];
    const fundingTicks = [fundingMax, 0, fundingMin];
    const signedLabel = value => (value > 0 ? "+" : "") + formatNumber(value);
    const priceLabels = priceTicks.map(value => "<text x=\"20\" y=\"" + (priceY(value) + 3) + "\" fill=\"" + COLORS.muted + "\" font-size=\"9\">" + formatPrice(value) + "</text>").join("");
    const cvdLabels = cvdTicks.map(value => "<text x=\"20\" y=\"" + (cvdY(value) + 3) + "\" fill=\"" + COLORS.muted + "\" font-size=\"9\">" + signedLabel(value) + "</text>").join("");
    const oiLabels = oiTicks.map(value => "<text x=\"20\" y=\"" + (oiY(value) + 3) + "\" fill=\"" + COLORS.muted + "\" font-size=\"9\">" + signedLabel(value) + "</text>").join("");
    const fundingLabels = fundingTicks.map(value => "<text x=\"12\" y=\"" + (fundingY(value) + 3) + "\" fill=\"" + COLORS.muted + "\" font-size=\"8\">" + (value > 0 ? "+" : "") + value.toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + " %</text>").join("");
    const timeLabels = xs.map((x, index) => "<text x=\"" + x + "\" y=\"625\" text-anchor=\"middle\" fill=\"" + COLORS.muted + "\" font-size=\"9\">T" + (index + 1) + "</text>").join("");

    const body = [
      chartGrid(width, priceTicks.map(priceY), left, right),
      "<text x=\"96\" y=\"30\" fill=\"" + COLORS.text + "\" font-size=\"11\" font-weight=\"700\">PRIX DU CONTRAT · USDT</text>",
      priceLabels, candles,
      "<text x=\"96\" y=\"190\" fill=\"" + COLORS.text + "\" font-size=\"11\" font-weight=\"700\">CVD FUTURES · CUMUL DU DELTA · CONTRATS</text>",
      chartGrid(width, [cvdZero - 48, cvdZero, cvdZero + 48], left, right),
      "<line x1=\"" + left + "\" y1=\"" + cvdZero + "\" x2=\"" + right + "\" y2=\"" + cvdZero + "\" stroke=\"" + COLORS.muted + "\" opacity=\".85\"/>",
      cvdLabels, "<path d=\"" + cvdPath + "\" fill=\"none\" stroke=\"" + COLORS.blue + "\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", cvdMarks,
      "<text x=\"96\" y=\"350\" fill=\"" + COLORS.text + "\" font-size=\"11\" font-weight=\"700\">VARIATION D'OPEN INTEREST · CONTRATS PAR INTERVALLE</text>",
      chartGrid(width, [oiZero - 48, oiZero, oiZero + 48], left, right),
      "<line x1=\"" + left + "\" y1=\"" + oiZero + "\" x2=\"" + right + "\" y2=\"" + oiZero + "\" stroke=\"" + COLORS.muted + "\" stroke-width=\"1.5\"/>",
      oiLabels, oiBars,
      "<text x=\"96\" y=\"510\" fill=\"" + COLORS.text + "\" font-size=\"11\" font-weight=\"700\">FUNDING · % · ÉCHELLE DISTINCTE</text>",
      chartGrid(width, [fundingY(fundingMax), fundingY(0), fundingY(fundingMin)], left, right),
      "<line x1=\"" + left + "\" y1=\"" + fundingY(0) + "\" x2=\"" + right + "\" y2=\"" + fundingY(0) + "\" stroke=\"" + COLORS.muted + "\" stroke-dasharray=\"3 4\"/>",
      fundingLabels, "<path d=\"" + fundingPath + "\" fill=\"none\" stroke=\"" + COLORS.purple + "\" stroke-width=\"2.5\" stroke-linecap=\"round\"/>", fundingMarks,
      timeLabels,
      "<text x=\"96\" y=\"650\" fill=\"" + COLORS.muted + "\" font-size=\"9\">Mêmes instants et même périmètre fictif · OI absolu dans le tableau · CVD et ΔOI exprimés en contrats</text>"
    ].join("");
    return svgShell("m13x-oi", scenario.title, "Quatre séries synchronisées sur huit observations : prix du contrat, CVD Futures cumulé, variation de l'Open Interest centrée sur zéro et funding. Les barres vertes indiquent une hausse de l'OI, les rouges une baisse. Le CVD décrit le côté agressif du flux, pas l'identité des participants. Toutes les valeurs sont fictives.", "0 0 1060 670", body);
  }

  function renderLiquidationHeatmapSVG() {
    const data = computeLiquidationHeatmap();
    const width = 940, left = 82, right = 900, top = 58, bottom = 344;
    const plotWidth = right - left, plotHeight = bottom - top;
    const cellWidth = plotWidth / data.times.length, cellHeight = plotHeight / data.levels.length;
    const maxPrice = data.levels[0], minPrice = data.levels[data.levels.length - 1];
    const priceY = value => top + (maxPrice - value) / (maxPrice - minPrice) * plotHeight;
    const cells = data.levels.map((price, row) => data.times.map((time, column) => {
      const value = data.values[row][column];
      const x = left + column * cellWidth + 1, y = top + row * cellHeight + 1;
      return "<g><title>" + time + " · Niveau " + formatPrice(price) + " USDT · intensité relative modélisée " + value + " sur 100 (donnée synthétique, pas un montant liquidé).</title><rect x=\"" + x.toFixed(1) + "\" y=\"" + y.toFixed(1) + "\" width=\"" + (cellWidth - 2).toFixed(1) + "\" height=\"" + (cellHeight - 2).toFixed(1) + "\" rx=\"2\" fill=\"" + liquidationColor(value) + "\" opacity=\"" + (value < 5 ? 0.34 : 0.96) + "\"/></g>";
    }).join("")).join("");
    const candles = BARS.map((bar, index) => {
      const x = left + (index + 0.5) * cellWidth;
      const wickTop = priceY(bar.high), wickBottom = priceY(bar.low);
      const openY = priceY(bar.open), closeY = priceY(bar.close);
      const candleTop = Math.min(openY, closeY), candleHeight = Math.max(3, Math.abs(openY - closeY));
      const color = bar.close >= bar.open ? COLORS.green : COLORS.red;
      return "<g><title>" + bar.time + " · OHLC : ouverture " + formatPrice(bar.open) + ", plus haut " + formatPrice(bar.high) + ", plus bas " + formatPrice(bar.low) + ", clôture " + formatPrice(bar.close) + " USDT.</title><line x1=\"" + x + "\" y1=\"" + wickTop + "\" x2=\"" + x + "\" y2=\"" + wickBottom + "\" stroke=\"#f3f7fb\" stroke-width=\"1.5\"/><rect x=\"" + (x - 8) + "\" y=\"" + candleTop + "\" width=\"16\" height=\"" + candleHeight + "\" rx=\"1\" fill=\"" + color + "\" stroke=\"#f7fbff\" stroke-width=\".7\"/></g>";
    }).join("");
    const priceTicks = [100.50, 100.30, 100.10, 99.90, 99.75];
    const yLabels = priceTicks.map(value => "<g><line x1=\"" + left + "\" y1=\"" + priceY(value) + "\" x2=\"" + right + "\" y2=\"" + priceY(value) + "\" stroke=\"#a8b7c8\" stroke-dasharray=\"2 5\" opacity=\".28\"/><text x=\"70\" y=\"" + (priceY(value) + 3) + "\" fill=\"" + COLORS.muted + "\" text-anchor=\"end\" font-size=\"10\">" + formatPrice(value) + "</text></g>").join("");
    const timeLabels = data.times.map((time, index) => index % 2 === 0 ? "<text x=\"" + (left + (index + 0.5) * cellWidth) + "\" y=\"366\" fill=\"" + COLORS.muted + "\" text-anchor=\"middle\" font-size=\"9\">" + time + "</text>" : "").join("");
    const lastPrice = BARS[BARS.length - 1].close;
    const lastPriceLine = "<line x1=\"" + left + "\" y1=\"" + priceY(lastPrice) + "\" x2=\"" + right + "\" y2=\"" + priceY(lastPrice) + "\" stroke=\"#f5f7fa\" stroke-width=\"1.2\" stroke-dasharray=\"5 4\" opacity=\".9\"/><text x=\"896\" y=\"" + (priceY(lastPrice) - 7) + "\" fill=\"#f7fbff\" text-anchor=\"end\" font-size=\"9\" font-weight=\"700\">PRIX " + formatPrice(lastPrice) + "</text>";
    const body = "<defs><linearGradient id=\"m13x-liq-gradient\" x1=\"0\" x2=\"1\" y1=\"0\" y2=\"0\"><stop offset=\"0%\" stop-color=\"#12122b\"/><stop offset=\"18%\" stop-color=\"#2d3194\"/><stop offset=\"38%\" stop-color=\"#1e68be\"/><stop offset=\"58%\" stop-color=\"#10a6b5\"/><stop offset=\"76%\" stop-color=\"#2dc484\"/><stop offset=\"90%\" stop-color=\"#dad23f\"/><stop offset=\"100%\" stop-color=\"#ffef9c\"/></linearGradient></defs>"
      + "<text x=\"82\" y=\"28\" fill=\"" + COLORS.text + "\" font-size=\"11\" font-weight=\"700\">INTENSITÉ RELATIVE DES ZONES · INDICE MODÉLISÉ</text>"
      + yLabels + cells + candles + lastPriceLine + timeLabels
      + "<text x=\"82\" y=\"397\" fill=\"" + COLORS.muted + "\" font-size=\"9\">FAIBLE</text><rect x=\"132\" y=\"385\" width=\"230\" height=\"10\" rx=\"4\" fill=\"url(#m13x-liq-gradient)\"/><text x=\"372\" y=\"397\" fill=\"" + COLORS.muted + "\" font-size=\"9\">ÉLEVÉE</text>"
      + "<text x=\"900\" y=\"397\" fill=\"" + COLORS.muted + "\" text-anchor=\"end\" font-size=\"9\">Plus lumineux = intensité relative plus forte</text>"
      + "<text x=\"82\" y=\"420\" fill=\"" + COLORS.muted + "\" font-size=\"9\">Axe vertical : prix (USDT) · Axe horizontal : temps · Chandeliers superposés : trajectoire du prix fictif</text>";
    return svgShell("m13x-liquidation", "Heatmap de concentrations potentielles de liquidations", "Carte en deux dimensions : le temps est sur l'axe horizontal, le prix sur l'axe vertical et la luminosité des cellules représente une intensité relative issue d'un modèle synthétique. Les chandeliers montrent le trajet du prix. Les intensités ne sont ni des liquidations exécutées, ni des montants en dollars, ni une probabilité de déclenchement.", "0 0 940 430", body);
  }

  function renderVWAPSVG(showDaily, showWeekly) {
    const weekly = computeVWAP(BARS, "weekly");
    const daily = computeVWAP(BARS, "daily");
    const min = 99.86, max = 100.34;
    const xs = BARS.map((_, index) => 100 + index * 64);
    const y = value => 50 + (max - value) / (max - min) * 220;
    const candles = BARS.map((bar,index)=>{
      const color = bar.close >= bar.open ? COLORS.green : COLORS.red;
      const top = Math.min(y(bar.open), y(bar.close));
      return `<g><title>${bar.time} · O ${formatPrice(bar.open)} · H ${formatPrice(bar.high)} · L ${formatPrice(bar.low)} · C ${formatPrice(bar.close)} · Volume ${formatNumber(bar.volume)} unités.</title><line x1="${xs[index]}" y1="${y(bar.high)}" x2="${xs[index]}" y2="${y(bar.low)}" stroke="${color}" stroke-width="2"/><rect x="${xs[index]-9}" y="${top}" width="18" height="${Math.max(3,Math.abs(y(bar.open)-y(bar.close)))}" fill="${color}" rx="2"/></g>`;
    }).join("");
    const weeklyPath = weekly.map((row,index)=>`${index?"L":"M"}${xs[index]},${y(row.value)}`).join(" ");
    const dailySegments = [];
    let current = [];
    daily.forEach((row,index)=>{
      if(index>0 && row.session!==daily[index-1].session){dailySegments.push(current);current=[];}
      current.push(`${current.length?"L":"M"}${xs[index]},${y(row.value)}`);
    });
    if(current.length)dailySegments.push(current);
    const priceTicks=[100.30,100.20,100.10,100.00];
    const axisLabels=priceTicks.map(value=>`<text x="15" y="${y(value)+4}" fill="${COLORS.muted}" font-size="9">${formatPrice(value)}</text>`).join("");
    const xLabels=BARS.map((bar,index)=>`<text x="${xs[index]}" y="294" fill="${COLORS.muted}" font-size="9" text-anchor="middle">${bar.time}</text>`).join("");
    const sessionX=(xs[5]+xs[6])/2;
    const body = `${chartGrid(870,[50,105,160,215,270],80,835)}${axisLabels}<text x="80" y="23" fill="${COLORS.text}" font-size="11" font-weight="700">PRIX · CHANDELIERS FICTIFS</text>${candles}${showWeekly?`<path d="${weeklyPath}" fill="none" stroke="${COLORS.blue}" stroke-width="3" stroke-linejoin="round"/>`:""}${showDaily?dailySegments.map(segment=>`<path d="${segment.join(" ")}" fill="none" stroke="${COLORS.gold}" stroke-width="3" stroke-linejoin="round"/>`).join(""):""}${showWeekly?weekly.map((row,index)=>`<g><title>${BARS[index].time} · VWAP hebdomadaire ${formatPrice(row.value)} USDT.</title><circle cx="${xs[index]}" cy="${y(row.value)}" r="3" fill="${COLORS.blue}"/></g>`).join(""):""}${showDaily?daily.map((row,index)=>`<g><title>${BARS[index].time} · VWAP journalière ${formatPrice(row.value)} USDT.</title><circle cx="${xs[index]}" cy="${y(row.value)}" r="3" fill="${COLORS.gold}"/></g>`).join(""):""}${xLabels}<line x1="${sessionX}" y1="38" x2="${sessionX}" y2="278" stroke="${COLORS.muted}" stroke-dasharray="3 5"/><text x="${sessionX+5}" y="310" fill="${COLORS.gold}" font-size="9">Nouvelle session</text><text x="80" y="337" fill="${COLORS.muted}" font-size="9">VWAP = somme(prix typique × volume) ÷ somme(volume) · prix typique = (haut + bas + clôture) ÷ 3</text>`;
    return svgShell("m13x-vwap", "Chandeliers et VWAP ancrées", "Douze bougies de prix avec une VWAP hebdomadaire continue en bleu et une VWAP journalière qui repart à zéro au début de la seconde session en doré. Les courbes sont calculées à partir du prix typique et du volume de chaque bougie. L'axe vertical indique le prix en USDT.", "0 0 870 355", body);
  }

  function renderProfileTPO(valueAreaPercent) {
    const area = computeValueArea(PROFILE_LEVELS, valueAreaPercent);
    const tpo = computeTPO(TPO_BLOCKS, PROFILE_LEVELS.map(row=>row.price));
    const maxVolume = Math.max(...PROFILE_LEVELS.map(row=>row.volume));
    const profileRows = PROFILE_LEVELS.slice().reverse().map(row=>{
      const yIndex = PROFILE_LEVELS.length - 1 - PROFILE_LEVELS.indexOf(row);
      const y = 70 + yIndex * 34;
      const width = row.volume / maxVolume * 225;
      const inArea = area.includedPrices.includes(row.price);
      const isPoc = row.price === area.poc;
      const marker = isPoc ? "POC" : row.price === area.vah ? "VAH" : row.price === area.val ? "VAL" : "";
      const fill = isPoc ? COLORS.gold : inArea ? COLORS.blue : COLORS.muted;
      return `<g><title>${formatPrice(row.price)} USDT · Volume fictif ${formatNumber(row.volume)} unités · ${inArea?"Dans":"Hors de"} la Value Area${marker?` · Repère ${marker}`:""}.</title><rect x="8" y="${y-15}" width="414" height="30" rx="4" fill="${inArea?"#20364a":"#141f2b"}" opacity="${inArea?".65":".35"}"/><line x1="8" y1="${y+15}" x2="422" y2="${y+15}" stroke="${COLORS.grid}" opacity=".5"/><text x="12" y="${y+4}" fill="${COLORS.text}" font-size="11">${formatPrice(row.price)}</text><rect x="80" y="${y-10}" width="${width}" height="20" rx="3" fill="${fill}" opacity="${isPoc?1:inArea?.9:.5}"/><text x="${Math.min(365,86+width)}" y="${y+4}" fill="${COLORS.text}" font-size="10">${formatNumber(row.volume)}</text>${marker?`<line x1="386" y1="${y}" x2="396" y2="${y}" stroke="${COLORS.gold}" stroke-width="2"/><text x="418" y="${y+4}" text-anchor="end" fill="${COLORS.gold}" font-size="9" font-weight="700">${marker}</text>`:""}</g>`;
    }).join("");
    const tpoRows = tpo.map((row,index)=>{
      const y=70+index*34;
      const letters=row.letters.map((letter,letterIndex)=>`<g><title>Bloc ${letter} · ${TPO_BLOCKS.find(block=>block.letter===letter)?.time||"Période fictive"} · le prix ${formatPrice(row.price)} a été observé pendant ce bloc.</title><rect x="${94+letterIndex*34}" y="${y-12}" width="29" height="24" rx="4" fill="#27384a" stroke="${COLORS.grid}"/><text x="${108.5+letterIndex*34}" y="${y+4}" fill="${COLORS.text}" text-anchor="middle" font-size="12" font-weight="700">${letter}</text></g>`).join("");
      return `<line x1="8" y1="${y+15}" x2="422" y2="${y+15}" stroke="${COLORS.grid}" opacity=".5"/><text x="12" y="${y+4}" fill="${COLORS.text}" font-size="11">${formatPrice(row.price)}</text>${letters}<text x="418" y="${y+4}" text-anchor="end" fill="${COLORS.muted}" font-size="9">${row.letters.length} bloc${row.letters.length>1?"s":""}</text>`;
    }).join("");
    const ticks = [0,100,200,300,400].map(value=>{
      const x=80+value/400*225;
      return `<line x1="${x}" y1="378" x2="${x}" y2="382" stroke="${COLORS.muted}"/><text x="${x}" y="394" text-anchor="middle" fill="${COLORS.muted}" font-size="8">${value}</text>`;
    }).join("");
    return {
      volume: svgShell("m13x-profile", "Volume Profile horizontal par niveau de prix", `Histogramme horizontal des volumes fictifs par prix. Le POC se situe à ${formatPrice(area.poc)}. Les marqueurs POC, VAH et VAL indiquent respectivement le niveau de volume maximal et les bornes de la Value Area calculée.`, "0 0 430 460", `<text x="12" y="28" fill="${COLORS.text}" font-size="11" font-weight="700">VOLUME ÉCHANGÉ PAR PRIX</text><text x="12" y="48" fill="${COLORS.muted}" font-size="9">Longueur = volume · couleur bleue = Value Area</text>${profileRows}<line x1="80" y1="404" x2="305" y2="404" stroke="${COLORS.muted}"/>${ticks.replace(/378/g,"404").replace(/394/g,"420")}<text x="12" y="448" fill="${COLORS.muted}" font-size="8">Total : ${formatNumber(area.total)} unités fictives</text>`),
      tpo: svgShell("m13x-tpo", "TPO : lettres représentant le temps passé par prix", "Chaque lettre correspond à un bloc de temps durant lequel le prix a été observé à ce niveau. Le nombre de lettres, et non le volume échangé, indique la fréquence des périodes ayant visité ce prix.", "0 0 430 460", `<text x="12" y="28" fill="${COLORS.text}" font-size="11" font-weight="700">PÉRIODES DE TEMPS PAR PRIX</text><text x="12" y="48" fill="${COLORS.muted}" font-size="9">A 09:00 · B 09:15 · C 09:30 · D 09:45</text>${tpoRows}<text x="12" y="442" fill="${COLORS.muted}" font-size="9">A 09:00 · B 09:15 · C 09:30 · D 09:45</text><text x="12" y="456" fill="${COLORS.muted}" font-size="8">Une lettre = un bloc ayant visité ce prix</text>`),
      area
    };
  }

  function mountCharts() {
    const depth = document.querySelector("#m13x-depth-visual");
    if (depth) depth.innerHTML = renderDepthSVG();

    const tape = document.querySelector("#m13x-tape-visual");
    if (tape && !tape.dataset.initialized) {
      tape.dataset.initialized = "true";
      tape.querySelector("#m13x-tape-range").addEventListener("input", renderTape);
      renderTape();
    }

    const footprint = document.querySelector("#m13x-footprint-visual");
    if (footprint) {
      footprint.querySelector("#m13x-footprint-svg").innerHTML = renderFootprintSVG();
      const rows = computeFootprint(TAPE_TRADES);
      const tbody = footprint.querySelector("tbody");
      tbody.replaceChildren();
      rows.forEach(row=>{
        const tr=document.createElement("tr");
        [formatPrice(row.price),formatNumber(row.bid),formatNumber(row.ask),formatSigned(row.delta),formatNumber(row.total)].forEach(value=>{const td=document.createElement("td");td.textContent=value;tr.append(td);});
        tbody.append(tr);
      });
    }

    const cvdPanel = document.querySelector("#m13x-cvd-visual");
    if (cvdPanel && !cvdPanel.dataset.initialized) {
      cvdPanel.dataset.initialized = "true";
      const update = () => {
        const method=cvdPanel.querySelector("#m13x-cvd-method").value;
        const anchor=cvdPanel.querySelector("#m13x-cvd-anchor").value;
        const rendered=renderCvdSVG(method,anchor);
        cvdPanel.querySelector("#m13x-cvd-chart").innerHTML=rendered.svg;
        fillTableRows(cvdPanel.querySelector("#m13x-cvd-data"), rendered.rows.map(row => [
          BARS[row.index].time,
          formatPrice(BARS[row.index].close),
          formatNumber(row.buy),
          formatNumber(row.sell),
          formatSigned(row.delta),
          formatSigned(row.cvd)
        ]));
        const final=rendered.rows[rendered.rows.length-1];
        cvdPanel.querySelector("#m13x-cvd-summary").textContent=`Dernière bougie : Delta ${formatSigned(final.delta)} unités · CVD ${formatSigned(final.cvd)} unités. ${method==="provided"?"Le côté agressif est fourni dans ce jeu synthétique.":"Le côté est estimé par une règle simplifiée liée aux mouvements intrabarres."} ${anchor==="daily"?"Le cumul repart à zéro au début de chaque session.":"Le cumul se poursuit sur toute la séquence hebdomadaire."}`;
      };
      cvdPanel.querySelectorAll("select").forEach(select=>select.addEventListener("change",update));
      update();
      cvdPanel.querySelector("#m13x-cvd-scope-chart").innerHTML=renderCVDScopeSVG();
      fillTableRows(cvdPanel.querySelector("#m13x-cvd-scope-data"),CVD_SCOPE_EXAMPLE.labels.map((label,index)=>[
        label,
        formatSigned(CVD_SCOPE_EXAMPLE.spot[index]),
        formatSigned(CVD_SCOPE_EXAMPLE.derivatives[index])
      ]));
    }

    const oiPanel = document.querySelector("#m13x-oi-visual");
    if (oiPanel && !oiPanel.dataset.initialized) {
      oiPanel.dataset.initialized = "true";
      const update = key => {
        const scenario = OI_SCENARIOS[key] || OI_SCENARIOS["up-up"];
        const rows = computeOISynchronization(key);
        oiPanel.querySelector("#m13x-oi-chart").innerHTML = renderOISVG(key);
        fillTableRows(oiPanel.querySelector("#m13x-oi-data"), rows.map(row => [
          row.time, formatPrice(row.price), formatSigned(row.cvdDelta), formatSigned(row.cvd),
          formatNumber(row.oiPrevious), formatNumber(row.oi), formatSigned(row.deltaOI),
          (row.deltaOIPercent > 0 ? "+" : "") + row.deltaOIPercent.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " %",
          (row.funding > 0 ? "+" : "") + row.funding.toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + " %"
        ]));
        oiPanel.querySelector("#m13x-oi-explanation").textContent = scenario.interpretation;
        oiPanel.querySelector("#m13x-oi-title").textContent = scenario.title;
        oiPanel.querySelectorAll("[data-m13x-oi-scenario]").forEach(button => {
          const selected = button.dataset.m13xOiScenario === key;
          button.setAttribute("aria-pressed", String(selected));
          button.classList.toggle("is-active", selected);
        });
      };
      oiPanel.querySelectorAll("[data-m13x-oi-scenario]").forEach(button => button.addEventListener("click", () => update(button.dataset.m13xOiScenario)));
      update("up-up");
    }

    const liquidationPanel = document.querySelector("#m13x-liquidation-visual");
    if (liquidationPanel && !liquidationPanel.dataset.initialized) {
      liquidationPanel.dataset.initialized = "true";
      liquidationPanel.querySelector("#m13x-liquidation-chart").innerHTML = renderLiquidationHeatmapSVG();
      const heatmap = computeLiquidationHeatmap();
      liquidationPanel.querySelector("#m13x-liquidation-status").textContent = "Cette carte est une maquette pédagogique : les zones, générées artificiellement sans données d'exchange ni modèle de comptes ou de levier, correspondent à une intensité relative plus élevée dans le scénario fictif (maximum normalisé à " + Math.max(...heatmap.values.flat()) + "/100). Aucun montant liquidé ni aucune probabilité ne sont représentés.";
    }

    const vwapPanel=document.querySelector("#m13x-vwap-visual");
    if (vwapPanel && !vwapPanel.dataset.initialized) {
      vwapPanel.dataset.initialized="true";
      const dailySeries=computeVWAP(BARS,"daily");
      const weeklySeries=computeVWAP(BARS,"weekly");
      fillTableRows(vwapPanel.querySelector("#m13x-vwap-data"), BARS.map((bar,index) => [
        bar.time,
        formatPrice(bar.close),
        formatNumber(bar.volume),
        formatPrice(dailySeries[index].value),
        formatPrice(weeklySeries[index].value)
      ]));
      const update=()=>{
        const daily=vwapPanel.querySelector("#m13x-vwap-daily").checked;
        const weekly=vwapPanel.querySelector("#m13x-vwap-weekly").checked;
        vwapPanel.querySelector("#m13x-vwap-chart").innerHTML=renderVWAPSVG(daily,weekly);
        vwapPanel.querySelector("#m13x-vwap-status").textContent=daily&&weekly?"Les deux ancrages sont visibles : la VWAP hebdomadaire continue, tandis que la VWAP journalière repart au début de la seconde session.":daily?"Seule la VWAP journalière est affichée ; elle recommence au début de chaque nouvelle session.":weekly?"Seule la VWAP hebdomadaire est affichée ; son calcul cumule les deux sessions de cette séquence.":"Active au moins un ancrage pour afficher une courbe VWAP.";
      };
      vwapPanel.querySelectorAll("input[type=checkbox]").forEach(input=>input.addEventListener("change",update));
      update();
    }

    const profilePanel=document.querySelector("#m13x-profile-tpo-visual");
    if (profilePanel && !profilePanel.dataset.initialized) {
      profilePanel.dataset.initialized="true";
      const update=()=>{
        const percentage=Number(profilePanel.querySelector("#m13x-va-percent").value);
        const result=renderProfileTPO(percentage);
        profilePanel.querySelector("#m13x-profile-chart").innerHTML=result.volume;
        profilePanel.querySelector("#m13x-tpo-chart").innerHTML=result.tpo;
        profilePanel.querySelector("#m13x-va-output").textContent=`${percentage} % demandé`;
        fillTableRows(profilePanel.querySelector("#m13x-profile-data"), result.area.rows.slice().reverse().map(row => [
          formatPrice(row.price),
          formatNumber(row.volume),
          result.area.includedPrices.includes(row.price) ? "Oui" : "Non"
        ]));
        fillTableRows(profilePanel.querySelector("#m13x-tpo-data"), computeTPO(TPO_BLOCKS,PROFILE_LEVELS.map(row=>row.price)).map(row => [
          formatPrice(row.price),
          row.letters.join(" · "),
          row.letters.length
        ]));
        profilePanel.querySelector("#m13x-va-summary").textContent=`POC : ${formatPrice(result.area.poc)} USDT · VAH : ${formatPrice(result.area.vah)} USDT · VAL : ${formatPrice(result.area.val)} USDT · ${formatNumber(result.area.includedVolume)} / ${formatNumber(result.area.total)} unités (${result.area.coverage.toLocaleString("fr-FR",{maximumFractionDigits:1})} %).`;
      };
      profilePanel.querySelector("#m13x-va-percent").addEventListener("input",update);
      update();
    }
  }

  function tapePanelHTML() {
    return `<div class="m13x-panel" id="m13x-tape-visual"><div class="m13x-panel-head"><div><span class="m13x-eyebrow">LECTURE GUIDÉE · EXEMPLE FICTIF</span><h3>Une transaction après l'autre</h3></div><span class="m13x-chip">Time &amp; Sales</span></div><p class="m13x-explain">Le tape (ou <em>Time &amp; Sales</em>) est le relevé des transactions qui ont réellement été exécutées. Une ligne = un échange confirmé, avec son heure, son prix et sa quantité. L'étiquette « achat agressif » ou « vente agressive » indique quel côté est venu rencontrer une offre déjà présente ; chaque transaction a toujours un acheteur et un vendeur. Avance dans la séquence pour voir comment le volume s'accumule.</p><div class="m13x-tape-toolbar"><label for="m13x-tape-range">Transactions à afficher</label><input id="m13x-tape-range" type="range" min="1" max="8" step="1" value="2"><output id="m13x-tape-count" for="m13x-tape-range">2 / 8 transactions affichées</output></div><div class="m13x-tape-headers" aria-hidden="true"><span>HEURE</span><span>PRIX</span><span>QUANTITÉ</span><span>INITIATIVE</span></div><div id="m13x-tape-rows" role="list" aria-label="Transactions fictives du tape"></div><div class="m13x-stat-strip"><div><span>Volume classé achat</span><b id="m13x-tape-buy">—</b></div><div><span>Volume classé vente</span><b id="m13x-tape-sell">—</b></div><div><span>Delta de la séquence</span><b id="m13x-tape-delta">—</b></div></div><p class="m13x-live-note" id="m13x-tape-caption" role="status" aria-live="polite"></p><p class="m13x-footnote">La première et la deuxième transaction reprennent l'exemple de l'ordre d'achat de 6 unités : 4 unités à 100,05 puis 2 unités à 100,10. Les transactions suivantes prolongent ce scénario fictif.</p></div>`;
  }

  function footprintPanelHTML() {
    return `<div class="m13x-panel" id="m13x-footprint-visual"><div class="m13x-panel-head"><div><span class="m13x-eyebrow">LECTURE PAR NIVEAU DE PRIX · EXEMPLE FICTIF</span><h3>La bougie et son empreinte</h3></div><span class="m13x-chip">Footprint</span></div><p class="m13x-explain">La bougie centrale résume quatre prix : ouverture, plus haut, plus bas et clôture. Chaque ligne horizontale correspond à un prix où des échanges ont eu lieu. <strong>Bid</strong> compte ici le volume des ventes agressives ; <strong>Ask</strong>, celui des achats agressifs. Le Delta d'une ligne est la différence Ask − Bid : un nombre positif signifie que le volume classé acheteur est supérieur à ce niveau, pas qu'il y avait plus de personnes acheteuses.</p><div id="m13x-footprint-svg" class="m13x-chart-frame"></div><div class="m13x-table-wrap"><table class="m13x-data-table"><caption>Les mêmes données sous forme de tableau, pour pouvoir comparer chaque chiffre.</caption><thead><tr><th>Prix (USDT)</th><th>Bid · vente</th><th>Ask · achat</th><th>Delta</th><th>Total</th></tr></thead><tbody></tbody></table></div><p class="m13x-footnote">Dans cet exemple, le volume le plus important se trouve à 100,15 USDT : c'est le POC de cette bougie. Le total est de 25 unités, dont 18 classées à l'achat et 7 à la vente, soit un Delta de +11. Une plateforme peut présenter les colonnes dans un ordre graphique différent ; vérifie toujours sa convention.</p></div>`;
  }

  function cvdPanelHTML() {
    return `<div class="m13x-panel" id="m13x-cvd-visual"><div class="m13x-panel-head"><div><span class="m13x-eyebrow">TROIS LECTURES SYNCHRONISÉES · EXEMPLE FICTIF</span><h3>Prix, Delta et CVD</h3></div><span class="m13x-chip">Order flow</span></div><p class="m13x-explain">Lis les trois panneaux du haut vers le bas. 1) Le prix est résumé par les chandeliers. 2) Le Delta mesure, pour chaque bougie, le volume classé acheteur moins le volume classé vendeur. 3) Le CVD additionne ces Deltas au fil du temps. Le calcul dépend de la méthode utilisée pour classer les transactions : change-la pour comparer les résultats.</p><div class="m13x-control-row"><label>Classement des transactions<select id="m13x-cvd-method"><option value="provided">Côté agressif fourni dans les données</option><option value="estimated">Estimation simplifiée par mouvement intrabarre</option></select></label><label>Point de départ du cumul<select id="m13x-cvd-anchor"><option value="weekly">Toute la séquence (sans remise à zéro)</option><option value="daily">Remise à zéro à chaque session</option></select></label></div><div id="m13x-cvd-chart" class="m13x-chart-frame m13x-chart-wide"></div><details class="m13x-data-details"><summary>Consulter les valeurs de chaque bougie en tableau</summary><div class="m13x-table-wrap"><table class="m13x-data-table"><caption>Valeurs calculées selon la méthode et l'ancrage sélectionnés.</caption><thead><tr><th>Heure</th><th>Clôture</th><th>Achat classé</th><th>Vente classée</th><th>Delta</th><th>CVD</th></tr></thead><tbody id="m13x-cvd-data"></tbody></table></div></details><p id="m13x-cvd-summary" class="m13x-live-note" role="status" aria-live="polite"></p><div class="m13x-legend"><span><i class="is-price-up"></i> Bougie clôturée au-dessus de son ouverture</span><span><i class="is-price-down"></i> Bougie clôturée en dessous de son ouverture</span><span><i class="is-cvd"></i> CVD cumulé</span></div><p class="m13x-live-note">Regarde la fin de cette séquence : le prix inscrit un plus haut, alors que le CVD recule. C'est un exemple de divergence entre deux séries. Elle mérite une observation, mais ne prouve ni une absorption, ni un retournement, ni un mouvement futur. Le résultat dépend aussi de la méthode de classement et du point d'ancrage.</p><div class="m13x-scope-compare"><div class="m13x-panel-head"><div><span class="m13x-eyebrow">PÉRIMÈTRE DES DONNÉES · EXEMPLE FICTIF</span><h4>Pourquoi deux CVD peuvent-ils diverger ?</h4></div><span class="m13x-chip">Spot / dérivés</span></div><p class="m13x-explain">Un CVD Spot ne regroupe que les transactions des marchés Spot sélectionnés. Un CVD multi-venues peut agréger plusieurs plateformes et, selon l'indicateur, des contrats dérivés. Les courbes ci-dessous sont normalisées séparément : elles illustrent des trajectoires différentes, pas des quantités brutes comparables.</p><div id="m13x-cvd-scope-chart" class="m13x-chart-frame m13x-chart-wide"></div><details class="m13x-data-details"><summary>Consulter les indices normalisés</summary><div class="m13x-table-wrap"><table class="m13x-data-table"><caption>Indices fictifs, chacun démarrant à zéro.</caption><thead><tr><th>Instant</th><th>CVD Spot</th><th>CVD agrégé dérivés</th></tr></thead><tbody id="m13x-cvd-scope-data"></tbody></table></div></details><div class="m13x-legend"><span><i class="is-vwap-day"></i> CVD Spot (indice)</span><span><i class="is-cvd"></i> CVD agrégé dérivés (indice)</span></div><p class="m13x-footnote">Avant de comparer deux CVD, vérifie les plateformes incluses, les instruments (Spot, futures ou perpétuels), la devise ou l'unité, le classement de l'agresseur, la période et l'ancrage. Ici, les indices ne doivent pas être lus comme des volumes ni utilisés pour déduire une intention dominante.</p></div><p class="m13x-footnote">Un Delta positif signifie que le volume classé acheteur dépasse le volume classé vendeur selon la méthode choisie. Ce n'est pas le nombre d'acheteurs face au nombre de vendeurs, et ce n'est pas une prédiction du prochain mouvement.</p></div>`;
  }

  function oiPanelHTML() {
    return "<div class=\"m13x-panel m13x-oi-panel\" id=\"m13x-oi-visual\"><div class=\"m13x-panel-head\"><div><span class=\"m13x-eyebrow\">LECTURE CROISÉE · CONTRATS DÉRIVÉS · EXEMPLES FICTIFS</span><h3>CVD Futures, variation d'Open Interest et funding</h3></div><span class=\"m13x-chip\">Flux + positions ouvertes</span></div>"
      + "<p class=\"m13x-explain\">Le CVD Futures cumule la différence entre le volume exécuté par achats agressifs et celui exécuté par ventes agressives. L'Open Interest (OI) mesure le nombre de contrats encore ouverts. Ici, les trois panneaux utilisent les mêmes huit instants et le même périmètre fictif : le CVD aide à lire le côté qui initie les transactions, tandis que la variation d'OI indique si le stock de contrats ouverts augmente ou diminue.</p>"
      + "<div class=\"m13x-scenario-controls\" role=\"group\" aria-label=\"Choisir le sens du CVD Futures et de la variation de l'Open Interest\"><button type=\"button\" data-m13x-oi-scenario=\"up-up\" aria-pressed=\"true\">CVD ↑ · OI ↑</button><button type=\"button\" data-m13x-oi-scenario=\"up-down\" aria-pressed=\"false\">CVD ↑ · OI ↓</button><button type=\"button\" data-m13x-oi-scenario=\"down-up\" aria-pressed=\"false\">CVD ↓ · OI ↑</button><button type=\"button\" data-m13x-oi-scenario=\"down-down\" aria-pressed=\"false\">CVD ↓ · OI ↓</button></div>"
      + "<h4 id=\"m13x-oi-title\" class=\"m13x-scenario-title\">CVD Futures en hausse · Open Interest en hausse</h4><div id=\"m13x-oi-chart\" class=\"m13x-chart-frame m13x-chart-wide\"></div>"
      + "<div class=\"m13x-legend m13x-market-legend\"><span><i class=\"is-price-up\"></i> Variation OI positive · expansion</span><span><i class=\"is-price-down\"></i> Variation OI négative · contraction</span><span><i class=\"is-cvd\"></i> CVD Futures cumulé</span><span><i class=\"is-vwap-day\"></i> Prix du contrat</span><span><i class=\"is-funding\"></i> Funding</span></div>"
      + "<details class=\"m13x-data-details\"><summary>Consulter les huit observations synchronisées</summary><div class=\"m13x-table-wrap\"><table class=\"m13x-data-table\"><caption>La colonne « OI précédent » rend visible la base de calcul : le premier ΔOI utilise le niveau initial avant T1. Les unités restent séparées.</caption><thead><tr><th>Instant</th><th>Prix (USDT)</th><th>Delta Futures</th><th>CVD Futures</th><th>OI précédent</th><th>OI (contrats)</th><th>Δ OI (contrats)</th><th>Δ OI (%)</th><th>Funding (%)</th></tr></thead><tbody id=\"m13x-oi-data\"></tbody></table></div></details>"
      + "<p id=\"m13x-oi-explanation\" class=\"m13x-live-note\" role=\"status\" aria-live=\"polite\"></p>"
      + "<p class=\"m13x-footnote\"><strong>Comment lire sans surinterpréter :</strong> CVD positif + OI en hausse est compatible avec des ouvertures de longs agressives ; CVD négatif + OI en hausse avec des ouvertures de shorts agressives ; un OI en baisse peut accompagner des clôtures, dont le sens est seulement suggéré par le flux agressif. Ce sont des scénarios, pas une identification des comptes ni une preuve d'ouverture, de clôture ou de liquidation. Chaque contrat ouvert associe un acheteur et un vendeur. Vérifie toujours que le CVD et l'OI couvrent le même contrat ou agrégat, la même période et des unités cohérentes. Le funding est affiché séparément : il ne remplace pas cette lecture et n'identifie pas les ouvertures.</p></div>";
  }

  function liquidationPanelHTML() {
    return "<div class=\"m13x-panel m13x-heatmap-panel\" id=\"m13x-liquidation-visual\"><div class=\"m13x-panel-head\"><div><span class=\"m13x-eyebrow\">CARTE TEMPS × PRIX · MODÈLE PÉDAGOGIQUE FICTIF</span><h3>Liquidation Heatmap</h3></div><span class=\"m13x-chip\">Intensité relative estimée</span></div>"
      + "<p class=\"m13x-explain\">Une liquidation heatmap place le temps sur l'axe horizontal et le prix sur l'axe vertical. Les cellules les plus lumineuses signalent, dans le modèle, des zones où la concentration de liquidations potentielles est estimée plus forte. Les chandeliers sont superposés pour comparer le trajet du prix à ces zones.</p>"
      + "<div id=\"m13x-liquidation-chart\" class=\"m13x-chart-frame m13x-chart-wide\"></div><div class=\"m13x-heatmap-scale\" aria-label=\"Échelle d'intensité relative, du plus faible au plus élevé\"><span>Faible</span><div class=\"m13x-heatmap-gradient\"></div><span>Élevée</span></div>"
      + "<p id=\"m13x-liquidation-status\" class=\"m13x-live-note\" role=\"status\" aria-live=\"polite\"></p>"
      + "<p class=\"m13x-footnote\">La heatmap est une maquette visuelle : sa distribution synthétique d'intensité relative est normalisée de 0 à 100, sans données réelles de positions, de levier ou de marché. Elle ne représente ni des liquidations réellement exécutées, ni un montant en USD/USDT, ni une probabilité que le prix atteigne ces niveaux. Dans un modèle simplifié de contrats linéaires, les concentrations situées au-dessus du prix sont souvent associées aux positions short et celles situées en dessous aux positions long ; les conventions de marge, le levier, le type de contrat et les données de chaque plateforme peuvent modifier cette lecture. Une intensité plus forte ne garantit pas un déclenchement.</p></div>";
  }

  function vwapPanelHTML() {
    return `<div class="m13x-panel" id="m13x-vwap-visual"><div class="m13x-panel-head"><div><span class="m13x-eyebrow">MOYENNE PONDÉRÉE · EXEMPLE FICTIF</span><h3>Voir la VWAP évoluer</h3></div><span class="m13x-chip">VWAP</span></div><p class="m13x-explain">La VWAP est un prix moyen pondéré par les volumes échangés. Une bougie qui représente beaucoup d'unités pèse davantage dans le calcul qu'une bougie de faible volume. Active ou masque les deux courbes pour comparer la VWAP journalière (qui repart au début de chaque session) et la VWAP hebdomadaire (qui conserve son cumul sur toute la semaine).</p><div class="m13x-check-controls"><label><input id="m13x-vwap-daily" type="checkbox" checked> VWAP journalière</label><label><input id="m13x-vwap-weekly" type="checkbox" checked> VWAP hebdomadaire</label></div><div id="m13x-vwap-chart" class="m13x-chart-frame m13x-chart-wide"></div><details class="m13x-data-details"><summary>Consulter les prix, volumes et VWAP calculées</summary><div class="m13x-table-wrap"><table class="m13x-data-table"><caption>Prix typique pondéré par le volume, pour chaque bougie.</caption><thead><tr><th>Heure</th><th>Clôture</th><th>Volume</th><th>VWAP jour</th><th>VWAP semaine</th></tr></thead><tbody id="m13x-vwap-data"></tbody></table></div></details><p id="m13x-vwap-status" class="m13x-live-note" role="status" aria-live="polite"></p><div class="m13x-legend"><span><i class="is-vwap-day"></i> VWAP journalière</span><span><i class="is-vwap-week"></i> VWAP hebdomadaire</span><span><i class="is-price-up"></i> / <i class="is-price-down"></i> Chandeliers fictifs</span></div><p class="m13x-footnote">Formule pédagogique : VWAP = somme(prix typique × volume) / somme(volume), avec prix typique = (plus haut + plus bas + clôture) / 3. La source de prix, le fuseau et la définition de la session peuvent varier. Les bandes éventuelles sont des calculs supplémentaires, pas la VWAP elle-même. <a href="https://www.tradingview.com/support/solutions/43000502018-volume-weighted-average-price-vwap/" target="_blank" rel="noopener noreferrer">Méthode et ancrages — TradingView</a>.</p></div>`;
  }

  function profileTpoPanelHTML() {
    return `<div class="m13x-panel" id="m13x-profile-tpo-visual"><div class="m13x-panel-head"><div><span class="m13x-eyebrow">DEUX DISTRIBUTIONS, DEUX MESURES</span><h3>Volume Profile et TPO côte à côte</h3></div><span class="m13x-chip">Même échelle de prix</span></div><p class="m13x-explain">À gauche, la longueur de chaque barre indique le volume échangé à ce prix. À droite, chaque lettre indique un bloc de temps pendant lequel le prix a été observé à ce niveau. Le Volume Profile répond à « combien d'unités ont été échangées ici ? » ; le TPO répond à « pendant combien de blocs le prix a-t-il été présent ici ? ». Une forme peut se ressembler, mais les deux profils ne mesurent pas la même chose.</p><div class="m13x-control-row m13x-value-area-control"><label for="m13x-va-percent">Part du volume visée pour la Value Area</label><input id="m13x-va-percent" type="range" min="50" max="85" step="5" value="70"><output id="m13x-va-output" for="m13x-va-percent">70 % demandé</output></div><div class="m13x-profile-grid"><section><h4>Volume Profile</h4><p>Volume réellement échangé par niveau (ici synthétique).</p><div id="m13x-profile-chart" class="m13x-chart-frame"></div><details class="m13x-data-details"><summary>Afficher les volumes par niveau</summary><div class="m13x-table-wrap"><table class="m13x-data-table"><thead><tr><th>Prix (USDT)</th><th>Volume</th><th>Dans la Value Area</th></tr></thead><tbody id="m13x-profile-data"></tbody></table></div></details></section><section><h4>TPO · Time Price Opportunity</h4><p>Blocs de temps durant lesquels le prix a été observé.</p><div id="m13x-tpo-chart" class="m13x-chart-frame"></div><details class="m13x-data-details"><summary>Afficher les blocs TPO par niveau</summary><div class="m13x-table-wrap"><table class="m13x-data-table"><thead><tr><th>Prix (USDT)</th><th>Blocs présents</th><th>Nombre de blocs</th></tr></thead><tbody id="m13x-tpo-data"></tbody></table></div></details></section></div><p id="m13x-va-summary" class="m13x-live-note" role="status" aria-live="polite"></p><p class="m13x-footnote">Le POC est le prix où le volume du profil est le plus élevé. La Value Area est la plage de prix qui contient la part de volume sélectionnée ; VAH en est la borne haute et VAL la borne basse. Ici, l'algorithme part du POC puis ajoute les niveaux adjacents les plus volumineux jusqu'à atteindre ou dépasser la cible : c'est une convention pédagogique, pas une règle universelle. Les volumes par prix sont une répartition fictive des 2 195 unités agrégées sur les 12 bougies ; les chandeliers OHLC seuls ne permettent pas de reconstituer cette répartition exacte. Le TPO compte des présences par blocs de temps, pas des unités échangées. <a href="https://www.tradingview.com/support/solutions/43000502040-volume-profile-indicators-basic-concepts/" target="_blank" rel="noopener noreferrer">Définitions et méthode — Volume Profile</a> · <a href="https://www.tradingview.com/support/solutions/43000725590-time-price-opportunity-charts-explained/" target="_blank" rel="noopener noreferrer">Définition — TPO</a>.</p></div>`;
  }

  function enhanceChapterHtml(html) {
    const insertBefore = (source, marker, content, name) => {
      if (!source.includes(marker)) throw new Error(`Chapter 13 insertion marker missing: ${name}`);
      return source.replace(marker, content + marker);
    };
    let result = html;
    result = insertBefore(result, '<div class="m13-terminal">', `<div class="m13x-panel" id="m13x-depth-visual"><div class="m13x-panel-head"><div><span class="m13x-eyebrow">CARNET INITIAL · DONNÉES FICTIVES</span><h3>La profondeur cumulée</h3></div><span class="m13x-chip">Depth of Market</span></div><p class="m13x-explain">Un niveau donne la quantité affichée à un prix. La profondeur cumulée additionne les quantités rencontrées à mesure que l'on s'éloigne du meilleur prix. Les barres ne représentent pas des transactions déjà réalisées.</p><div id="m13x-depth-chart" class="m13x-chart-frame"></div><p class="m13x-footnote">Observe ensuite le simulateur du carnet : un ordre au marché consomme les niveaux opposés disponibles. Un gros ordre affiché peut être modifié ou annulé avant d'être exécuté.</p></div>`, "depth");
    result = insertBefore(result, '<div class="m13-tape-example">', tapePanelHTML(), "tape");
    const oldTapeStart = result.indexOf('<div class="m13-tape-example">');
    const oldTapeEnd = result.indexOf('  <p>On parle d’achat agressif', oldTapeStart);
    if (oldTapeStart >= 0 && oldTapeEnd > oldTapeStart) result = result.slice(0, oldTapeStart) + result.slice(oldTapeEnd);
    result = insertBefore(result, '<div class="m13-footprint">', footprintPanelHTML(), "footprint");
    // La visualisation SVG et son tableau accessible remplacent l'ancien
    // mini-tableau, qui utilisait un second exemple non synchronisé.
    const oldFootprintStart = result.indexOf('<div class="m13-footprint">');
    const oldFootprintEnd = result.indexOf('  <p>Le <strong>POC</strong>', oldFootprintStart);
    if (oldFootprintStart >= 0 && oldFootprintEnd > oldFootprintStart) {
      result = result.slice(0, oldFootprintStart) + result.slice(oldFootprintEnd);
    }
    result = insertBefore(result, '<div class="m13-lab" id="m13-delta-lab">', cvdPanelHTML(), "cvd");
    const oldDeltaStart = result.indexOf('<div class="m13-lab" id="m13-delta-lab">');
    const oldDeltaEnd = result.indexOf('  <p>La classification peut être estimée', oldDeltaStart);
    if (oldDeltaStart >= 0 && oldDeltaEnd > oldDeltaStart) {
      result = result.slice(0, oldDeltaStart) + '<p class="m13x-footnote">Le graphique ci-dessus utilise le même jeu de données que la première bougie et le footprint. Le texte qui suit explique pourquoi un autre fournisseur ou une autre méthode peut produire des valeurs différentes.</p>\n' + result.slice(oldDeltaEnd);
    }
    result = insertBefore(result, '<div class="m13-lab" id="m13-oi-lab">', oiPanelHTML() + liquidationPanelHTML(), "oi and liquidation heatmap");
    result = insertBefore(result, '<p>Le <strong>TPO</strong>', vwapPanelHTML() + '<p>Le <strong>TPO</strong>', "vwap");
    result = insertBefore(result, '<div class="lesson-callout lesson-callout-muted"><strong>Ne pas confondre les couches</strong>', profileTpoPanelHTML(), "profile-tpo");

    // Les graphiques de tape et de footprint décrivent exactement la première
    // bougie de la série prix/volume. Le profil de volume reprend le même total.
    const tapeVolume = sum(TAPE_TRADES.map(trade => trade.quantity));
    const tapeBuy = sum(TAPE_TRADES.filter(trade => trade.aggressor === "buy").map(trade => trade.quantity));
    const tapeSell = sum(TAPE_TRADES.filter(trade => trade.aggressor === "sell").map(trade => trade.quantity));
    const profileVolume = sum(PROFILE_LEVELS.map(row => row.volume));
    const marketVolume = sum(BARS.map(bar => bar.volume));
    if (tapeVolume !== BARS[0].volume || tapeBuy !== BARS[0].buy || tapeSell !== BARS[0].sell || profileVolume !== marketVolume) {
      throw new Error("Chapter 13 synthetic dataset is not synchronized.");
    }
    return result;
  }

  function initializeChapter13() {
    if (!document.querySelector("#lesson-content #m13x-depth-visual")) return;
    mountCharts();
  }

  if (typeof module !== "undefined" && module.exports) module.exports = API;

  if (typeof window !== "undefined") {
    window.ATLAS_CH13_VISUALS = API;
    const chapter = window.ATLAS_LESSONS && window.ATLAS_LESSONS["13"];
    if (chapter && typeof chapter.html === "string" && !chapter.html.includes("m13x-depth-visual")) {
      chapter.html = enhanceChapterHtml(chapter.html);
    }
    const previousInitializer = window.initMarketsLessonInteractions;
    window.initMarketsLessonInteractions = function (chapterNumber) {
      if (typeof previousInitializer === "function") previousInitializer(chapterNumber);
      if (chapterNumber === 13) initializeChapter13();
    };
  }
})(typeof globalThis !== "undefined" ? globalThis : this);