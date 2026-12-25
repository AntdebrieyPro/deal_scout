/*
  COMPARE SIMS TESTS: check which simulations are side by side, and what is said of each figure.
  Run all the tests of the app with:  node --test

  They load the real files of the app, with invented homes and amounts.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({ console });
for (const file of [
  "../../js/core/helpers.js",
  "../../js/core/panel.js",
  "../../js/core/listings.js",
  "../../js/homes/homes.js",
  "../../js/homes/simulator-math.js",
  "../../js/homes/simulator-inputs.js",
  "../../js/homes/finance-parts.js",
  "../../js/homes/pdf.js",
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
  "./compare.js",
  "./compare-sims.js",
  "./compare-sims-pdf.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Saving is simulated: change only the app's memory
vm.runInContext(`function setReview(id, patch) { reviews[id] = { ...rv(id), ...patch }; }`, ctx);

const homes = [
  { id: "h1", title: "House <b>one</b>", price: 300000 },
  { id: "h2", title: "House two", price: 320000 },
];
function run(code, reviews = {}) {
  ctx.example = structuredClone({ homes, reviews }); // a fresh copy: the code changes it
  vm.runInContext(
    `mode = "home"; props = example.homes; reviews = example.reviews; averageRate = { month: "2026-10", rate: 4 };
     startNew("finance"); startNew("works"); chosenSims = [];`,
    ctx,
  );
  return JSON.parse(vm.runInContext(`JSON.stringify(${code} ?? null)`, ctx));
}

// Two ways to buy the same house, and others. Private sales, with all that is needed for the loan.
const inputs = { sale: "private", bid: 300000, reg: 12.5, notary: 0, deed: 0, works: 0, cont: 0 };
const loan = { own: 100000, fam: 0, rate: 3.4, years: 25 };
const sim = (name, home, more = {}, created = "1") => ({
  name,
  home,
  created,
  sim: { ...inputs, ...loan, ...more },
});
const reviews = {
  "dream:sim-a": sim("Less cash", "h1", { own: 80000 }, "1"),
  "dream:sim-b": sim("More cash", "h1", {}, "2"),
  "dream:sim-c": sim("Other house", "h2", {}, "3"),
  "dream:sim-d": sim("No house", null, {}, "4"),
};
const all = `allSims("finance")`;
const ids = (code) => `${code}.map((one) => one.id)`;
const line = (title, list, more = reviews) =>
  run(`simCompareLines(${list}).find((x) => x.title === "${title}")`, more);
const pair = `${all}.slice(0, 2)`; // Less cash, then More cash

// ---------- Which ones ----------
test("The open simulation comes first, with the others of the same home", () => {
  const code = `(openSims.finance = "sim-b", ${ids(`comparedSims(${all})`)})`;
  assert.deepEqual(run(code, reviews), ["sim-b", "sim-a"]);
});

test("Alone for its home, or nothing open: the first ones of the list, three at most", () => {
  assert.deepEqual(run(ids(`comparedSims(${all})`), reviews), ["sim-a", "sim-b", "sim-c"]);
  const alone = `(openSims.finance = "sim-c", ${ids(`comparedSims(${all})`)})`;
  assert.deepEqual(run(alone, reviews), ["sim-c", "sim-a", "sim-b"]);
});

test("You can add and remove, but keep two and never more than three", () => {
  const after = (...taps) =>
    run(
      `(openSims.finance = "sim-a", [${taps.map((id) => `toggleSim(${all}, "${id}")`)}, ${ids(`comparedSims(${all})`)}])`,
      reviews,
    );
  assert.deepEqual(after("sim-c"), ["", ["sim-a", "sim-b", "sim-c"]]);
  assert.deepEqual(after("sim-c", "sim-a"), ["", "", ["sim-b", "sim-c"]]);
  assert.match(after("sim-a")[0], /at least two/);
  assert.match(after("sim-c", "sim-d")[1], /Three/);
});

test("A deleted simulation leaves the comparison", () => {
  const code = `(chosenSims = ["sim-a", "sim-b", "sim-c"], deleteSim("finance", "sim-b"), ${ids(`comparedSims(${all})`)})`;
  assert.deepEqual(run(code, reviews), ["sim-a", "sim-c"]);
});

// ---------- The figures ----------
test("The second one says how much more or less than the first", () => {
  const cash = line("Own cash in", pair);
  assert.deepEqual(
    cash.cells.map((x) => [x.text, x.note]),
    [
      ["€80,000", ""],
      ["€100,000", "€20,000 more"],
    ],
  );
  // By hand: 300,000 + 12.5% = 337,500. Minus the cash: 257,500 and 237,500 to borrow.
  const borrowed = line("Amount borrowed", pair);
  assert.deepEqual(
    borrowed.cells.map((x) => [x.text, x.note]),
    [
      ["€257,500", ""],
      ["€237,500", "€20,000 less"],
    ],
  );
});

test("A rate differs in points, a length in years", () => {
  const more = { ...reviews, "dream:sim-b": sim("B", "h1", { rate: 3.65, years: 20 }, "2") };
  assert.equal(line("Interest rate", pair, more).cells[1].note, "0.25 points more");
  assert.equal(line("Loan length", pair, more).cells[1].note, "5 years less");
});

test("A line where all is the same is marked, so that the differences stand out", () => {
  const price = line("Bid / price", pair);
  assert.equal(price.isSame, true);
  assert.equal(price.cells[1].note, "");
  assert.equal(line("Own cash in", pair).isSame, false);
});

test("What is not filled in is a dash, without a difference", () => {
  const more = { ...reviews, "dream:sim-b": sim("B", "h1", { rate: null, coloc: null }, "2") };
  for (const title of ["Interest rate", "Bank / month", "You pay / month, no rent"]) {
    const cell = line(title, pair, more).cells[1];
    assert.deepEqual([cell.text, cell.note], ["–", ""], title);
  }
  assert.equal(line("You pay / month, with rent", pair).cells[0].text, "–");
});

test("A total without works, and a return without rent, say so", () => {
  const more = { ...reviews, "dream:sim-b": sim("B", "h1", { works: null, coloc: null }, "2") };
  assert.match(line("Total project cost", pair, more).cells[1].note, /without works/);
  assert.match(line("ROI on investment", pair, more).cells[1].note, /without rent/);
});

test("The figures are the same as on the Finance page", () => {
  const found = run(
    `(() => { const one = ${all}[1]; const s = inputsOf(one); const c = simFull(forMath(s), s.bid);
      const find = figureFinder(s, c); const lines = simCompareLines([one, one]);
      return lines.filter((x) => x.figure).map((x) => [x.title, x.cells[0].text, find(x.figure)[1]]); })()`,
    { ...reviews, "dream:sim-b": sim("B", "h1", { coloc: 2000, works: 50000 }, "2") },
  );
  assert.ok(found.length >= 9);
  for (const [title, here, there] of found) assert.equal(here, there, title);
});

// ---------- On the screen ----------
test("Compare is next to New simulation, only from two simulations", () => {
  const html = run(`simListHtml("finance")`, reviews);
  assert.match(
    html,
    /<div class="pair">\s*<button[^>]*data-new>[^<]*<\/button>\s*<button[^>]*data-sim-view="compare">Compare</,
  );
  assert.ok(!html.includes('data-sim-view="list"'));
  const one = { "dream:sim-a": reviews["dream:sim-a"] };
  assert.ok(!run(`simListHtml("finance")`, one).includes("data-sim-view"));
});

test("The comparison has a way back to the list, and a button for the PDF", () => {
  const html = run(`simListHtml("finance", null, "compare")`, reviews);
  assert.match(html, /data-sim-view="list">Back to list<.*data-sim-pdf>Open PDF</s);
  assert.ok(!html.includes("data-new"));
});

test("Compare shows the names and the homes, as text and never as code", () => {
  const html = run(`simListHtml("finance", null, "compare")`, reviews);
  assert.match(html, /data-open-sim="sim-a"/);
  assert.ok(html.includes("Less cash") && html.includes("House &lt;b&gt;one"));
  assert.ok(!/undefined|NaN|<b>one/.test(html));
});

// Why: the row moves sideways, and a chosen name at its end would be out of sight
test("The chosen simulations are the first ones in the row of names", () => {
  const html = run(
    `(openSims.finance = "sim-c", chosenSims = ["sim-c", "sim-b"], simCompareHtml(${all}))`,
    reviews,
  );
  const row = [...html.matchAll(/data-choose-sim="([\w-]+)"/g)].map((found) => found[1]);
  assert.deepEqual(row, ["sim-c", "sim-b", "sim-a", "sim-d"]);
});
