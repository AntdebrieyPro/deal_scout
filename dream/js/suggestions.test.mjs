/*
  SUGGESTIONS TESTS: check which figures are suggested in a form, and that nothing is chosen for you.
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
  "./tools.js",
  "./home-page.js",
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
vm.runInContext(`function setReview(id, patch) { reviews[id] = { ...rv(id), ...patch }; }`, ctx);

// The suggestions of one form of a new simulation, or its HTML. inputs = what is already typed.
function run(code, reviews = {}) {
  ctx.example = structuredClone({ reviews });
  vm.runInContext(`props = []; reviews = example.reviews; startNew("finance");`, ctx);
  return JSON.parse(vm.runInContext(`JSON.stringify(${code} ?? null)`, ctx));
}
const blank = (inputs) =>
  `{ ...currentSim("finance"), sim: { ...currentSim("finance").sim, ...${JSON.stringify(inputs)} } }`;
const suggested = (name, inputs = {}, reviews) =>
  run(`((one) => suggestionsFor(one, inputsOf(one), "${name}"))(${blank(inputs)})`, reviews);
const form = (name, inputs = {}, reviews) =>
  run(`((one) => formHtml(inputsOf(one), one, "${name}"))(${blank(inputs)})`, reviews);

const earlier = {
  "dream:sim-a": { name: "Old", at: "1", sim: { own: 50000, cap: 1800, tax: 900, works: 70000 } },
  "dream:sim-b": { name: "New", at: "2", sim: { own: 60000, cap: null, bid: 1, abat: true } },
};

test("What belongs to the project starts at 0, also if another simulation has an amount", () => {
  assert.deepEqual(suggested("works", {}, earlier), {
    works: 0,
    cont: 0,
    grant: 0,
    wm: 0,
    util: 0,
  });
  assert.equal(suggested("rent", {}, earlier).coloc, 0);
});

test("What is common comes from your latest simulation that has it", () => {
  assert.deepEqual(suggested("cash", {}, earlier), { own: 60000 });
  assert.deepEqual(suggested("limit", {}, earlier), { cap: 1800 }); // empty in the latest one
  assert.equal(suggested("running", {}, earlier).tax, 900);
  assert.equal(suggested("duties", {}, earlier).abat, true);
});

test("Without an earlier one: the usual figures, but never your own cash, limit or allowance", () => {
  assert.deepEqual(suggested("deed"), { deed: 2 });
  assert.deepEqual(suggested("bank"), { years: 25 });
  assert.deepEqual(suggested("cash"), {});
  assert.deepEqual(suggested("limit"), {});
  assert.equal(suggested("duties").abat, false);
});

test("The price and the type of sale are never suggested", () =>
  assert.deepEqual(suggested("price", {}, earlier), {}));

test("What you typed is never replaced, and a complete form gets no suggestions", () => {
  assert.deepEqual(Object.keys(suggested("works", { works: 5000 })), [
    "cont",
    "grant",
    "wm",
    "util",
  ]);
  assert.deepEqual(suggested("deed", { deed: 1.5 }), {});
  assert.deepEqual(suggested("notary", { sale: "auction" }), {}); // Biddit has a fixed scale
});

test("The form shows what to fill in, what is suggested, and what is already done", () => {
  assert.match(form("cash"), /class="mark todo".*To fill in.*data-k="own"/s);
  const works = form("works", { works: 5000 });
  assert.equal(works.match(/class="mark guess"/g).length, 4);
  assert.match(works, /value="5,000"/);
  assert.match(form("price"), /class="mark todo".*data-sale/s);
});

test("The button: Agree and continue while there is something to do, otherwise Done", () => {
  assert.match(form("works"), /id="formNext">Agree and continue</);
  assert.match(form("works"), /Next: mortgage deed costs/);
  const full = run(`formHtml({ ...SIM0, bid: 1 }, { sim: { ...SIM0, bid: 1 } }, "works")`);
  assert.ok(!full.includes("Agree") && full.includes(">Done<"));
});

test("Looking at a form saves nothing", () =>
  assert.deepEqual(
    run(`(formHtml(inputsOf(currentSim("finance")), currentSim("finance"), "works"), reviews)`),
    {},
  ));

test("The figures of the form count the suggestions", () => {
  const results = form("deed", { bid: 300000, sale: "private", own: 0 });
  const without = run(
    `formResults({ ...currentSim("finance").sim, bid: 300000, sale: "private", own: 0 }, "deed")`,
  );
  assert.ok(!results.includes(without)); // 2% of the loan is added
});
