/*
  COMPARE TESTS: check which homes are compared, and when a figure may be called the best.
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
  "./compare.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Saving is simulated: change only the app's memory
vm.runInContext(`function setReview(id, patch) { reviews[id] = { ...rv(id), ...patch }; }`, ctx);

// Run a line of code with these homes and reviews, and give back plain data
function run(code, homes, reviews = {}) {
  ctx.example = { homes, reviews };
  vm.runInContext(`mode = "home"; props = example.homes; reviews = example.reviews;`, ctx);
  return JSON.parse(vm.runInContext(`JSON.stringify(${code} ?? null)`, ctx));
}

// Invented homes. Private sales, so their price is fixed.
const home = (id, price, more = {}) => ({
  id,
  title: "Home " + id,
  price,
  living_m2: 100,
  scores: { a: 3 },
  ...more,
});
const homes = [home("a", 400000), home("b", 500000), home("c", 450000), home("d", 300000)];
const short = (more = {}) => ({ status: "Shortlisted", ...more });
const all = { a: short(), b: short(), c: short(), d: short() };

// ---------- Which homes ----------
const compared = "comparedHomes().map((o) => o.id)";

test("Nothing chosen yet: the first three of your shortlist", () => {
  const reviews = { ...all, d: { status: "Offer made" } };
  assert.deepEqual(run(compared, homes, reviews), ["d", "a", "b"]);
});

test("Your choice is kept, in the order you chose", () => {
  const reviews = { ...all, "dream:compare": { homes: ["c", "a"] } };
  assert.deepEqual(run(compared, homes, reviews), ["c", "a"]);
});

test("A passed home leaves the comparison, and another one takes its place", () => {
  const reviews = { ...all, a: { status: "Passed" }, "dream:compare": { homes: ["c", "a"] } };
  assert.deepEqual(run(compared, homes, reviews), ["c", "b", "d"]);
});

test("A compared home that is gone stays, marked as gone", () => {
  const sold = [home("a", 400000, { gone: true }), ...homes.slice(1)];
  const reviews = { ...all, "dream:compare": { homes: ["a", "b"] } };
  assert.deepEqual(run(compared, sold, reviews), ["a", "b"]);
  assert.match(run("compareHtml()", sold, reviews), /Sold \/ gone/);
});

test("Two homes at least, three at most", () => {
  const code = (start, tap) => `(() => {
    reviews["dream:compare"] = { homes: ${JSON.stringify(start)} };
    const message = toggleCompared("${tap}");
    return [message, ${compared}];
  })()`;
  assert.deepEqual(run(code(["a", "b"], "c"), homes, { ...all }), ["", ["a", "b", "c"]]);
  assert.deepEqual(run(code(["a", "b", "c"], "b"), homes, { ...all }), ["", ["a", "c"]]);
  const tooFew = run(code(["a", "b"], "a"), homes, { ...all });
  assert.match(tooFew[0], /at least two/i);
  assert.deepEqual(tooFew[1], ["a", "b"]);
  const tooMany = run(code(["a", "b", "c"], "d"), homes, { ...all });
  assert.match(tooMany[0], /three homes at most/i);
  assert.deepEqual(tooMany[1], ["a", "b", "c"]);
});

test("Compare from the page of a home: this home comes first", () => {
  const code = `(addToCompare("d"), ${compared})`;
  const reviews = { ...all, "dream:compare": { homes: ["a", "b", "c"] } };
  assert.deepEqual(run(code, homes, reviews), ["d", "a", "b"]);
});

test("Compare is offered from two homes, and only for a home of the shortlist", () => {
  assert.equal(run("canCompare(props[0])", homes, { a: short() }), false);
  assert.equal(run("canCompare(props[0])", homes, { a: short(), b: short() }), true);
  assert.equal(run("canCompare(props[2])", homes, { a: short(), b: short() }), false);
});

// ---------- The best value ----------
//
// Each line: [what it is, values, is a low value better?, which ones are the best]
const bests = [
  ["the lowest", [3, 1, 2], true, [false, true, false]],
  ["the highest", [3, 1, 2], false, [true, false, false]],
  ["two equal bests", [1, 1, 2], true, [true, true, false]],
  ["all equal: no best", [2, 2], true, [false, false]],
  ["one unknown: nobody knows which is best", [1, null, 2], true, [false, false, false]],
];
for (const [name, values, lowest, expected] of bests)
  test(`Best value: ${name}`, () =>
    assert.deepEqual(run(`bestOf(${JSON.stringify(values)}, ${lowest})`, homes), expected));

// ---------- The lines ----------
//
// One line of the comparison of homes a and b, by its title
const line = (title, list, reviews) =>
  run(`compareLines(props.slice(0, 2)).find((x) => x.title === "${title}")`, list, reviews);
const sim = (more) => short({ sim: { sale: "private", works: 50000, coloc: 2000, ...more } });

test("The lines and their order. My needs only when you chose some.", () => {
  const titles = [
    "Coup de coeur",
    "Score",
    "Price",
    "Price per m²",
    "Simulation",
    "Total project cost",
    "Bank payment per month",
    "ROI on investment",
  ];
  assert.deepEqual(run("compareLines(props).map((x) => x.title)", homes, all), titles);
  const needs = { ...all, "dream:needs": { minArea: 90 } };
  const withNeeds = run("compareLines(props).map((x) => x.title)", homes, needs);
  assert.deepEqual(withNeeds, [titles[0], "My needs", ...titles.slice(1)]);
});

test("Price: the lowest is the best", () => {
  const { cells } = line("Price", homes, all);
  assert.deepEqual(
    cells.map((cell) => [cell.text, cell.best]),
    [
      ["€400k", true],
      ["€500k", false],
    ],
  );
});

test("Price of an open auction: it can still go up, so there is no best", () => {
  const auction = { sale_type: "Online auction", auction_end: "2099-01-01" };
  const { cells } = line("Price", [home("a", 200000, auction), homes[1]], all);
  assert.equal(cells[0].note, "auction still open");
  assert.deepEqual(
    cells.map((cell) => cell.best),
    [false, false],
  );
});

test("Coup de coeur: not given yet is not zero", () => {
  const reviews = { ...all, "dream:a": { hearts: 4 } };
  const { cells } = line("Coup de coeur", homes, reviews);
  assert.equal(cells[1].text, "Not yet");
  assert.equal(cells[0].best, false);
});

test("Needs: an unknown one prevents a best", () => {
  const list = [home("a", 1), home("b", 1, { living_m2: null })];
  const { cells } = line("My needs", list, { ...all, "dream:needs": { minArea: 90 } });
  assert.deepEqual(
    [cells[0].text, cells[1].text, cells[1].note],
    ["1 of 1", "0 of 1", "1 unknown"],
  );
  assert.equal(cells[0].best, false);
});

test("The costs and the return are the same as in Finance", () => {
  const reviews = { a: sim({ bid: 400000 }), b: sim({ bid: 500000 }) };
  const c = run("simFull(simState(props[0]), 400000)", homes, reviews);
  const cost = line("Total project cost", homes, reviews).cells;
  const euros = (value) => "€" + Math.round(value).toLocaleString("en-GB");
  assert.equal(cost[0].text, euros(c.total));
  assert.equal(cost[0].best, true);
  assert.equal(line("Bank payment per month", homes, reviews).cells[0].text, euros(c.pay));
  const roi = line("ROI on investment", homes, reviews).cells;
  assert.equal(roi[0].text, c.r10Tot.toFixed(1) + "% /y");
  assert.equal(roi[0].best, true); // same rent for a lower price
});

test("Without works: said under the cost, and never the best", () => {
  const reviews = { a: sim({ bid: 400000, works: 0 }), b: sim({ bid: 500000 }) };
  for (const title of ["Total project cost", "Bank payment per month", "ROI on investment"]) {
    const { cells } = line(title, homes, reviews);
    assert.equal(cells[0].note, "without works", title);
    assert.equal(cells[0].open, "works", title);
    assert.ok(!cells[0].best && !cells[1].best, title);
  }
});

test("Without a rent: no return, but a button to add it", () => {
  const reviews = { a: sim({ bid: 400000, coloc: 0 }), b: sim({ bid: 500000 }) };
  const { cells } = line("ROI on investment", homes, reviews);
  assert.deepEqual([cells[0].text, cells[0].open], ["Add rent", "finance"]);
  assert.equal(cells[1].best, false);
});

test("Without a price: nothing is calculated", () => {
  const list = [home("a", null), homes[1]];
  const reviews = { a: sim({ bid: null }), b: sim({ bid: 500000 }) };
  assert.equal(line("Price", list, reviews).cells[0].text, "–");
  for (const title of ["Total project cost", "Bank payment per month", "ROI on investment"])
    assert.equal(line(title, list, reviews).cells[0].text, "Add price", title);
});

// Finance keeps the bid of the day you opened it. The auction may be higher now.
test("An auction calculated at the current bid or lower is never the best", () => {
  const auction = { sale_type: "Online auction", auction_end: "2099-01-01" };
  const list = [home("a", 300000, auction), homes[1]];
  const cell = (bid) =>
    line("Total project cost", list, { a: sim({ bid, sale: "auction" }), b: sim({ bid: 500000 }) })
      .cells[0];
  assert.deepEqual([cell(250000).note, cell(250000).best], ["bid is now €300k", false]);
  assert.deepEqual([cell(300000).note, cell(300000).best], ["at the current bid", false]);
  assert.deepEqual([cell(380000).note, cell(380000).best], ["with a bid of €380k", true]);
});

test("Works of the home are used in its cost", () => {
  const works = [{ id: "x", name: "Roof", amount: 70000 }];
  const reviews = { a: sim({ bid: 400000 }), b: sim({ bid: 500000 }) };
  const cost = (more) => line("Total project cost", homes, { ...reviews, ...more }).cells[0].text;
  assert.equal(cost({ "dream:a": { works } }), cost({ a: sim({ bid: 400000, works: 70000 }) }));
});

// Why: figures nobody chose would look like a real calculation
test("A home without a simulation: no costs, but a button to add one", () => {
  const reviews = { a: short(), b: sim({ bid: 500000 }) };
  const cell = line("Simulation", homes, reviews).cells[0];
  assert.deepEqual([cell.text, cell.open], ["Add one", "finance"]);
  for (const title of ["Total project cost", "Bank payment per month", "ROI on investment"]) {
    const { cells } = line(title, homes, reviews);
    assert.equal(cells[0].text, "–", title);
    assert.ok(!cells[1].best, title);
  }
});

// Why: with more cash the payment is lower, and that says nothing about the home
test("Another cash or loan: no best payment or return, but still a best cost", () => {
  const own = (id, bid, cash) => ({
    [`dream:sim-${id}`]: {
      name: "S",
      home: id,
      sim: { bid, sale: "private", works: 50000, coloc: 2000, years: 25, rate: 4, own: cash },
    },
  });
  const bests = (cash) =>
    ["Total project cost", "Bank payment per month", "ROI on investment"].map((title) =>
      line(title, homes, {
        ...all,
        ...own("a", 400000, 50000),
        ...own("b", 500000, cash),
      }).cells.some((cell) => cell.best),
    );
  assert.deepEqual(bests(50000), [true, true, true]);
  assert.deepEqual(bests(90000), [true, false, false]);
});

// ---------- The page ----------
test("Every line has an explanation, and the page never names a winner", () => {
  assert.ok(run("compareLines(props)", homes, all).every((x) => x.help.length > 20));
  assert.match(run("compareHtml()", homes, all), /no overall winner/i);
});

test("Titles are shown as text, never run as code", () => {
  const bad = [home("a", 1, { title: "<b>x</b>" }), homes[1]];
  assert.ok(!run("compareHtml()", bad, all).includes("<b>x</b>"));
});

test("The Home tab offers Compare from two shortlisted homes", () => {
  assert.ok(!run("shortlistHtml()", homes, { a: short() }).includes("data-compare"));
  assert.ok(run("shortlistHtml()", homes, { a: short(), b: short() }).includes("data-compare"));
});

// ---------- Compare in To review and Passed ----------
//
// Homes a and b are still to review, c and d are passed. The better score comes first.
const mixed = [
  home("a", 400000),
  home("b", 500000, { scores: { a: 4 } }),
  home("c", 450000),
  home("d", 300000),
  home("e", 350000),
  home("f", 360000),
];
const passed = { c: { status: "Passed" }, d: { status: "Passed" } };
const inFind = (from, code, reviews = passed, text = "") =>
  run(
    `(() => { tab = "${from}"; searchText = "${text}"; compareFrom("${from}");
      const answer = ${code}; compareFrom("short"); searchText = ""; tab = "todo"; return answer; })()`,
    mixed,
    structuredClone(reviews),
  );

test("Compare in a tab starts with its first homes, in the order of the screen", () => {
  assert.deepEqual(inFind("todo", compared), ["b", "a", "e"]);
  assert.deepEqual(inFind("closed", compared), ["c", "d"]);
});

test("Only the homes of that tab can be chosen, those that match your search first", () => {
  const choices = "compareChoices().map((o) => o.id)";
  assert.deepEqual(inFind("closed", choices), ["c", "d"]);
  assert.deepEqual(inFind("todo", choices, passed, "home f"), ["f", "b", "a", "e"]);
});

// Why: "dream:compare" is your choice for the shortlist, on all your devices
test("Comparing in To review never changes the comparison of your shortlist", () => {
  const reviews = { ...passed, "dream:compare": { homes: ["x", "y"] } };
  const code = `[toggleCompared("e"), ${compared}, reviews["dream:compare"].homes]`;
  assert.deepEqual(inFind("todo", code, reviews), ["", ["b", "a"], ["x", "y"]]);
});

// Example: you open a home from the comparison, tap Shortlisted, and come back
test("A home you decide on while comparing stays in the comparison", () => {
  const code = `(reviews.b = { status: "Shortlisted" }, [${compared}, compareHtml()])`;
  const [ids, html] = inFind("todo", code);
  assert.deepEqual(ids, ["b", "a", "e"]);
  assert.ok(html.includes("<small>Shortlisted</small>"));
  assert.ok(html.includes("<small>To review</small>") && !html.includes("<small>New</small>"));
});

test("The button Compare: in To review, Shortlist and Passed, from two homes. Not in Gone.", () => {
  const shows = (from, list, reviews) =>
    run(`(tab = "${from}", canCompareTab())`, list, structuredClone(reviews));
  assert.equal(shows("todo", mixed, passed), true);
  assert.equal(shows("closed", mixed, passed), true);
  assert.equal(shows("short", mixed, { a: short(), b: short() }), true);
  assert.equal(shows("short", mixed, { a: short() }), false);
  assert.equal(shows("closed", mixed, { c: { status: "Passed" } }), false);
  const sold = mixed.map((o) => ({ ...o, gone: true }));
  assert.equal(shows("gone", sold, {}), false);
});

test("The page of a home still compares with the shortlist", () => {
  const reviews = { ...passed, a: short(), b: short() };
  const code = `[canCompare(props[0]), canCompare(props[4]), (addToCompare("a"), ${compared})]`;
  assert.deepEqual(inFind("todo", code, reviews), [true, false, ["a", "b"]]);
});
