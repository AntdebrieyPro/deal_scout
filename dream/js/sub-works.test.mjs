/*
  SUB-WORKS TESTS: check the sub-categories of a line of works, and the amount that counts.
  Run all the tests of the app with:  node --test

  They load the real files of the app, with invented homes and amounts.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Run the files in a small separate space, in the same order as dream/index.html
const ctx = vm.createContext({ console });
for (const file of [
  "../../js/core/helpers.js",
  "../../js/core/panel.js",
  "../../js/core/listings.js",
  "../../js/homes/homes.js",
  "../../js/homes/simulator-math.js",
  "../../js/homes/simulator-inputs.js",
  "../../js/homes/finance-parts.js",
  "../../js/homes/brussels-map.js",
  "../../js/homes/places.js",
  "./find.js",
  "./needs.js",
  "./home-page.js",
  "./overview.js",
  "./tools.js",
  "./rates.js",
  "./simulations.js",
  "./sim-panels.js",
  "./suggestions.js",
  "./finance.js",
  "./quotes.js",
  "./sub-works.js",
  "./works.js",
  "./visits.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Saving is simulated: change only the app's memory
vm.runInContext(`function setReview(id, patch) { reviews[id] = { ...rv(id), ...patch }; }`, ctx);

// Run a line of code with these reviews, and give back plain data. The home is always h1, and its
// works are the ones of before simulations had a name: their id is the id of the home.
const home = { id: "h1", title: "House in Rue Exemple", price: 400000 };
function run(code, reviews = {}) {
  ctx.example = { home, reviews };
  vm.runInContext(`mode = "home"; props = [example.home]; reviews = example.reviews;`, ctx);
  return JSON.parse(vm.runInContext(`JSON.stringify(${code} ?? null)`, ctx));
}

// Windows with these sub-categories, each one [name, amount], and this total (null = left empty)
const windows = (amount, ...subs) => ({
  id: "w",
  name: "Windows",
  amount,
  source: "guess",
  subs: subs.map(([name, price]) => ({ id: name, name, amount: price })),
});
const front = ["Front windows", 12000];
const rear = ["Rear windows", 8500];
const js = JSON.stringify;

test("Each type of works has sub-categories, always with Workforce at the end, never a price", () => {
  for (const idea of run("WORKS_IDEAS")) {
    const names = run(`subIdeas(${js(idea)})`);
    assert.ok(names.length >= 5, idea);
    assert.equal(names.at(-1), "Workforce", idea);
    assert.equal(new Set(names).size, names.length, idea);
    assert.ok(!/\d/.test(names.join()), idea);
  }
  // Works you named yourself
  assert.deepEqual(run(`subIdeas("New stairs")`), ["Materials", "Workforce"]);
  assert.deepEqual(run(`subIdeas("windows ")`), run(`subIdeas("Windows")`));
});

test("Without a total, the sum counts: 12,000 + 8,500 = 20,500", () => {
  assert.equal(run(`lineAmount(${js(windows(null, front, rear))})`), 20500);
  assert.equal(run(`lineAmount(${js(windows(null))})`), 0);
  assert.equal(run(`lineAmount({ id: "old", name: "Roof", amount: 30000 })`), 30000);
});

test("A total you typed counts, also when the sum is lower or higher", () => {
  assert.equal(run(`lineAmount(${js(windows(25000, front, rear))})`), 25000);
  assert.equal(run(`lineAmount(${js(windows(18000, front, rear))})`), 18000);
});

test("Finance, the budget and the forecast use the amount that counts", () => {
  const roof = { id: "r", name: "Roof", amount: 30000, source: "pro" };
  const reviews = { "dream:h1": { works: [roof, windows(null, front, rear)] } };
  assert.equal(run(`worksTotal("h1")`, reviews), 50500);
  const totals = run(`worksTotals(worksLines("h1"), 0)`, reviews);
  assert.deepEqual([totals.guess, totals.pro, totals.missing], [20500, 30000, 0]);
  assert.equal(run(`budgetTotals(worksLines("h1")).forecast`, reviews), 50500);
});

test("The form says what is not detailed yet, or how much is above your total", () => {
  const text = (line) => run(`subsSummary(${js(line)})`);
  assert.equal(text(windows(25000)), "");
  assert.match(text(windows(25000, front, rear)), /€20,500[^]*Not detailed yet[^]*€4,500/);
  assert.match(text(windows(18000, front, rear)), /Above your total[^]*€2,500/);
  assert.match(text(windows(25000, front, rear)), /data-use-sum/);
  // Nothing to choose: there is no total, or it is the same
  assert.doesNotMatch(text(windows(null, front, rear)), /data-use-sum/);
  assert.doesNotMatch(text(windows(20500, front, rear)), /data-use-sum|detailed yet|Above/);
});

test("The form shows only the sub-categories you chose: at the start, none", () => {
  const html = (line) => run(`subsHtml(${js(line)})`);
  const count = (text, part) => text.split(part).length - 1;
  assert.equal(count(html(windows(null)), "data-sub="), 0);
  assert.match(html(windows(null)), /\+ Add sub-category/);
  assert.doesNotMatch(html(windows(null)), /Rear windows|Workforce/);
  assert.equal(count(html(windows(null, front, rear)), "data-sub="), 2);
  // Each one can be removed
  assert.equal(count(html(windows(null, front, rear)), "data-sub-remove"), 2);
});

test("The list to choose from: the names not chosen yet, then Workforce and Other", () => {
  const names = (line) => run(`subChoices(${js(line)})`);
  assert.deepEqual(names(windows(null)), run(`subIdeas("Windows")`));
  assert.equal(names(windows(null)).at(-1), "Workforce");
  assert.ok(!names(windows(null, rear)).includes("Rear windows"));
  assert.match(run(`subChoicesHtml(${js(windows(null))})`), /Workforce[^]*data-choose="">\+ Other/);
  // All chosen: Other is still there
  const all = {
    ...windows(null),
    subs: run(`subIdeas("Windows")`).map((name) => ({ id: name, name })),
  };
  assert.match(run(`subChoicesHtml(${js(all)})`), /^[^+]*data-choose="">\+ Other/);
});

test("Typing, clearing and removing a sub-category keeps the rest of the line", () => {
  const quotes = [{ id: "q", amount: 1 }];
  const start = () => ({
    "dream:h1": { hearts: 4, works: [{ ...windows(25000, front), quotes }] },
  });
  const after = (code) => run(`(${code}, rv("dream:h1"))`, start());
  const added = after(`saveSub("h1", "w", { id: "n", name: "Rear windows", amount: 8500 })`);
  assert.deepEqual(
    added.works[0].subs.map((x) => x.amount),
    [12000, 8500],
  );
  assert.equal(added.works[0].quotes.length + added.hearts, 5);

  // Without an amount it stays: you chose it. Removing it is another tap.
  const cleared = after(`saveSub("h1", "w", { id: "Front windows", amount: null })`);
  assert.deepEqual(cleared.works[0].subs, [
    { id: "Front windows", name: "Front windows", amount: null },
  ]);
  const removed = after(`removeSub("h1", "w", "Front windows")`);
  assert.deepEqual(removed.works[0].subs, []);
  assert.equal(removed.works[0].amount, 25000);
});

test("A chosen one without an amount is kept, and the form says it is not counted", () => {
  const line = windows(null, front, ["Rear windows", null]);
  assert.equal(run(`subsOf(${js(line)}).length`), 2);
  assert.match(run(`subsSummary(${js(line)})`), /1 sub-category without an amount is not counted/);
  // "Other" that is still completely empty is nothing
  const empty = { ...windows(null), subs: [{ id: "o", name: " ", amount: null, isOwn: true }] };
  assert.equal(run(`subsOf(${js(empty)}).length`), 0);
});

test("The Budget page says how many sub-categories a line has, and warns above your total", () => {
  const html = (line) => run(`lineHtml(${js(line)})`);
  assert.match(html(windows(null, front, rear)), /€20,500[^]*2 sub-categories/);
  assert.match(html(windows(18000, front, rear)), /€18,000[^]*€2,500 above your total/);
  assert.match(html(windows(18000, front)), /1 sub-category/);
  assert.doesNotMatch(html(windows(18000)), /sub-categor/);
});

test("The names you type are shown as text, never run as code", () => {
  const line = {
    ...windows(null),
    subs: [{ id: "o", name: "<img src=x>", amount: 5, isOwn: true }],
  };
  assert.doesNotMatch(run(`subsHtml(${js(line)})`), /<img/);
});
