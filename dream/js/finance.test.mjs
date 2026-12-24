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
  assert.match(html, /no rent.*−€1,550/s);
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
    'id="linkedHome"',
    'id="payments"',
    'data-part="costs"',
    'data-part="loan"',
    'data-part="returns"',
    'data-part="years"',
    'id="costs"',
    'id="loan"',
    'id="returns"',
    'id="years"',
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
  assert.ok(linked.includes("This property"));
  const costs = (home) =>
    run(`partsHtml(${figures}, simFull(${figures}, 300000), ${home}).costs`, homes);
  assert.ok(costs("props[0]").includes('id="openLinked"'));
  assert.ok(!costs("null").includes('id="openLinked"'));
});

// By hand: 300,000 + works 80,000 and 15% more (92,000) = 392,000. No fees, no cash: all borrowed.
test("Each part starts with its large figure", () => {
  const parts = run(
    `(() => { const s = { ...${figures}, works: 80000, cont: 15, grant: 0 }; return partsHtml(s, simFull(s, 300000)); })()`,
  );
  const large = (html) => html.match(/<small>(.*?)<.*?<b>(.*?)<\/b>/s).slice(1);
  assert.deepEqual(large(parts.costs), ["Total project cost", "€392,000"]);
  assert.deepEqual(large(parts.loan), ["Bank loan", "€392,000"]);
  assert.equal(large(parts.returns)[0], "Yearly ROI on cash");
  assert.match(parts.years, /End of year.*20<\/th>/s);
});

// Why: the page was rebuilt. A figure of the simulator that is on no page would be lost silently.
test("Every figure of the simulator is still somewhere, with its value", () => {
  const { all, page } = run(`(() => {
    const s = { ...SIM0, bid: 450000, works: 70000, grant: 5000, coloc: 1900 };
    const c = simFull(s, s.bid);
    const groups = simGroups(s, c, s.bid, maxBid(s), eurF, false).flatMap(([, boxes]) => boxes);
    return { all: [...groups, ...simBoxes(c)], page: Object.values(partsHtml(s, c)).join("") };
  })()`);
  assert.ok(all.length > 30);
  for (const [title, value] of all) assert.ok(page.includes(value), `${title}: ${value}`);
});

test("The warnings are in every part", () => {
  const s = `{ ...SIM0, bid: 450000, own: 0, fam: 0 }`;
  const parts = run(`partsHtml(${s}, simFull(${s}, 450000))`);
  for (const [name, html] of Object.entries(parts)) assert.match(html, /class="warning"/, name);
});

test("A title with < is shown as text, never run as code", () =>
  assert.ok(!run("financeHtml(simLinked())", homes).includes("<b>x")));
