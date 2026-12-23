/*
  GONE MATH TESTS: check the calculations of gone-math.js on invented homes.
  Run all the tests of the app with:  node --test

  The expected figures were worked out by hand.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Run the app's files in a small separate space, in the same order as index.html
const ctx = vm.createContext({ console });
const files = ["../core/helpers.js", "homes.js", "../companies/companies.js", "gone-math.js"];
for (const file of files)
  vm.runInContext(readFileSync(new URL("./" + file, import.meta.url), "utf8"), ctx);

// Run one function of the app with these homes and reviews. "Today" is always 20 March 2026.
// The JSON step turns the answer into plain values that the checks can compare.
function run(code, homes, reviews = {}) {
  ctx.example = { homes, reviews };
  vm.runInContext("props = example.homes; reviews = example.reviews;", ctx);
  return JSON.parse(vm.runInContext(`JSON.stringify(${code})`, ctx));
}
const today = '"2026-03-20"';
const home = (id, more) => ({ id, title: id, commune: "Ixelles 1050", type: "House", ...more });

test("Median: the middle value, or the average of the two in the middle", () => {
  assert.equal(run("median([700, 500, 900])", []), 700);
  assert.equal(run("median([500, 700, 900, 600])", []), 650);
  assert.equal(run("median([null, 500, undefined])", []), 500);
  assert.equal(run("median([])", []), null);
});

// Each line: [what it is, the home, your review, is it gone?]
const auction = { sale_type: "Online auction" };
const goneExamples = [
  ["a home for sale", {}, {}, false],
  ["a home the scout found gone, even if you passed", { gone: true }, { status: "Passed" }, true],
  ["a home you marked as sold", {}, { status: "Sold / gone" }, true],
  ["an auction that ended yesterday", { ...auction, auction_end: "2026-03-19" }, {}, true],
  ["an auction that ends today", { ...auction, auction_end: "2026-03-20" }, {}, false],
  ["an auction without an end date", { ...auction }, {}, false],
];
for (const [what, more, review, expected] of goneExamples)
  test(`Gone or not: ${what}`, () =>
    assert.equal(run(`isGone(props[0], ${today})`, [home("x", more)], { x: review }), expected));

test("Days online: from the listing date to the gone date", () => {
  const days = (more) => run(`goneRow(props[0], ${today}).days`, [home("x", more)]);
  assert.equal(days({ gone: true, listing_date: "2026-03-01", gone_on: "2026-03-15" }), 14);

  // An ended auction without a gone date uses the end of the auction
  const ended = { ...auction, listing_date: "2026-03-01", auction_end: "2026-03-11" };
  assert.equal(days(ended), 10);

  // Unknown dates give nothing, never a guess
  assert.equal(days({ gone: true, listing_date: "2026-03-01" }), null);
  assert.equal(days({ gone: true, gone_on: "2026-03-15" }), null);

  // Still for sale: counted until today
  assert.equal(days({ listing_date: "2026-03-01" }), 19);
});

test("The commune is written without its postcode, wherever the postcode is", () => {
  assert.equal(run("communeName('Ixelles 1050')", []), "Ixelles");
  assert.equal(run("communeName('1060 Saint-Gilles')", []), "Saint-Gilles");
});

// Six homes: four gone (two passed or undecided, two shortlisted), one for sale, one unverified
const homes = [
  home("a", { gone: true, price: 600000, living_m2: 200, scores: { location: 4 } }),
  home("b", { gone: true, price: 800000, living_m2: 200, scores: { location: 3 } }),
  home("c", { gone: true, price: 700000, living_m2: 200, scores: { location: 5 } }),
  home("d", { ...auction, auction_end: "2026-03-01", price: 900000, living_m2: 300 }),
  home("e", { price: 770000, living_m2: 200, scores: { location: 4 } }),
  home("f", { unverified: true, price: 1, living_m2: 1 }),
];
const reviews = {
  a: { status: "Passed" },
  c: { status: "Visit planned" },
  d: { status: "Offer made" },
  e: { status: "Shortlisted" },
};

test("Each home is in the right group", () => {
  const report = run(`goneReport(${today})`, homes, reviews);
  const ids = (rows) => rows.map((r) => r.id).sort();
  assert.deepEqual(ids(report.gone), ["a", "b", "c", "d"]);
  assert.deepEqual(ids(report.passed), ["a", "b"]);
  assert.deepEqual(ids(report.shortlisted), ["c", "d"]);
  assert.deepEqual(ids(report.forSale), ["e"]);
});

test("The figures of a group", () => {
  const f = run(`groupFigures(goneReport(${today}).passed)`, homes, reviews);
  assert.equal(f.count, 2);
  assert.equal(f.price, 700000);
  assert.equal(f.low, 600000);
  assert.equal(f.high, 800000);
  assert.equal(f.perM2, 3500);
  assert.equal(f.days, null);
  assert.equal(f.score, 3.5);
  assert.equal(f.highScores, 1);
});

test("A shortlisted home is compared with gone homes of the same commune", () => {
  // Gone in Ixelles: 3000, 4000, 3500 and 3000 per m², so the median is 3250.
  // Home e: 770,000 / 200 = 3850 per m², which is 600 more: +18.5%
  const [line] = run(`goneReport(${today}).shortlistNow`, homes, reviews);
  assert.equal(line.id, "e");
  assert.equal(line.goneCount, 4);
  assert.equal(line.gonePerM2, 3250);
  assert.equal(line.gap.toFixed(1), "18.5");
});

test("Price per m² by commune: the largest group first, homes without m² left out", () => {
  const list = [
    home("a", { gone: true, price: 600000, living_m2: 200 }),
    home("b", { gone: true, price: 800000, living_m2: 200 }),
    home("c", { gone: true, price: 500000, living_m2: 250, commune: "Etterbeek 1040" }),
    home("d", { gone: true, price: 500000 }),
  ];
  assert.deepEqual(run(`perM2By(goneReport(${today}).gone, "commune")`, list), [
    { name: "Ixelles", count: 2, perM2: 3500 },
    { name: "Etterbeek", count: 1, perM2: 2000 },
  ]);
});

test("The gone homes are listed by commune (A to Z), the most expensive first", () => {
  const list = [
    home("small", { gone: true, price: 400000 }),
    home("noPrice", { gone: true }),
    home("uccle", { gone: true, price: 900000, commune: "Uccle 1180" }),
    home("big", { gone: true, price: 800000, commune: "1050 Ixelles" }),
    home("etterbeek", { gone: true, price: 300000, commune: "Etterbeek 1040" }),
  ];
  const ids = run(`goneReport(${today}).gone.map((r) => r.id)`, list);

  // A home without a price goes last in its commune, because we cannot rank it
  assert.deepEqual(ids, ["etterbeek", "big", "small", "noPrice", "uccle"]);
});

test("The list is cut into pages, and each commune has its title line", () => {
  const rows = [
    { id: "a", commune: "Etterbeek" },
    { id: "b", commune: "Ixelles" },
    { id: "c", commune: "Ixelles" },
    { id: "d", commune: "Ixelles" },
  ];
  ctx.rows = rows;

  // Write a page as short texts. Example: "Ixelles 3" = the title line, "2b" = home number 2
  const pages = (first, others) =>
    run(`goneListPages(rows, ${first}, ${others})`, []).map((page) =>
      page.map((l) =>
        l.row ? l.number + l.row.id : `${l.commune} ${l.count}${l.continued ? " again" : ""}`,
      ),
    );

  // Enough room: one page
  assert.deepEqual(pages(10, 10), [["Etterbeek 1", "1a", "Ixelles 3", "2b", "3c", "4d"]]);

  // Room for 4 lines, then 10: the title is written again on the next page
  assert.deepEqual(pages(4, 10), [
    ["Etterbeek 1", "1a", "Ixelles 3", "2b"],
    ["Ixelles 3 again", "3c", "4d"],
  ]);

  // Room for 3 lines: a title is never left alone at the bottom of a page
  assert.deepEqual(pages(3, 10), [
    ["Etterbeek 1", "1a"],
    ["Ixelles 3", "2b", "3c", "4d"],
  ]);
  assert.deepEqual(run("goneListPages([], 5, 5)", []), []);
});

test("A name on the map goes where it covers the fewest other things", () => {
  // Three possible places, from left to right. Two things are in the way of the first one,
  // one of the second, none of the third.
  const spots = [0, 100, 200].map((x) => ({ x, y: 0, width: 50, height: 10 }));
  const inTheWay = [
    { x: 10, y: 5, width: 10, height: 10 },
    { x: 40, y: 5, width: 10, height: 10 },
    { x: 120, y: 5, width: 10, height: 10 },
  ];
  ctx.spots = spots;
  ctx.inTheWay = inTheWay;
  assert.equal(run("freestSpot(spots, inTheWay).x", []), 200);

  // When all are equal, the first one wins: it is the preferred place
  assert.equal(run("freestSpot(spots, []).x", []), 0);
});
