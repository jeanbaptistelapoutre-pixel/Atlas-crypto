"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const chapter5Transaction = require("./chapter5-transactions.js");
const chapter6Gas = require("./chapter6-gas.js");

const root = __dirname;
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

function loadLessonRegistry() {
  const window = { ATLAS_LESSONS: {} };
  for (const file of [
    "lessons.js",
    "lessons-ecosystem.js",
    "lessons-candles.js",
    "lessons-markets.js",
  ]) {
    // The lesson bundles register data only; the browser is not needed here.
    new Function("window", read(file))(window);
  }
  return window.ATLAS_LESSONS;
}

test("the 25-chapter JSON catalogue and JavaScript catalogue stay synchronized", () => {
  const jsonCatalogue = JSON.parse(read("chapitres.json"));
  assert.equal(jsonCatalogue.length, 25);

  const context = {};
  vm.runInNewContext(
    read("data.js") + "\n; globalThis.__atlasChapters = CHAPTERS;",
    context,
    { filename: "data.js" },
  );
  const jsCatalogue = JSON.parse(JSON.stringify(context.__atlasChapters));

  assert.equal(jsCatalogue.length, 25);
  assert.deepEqual(
    jsCatalogue.map(({ part, title, lead, detail, focus, caution }) => ({
      part, title, lead, detail, focus, caution,
    })),
    jsonCatalogue.map(({ part, title, lead, detail, focus, caution }) => ({
      part, title, lead, detail, focus, caution,
    })),
  );
  assert.equal(new Set(jsonCatalogue.map((chapter) => chapter.title)).size, 25);
  assert.deepEqual(
    [...new Set(jsonCatalogue.map((chapter) => chapter.part))].sort(),
    ["Écosystème", "Fondations", "Marchés", "Sécurité & avenir", "Trading"].sort(),
  );
});

test("all nine deep-course modules load and their table-of-contents anchors exist", () => {
  const registry = loadLessonRegistry();
  const ids = Object.keys(registry).sort((a, b) => Number(a) - Number(b));
  assert.deepEqual(ids, ["1", "2", "3", "4", "5", "6", "11", "12", "13"]);

  for (const id of ids) {
    const lesson = registry[id];
    assert.ok(Number(id) >= 1 && Number(id) <= 25, `Invalid course id ${id}`);
    assert.ok(Number.isInteger(lesson.minutes) && lesson.minutes > 0, `Missing duration for ${id}`);
    assert.ok(Array.isArray(lesson.objectives) && lesson.objectives.length > 0, `Missing objectives for ${id}`);
    assert.ok(Array.isArray(lesson.toc) && lesson.toc.length > 0, `Missing table of contents for ${id}`);
    assert.equal(typeof lesson.html, "string", `Missing HTML for ${id}`);

    const sectionIds = [...lesson.html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(sectionIds).size, sectionIds.length, `Duplicate section IDs in course ${id}`);
    for (const [anchor] of lesson.toc) {
      assert.ok(sectionIds.includes(anchor), `Broken table-of-contents anchor #${anchor} in course ${id}`);
    }
  }
});


