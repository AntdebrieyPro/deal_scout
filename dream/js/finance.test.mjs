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

// Open one part of the page. Out: its text.
const part = (name, inputs = figures, home = "null") =>
  run(
    `(() => { financePart = "${name}"; const s = ${inputs};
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
  const large = (name) => part(name, inputs).match(/class="large".*?<small>(.*?)<.*?<b>(.*?)</s); // without the arrow
  assert.deepEqual(large("costs").slice(1), ["Total project cost", "€392,000"]);
  assert.deepEqual(large("bank").slice(1), ["Total to pay back", "€392,000"]); // rate 0%
  assert.deepEqual(large("cash").slice(1), ["Total cash", "€0"]);
  assert.deepEqual(large("rent").slice(1), ["Rent / month", "€2,000"]);
  assert.equal(large("return")[1], "ROI on investment");
});

// Antoine's choice: everything is visible, in the order in which the total is made
test("Costs: all the lines at once, without a button More details", () => {
  const titles = (html) => [...html.matchAll(/class="figure[^>]*><span>(.*?)</g)].map((m) => m[1]);
  assert.deepEqual(titles(part("costs")), [
    "Bid / price",
    "Living area",
    "Registration duties 0% ✓",
    "Notary &amp; fees 0%",
    "Works budget",
    "Contingency 15%",
    "Grants",
    "Works, all-in",
    "Mortgage deed costs 0%",
    "Duration",
    "Costs during works",
  ]);
  for (const name of PARTS) assert.ok(!part(name).includes("More details"), name);
});

// Antoine's choice: like the vacancy, a line shows the % you chose
test("The % you chose is next to the duties, the notary, the deed and the family loan", () => {
  const inputs = `{ ...SIM0, bid: 400000, abat: false, reg: 12.5, notary: 1.6, deed: 2, fam: 50000, famRate: 1.5 }`;
  assert.match(
    part("costs", inputs),
    />Registration duties 12.5%<.*>Notary &amp; fees 1.6%<.*>Mortgage deed costs 2%</s,
  );
  assert.match(part("bank", inputs), />Mortgage deed costs 2%</);
  assert.match(part("cash", inputs), />Family loan 1.5%</);
});

// The scale of Biddit up to €600,000 is 13.5%, of which 12.5% are duties: 1% for the notary
test("A Biddit auction shows the % of its scale, or the one you typed", () => {
  const auction = (more) => part("costs", `{ ...SIM0, bid: 600000, sale: "auction", ${more} }`);
  assert.match(auction("notaryA: null"), />Notary &amp; fees 1%</);
  assert.match(auction("notaryA: 1.2"), />Notary &amp; fees 1.2%</);
});

test("No % before you chose one", () => {
  const html = part("costs", `{ ...currentSim("finance").sim, bid: 300000, sale: "private" }`);
  assert.match(html, />Notary &amp; fees</);
  assert.match(html, />Mortgage deed costs</);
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
test("Cash: starts with your cash and the family's, with their total", () => {
  const html = part("cash", `{ ...${figures}, own: 60000, fam: 40000 }`);
  assert.match(html, /Total cash<.*?€100,000/s);
  const lines = Object.entries(linesOf(html));
  assert.deepEqual(lines.slice(0, 2), [
    ["Own cash in", "€60,000"],
    ["Family loan 0%", "€40,000"],
  ]);
  // Nothing about 10 years or a year: Antoine asked to remove those lines
  assert.deepEqual(
    lines.map(([title]) => title),
    ["Own cash in", "Family loan 0%", "Family / month"],
  );
});

// By hand: 300,000 borrowed over 20 years at 3% is about 1,660 a month (a usual loan table gives
// between 1,655 and 1,664), so about 398,400 in total: 300,000 and 98,400 of interest.
// The deed costs 2% of the loan, here on top of it: they are borrowed too, so nothing is added.
test("Bank: what you pay back in total, then the amount, the rate, the interest and the deed", () => {
  const inputs = `{ ...${figures}, rate: 3 }`;
  const html = part("bank", inputs);
  const lines = linesOf(html);
  assert.deepEqual(Object.keys(lines), [
    "Amount borrowed",
    "Interest rate",
    "Bank interest, total",
    "Mortgage deed costs 0%",
    "Bank / month",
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
  const html = part("index", inputs);
  assert.match(html, /class="large" data-form="growth".*?Value growth \/ year<.*?<b>€6,000</s);
  assert.deepEqual(linesOf(html), {
    "Property value growth": "2% /y",
    "Rent &amp; cost indexation": "1.5% /y",
    "Stock market return (to compare)": "7% /y",
  });
  assert.ok(!part("return", inputs).includes('data-form="growth"'));
});

test("Index: a rate you did not fill in shows a dash, also when the rent is known", () => {
  const lines = linesOf(part("index", `{ ...${figures}, grow: null, idx: null, stock: null }`));
  assert.deepEqual(Object.values(lines), ["–", "–", "–"]);
});

test("Total cash needs both amounts, and the total to pay back needs the loan", () => {
  assert.match(part("cash", `{ ...${figures}, fam: null }`), /Total cash<.*?<b>–/s);
  assert.match(part("bank", `{ ...${figures}, rate: null }`), /Total to pay back<.*?<b>–/s);
});

test("The next 20 years are at the bottom of Return", () => {
  assert.match(part("return"), /ROI on investment.*Next 20 years.*End of year.*20<\/th>/s);
  for (const name of ["costs", "cash", "bank", "rent", "index"])
    assert.ok(!part(name).includes("End of year"), name);
});

// Antoine's choice: the large figure, then the table. No lines in between.
test("Return: only the ROI on investment and the table, with an explanation on tap", () => {
  const html = part("return");
  assert.deepEqual(linesOf(html), {});
  assert.match(html, /class="large" data-tip="ROI on investment"/);
  for (const name of PARTS) assert.ok(!part(name).includes("Yearly ROI on cash"), name);
});

// By hand: €100 growing 5% a year = 100 x 1.05^10 = €163 after 10 years
test("The explanation of the ROI on investment: an example, and your stock market figure", () => {
  const tip = (stock) =>
    run(`(() => { const s = { ...${figures}, stock: ${stock} }; simLast = simFull(s, s.bid);
      return SIM_TIPS["ROI on investment"](); })()`);
  assert.match(tip(7), /5% a year turns €100 into about €163 after 10 years/);
  assert.match(tip(7), /stock market: 7% a year/);
  assert.doesNotMatch(tip(0), /0% a year in your figures/);
});

// The figures Antoine asked to remove from Dream. They are still in Deal Scout.
const REMOVED = [
  "Price + costs",
  "Maximum bid",
  "You pay / year once rented",
  "Cash in, 10 years",
  "My cash in, 10 years",
  "ROI 10 years",
  "Yearly ROI on my cash",
  "Stocks at 7%, 10 years",
  "Cash after 10 years",
  "Gain, 10 years",
  "My gain, 10 years",
];

// Why: a figure of the simulator that is on no page would be lost silently
test("Every figure of the simulator is still somewhere, with its value", () => {
  const inputs = `{ ...SIM0, bid: 450000, works: 70000, grant: 5000, coloc: 1900 }`;
  const page = PARTS.map((name) => part(name, inputs)).join("");
  const all = run(`(() => { const s = ${inputs}; const c = simFull(s, s.bid);
    return [...simGroups(s, c, s.bid, maxBid(s), eurF, false).flatMap(([, boxes]) => boxes), ...simBoxes(c)]; })()`);
  assert.ok(all.length > 30);
  for (const title of REMOVED)
    assert.ok(
      all.some(([name]) => name === title),
      title,
    );
  for (const [title, value] of all)
    if (!REMOVED.includes(title)) assert.ok(page.includes(value), `${title}: ${value}`);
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

test("Every form can be opened from a line", () => {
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
    const html = run(`(financePart = "${name}", financeHtml(${blank}))`);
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
  assert.equal(next("growth", ""), "price"); // back to the first empty one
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
  assert.match(part("bank", inputs), /class="warning"/);
  for (const name of ["costs", "cash", "rent", "index", "return"])
    assert.ok(!part(name, inputs).includes('class="warning"'), name);
});

// By hand: above 600,000 you lose 12.5% of 200,000 = 25,000. This is about the costs.
test("The warning about the lost allowance is in Costs", () => {
  const inputs = `{ ...SIM0, bid: 605000, own: 600000 }`;
  assert.match(part("costs", inputs), /Allowance cliff/);
  assert.ok(!part("bank", inputs).includes("Allowance cliff"));
});

test("Bank above your limit: said in Bank, in another colour", () => {
  const over = part("bank", `{ ...SIM0, bid: 900000, cap: 1000 }`);
  assert.match(over, /class="over">Over €1,000/);
  assert.ok(!part("bank").includes('class="over"'));
});

test("A linked home has a button to open it", () => {
  assert.match(part("costs", figures, "props[0]"), /data-open/);
  assert.ok(!part("costs").includes("data-open"));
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

// ---------- Price per m², next to the total project cost ----------
//
// By hand: a home of 150 m² listed at €450,000 = €3,000/m². With a total of €600,000: €4,000/m².
// Without taxes, notary, works and deed, the total project cost is the price you typed.
// With 200 m² typed by hand: 600,000 / 200 = €3,000/m² and 450,000 / 200 = €2,250/m².
const flat = { id: "h1", title: "Example", price: 450000, living_m2: 150 };
const plain = `{ ...SIM0, bid: 600000, reg: 0, notary: 0, works: 0, own: 600000, fam: 0, deed: 0 }`;
const perArea = (home, inputs = plain, area = null) =>
  run(
    `(() => { const s = ${inputs}; const ready = forMath(s);
    return areaFigures(s, simFull(ready, ready.bid), { home: "h1", area: ${area} }); })()`,
    home ? [home] : [],
  );
const areaLines = (area, price, title = "Listed price per m²") => [
  ["Living area", area],
  [title, price],
];

test("Next to the total: only the total per m². The area and the listed price are lines.", () =>
  assert.deepEqual(perArea(flat), {
    total: ["€4,000/m²", "all-in"],
    lines: areaLines("150 m²", "€3,000"),
  }));

test("The area you typed replaces the one of the listing in both prices", () =>
  assert.deepEqual(perArea(flat, plain, 200), {
    total: ["€3,000/m²", "all-in"],
    lines: areaLines("200 m²", "€2,250"),
  }));

test("The price of an open auction is the current bid, not a listed price", () => {
  const auction = { ...flat, sale_type: "Online auction" };
  assert.deepEqual(perArea(auction).lines, areaLines("150 m²", "€3,000", "Current bid per m²"));
});

test("What is unknown is a dash or left out, never guessed", () => {
  const unknown = perArea({ ...flat, living_m2: null });
  assert.deepEqual(unknown, { total: null, lines: areaLines("–", "–") });
  assert.deepEqual(perArea(null), { total: null, lines: [["Living area", "–"]] });
  // An area you typed works without the listing, and without a home
  assert.equal(perArea({ ...flat, living_m2: null }, plain, 200).total[0], "€3,000/m²");
  assert.deepEqual(perArea(null, plain, 200).lines, [["Living area", "200 m²"]]);
  assert.deepEqual(perArea({ ...flat, price: null }).lines, [["Living area", "150 m²"]]);
  // No price typed yet: the total is still a dash
  assert.equal(perArea(flat, "{ ...SIM0, bid: null }").total, null);
});

test("Without an amount for the works, the total per m² says so", () => {
  const noWorks = plain.replace("works: 0", "works: null");
  assert.deepEqual(perArea(flat, noWorks).total, ["€4,000/m²", "without works"]);
});

test("In Costs only: the area and the listed price come after the price, and the area opens its form", () => {
  const page = (part) =>
    run(`(financePart = "${part}", financeHtml({ home: "h1", sim: ${plain} }))`, [flat]);
  assert.match(page("costs"), /€4,000\/m²/);
  assert.match(
    page("costs"),
    /Bid \/ price.*data-form="price"><span>Living area.*Listed price per m².*Registration duties/s,
  );
  assert.doesNotMatch(page("bank"), /perArea|Living area/);
  page("costs");
});

test("The living area is in the step Price, filled in with the listing, and says where it comes from", () => {
  const form = (area, home = flat) =>
    run(`formHtml(${plain}, { home: "h1", area: ${area}, sim: ${plain} }, "price")`, [home]);
  assert.match(form(null), /id="areaField"[^>]*value="150"/);
  assert.match(form(null), /The listing says 150 m²/);
  assert.match(form(200), /id="areaField"[^>]*value="200"/);
  assert.match(form(null), /Total per m², all-in.*€4,000/s);
  assert.match(form(null, { ...flat, living_m2: null }), /The listing does not give/);
  assert.ok(
    !run(`formHtml(${plain}, { home: "h1", sim: ${plain} }, "duties")`).includes("areaField"),
  );
});

test("Your area is saved in the simulation only. Empty, 0 or the one of the listing: not yours", () => {
  const saved = (code) =>
    run(`(startNew("finance", "h1"), ${code}, currentSim("finance"))`, [flat]);
  assert.equal(saved("saveArea(200)").area, 200);
  assert.equal(saved("saveArea(200)").home, "h1");
  for (const typed of ["null", "0", "150"])
    assert.equal(saved(`saveArea(200), saveArea(${typed})`).area, null, typed);
  assert.equal(run(`(startNew("finance", "h1"), saveArea(200), props[0].living_m2)`, [flat]), 150);
});

test("Your area: kept in a copy, gone after a reset or for another home", () => {
  const homes = [flat, { ...flat, id: "h2", living_m2: 90 }];
  const after = (start, code) =>
    run(
      `(startNew("finance", ${start}), saveArea(200), ${code}, currentSim("finance").area)`,
      homes,
    );
  assert.equal(after(`"h1"`, `copyCurrent("finance")`), 200);
  assert.equal(after(`"h1"`, `resetCurrent("finance")`), null);
  assert.equal(after(`"h1"`, `linkHome("finance", "h2")`), null);
  // Typed without a home, then linked: what you typed stays
  assert.equal(after("null", `linkHome("finance", "h1")`), 200);
});

// ---------- The steps of "Fill in the figures" ----------
//
// Antoine's rule: the deed costs are a % of the bank loan, so they come after it
test("The order of the steps: what it costs, how you pay it, what it brings in", () =>
  assert.deepEqual(run("FORM_ORDER"), [
    "price",
    "duties",
    "notary",
    "works",
    "cash",
    "family",
    "bank",
    "deed",
    "rent",
    "running",
    "growth",
  ]));

test("Every form is a step, once", () =>
  assert.deepEqual(run("[...FORM_ORDER].sort()"), run("Object.keys(FINANCE_FORMS).sort()")));

const step = (name, sim = "") =>
  run(`(() => { const one = { ...${blank}, sim: { ...${blank}.sim, ${sim} } };
    return formHtml(inputsOf(one), one, "${name}"); })()`);

test("Back is next to Agree and continue, except on the first step", () => {
  assert.match(step("deed"), /id="formBack">Back<.*id="formNext">Agree and continue</s);
  assert.match(step("deed"), /Step 8 of 11/);
  assert.ok(!step("price").includes("formBack"));
  assert.equal(run(`previousForm("deed")`), "bank");
  assert.equal(run(`previousForm("price") ?? null`), null);
});

test("The last step says finish. A complete form has only Done.", () => {
  const last = run(`(() => { const one = { ...${blank}, sim: { ...SIM0, bid: 1, stock: null } };
    return formHtml(inputsOf(one), one, "growth"); })()`);
  assert.match(last, /id="formNext">Agree and finish</);
  const done = run(`formHtml({ ...SIM0, bid: 1 }, { sim: { ...SIM0, bid: 1 } }, "deed")`);
  assert.ok(done.includes(">Done<") && !done.includes("formBack") && !done.includes("Agree"));
});

test("A box is only shown when it matters: no works, no loan or no rent, no details", () => {
  const hidden = (name, sim) =>
    [...step(name, sim).matchAll(/data-box="(\w+)" hidden/g)].map((found) => found[1]);
  assert.deepEqual(hidden("works", "works: 0"), ["cont", "grant", "wm", "util"]);
  assert.deepEqual(hidden("works", "works: 5000"), []);
  assert.deepEqual(hidden("family", "fam: 0"), ["famY", "famRate"]);
  assert.deepEqual(hidden("family", "fam: 50000"), []);
  assert.deepEqual(hidden("rent", "coloc: 0"), ["vac"]);
});

// Why: a contingency of 0% saved while there are no works would stay 0% once there are works
test("Agreeing never saves a suggestion you could not see", () => {
  const kept = (sim, suggested) => run(`visibleOnly({ ...SIM0, ${sim} }, ${suggested})`);
  assert.deepEqual(kept("works: 0", "{ works: 0, cont: 0, wm: 0 }"), { works: 0 });
  assert.deepEqual(kept("works: 9", "{ cont: 0, wm: 0 }"), { cont: 0, wm: 0 });
});

test("The figures of a step: what it changes, and no empty dash before the loan is known", () => {
  const early = `bid: 300000, sale: "private", reg: 12.5, abat: false`;
  const results = (name, sim) => step(name, sim).match(/id="formResults">(.*?)<\/dl>/s)[1];
  // By hand: 12.5% of 300,000 = 37,500
  assert.match(results("duties", early), /Registration duties 12.5%.*€37,500.*Total project cost/s);
  assert.ok(!results("duties", early).includes("–"));
  assert.ok(!results("duties", early).includes("Bank / month"));
  assert.match(
    results("deed", early + ", own: 0, years: 25"),
    /Mortgage deed costs.*Bank \/ month/s,
  );
  // Without a price there is nothing yet: one line, so that the box is not empty
  assert.equal(results("price").match(/<dt>/g).length, 1);
});

test("The allowance: said when the price is too high for it", () => {
  assert.match(step("duties", "bid: 640000"), /does not apply/);
  assert.ok(!step("duties", "bid: 600000").includes("does not apply"));
});

// Why: "todo" was also the name of a line of the agenda, so its layout squashed the type of sale
test("The highlight of a box has names that no other part of the app uses", () => {
  const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
  const form = step("price") + step("deed");
  const looks = new Set([...form.matchAll(/class="mark (\w+)"/g)].map((found) => found[1]));
  assert.equal(looks.size, 2);
  for (const look of looks) assert.ok(!new RegExp(`(^|[\\s,])\\.${look}\\b`, "m").test(css), look);
});
