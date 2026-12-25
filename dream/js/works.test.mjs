/*
  WORKS TESTS: check the estimate of the works, and its link with Finance.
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

// €30,000 rough guess + €20,000 from a professional + one line without an amount
const lines = [
  { id: "a", name: "Roof", amount: 30000, source: "guess" },
  { id: "b", name: "Windows", amount: 20000, source: "pro", note: "Quote by mail" },
  { id: "c", name: "Kitchen", amount: null, source: "guess" },
];
const saved = (more = {}) => ({ "dream:h1": { works: lines }, ...more });

test("The totals: by hand, 30,000 + 20,000 = 50,000, and 15% more is 57,500", () => {
  assert.deepEqual(run("worksTotals(worksLines('h1'), 15)", saved()), {
    total: 50000,
    guess: 30000,
    pro: 20000,
    missing: 1, // the kitchen has no amount yet: not counted as 0 without saying so
    contingency: 7500,
    withContingency: 57500,
  });
  assert.equal(run("worksTotals([], 15).total"), 0);
});

test("Adding, changing and removing a line. The hearts stay.", () => {
  const start = () => ({ "dream:h1": { hearts: 4 } });
  const code = `(() => {
    const first = addLine("h1", "Roof");
    const second = addLine("h1", "Windows");
    changeLine("h1", first, { amount: 12000 });
    removeLine("h1", second);
    return { lines: worksLines("h1"), hearts: heartsOf("h1"), sameId: first === second };
  })()`;
  const result = run(code, start());
  assert.equal(result.hearts, 4);
  assert.equal(result.sameId, false);
  assert.equal(result.lines.length, 1);
  assert.equal(result.lines[0].name, "Roof");
  assert.equal(result.lines[0].amount, 12000);
  assert.equal(result.lines[0].source, "guess"); // until you say it comes from a professional
});

test("Changing a line keeps what this version does not know", () => {
  const reviews = { "dream:h1": { works: [{ ...lines[0], quote: 28000 }] } };
  const [line] = run(`(changeLine("h1", "a", { amount: 1 }), worksLines("h1"))`, reviews);
  assert.equal(line.quote, 28000);
});

test("A line left completely empty is not shown", () => {
  const empty = { id: "z", name: " ", amount: null, source: "guess", note: "" };
  assert.deepEqual(run("worksLines('h1')", { "dream:h1": { works: [empty] } }), []);
});

test("A suggestion disappears once it is in the list, and never has a price", () => {
  const names = run("suggestedLines(worksLines('h1'))", {
    "dream:h1": { works: [{ id: "a", name: "Windows", amount: null }] },
  });
  assert.ok(!names.includes("Windows"));
  assert.ok(names.includes("Kitchen"));
  assert.ok(names.every((name) => !/\d/.test(name)));
});

// ---------- The link with Finance ----------
//
// A finance simulation of the home, with 15% contingency and its own amount of works
const finance = {
  "dream:sim-a": { name: "One", home: "h1", sim: { bid: 400000, cont: 15, works: 80000 } },
};
const page = (reviews) => run(`worksHtml(allSims("works")[0])`, reviews);

// The contingency is added by Finance. Giving 57,500 would count it twice.
test("Finance uses the total without the contingency, and adds it itself", () => {
  const code = `(() => { const s = forMath(inputsOf(allSims("finance")[0]));
    return [s.works, Math.round(simCalc(s, s.bid).worksT)]; })()`;
  assert.deepEqual(run(code, saved(finance)), [50000, 57500]);
  assert.deepEqual(run(code, finance), [80000, 92000]); // no works simulation: your own amount
});

test("The page says which finance simulation uses the amount", () => {
  assert.match(page(saved(finance)), /Finance uses this amount in &quot;One&quot;/);
  assert.match(page(saved(finance)), /Contingency 15%.*€7,500/s);
  assert.match(page(saved()), /Every finance simulation of this home will use/);

  // Nobody chose a percentage yet: "€0 untouched" would look like a choice
  assert.match(page(saved()), /No contingency chosen yet/);
  assert.ok(!page(saved()).includes("Contingency"));
});

test("The page says when lines have no amount", () => {
  assert.match(page(saved()), /1 line without an amount is not counted/);
});

test("A new works simulation is empty, and saves nothing until you add a line", () => {
  assert.match(run(`worksHtml(currentSim("works"))`), /No works yet/);
  const code = `(() => { const before = Object.keys(reviews).length; const id = worksId();
    addLine(id, "Roof"); return [before, currentSim("works").id === id, worksLines(id).length]; })()`;
  assert.deepEqual(run(`(startNew("works"), ${code})`), [0, true, 1]);
});

test("Names and notes are shown as text, never run as code", () => {
  const bad = [{ id: "x", name: "<b>x</b>", amount: 1, note: "<i>y</i>", source: "guess" }];
  const html = page({ "dream:h1": { works: bad } });
  assert.ok(!html.includes("<b>x</b>") && !html.includes("<i>y"));
  assert.ok(!run("lineHtml(worksLines('h1')[0])", { "dream:h1": { works: bad } }).includes("<i>y"));
});
