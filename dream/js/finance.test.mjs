/*
  FINANCE TESTS: check what the Finance tab shows.
  Run all the tests of the app with:  node --test

  The calculations are checked in js/homes/simulator-math.test.mjs, and the fields in
  js/homes/simulator-inputs.test.mjs. Here: is everything on the page, and can every input
  still be changed?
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
  "./works.js",
  "./visits.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Saving is simulated: change only the app's memory
vm.runInContext(`function setReview(id, patch) { reviews[id] = { ...rv(id), ...patch }; }`, ctx);

// Run a line of code with these homes and reviews, and give back plain data.
// The page starts with a new simulation. The average bank rate is 4%.
function run(code, homes = [], reviews = {}) {
  ctx.example = structuredClone({ homes, reviews }); // a fresh copy: the code changes it
  vm.runInContext(
    `mode = "home"; props = example.homes; reviews = example.reviews;
     averageRate = { month: "2026-10", rate: 4 }; startNew("finance"); startNew("works");`,
    ctx,
  );
  return JSON.parse(vm.runInContext(`JSON.stringify(${code})`, ctx));
}

// Each line: [amount per month, text, look]. out = you pay (white), in = left over (green)
const amounts = [
  [-1250, "−€1,250", "out"],
  [300, "+€300", "in"],
  [0, "€0", ""],
  [-0.4, "€0", ""], // less than 50 cents is nothing
];
for (const [amount, text, look] of amounts)
  test(`An amount of ${amount} is shown as ${text}`, () =>
    assert.equal(run(`signedMoney(${amount})`), `<span class="${look}">${text}</span>`));

/*
  By hand: €300,000 at 0% over 20 years = €1,250 per month for the bank, and no family loan.
  Tax €1,200 + insurance €1,200 a year = €200 per month. Energy during the works: €100.
  Without rent, you pay 1,250 + 200 + 100 = €1,550: bank 1,250, family 0, costs 300.
  With €2,000 of rent and no vacancy: 2,000 - 1,250 - 200 = €550 left over, shown under Costs.
*/
const figures = `{ ...SIM0, bid: 300000, reg: 0, notary: 0, own: 0, fam: 0, deed: 0, rate: 0,
  years: 20, tax: 1200, ins: 1200, util: 100, coloc: 2000, vac: 0 }`;
const card = (hasRent, more = "") =>
  run(`paymentsHtml(simFull({ ...${figures}, ${more} }, 300000), ${hasRent})`);
const cardAmounts = (html) => html.match(/[+−]?€[\d,]+/g);

test("The black card without rent: total, bank, family, costs", () => {
  assert.deepEqual(cardAmounts(card(false)), ["−€1,550", "−€1,250", "€0", "−€300"]);
  for (const word of ["Monthly payments", "No rent", "With rent", "Bank", "Family", "Costs"])
    assert.ok(card(false).includes(word), word);
});

test("The black card with rent: the rent pays the bank first, the rest is left over", () =>
  assert.deepEqual(cardAmounts(card(true)), ["+€550", "€0", "€0", "+€550"]));

// Without this line, "With rent" would look like a real result
test("With rent, but no rent entered: the card says so", () => {
  assert.match(card(true, "coloc: 0"), /No rent entered/);
  assert.ok(!card(true).includes("No rent entered"));
  assert.ok(!card(false, "coloc: 0").includes("No rent entered"));
});

const homes = [
  { id: "h1", title: "House <b>x</b>", price: 480000 },
  { id: "h2", title: "Second house", price: 300000 },
];

// Open one part of the page. isLong = with "More details" open. Out: its text.
const part = (name, isLong = false, inputs = figures, home = "null") =>
  run(
    `(() => { financePart = "${name}"; isMoreOpen = ${isLong}; const s = ${inputs};
      return partHtml(s, simFull(s, s.bid), ${home}); })()`,
    homes,
  );
const PARTS = ["costs", "cash", "bank", "rent", "index", "return"];

// Antoine's choice
test("The six parts, in their order", () =>
  assert.deepEqual(
    run("FINANCE_PARTS.map(([id, name]) => [id, name])"),
    PARTS.map((id) => [id, id[0].toUpperCase() + id.slice(1)]),
  ));

