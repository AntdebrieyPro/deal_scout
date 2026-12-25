/*
  QUOTES TESTS: check the quotes and the payments of the works, and the budget.
  Run all the tests of the app with:  node --test

  The example is the one of the mockup, with invented amounts.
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
  "./home-page.js",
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

// Run a line of code with these lines of works for home h1, and give back plain data
function run(code, works = []) {
  ctx.example = { home: { id: "h1", title: "House", price: 400000 }, works };
  vm.runInContext(
    `mode = "home"; props = [example.home]; reviews = { "dream:h1": { works: example.works } };`,
    ctx,
  );
  return JSON.parse(vm.runInContext(`JSON.stringify(${code} ?? null)`, ctx));
}

// One line of works. quotes: [amount, signed?]. payments: [amount, paid?]
const line = (name, amount, quotes = [], payments = []) => ({
  id: name,
  name,
  amount,
  source: "guess",
  quotes: quotes.map(([price, signed], i) => ({
    id: "q" + i,
    name: "Firm " + i,
    amount: price,
    signed,
  })),
  payments: payments.map(([price, paid], i) => ({
    id: "p" + i,
    name: "Part " + i,
    amount: price,
    paid,
  })),
});
const mockup = [
  line("Roof", 28000, [[26400, true]], [[13200, true]]),
  line(
    "Electricity",
    16000,
    [
      [17900, true],
      [19250, false],
      [21400, false],
    ],
    [
      [5370, true],
      [7160, false],
    ],
  ),
  line("Plumbing", 24000, [[22500, true]]),
  line("Windows", 22000),
  line("Kitchen", 30000),
];

/*
  By hand:
  paid     = 13,200 + 5,370 = 18,570 (the 7,160 is not paid yet)
  signed   = 26,400 + 17,900 + 22,500 = 66,800
  budget   = 28,000 + 16,000 + 24,000 + 22,000 + 30,000 = 120,000
  forecast = the signed quotes, and the budget where nothing is signed = 66,800 + 52,000 = 118,800
*/
test("The budget of the mockup", () =>
  assert.deepEqual(run("budgetTotals(worksLines('h1'))", mockup), {
    paid: 18570,
    signed: 66800,
    budget: 120000,
    forecast: 118800,
  }));

// Each line: [what it is, the line of works, the text at the right, is it a problem?]
const gaps = [
  ["signed below the budget", mockup[0], "€1,600 under", false],
  ["signed above the budget", mockup[1], "€1,900 over", true],
  ["signed at the budget", line("a", 5000, [[5000, true]]), "On budget", false],
  ["a quote, not signed", line("a", 5000, [[4000, false]]), "No quote signed", false],
  [
    "paid more than the signed quote",
    line("a", 5000, [[4800, true]], [[5600, true]]),
    "€600 over",
    true,
  ],
  [
    "paid more than the budget, without a quote",
    line("a", 5000, [], [[5200, true]]),
    "€200 over",
    true,
  ],
  ["no amount yet", line("a", null), "No amount yet", false],
  [
    "signed, but no budget to compare with",
    line("a", null, [[4800, true]]),
    "No budget yet",
    false,
  ],
];
for (const [name, works, text, isOver] of gaps)
  test(`Budget of a line: ${name} -> ${text}`, () =>
    assert.deepEqual(run("budgetGap(worksLines('h1')[0])", [works]), { text, isOver }));

// The contingency of 15% on 120,000 is 18,000
const forecasts = [
  [118800, "Contingency of €18,000 untouched", false],
  [120000, "Contingency of €18,000 untouched", false],
  [125000, "€5,000 of the €18,000 contingency used", false],
  [140000, "€2,000 more than budget and contingency", true],
];
for (const [forecast, text, isOver] of forecasts)
  test(`Forecast of ${forecast}: ${text}`, () =>
    assert.deepEqual(run(`contingencyText({ budget: 120000, forecast: ${forecast} }, 15)`), {
      text,
      isOver,
    }));

