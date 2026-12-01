"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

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
