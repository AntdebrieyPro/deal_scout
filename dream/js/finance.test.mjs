/*
  FINANCE TESTS: check what the Finance tab shows.
  Run all the tests of the app with:  node --test

  The calculations are checked in js/homes/simulator-math.test.mjs, and the fields in
  js/homes/simulator-inputs.test.mjs. Here: is everything on the page, in the right order?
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
  "./finance.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Run a line of code with these homes and reviews, and give back plain data
function run(code, homes = [], reviews = {}) {
  ctx.example = { homes, reviews };
  vm.runInContext(`mode = "home"; props = example.homes; reviews = example.reviews;`, ctx);
  return JSON.parse(vm.runInContext(`JSON.stringify(${code})`, ctx));
}

// Each line: [amount per month, text, look]. out = you pay (orange), in = left over (green)
const amounts = [
  [-1250, "−€1,250", "out"],
  [300, "+€300", "in"],
  [0, "€0", "in"],
  [-0.4, "€0", "in"], // less than 50 cents is nothing
];
for (const [amount, text, look] of amounts)
  test(`An amount of ${amount} is shown as ${text}`, () =>
    assert.equal(run(`signedMoney(${amount})`), `<span class="${look}">${text}</span>`));

/*
  By hand: €300,000 at 0% over 20 years = €1,250 per month for the bank, and no family loan.
  Tax €1,200 + insurance €1,200 a year = €200 per month. Energy during the works: €100.
  Without rent, you pay 1,250 + 200 + 100 = €1,550.
  With €2,000 of rent and no vacancy: 2,000 - 1,250 - 200 = €550 left over.
*/
const figures = `{ ...SIM0, bid: 300000, reg: 0, notary: 0, own: 0, fam: 0, deed: 0, rate: 0,
  years: 20, tax: 1200, ins: 1200, util: 100, coloc: 2000, vac: 0 }`;
test("Monthly payments: what you pay without rent, and what is left with rent", () => {
  const html = run(`paymentsHtml(simFull(${figures}, 300000))`);
  assert.match(html, /No rent.*−€1,550/s);
  assert.match(html, /With rent.*\+€550/s);
  for (const word of ["Monthly payments", "Bank", "Family", "Costs", "* Yearly ROI on cash"])
    assert.ok(html.includes(word), word);
});

const homes = [
  { id: "h1", title: "House <b>x</b>", price: 480000 },
  { id: "h2", title: "Second house", price: 300000 },
];

test("Every field of the simulator is on the page exactly once", () => {
  const html = run("financeHtml(simLinked())", homes);
  const onPage = [...html.matchAll(/data-k="(\w+)"/g)].map((m) => m[1]).sort();

  // The notary field is drawn apart, because it changes with the type of sale
  const expected = run("Object.keys(SIM_FIELDS)").filter((k) => !k.startsWith("notary"));
  assert.deepEqual(onPage, expected.sort());
  assert.ok(html.includes('id="notaryField"'));
});

test("The page follows the order we agreed on", () => {
  const html = run("financeHtml(simLinked())", homes);
  const order = [
    "Linked listing",
    'id="payments"',
    "Open PDF",
    "The property",
    "Works & running costs",
    "Your finances",
    "Executive summary",
  ];
  const places = order.map((text) => html.indexOf(text));
  assert.ok(!places.includes(-1), String(places));
  assert.deepEqual(
    places,
    [...places].sort((a, b) => a - b),
  );
});

test("A linked home: its own title, and a button to open it", () => {
  const linked = run("financeHtml(simLinked())", homes, { _sim: { linked: "h1" } });
  assert.ok(linked.includes("This property") && linked.includes('id="openLinked"'));
  assert.ok(!run("financeHtml(simLinked())", homes).includes('id="openLinked"'));
});

test("The summary has its five numbered parts", () => {
  const html = run(`summaryHtml(${figures}, simFull(${figures}, 300000))`);
  const titles = [...html.matchAll(/<h3>(.*?)<\/h3>/g)].map((m) => m[1]);
  assert.deepEqual(titles, [
    "1. Acquisition costs",
    "2. Works",
    "3. Rent &amp; returns",
    "4. Financing",
    "5. 20-year view",
  ]);
});

test("A title with < is shown as text, never run as code", () =>
  assert.ok(!run("financeHtml(simLinked())", homes).includes("<b>x")));