test("chapter 5 case-study cards keep labels and titles in separate responsive columns", () => {
  const css = read("foundations-courses.css");
  const articleRule = css.match(/#lesson-content \.ch5-case-steps article\{([^}]+)\}/);
  const labelRule = css.match(/#lesson-content \.ch5-case-steps article>span\{([^}]+)\}/);
  assert.ok(articleRule, "Missing desktop case-card layout");
  assert.ok(labelRule, "Missing case-card label layout");
  assert.match(articleRule[1], /display:grid/);
  assert.match(articleRule[1], /grid-template-columns:minmax\(205px,220px\) minmax\(0,1fr\)/);
  assert.match(labelRule[1], /position:static/);
  assert.match(labelRule[1], /grid-column:1/);
  assert.match(labelRule[1], /grid-row:1 \/ span 2/);

  const mobileStart = css.lastIndexOf("@media(max-width:760px){");
  const mobileEnd = css.indexOf("\n}", mobileStart);
  assert.ok(mobileStart >= 0 && mobileEnd > mobileStart, "Missing chapter 5 mobile breakpoint");
  const mobileRule = css.slice(mobileStart, mobileEnd);
  assert.match(mobileRule, /ch5-case-steps article\{grid-template-columns:minmax\(0,1fr\)/);
  assert.match(mobileRule, /ch5-case-steps b,#lesson-content \.ch5-case-steps p\{grid-column:1/);
});

test("chapter 5 fee calculator matches the two-input/two-output teaching example", () => {
  const result = chapter5Transaction.calculateBitcoinFee("0.009", "20");
  assert.equal(result.valid, true);
  assert.equal(result.totalInputSats, 1400000);
  assert.equal(result.estimatedVsize, 209);
  assert.equal(result.paymentSats, 900000);
  assert.equal(result.feeSats, 4180);
  assert.equal(result.changeSats, 495820);

  const exactFit = chapter5Transaction.calculateBitcoinFee("0.01395820", "20");
  assert.equal(exactFit.valid, true);
  assert.equal(exactFit.changeSats, 0);

  const insufficient = chapter5Transaction.calculateBitcoinFee("0.01399999", "20");
  assert.equal(insufficient.valid, true);
  assert.ok(insufficient.changeSats < 0);
});

test("chapter 5 fee calculator rejects values outside the controls' declared limits", () => {
  for (const [amount, rate] of [
    ["0.00099999", "20"],
    ["0.014", "20"],
    ["0.009", "0"],
    ["0.009", "200.5"],
    ["0.009", "201"],
    ["", "20"],
  ]) {
    assert.equal(
      chapter5Transaction.calculateBitcoinFee(amount, rate).valid,
      false,
      "Unexpectedly accepted amount=" + amount + ", fee rate=" + rate,
    );
  }
});

test("chapter 5 keeps the beginner glossary, advanced terms, and quiz coherent", () => {
  const chapter = loadLessonRegistry()["5"];
  assert.equal(chapter.minutes, 30);
  assert.ok(chapter.html.includes("209 vB × 20 sat/vB = 4 180 satoshis"));
  assert.ok(chapter.html.includes("0,00495820 BTC"));
  assert.ok(chapter.html.includes("modèle de comptes et un état partagé"));

  const essentialStart = chapter.html.indexOf('<div class="btc-glossary ch5-glossary-essential">');
  const essentialEnd = chapter.html.indexOf("</div>", essentialStart);
  const essential = chapter.html.slice(essentialStart, essentialEnd);
  const advancedStart = chapter.html.indexOf('<div class="btc-glossary ch5-glossary-advanced">');
  const advancedEnd = chapter.html.indexOf("</div>", advancedStart);
  const advanced = chapter.html.slice(advancedStart, advancedEnd);
  assert.ok(essentialStart >= 0, "Missing essential glossary");
  assert.ok(advancedStart >= 0, "Missing advanced glossary");
  assert.equal([...essential.matchAll(/<details>/g)].length, 11);
  assert.equal([...advanced.matchAll(/<details>/g)].length, 9);

  const questions = [...chapter.html.matchAll(/<article class="quiz-question" data-question>([\s\S]*?)<\/article>/g)]
    .map((match) => match[1]);
  assert.equal(questions.length, 10);
  questions.forEach((question, index) => {
    const choices = [...question.matchAll(/data-correct="(?:true|false)"/g)];
    const correct = [...question.matchAll(/data-correct="true"/g)];
    const explanations = [...question.matchAll(/data-explanation="[^"]+"/g)];
    assert.equal(choices.length, 3, "Question " + (index + 1) + " must have 3 choices");
    assert.equal(correct.length, 1, "Question " + (index + 1) + " must have exactly one correct choice");
    assert.equal(explanations.length, 3, "Question " + (index + 1) + " must explain every choice");
  });
});

test("the chapter 5 calculator helper is loaded before app.js", () => {
  const index = read("index.html");
  assert.ok(index.indexOf('src="chapter5-transactions.js"') < index.indexOf('src="app.js"'));
  assert.ok(fs.existsSync(path.join(root, "chapter5-transactions.js")));
});


test("chapter 6 gas calculator matches the teaching example", () => {
  const result = chapter6Gas.calculateEthereumGasFee("50000", "20", "2");
  assert.equal(result.valid, true);
  assert.equal(result.gasUsed, 50000);
  assert.equal(result.totalPriceGwei, 22);
  assert.equal(result.totalFeeGwei, 1100000);
  assert.equal(result.totalFeeEth, 0.0011);
  assert.equal(result.baseFeeBurnedEth, 0.001);
  assert.equal(result.priorityFeeEth, 0.0001);
});

test("chapter 6 gas calculator rejects blank, out-of-range, and off-step values", () => {
  for (const [gas, base, tip] of [
    ["", "20", "2"],
    ["50000", "", "2"],
    ["50000", "20", ""],
    ["20000", "20", "2"],
    ["50001", "20", "2"],
    ["1001000", "20", "2"],
    ["50000", "-0.1", "2"],
    ["50000", "1000.1", "2"],
    ["50000", "20.05", "2"],
    ["50000", "20", "100.1"],
    ["50000", "20", "101"],
  ]) {
    assert.equal(
      chapter6Gas.calculateEthereumGasFee(gas, base, tip).valid,
      false,
      "Unexpectedly accepted gas=" + gas + ", base=" + base + ", priority=" + tip,
    );
  }
});

test("chapter 6 keeps the main glossary concise and its 11 advanced terms optional", () => {
  const chapter = loadLessonRegistry()["6"];
  assert.equal(chapter.minutes, 30);
  assert.equal(chapter.objectives.length, 7);
  assert.equal(chapter.toc.length, 13);
  assert.ok(chapter.html.includes("30 min environ"));
  assert.ok(chapter.html.includes("preuve d’enjeu et finalité"));
  assert.ok(chapter.html.includes("EIP-7702"));
  assert.ok(chapter.html.includes("maxPriorityFeePerGas"));

  const essentialStart = chapter.html.indexOf('<div class="btc-glossary e6-glossary-essential">');
  const advancedStart = chapter.html.indexOf('<div class="btc-glossary e6-glossary-advanced">');
  assert.ok(essentialStart >= 0, "Missing essential glossary");
  assert.ok(advancedStart > essentialStart, "Missing optional technical glossary");
  const essentialEnd = chapter.html.indexOf("</div>", essentialStart);
  const advancedEnd = chapter.html.indexOf("</div>", advancedStart);
  const essential = chapter.html.slice(essentialStart, essentialEnd);
  const advanced = chapter.html.slice(advancedStart, advancedEnd);
  assert.equal([...essential.matchAll(/<details>/g)].length, 14);
  assert.equal([...advanced.matchAll(/<details>/g)].length, 11);

  const questions = [...chapter.html.matchAll(/<article class="quiz-question" data-question>([\s\S]*?)<\/article>/g)]
    .map((match) => match[1]);
  assert.equal(questions.length, 10);
  questions.forEach((question, index) => {
    const choices = [...question.matchAll(/data-correct="(?:true|false)"/g)];
    const correct = [...question.matchAll(/data-correct="true"/g)];
    const explanations = [...question.matchAll(/data-explanation="[^"]+"/g)];
    assert.equal(choices.length, 3, "Question " + (index + 1) + " must have 3 choices");
    assert.equal(correct.length, 1, "Question " + (index + 1) + " must have exactly one correct choice");
    assert.equal(explanations.length, 3, "Question " + (index + 1) + " must explain every choice");
  });
});

test("chapter 6 case-study cards use non-overlapping desktop and mobile layouts", () => {
  const css = read("ecosystem-courses.css");
  const articleRule = css.match(/#lesson-content \.e6-case-steps article\{([^}]+)\}/);
  const labelRule = css.match(/#lesson-content \.e6-case-steps article>span\{([^}]+)\}/);
  assert.ok(articleRule, "Missing desktop case-card layout");
  assert.ok(labelRule, "Missing case-card label layout");
  assert.match(articleRule[1], /display:grid/);
  assert.match(articleRule[1], /grid-template-columns:minmax\(118px,132px\) minmax\(0,1fr\)/);
  assert.match(labelRule[1], /position:static/);
  assert.match(labelRule[1], /grid-column:1/);
  assert.match(labelRule[1], /grid-row:1 \/ span 2/);

  const mobileStart = css.lastIndexOf("@media(max-width:760px){");
  const mobileEnd = css.indexOf("\n}", mobileStart);
  assert.ok(mobileStart >= 0 && mobileEnd > mobileStart, "Missing 760px responsive breakpoint");
  const mobileRule = css.slice(mobileStart, mobileEnd);
  assert.match(mobileRule, /e6-case-steps article\{grid-template-columns:minmax\(0,1fr\)/);
  assert.match(mobileRule, /e6-case-steps b,#lesson-content \.e6-case-steps p\{grid-column:1/);
});

test("chapter 6 calculator helper is loaded before app.js", () => {
  const index = read("index.html");
  assert.ok(index.indexOf('src="chapter6-gas.js"') < index.indexOf('src="app.js"'));
  assert.ok(fs.existsSync(path.join(root, "chapter6-gas.js")));
});

test("chapter 13 keeps its 13-question quiz internally consistent", () => {
  const registry = loadLessonRegistry();
  const chapter = registry["13"];
  assert.equal(chapter.minutes, 50);
  assert.equal(chapter.objectives.length, 8);
  assert.equal(chapter.toc.length, 15);

  const questions = [...chapter.html.matchAll(
    /<article class="quiz-question" data-question>([\s\S]*?)<\/article>/g,
  )].map((match) => match[1]);
  assert.equal(questions.length, 13);

  questions.forEach((question, index) => {
    const choices = [...question.matchAll(/data-correct="(?:true|false)"/g)];
    const correct = [...question.matchAll(/data-correct="true"/g)];
    const explanations = [...question.matchAll(/data-explanation="[^"]+"/g)];
    assert.equal(choices.length, 3, `Question ${index + 1} must have 3 choices`);
    assert.equal(correct.length, 1, `Question ${index + 1} must have exactly one correct choice`);
    assert.equal(explanations.length, 3, `Question ${index + 1} must explain every choice`);
  });

  for (const concept of [
    "Volume Profile",
    "POC",
    "VPOC",
    "VAH",
    "VAL",
    "VWAP",
    "TPO",
    "CVD Spot",
    "CVD (3 venues)",
  ]) {
    assert.ok(chapter.html.includes(concept), `Chapter 13 is missing ${concept}`);
  }
});

test("the chapter 13 stylesheet is linked by the main site", () => {
  const index = read("index.html");
  assert.match(index, /href="microstructure-courses\.css"/);
  assert.ok(fs.existsSync(path.join(root, "microstructure-courses.css")));
});
