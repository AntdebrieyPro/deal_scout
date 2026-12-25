/*
  OVERVIEW TESTS: check the Home tab: shortlist, auctions ending soon, and new homes.
  Run all the tests of the app with:  node --test

  They load the real files of the app, with invented homes.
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
  "../../js/homes/finance-parts.js",
  "./tools.js",
  "./find.js",
  "./home-page.js",
  "./agenda.js",
  "./simulations.js",
  "./sim-panels.js",
  "./quotes.js",
  "./sub-works.js",
  "./works.js",
  "./overview.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Run a line of code with these homes and reviews in memory, and give back plain data
function run(code, homes = [], reviews = {}) {
  ctx.example = { homes, reviews };
  vm.runInContext(`mode = "home"; props = example.homes; reviews = example.reviews;`, ctx);
  return JSON.parse(vm.runInContext(`JSON.stringify(${code} ?? null)`, ctx));
}
const ids = (code, homes, reviews) => run(`${code}.map((o) => o.id)`, homes, reviews);

// An invented home. stars = its score.
const home = (id, stars, more = {}) => ({ id, title: "Home " + id, scores: { a: stars }, ...more });

test("Shortlist: offers first, then visits, then the others by score", () => {
  const homes = [home("a", 3), home("b", 5), home("c", 1), home("d", 2), home("e", 5)];
  const reviews = {
    a: { status: "Shortlisted" },
    b: { status: "Shortlisted" },
    c: { status: "Offer made" },
    d: { status: "Visit planned" },
  };
  assert.deepEqual(ids("shortlist()", homes, reviews), ["c", "d", "b", "a"]);
});

test("A shortlisted home that is gone leaves the shortlist", () =>
  assert.deepEqual(
    ids("shortlist()", [home("a", 3, { gone: true })], { a: { status: "Shortlisted" } }),
    [],
  ));

// Each line: [from, to, days between]. The last two cross a change of the clock and a new year.
const days = [
  ["2026-03-05", "2026-03-05", 0],
  ["2026-03-05", "2026-03-06", 1],
  ["2026-03-05", "2026-03-04", -1],
  ["2026-03-27", "2026-03-30", 3],
  ["2026-12-30", "2027-01-02", 3],
];
for (const [from, to, expected] of days)
  test(`From ${from} to ${to}: ${expected} days`, () =>
    assert.equal(run(`daysUntil("${from}", "${to}")`), expected));

// Why: the last day of an auction still counts, and 7 days is the limit we agreed on.
// The year is 2099 because tabOf moves an auction to Gone once its real date has passed.
test("Ending soon: from today to 7 days, the first to end on top", () => {
  const auction = (id, end) => home(id, 3, { sale_type: "Online auction", auction_end: end });
  const homes = [
    auction("in8", "2099-03-13"),
    auction("in7", "2099-03-12"),
    auction("today", "2099-03-05"),
    auction("over", "2099-03-04"),
    auction("notMine", "2099-03-06"),
    home("noAuction", 3, { auction_end: "2099-03-06" }),
    home("noDate", 3, { sale_type: "Online auction" }),
  ];
  const reviews = Object.fromEntries(homes.map((o) => [o.id, { status: "Shortlisted" }]));
  delete reviews.notMine;
  assert.deepEqual(ids(`endingSoon("2099-03-05")`, homes, reviews), ["today", "in7"]);
});

// Each line: [last day of the auction, text shown on 5 March 2026]
const ends = [
  ["2026-03-05", "Ends today"],
  ["2026-03-06", "Ends tomorrow"],
  ["2026-03-08", "Ends in 3 days, 8 Mar"],
];
for (const [end, expected] of ends)
  test(`Auction until ${end}: ${expected}`, () =>
    assert.equal(run(`endsText("${end}", "2026-03-05")`), expected));

test("New to review: all are counted, the three best are shown", () => {
  const homes = [home("a", 1), home("b", 5), home("c", 3), home("d", 4), home("e", 5)];
  const reviews = { e: { status: "Passed" } };
  assert.equal(run("toReview().length", homes, reviews), 4);
  assert.deepEqual(ids("toReview().slice(0, 3)", homes, reviews), ["b", "d", "c"]);
});

// Why: below a long shortlist, you could miss an auction that ends today
test("Auctions ending soon come before the shortlist, and only when there are some", () => {
  const today = run("todayText()");
  const auction = home("a", 3, { sale_type: "Online auction", auction_end: today });
  const reviews = { a: { status: "Shortlisted" } };
  const html = run("overviewHtml()", [auction], reviews);
  assert.ok(html.includes("Ending soon"));
  assert.ok(html.indexOf("Ending soon") < html.indexOf("My shortlist"));
  assert.ok(!run("overviewHtml()", [home("a", 3)], reviews).includes("Ending soon"));
});

// Antoine's choice
test("What you have to do comes before the shortlist", () => {
  const html = run("overviewHtml()", [home("a", 3)], { a: { status: "Shortlisted" } });
  assert.ok(html.indexOf("To do") > -1 && html.indexOf("To do") < html.indexOf("My shortlist"));
});

test("Without a shortlist, the page says what to do", () => {
  const html = run("overviewHtml()", [home("a", 3)]);
  assert.ok(html.includes("Your shortlist is empty"));
  assert.ok(html.includes("Home a"));
});

test("Without any home, the page is still complete", () => {
  const html = run("overviewHtml()");
  assert.ok(html.includes("All caught up"));
  assert.ok(!/undefined|null|NaN/.test(html));
});

test("A title with < is shown as text, never run as code", () => {
  const bad = { id: "x", title: "<script>bad</script>" };
  assert.ok(!run("overviewHtml()", [bad]).includes("<script>"));
  assert.ok(!run("overviewHtml()", [bad], { x: { status: "Shortlisted" } }).includes("<script>"));
});

test("The colours: the status on the photo, and orange for an auction that ends soon", () => {
  const html = run("overviewHtml()", [home("a", 3)], { a: { status: "Visit planned" } });
  assert.ok(html.includes('class="label visit"'));
  assert.ok(!html.includes('class="facts soon"'));
  const line = run(`homeLine(props[0], "Ends today", "", "soon")`, [home("a", 3)]);
  assert.ok(line.includes('class="facts soon"'));
});
