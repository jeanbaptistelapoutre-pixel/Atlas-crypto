"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const visuals = require("./chapter13-visualizations.js");

test("the synthetic market dataset is internally consistent", () => {
  assert.equal(visuals.bars.length, 12);
  assert.equal(visuals.bars[0].volume, visuals.trades.reduce((total, trade) => total + trade.quantity, 0));
  assert.deepEqual(
    [visuals.bars[0].open, visuals.bars[0].high, visuals.bars[0].low, visuals.bars[0].close],
    [visuals.footprintOHLC.open, visuals.footprintOHLC.high, visuals.footprintOHLC.low, visuals.footprintOHLC.close],
  );
  assert.equal(visuals.profileLevels.reduce((total, row) => total + row.volume, 0), visuals.bars.reduce((total, bar) => total + bar.volume, 0));
  for (const bar of visuals.bars) {
    assert.equal(bar.buy + bar.sell, bar.volume);
    assert.equal(bar.estimatedBuy + (bar.volume - bar.estimatedBuy), bar.volume);
    assert.ok(bar.low <= Math.min(bar.open, bar.close));
    assert.ok(bar.high >= Math.max(bar.open, bar.close));
  }
});

test("the tape aggregates into the displayed footprint candle", () => {
  const rows = visuals.computeFootprint(visuals.trades);
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const buy = rows.reduce((sum, row) => sum + row.ask, 0);
  const sell = rows.reduce((sum, row) => sum + row.bid, 0);
  assert.equal(visuals.trades.length, 8);
  assert.equal(total, 25);
  assert.equal(buy, 18);
  assert.equal(sell, 7);
  assert.equal(buy - sell, 11);
  assert.equal(rows.reduce((best, row) => row.total > best.total ? row : best, rows[0]).price, 100.15);
  assert.deepEqual(rows.map(row => row.price), [100.20, 100.15, 100.10, 100.05]);
});

test("weekly and daily VWAPs are calculated from price typical weighted by volume", () => {
  const weekly = visuals.computeVWAP(visuals.bars, "weekly");
  const daily = visuals.computeVWAP(visuals.bars, "daily");
  assert.equal(weekly.length, 12);
  assert.equal(daily.length, 12);
  const first = visuals.bars[0];
  const typical = (first.high + first.low + first.close) / 3;
  assert.ok(Math.abs(weekly[0].value - typical) < 1e-10);
  assert.ok(Math.abs(daily[6].value - ((visuals.bars[6].high + visuals.bars[6].low + visuals.bars[6].close) / 3)) < 1e-10);
  assert.notEqual(daily[6].value, weekly[6].value);
});

test("CVD resets only when the daily anchor changes", () => {
  const weekly = visuals.computeCVD(visuals.bars, "weekly", "provided");
  const daily = visuals.computeCVD(visuals.bars, "daily", "provided");
  assert.equal(weekly.at(-1).cvd, 121);
  assert.equal(daily[5].cvd, -9);
  assert.equal(daily[6].cvd, 40);
  assert.equal(daily.at(-1).cvd, 130);
  assert.notEqual(visuals.computeCVD(visuals.bars, "weekly", "estimated").at(-1).cvd, weekly.at(-1).cvd);
});

test("Value Area starts at the POC and covers at least the requested share", () => {
  const area = visuals.computeValueArea(visuals.profileLevels, 70);
  assert.equal(area.poc, 100.15);
  assert.equal(area.total, 2195);
  assert.ok(area.coverage >= 70);
  assert.ok(area.val <= area.poc && area.poc <= area.vah);
  assert.ok(area.includedPrices.includes(area.poc));
});

test("TPO counts time blocks, not traded volume", () => {
  const tpo = visuals.computeTPO(visuals.tpoBlocks, visuals.profileLevels.map(row => row.price));
  assert.equal(tpo.length, 10);
  assert.equal(tpo.find(row => row.price === 100.05).letters.length, 4);
  assert.deepEqual(tpo.find(row => row.price === 100.30).letters, ["D"]);
  assert.deepEqual(tpo.find(row => row.price === 100.35).letters, ["D"]);
  assert.notEqual(tpo.find(row => row.price === 100.30).letters.length, visuals.profileLevels.find(row => row.price === 100.30).volume);
});