test("The page follows the order of the mockup", () => {
  const html = run(`(financePart = "costs", financeHtml(currentSim("finance")))`, homes);
  const order = ["simName", 'class="payments"', "partTabs", 'class="large"', "data-works"];
  const places = order.map((text) => html.indexOf(text));
  assert.ok(!places.includes(-1), String(places));
  assert.deepEqual(
    places,
    [...places].sort((a, b) => a - b),
  );
});

// By hand: 300,000 + works 80,000 and 15% more (92,000) = 392,000. No fees, no cash: all borrowed.
test("Each part starts with its large figure", () => {
  const inputs = `{ ...${figures}, works: 80000, cont: 15, grant: 0 }`;
  const large = (name) =>
    part(name, false, inputs).match(/class="large".*?<small>(.*?)<.*?<b>(.*?)</s); // without the arrow
  assert.deepEqual(large("costs").slice(1), ["Total project cost", "€392,000"]);
  assert.deepEqual(large("bank").slice(1), ["Total to pay back", "€392,000"]); // rate 0%
  assert.deepEqual(large("cash").slice(1), ["Total cash", "€0"]);
  assert.deepEqual(large("rent").slice(1), ["Rent / month", "€2,000"]);
  assert.equal(large("return")[1], "Yearly ROI on cash");
});