// The bar compares with the largest amount, so it is full only when everything is paid
test("The bar of a line", () => {
  assert.deepEqual(
    run("barWidths(worksLines('h1')[0])", [line("a", 20000, [[10000, true]], [[5000, true]])]),
    {
      signed: 50,
      paid: 25,
    },
  );
  assert.deepEqual(
    run("barWidths(worksLines('h1')[0])", [line("a", 8000, [[10000, true]], [[5000, true]])]),
    {
      signed: 100,
      paid: 50,
    },
  );
  assert.deepEqual(run("barWidths(worksLines('h1')[0])", [line("a", null)]), {
    signed: 0,
    paid: 0,
  });
});

// Each line: [payment, state on 24 December 2026]
const states = [
  [{ paid: true, date: "2027-01-10" }, "Paid"],
  [{ paid: false, date: "2026-12-24" }, "Due"],
  [{ paid: false, date: "2026-12-01" }, "Due"],
  [{ paid: false, date: "2026-12-25" }, "Later"],
  [{ paid: false }, "Later"],
];
for (const [payment, state] of states)
  test(`Payment ${JSON.stringify(payment)}: ${state}`, () =>
    assert.equal(run(`paymentState(${JSON.stringify(payment)}, "2026-12-24")`), state));

test("Signed but nothing paid yet: the line says so", () => {
  assert.match(run("lineHtml(worksLines('h1')[2])", mockup), /€0 paid/);
  assert.match(run("lineHtml(worksLines('h1')[3])", mockup), /Rough guess/);
});

test("Add, change and remove a quote: the line and its payments stay", () => {
  const after = run(
    `(() => {
      const first = addPart("h1", "Roof", "quotes", { name: "A" });
      const second = addPart("h1", "Roof", "quotes", { name: "B" });
      changePart("h1", "Roof", "quotes", first, { amount: 900, signed: true });
      removePart("h1", "Roof", "quotes", second);
      return { line: worksLines("h1")[0], sameId: first === second };
    })()`,
    [{ ...line("Roof", 1000, [], [[50, true]]), later: "keep" }],
  );
  assert.equal(after.sameId, false);
  assert.equal(after.line.quotes.length, 1);
  assert.equal(after.line.quotes[0].amount, 900);
  assert.equal(after.line.payments[0].amount, 50);
  assert.equal(after.line.later, "keep");
});

test("A quote or payment left empty is not shown", () => {
  const works = [{ ...line("Roof", 1000), quotes: [{ id: "q", name: " ", amount: null }] }];
  assert.deepEqual(run("partsOf(worksLines('h1')[0], 'quotes')", works), []);
});

// The lines saved by the version before this one have no quotes and no payments
test("An older line, without quotes or payments, still works", () => {
  const old = [{ id: "a", name: "Roof", amount: 1000, source: "guess", note: "" }];
  assert.deepEqual(run("budgetTotals(worksLines('h1'))", old), {
    paid: 0,
    signed: 0,
    budget: 1000,
    forecast: 1000,
  });
  assert.ok(run("quotesHtml(worksLines('h1'))", old).includes("Roof"));
  assert.match(run("paymentsListHtml(worksLines('h1'), '2026-12-24')", old), /No payments yet/);
});

test("Names are shown as text, never run as code", () => {
  const bad = [
    {
      ...line("<b>x</b>", 10),
      quotes: [{ id: "q", name: "<i>y</i>", amount: 1 }],
      payments: [{ id: "p", name: "<i>z</i>", amount: 1, paid: true }],
    },
  ];
  const html = run(
    "quotesHtml(worksLines('h1')) + paymentsListHtml(worksLines('h1'), '2026-12-24')",
    bad,
  );
  assert.ok(!html.includes("<b>x") && !html.includes("<i>y") && !html.includes("<i>z"));
});