test("the four synchronized Futures CVD / Open Interest scenarios use signed changes and preserve interpretation limits", () => {
  assert.deepEqual(Object.keys(visuals.oiScenarios).sort(), ["down-down", "down-up", "up-down", "up-up"]);
  for (const [key, scenario] of Object.entries(visuals.oiScenarios)) {
    const rows = visuals.computeOISynchronization(key);
    assert.equal(rows.length, 8);
    assert.equal(rows[0].deltaOI, scenario.oi[0] - scenario.oiInitial);
    assert.equal(rows[0].oiPrevious, scenario.oiInitial);
    for (let index = 1; index < rows.length; index += 1) assert.equal(rows[index].oiPrevious, rows[index - 1].oi);
    assert.ok(rows.every(row => Number.isFinite(row.deltaOIPercent)));
    assert.equal(Math.sign(rows.at(-1).cvd), key.startsWith("up-") ? 1 : -1);
    assert.equal(Math.sign(rows.at(-1).deltaOI), key.endsWith("-up") ? 1 : -1);
    assert.match(scenario.interpretation, /compatible/i);
    assert.match(scenario.interpretation, /ne permet pas|ne révèle pas|ne permet pas de confirmer/i);
  }
  const svg = visuals.renderOISVG("up-up");
  for (const label of ["CVD FUTURES", "VARIATION D'OPEN INTEREST", "FUNDING", "T1", "T8"]) {
    assert.ok(svg.includes(label), "Missing synchronized panel label: " + label);
  }
  assert.ok(svg.includes("#20c997"), "positive OI changes should use the trading green");
  const contracting = visuals.renderOISVG("up-down");
  assert.ok(contracting.includes("#ff5b73"), "negative OI changes should use the trading red");

});

test("liquidation heatmap is a time-price matrix with relative model intensity, not liquidation amounts", () => {
  const heatmap = visuals.computeLiquidationHeatmap();
  assert.equal(heatmap.times.length, 12);
  assert.equal(heatmap.levels.length, 17);
  assert.equal(heatmap.values.length, 17);
  assert.ok(heatmap.values.every(row => row.length === 12));
  assert.equal(Math.max(...heatmap.values.flat()), 100);
  assert.ok(new Set(heatmap.values.flat()).size > 10, "the map should show more than a single uniform intensity");
  assert.ok(heatmap.values.flat().every(value => value >= 0 && value <= 100));
  assert.notEqual(visuals.liquidationColor(0), visuals.liquidationColor(100));
  const svg = visuals.renderLiquidationHeatmapSVG();
  assert.ok(svg.includes('viewBox="0 0 940 430"'));
  assert.ok(svg.includes("INTENSITÉ RELATIVE DES ZONES"));
  assert.ok(svg.includes("Chandeliers superposés"));
  assert.ok(svg.includes("pas un montant liquidé"));
  assert.ok(svg.includes("intensité relative issue d'un modèle synthétique"));
  assert.ok(svg.includes("m13x-liq-gradient"));
});

test("the enhanced lesson integrates all visual panels and keeps the existing order/OI labs", () => {
  const fixture = [
    '<div class="m13-terminal"></div>',
    '<div id="m13-order-sim"></div>',
    '<div class="m13-tape-example"></div>',
    '  <p>On parle d’achat agressif lorsque le participant consomme le prix ask.</p>',
    '<div class="m13-footprint"></div>',
    '  <p>Le <strong>POC</strong> désigne le niveau de prix où le volume total est le plus élevé.</p>',
    '<div class="m13-lab" id="m13-delta-lab"></div>',
    '  <p>La classification peut être estimée à partir des mouvements intrabarres.</p>',
    '<div class="m13-lab" id="m13-oi-lab"></div>',
    '<p>Le <strong>TPO</strong> représente le temps passé à chaque prix.</p>',
    '<div class="lesson-callout lesson-callout-muted"><strong>Ne pas confondre les couches</strong></div>'
  ].join("\n");
  const enhanced = visuals.enhanceChapterHtml(fixture);
  for (const id of [
    "m13x-depth-visual", "m13x-tape-visual", "m13x-footprint-visual",
    "m13x-cvd-visual", "m13x-cvd-scope-chart", "m13x-oi-visual", "m13x-liquidation-visual", "m13x-vwap-visual", "m13x-profile-tpo-visual"
  ]) assert.ok(enhanced.includes(`id=\"${id}\"`), `Missing panel ${id}`);
  assert.ok(enhanced.includes('id=\"m13-order-sim\"'));
  assert.ok(enhanced.includes('id=\"m13-oi-lab\"'));
  assert.ok(enhanced.includes("OI précédent"), "the OI table should show the previous observation used as the delta baseline");
  assert.ok(!enhanced.includes('id=\"m13-delta-lab\"'));
  assert.ok(!enhanced.includes('class=\"m13-footprint\"'));
  assert.ok(!enhanced.includes('class=\"m13-tape-example\"'));
});