test("Costs: the lines of the mockup first, the others behind More details", () => {
  const titles = (html) => [...html.matchAll(/class="figure[^>]*><span>(.*?)</g)].map((m) => m[1]);
  assert.deepEqual(titles(part("costs")), [
    "Bid / price",
    "Registration duties ✓",
    "Notary &amp; fees",
    "Works, all-in",
    "Mortgage deed costs",
  ]);
  assert.ok(titles(part("costs", true)).includes("Maximum bid"));
});

// The lines of a part: { title: value }
const linesOf = (html) =>
  Object.fromEntries(
    [...html.matchAll(/class="figure[^>]*><span>(.*?)<.*?<b[^>]*>(.*?)</g)].map((m) => [
      m[1],
      m[2],
    ]),
  );

// Antoine's choice. By hand: 60,000 + 40,000 = 100,000.
test("Cash: only your cash and the family's, with their total", () => {
  const html = part("cash", false, `{ ...${figures}, own: 60000, fam: 40000 }`);
  assert.match(html, /Total cash<.*?€100,000/s);
  assert.deepEqual(linesOf(html), { "Own cash in": "€60,000", "Family loan": "€40,000" });
});

// By hand: 300,000 borrowed over 20 years at 3% is about 1,660 a month (a usual loan table gives
// between 1,655 and 1,664), so about 398,400 in total: 300,000 and 98,400 of interest.
// The deed costs 2% of the loan, here on top of it: they are borrowed too, so nothing is added.
test("Bank: what you pay back in total, then the amount, the rate, the interest and the deed", () => {
  const inputs = `{ ...${figures}, rate: 3 }`;
  const html = part("bank", false, inputs);
  const lines = linesOf(html);
  assert.deepEqual(Object.keys(lines), [
    "Amount borrowed",
    "Interest rate",
    "Bank interest, total",
    "Mortgage deed costs",
    "Bank vs your limit",
  ]);
  const euros = (text) => Number(text.replace(/[^0-9]/g, ""));
  const total = euros(html.match(/Total to pay back<.*?<b>(.*?)</s)[1]);
  assert.equal(lines["Amount borrowed"], "€300,000");
  assert.equal(lines["Interest rate"], "3.00% /y");
  assert.ok(total > 1655 * 240 && total < 1664 * 240, String(total));
  assert.ok(Math.abs(300000 + euros(lines["Bank interest, total"]) - total) <= 1);
});

// Antoine's choice. By hand: 2% of 300,000 = 6,000 a year. No works in this example.
test("Index: the value growth and the rent indexation, which are no longer in Return", () => {
  const inputs = `{ ...${figures}, works: 0, grow: 2, idx: 1.5 }`;
  const html = part("index", false, inputs);
  assert.match(html, /class="large" data-form="growth".*?Value growth \/ year<.*?<b>€6,000</s);
  assert.deepEqual(linesOf(html), {
    "Property value growth": "2% /y",
    "Rent &amp; cost indexation": "1.5% /y",
  });
  assert.ok(!html.includes("data-more")); // nothing more to show
  assert.ok(!part("return", true, inputs).includes('data-form="growth"'));
});

test("Index: a rate you did not fill in shows a dash, also when the rent is known", () => {
  const lines = linesOf(part("index", false, `{ ...${figures}, grow: null, idx: null }`));
  assert.deepEqual(Object.values(lines), ["–", "–"]);
});

test("Total cash needs both amounts, and the total to pay back needs the loan", () => {
  assert.match(part("cash", false, `{ ...${figures}, fam: null }`), /Total cash<.*?<b>–/s);
  assert.match(part("bank", false, `{ ...${figures}, rate: null }`), /Total to pay back<.*?<b>–/s);
});

test("The next 20 years are at the bottom of Return, without opening More details", () => {
  assert.match(part("return"), /data-more.*Next 20 years.*End of year.*20<\/th>/s);
  for (const name of ["costs", "cash", "bank", "rent", "index"])
    assert.ok(!part(name).includes("End of year"), name);
});

// Why: a figure of the simulator that is on no page would be lost silently
test("Every figure of the simulator is still somewhere, with its value", () => {
  const inputs = `{ ...SIM0, bid: 450000, works: 70000, grant: 5000, coloc: 1900 }`;
  const page = PARTS.map((name) => part(name, true, inputs)).join("");
  const all = run(`(() => { const s = ${inputs}; const c = simFull(s, s.bid);
    return [...simGroups(s, c, s.bid, maxBid(s), eurF, false).flatMap(([, boxes]) => boxes), ...simBoxes(c)]; })()`);
  assert.ok(all.length > 30);
  for (const [title, value] of all) assert.ok(page.includes(value), `${title}: ${value}`);
});

// Why: the fields are no longer on the page. A field in no form could never be changed again.
test("Every input is in exactly one form", () => {
  const manual = `{ home: null, isAverage: false, sim: SIM0 }`;
  const inForms = run(
    `Object.keys(FINANCE_FORMS).map((name) => formHtml(SIM0, ${manual}, name)).join("")`,
  );
  const fields = [...inForms.matchAll(/data-k="(\w+)"/g)].map((m) => m[1]).sort();
  const expected = run("Object.keys(SIM_FIELDS)").filter((k) => k !== "notaryA");
  assert.deepEqual(fields, expected.sort());

  // The two switches are in exactly one form too
  assert.equal(inForms.match(/data-sale="auction"/g).length, 1);
  assert.equal(inForms.match(/id="allowance"/g).length, 1);
});

test("Every form can be opened from a line, without opening More details", () => {
  const page = PARTS.map((name) => part(name)).join("");
  const onPage = new Set([...page.matchAll(/data-form="(\w+)"/g)].map((m) => m[1]));
  assert.deepEqual([...onPage].sort(), run("Object.keys(FINANCE_FORMS)").sort());
});

test("Biddit has its own notary field, with the fixed scale as a hint", () => {
  const html = run(`formHtml({ ...SIM0, bid: 600000, sale: "auction" }, { sim: SIM0 }, "notary")`);
  assert.match(html, /data-k="notaryA"/);
  assert.match(html, /placeholder="auto: /);
});

// ---------- What is still empty ----------
const blank = `currentSim("finance")`;

// Why: €0 would look like a result
test("A new simulation shows dashes, not €0", () => {
  for (const name of PARTS) {
    const html = run(`(financePart = "${name}", isMoreOpen = true, financeHtml(${blank}))`);
    assert.ok(!/€\d/.test(html.split('class="help">Estimates')[0].replace(/data-\S+/g, "")), name);
  }
  assert.match(run(`financeHtml(${blank})`), /Fill in the figures/);
});

// Filled in: the price, the type of sale and the cash. Then the figures that need more stay empty.
test("A figure appears once what it needs is filled in", () => {
  const some = (more) =>
    `(() => { const s = { ...${blank}.sim, bid: 300000, sale: "private", own: 50000, ${more} };
      const c = simFull(forMath(s), s.bid);
      return ["Bid / price", "Bank loan", "Bank / month", "Rent / month"].map((title) => figureFinder(s, c)(title)[1] !== "–"); })()`;
  assert.deepEqual(run(some("rate: 4")), [true, true, false, false]);
  assert.deepEqual(run(some("rate: 4, years: 25")), [true, true, true, false]);
  assert.deepEqual(run(some("rate: null, years: 25, coloc: 900")), [true, true, false, true]);
});

test("The button Next goes through the empty forms, in order", () => {
  const next = (from, sim) =>
    run(`nextForm({ ...${blank}, sim: { ...${blank}.sim, ${sim} } }, "${from}") ?? null`);
  assert.equal(next("price", ""), "duties");
  assert.equal(next("duties", ""), "notary");
  assert.equal(next("duties", `sale: "auction"`), "works"); // Biddit: the scale is known
  assert.equal(next("cash", "fam: 0"), "bank");
  assert.equal(next("stocks", ""), "price"); // back to the first empty one
});

test("All filled in: no Next, and no button to fill in", () => {
  const full = `{ ...${blank}, sim: { ...SIM0, bid: 300000 } }`;
  assert.equal(run(`nextForm(${full}, "price") ?? null`), null);
  assert.ok(!run(`financeHtml(${full})`).includes("Fill in"));
});

test("The type of sale and the allowance are asked too: nothing is chosen for you", () => {
  const without = (k) =>
    run(`emptyForms({ ...${blank}, sim: { ...SIM0, bid: 300000, ${k}: null } })`);
  assert.deepEqual(without("sale"), ["price"]);
  assert.deepEqual(without("abat"), ["duties"]);
  const form = run(`formHtml(${blank}.sim, ${blank}, "price")`);
  assert.ok(!form.includes('aria-pressed="true"'));
});

// ---------- The bank rate and the works ----------
test("The bank rate: Average shows the figure and its source, Manual a field", () => {
  const form = (isAverage) =>
    run(`(() => { const one = { ...${blank}, isAverage: ${isAverage} };
      return formHtml(inputsOf(one), one, "bank"); })()`);
  assert.match(form(true), /4\.00%.*October 2026.*European Central Bank/s);
  assert.ok(!form(true).includes('data-k="rate"'));
  assert.match(form(false), /data-k="rate"/);
});

test("Works linked to the home: their name and amount, and no field to type another amount", () => {
  const roof = [{ id: "a", name: "Roof", amount: 50000 }];
  const reviews = { "dream:works-a": { name: "Light", home: "h2", works: roof } };
  const code = `(() => { const one = { ...${blank}, home: "h2", sim: { ...SIM0, bid: 1 } };
    financePart = "costs";
    return [formHtml(inputsOf(one), one, "works"), financeHtml(one)]; })()`;
  const [form, page] = run(code, homes, reviews);
  assert.ok(!form.includes('data-k="works"') && form.includes('data-k="cont"'));
  assert.match(form, /Light.*€50,000/s);
  assert.match(page, /Works: €50,000 from "Light"/);
  assert.match(run(code, homes)[0], /data-k="works"/);
});

// Antoine's choice: the page says if you can afford it only in Bank
test("The warnings about the loan are in Bank only", () => {
  const inputs = `{ ...SIM0, bid: 450000, own: 0, fam: 0 }`;
  assert.match(part("bank", false, inputs), /class="warning"/);
  for (const name of ["costs", "cash", "rent", "index", "return"])
    assert.ok(!part(name, false, inputs).includes('class="warning"'), name);
});

// By hand: above 600,000 you lose 12.5% of 200,000 = 25,000. This is about the costs.
test("The warning about the lost allowance is in Costs", () => {
  const inputs = `{ ...SIM0, bid: 605000, own: 600000 }`;
  assert.match(part("costs", false, inputs), /Allowance cliff/);
  assert.ok(!part("bank", false, inputs).includes("Allowance cliff"));
});

test("Bank above your limit: said in Bank, in another colour", () => {
  const over = part("bank", false, `{ ...SIM0, bid: 900000, cap: 1000 }`);
  assert.match(over, /class="over">Over €1,000/);
  assert.ok(!part("bank").includes('class="over"'));
});

test("A linked home has a button to open it", () => {
  assert.match(part("costs", true, figures, "props[0]"), /data-open/);
  assert.ok(!part("costs", true).includes("data-open"));
});

test("A title with < is shown as text, never run as code", () =>
  assert.ok(
    !run(`(startNew("finance", "h1"), financeHtml(currentSim("finance")))`, homes).includes("<b>x"),
  ));

test("The works form has a button to plan them in Works. No other form has it.", () => {
  const form = (name) =>
    run(`formHtml(currentSim("finance").sim, currentSim("finance"), "${name}")`);
  assert.match(form("works"), /data-works>Plan the works in detail</);
  assert.match(form("works"), /data-panel="form:works"/);
  assert.ok(!form("price").includes("data-works"));
});
