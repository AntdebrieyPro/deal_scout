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
  "../../js/core/listings.js",
  "../../js/homes/homes.js",
  "../../js/homes/simulator-math.js",
  "../../js/homes/simulator-inputs.js",
  "../../js/homes/brussels-map.js",
  "../../js/homes/places.js",
  "./find.js",
  "./needs.js",
  "./home-page.js",
  "./finance.js",
  "./quotes.js",
  "./works.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Saving is simulated: change only the app's memory
vm.runInContext(`function setReview(id, patch) { reviews[id] = { ...rv(id), ...patch }; }`, ctx);

// Run a line of code with these reviews, and give back plain data. The home is always h1.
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

// The contingency is added by Finance. Copying 57,500 would count it twice.
test("Use in Finance copies the total without the contingency", () => {
  const used = run(`(useInFinance(props[0]), rv("h1").sim)`, saved());
  assert.equal(used.works, 50000);
  assert.equal(used.bid, 400000);
  const c = run(`(useInFinance(props[0]), simCalc(simState(props[0]), 400000))`, saved());
  assert.equal(Math.round(c.worksT), 57500);
});

test("Use in Finance keeps the other figures of the home, its status and notes", () => {
  const record = {
    status: "Shortlisted",
    notes: "Nice",
    sim: { bid: 390000, coloc: 1500, works: 1 },
  };
  const after = run(`(useInFinance(props[0]), rv("h1"))`, saved({ h1: record }));
  assert.equal(after.status, "Shortlisted");
  assert.equal(after.notes, "Nice");
  assert.equal(after.sim.bid, 390000);
  assert.equal(after.sim.coloc, 1500);
});

// Each line: [what it is, reviews, works used in Finance, is there a difference to show?]
const sim = (works) => ({ h1: { sim: { works } } });
const comparisons = [
  ["other amount in Finance", saved(sim(80000)), true],
  ["same amount", saved(sim(50000)), false],
  ["no estimate at all", sim(80000), false],
  ["only lines without an amount", { "dream:h1": { works: [lines[2]] }, ...sim(80000) }, false],
];
for (const [name, reviews, expected] of comparisons)
  test(`Finance and Works differ: ${name} -> ${expected}`, () =>
    assert.equal(run("worksDiffer(props[0])", reviews), expected));

test("Both pages say it when the amounts differ", () => {
  const reviews = saved(sim(80000));
  const works = run("worksHtml(props[0])", reviews);
  assert.match(works, /Finance uses €80,000/);
  assert.match(works, /Use €50,000 in Finance/);
  assert.match(run("worksNote(props[0])", reviews), /works estimate is €50,000/);
  assert.equal(run("worksNote(props[0])", saved(sim(50000))), "");
  assert.match(run("worksHtml(props[0])", saved(sim(50000))), /Finance uses this amount/);

  // Manual figures have no home, so there is nothing to compare
  assert.equal(run("worksNote(null)"), "");
});

test("The page says when lines have no amount", () => {
  assert.match(run("worksHtml(props[0])", saved()), /1 line without an amount is not counted/);
});

test("Without a home, the page asks to choose one", () =>
  assert.match(run("worksHtml(null)"), /Choose a home/));

test("Names and notes are shown as text, never run as code", () => {
  const bad = [{ id: "x", name: "<b>x</b>", amount: 1, note: "<i>y</i>", source: "guess" }];
  const html = run("worksHtml(props[0])", { "dream:h1": { works: bad } });
  assert.ok(!html.includes("<b>x</b>") && !html.includes("<i>y"));
  assert.ok(!run("lineHtml(worksLines('h1')[0])", { "dream:h1": { works: bad } }).includes("<i>y"));
});

// Why: Finance and Works both have a home chooser, and both pages stay in the document. With an id,
// the app always found the one of Finance: in Works, choosing another home did nothing.
test("The home chooser has no id, because two pages have one", () => {
  assert.ok(!/\bid=/.test(run(`linkedChoice(props[0], "None")`)));
  const code = readFileSync(new URL("./works.js", import.meta.url), "utf8");
  assert.match(code, /\$\("works"\)\.querySelector\("\.homeChoice"\)\.onchange = linkHome/);
});