test("the footprint SVG keeps its complete delta column and candle OHLC labels in view", () => {
  const svg = visuals.renderFootprintSVG();
  assert.ok(svg.includes('viewBox="0 0 830 325"'));
  assert.ok(svg.includes("BOUGIE"));
  assert.ok(svg.includes("BID · VENTE AGRESSIVE"));
  assert.ok(svg.includes("ASK · ACHAT AGRESSIF"));
  assert.ok(svg.includes("DELTA"));
  assert.ok(svg.includes("Delta total : +11 unités"));
  assert.ok(svg.includes("O 100,05"));
  assert.ok(svg.includes("C 100,15"));
});

test("the Volume Profile labels POC, VAH and VAL while TPO shows time blocks", () => {
  const result = visuals.renderProfileTPO(70);
  assert.ok(result.volume.includes(">POC</text>"));
  assert.ok(result.volume.includes(">VAH</text>"));
  assert.ok(result.volume.includes(">VAL</text>"));
  assert.ok(result.tpo.includes("A 09:00 · B 09:15 · C 09:30 · D 09:45"));
  assert.ok(result.tpo.includes("1 bloc"));
  assert.ok(result.volume.includes('viewBox="0 0 430 460"'));
});

test("VWAP and Open Interest graphics expose labelled time and price axes", () => {
  const vwap = visuals.renderVWAPSVG(true, true);
  assert.ok(vwap.includes("100,30"));
  assert.ok(vwap.includes("100,00"));
  assert.ok(vwap.includes("Nouvelle session"));
  const oi = visuals.renderOISVG("down-up");
  for (const label of ["T1", "T8", "PRIX DU CONTRAT", "CVD FUTURES", "VARIATION D'OPEN INTEREST", "FUNDING"]) {
    assert.ok(oi.includes(label), `Missing OI chart label: ${label}`);
  }
});

test("beginner panels provide expandable tables and explicitly qualify synthetic profile allocation", () => {
  const fixture = [
    '<div class="m13-terminal"></div>',
    '<div class="m13-order-sim"></div>',
    '<div class="m13-tape-example"></div>',
    '  <p>On parle d’achat agressif lorsque le participant consomme le prix ask.</p>',
    '<div class="m13-footprint"></div>',
    '  <p>Le <strong>POC</strong> désigne le niveau de prix où le volume total est le plus élevé.</p>',
    '<div class="m13-lab" id="m13-delta-lab"></div>',
    '  <p>La classification peut être estimée à partir des mouvements intrabarres.</p>',
    '<div class="m13-lab" id="m13-oi-lab"></div>',
    '<p>Le <strong>TPO</strong> représente le temps passé à chaque prix.</p>',
    '<div class="lesson-callout lesson-callout-muted"><strong>Ne pas confondre les couches</strong></div>'
  ].join("\n");
  const html = visuals.enhanceChapterHtml(fixture);
  for (const id of ["m13x-cvd-data", "m13x-oi-data", "m13x-vwap-data", "m13x-profile-data", "m13x-tpo-data"]) {
    assert.ok(html.includes(`id="${id}"`), `Missing accessible chart data table ${id}`);
  }
  assert.ok(html.includes("les chandeliers OHLC seuls ne permettent pas de reconstituer"));
});

test("VWAP is volume-weighted rather than a simple average", () => {
  const bars = [
    { high: 101, low: 99, close: 100, volume: 1, session: 1 },
    { high: 103, low: 101, close: 102, volume: 3, session: 1 }
  ];
  const values = visuals.computeVWAP(bars, "weekly");
  const expected = ((100 * 1) + ((103 + 101 + 102) / 3 * 3)) / 4;
  assert.ok(Math.abs(values[1].value - expected) < 1e-10);
  assert.notEqual(values[1].value, (100 + 102) / 2);
});


test("the example explicitly demonstrates a price / CVD divergence without treating it as a signal", () => {
  const weekly = visuals.computeCVD(visuals.bars, "weekly", "provided");
  const estimated = visuals.computeCVD(visuals.bars, "weekly", "estimated");
  assert.ok(visuals.bars[11].high > visuals.bars[9].high, "the final price high should exceed the earlier high");
  assert.ok(weekly[11].cvd < weekly[9].cvd, "provided-side CVD should retreat from its earlier high");
  assert.ok(estimated[11].cvd < estimated[9].cvd, "estimated-side CVD should also show the illustrative retreat");
  const svg = visuals.renderCvdSVG("provided", "weekly").svg;
  assert.ok(svg.includes("Nouveau sommet du prix"));
  assert.ok(svg.includes("CVD en retrait"));
});


test("Spot and derivatives CVD scope example is normalized, labelled and intentionally non-comparable", () => {
  const scope = visuals.cvdScopeExample;
  assert.equal(scope.labels.length, 8);
  assert.equal(scope.spot.length, 8);
  assert.equal(scope.derivatives.length, 8);
  assert.equal(scope.spot[0], 0);
  assert.equal(scope.derivatives[0], 0);
  assert.ok(scope.spot.at(-1) > 0);
  assert.ok(scope.derivatives.at(-1) < 0);
  const svg = visuals.renderCVDScopeSVG();
  assert.ok(svg.includes("INDICES NORMALISÉS"));
  assert.ok(svg.includes("sans unité"));
  assert.ok(svg.includes("CVD Spot"));
  assert.ok(svg.includes("CVD agrégé dérivés"));
});


// These integration checks run in the repository CI, where the complete site
// source is present next to this test. They are skipped only when this test
// file is executed as a standalone snapshot outside the repository.
const repositoryRoot = __dirname;
const lessonSourcePath = path.join(repositoryRoot, "lessons-markets.js");
const pageSourcePath = path.join(repositoryRoot, "index.html");
if (fs.existsSync(lessonSourcePath) && fs.existsSync(pageSourcePath)) {
  test("the real chapter 13 HTML is enhanced without changing chapter 11 or its quiz", () => {
    const context = { window: {} };
    vm.createContext(context);
    vm.runInContext(fs.readFileSync(lessonSourcePath, "utf8"), context, { filename: "lessons-markets.js" });

    const chapter11Before = context.window.ATLAS_LESSONS["11"].html;
    const chapter13Before = context.window.ATLAS_LESSONS["13"].html;
    const chapter13Toc = JSON.stringify(context.window.ATLAS_LESSONS["13"].toc);

    vm.runInContext(fs.readFileSync(path.join(repositoryRoot, "chapter13-visualizations.js"), "utf8"), context, { filename: "chapter13-visualizations.js" });

    const chapter11After = context.window.ATLAS_LESSONS["11"].html;
    const chapter13After = context.window.ATLAS_LESSONS["13"].html;
    assert.equal(chapter11After, chapter11Before, "chapter 11 must remain byte-for-byte unchanged");
    assert.notEqual(chapter13After, chapter13Before, "chapter 13 should receive the new visual panels");
    for (const id of [
      "m13x-depth-visual", "m13x-tape-visual", "m13x-footprint-visual",
      "m13x-cvd-visual", "m13x-cvd-scope-chart", "m13x-oi-visual", "m13x-liquidation-visual",
      "m13x-vwap-visual", "m13x-profile-tpo-visual"
    ]) assert.ok(chapter13After.includes(`id="${id}"`), `The real course is missing ${id}`);
    assert.ok(chapter13After.includes("id=\"m13-order-sim\""), "the existing order-book simulator must remain");
    assert.ok(chapter13After.includes("id=\"m13-oi-lab\""), "the existing OI exercise must remain");
    assert.equal(JSON.stringify(context.window.ATLAS_LESSONS["13"].toc), chapter13Toc, "the existing 15-item table of contents must remain unchanged");
    assert.equal((chapter13After.match(/class=\"quiz-question\" data-question/g) || []).length, 13, "the existing 13-question quiz must remain");
    assert.equal(typeof context.window.initMarketsLessonInteractions, "function", "the existing chapter initializer must remain callable");
  });

  test("index.html loads the new stylesheet and script in the required order", () => {
    const html = fs.readFileSync(pageSourcePath, "utf8");
    const oldStyle = html.indexOf('<link rel="stylesheet" href="microstructure-courses.css">');
    const newStyle = html.indexOf('<link rel="stylesheet" href="chapter13-visualizations.css">');
    const markets = html.indexOf('<script src="lessons-markets.js"></script>');
    const candles = html.indexOf('<script src="lessons-candles.js"></script>');
    const visualScript = html.indexOf('<script src="chapter13-visualizations.js"></script>');
    const app = html.indexOf('<script src="app.js"></script>');
    assert.ok(oldStyle >= 0 && newStyle > oldStyle, "the isolated stylesheet must load after the existing chapter 13 CSS");
    assert.ok(markets >= 0 && candles > markets && visualScript > candles && app > visualScript, "the visual module must load after lesson registration and before app.js");
  });
}