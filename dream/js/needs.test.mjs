/*
  NEEDS TESTS: check how a home is compared with what you need.
  Run all the tests of the app with:  node --test

  They load the real files of the app, with invented homes and needs.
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
  "../../js/homes/brussels-map.js",
  "../../js/homes/places.js",
  "./find.js",
  "./needs.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Run a line of code with these needs, and give back plain data. home = the example home.
function run(code, needs, home = {}) {
  ctx.home = home;
  ctx.saved = needs ? { "dream:needs": needs } : {};
  vm.runInContext(`mode = "home"; reviews = saved;`, ctx);
  return JSON.parse(vm.runInContext(`JSON.stringify(${code})`, ctx));
}

// The result of the only need that is on: "met", "not met" or "unknown"
const result = (needs, home) => {
  const checks = run("checkNeeds(home)", needs, home);
  assert.equal(checks.length, 1);
  return checks[0].result;
};

// An invented home where everything is known
const full = {
  id: "h",
  title: "House in Rue Exemple",
  type: "House",
  price: 485000,
  living_m2: 165,
  bedrooms: 4,
  units: 2,
  area: "Châtelain",
  commune: "Ixelles 1050",
};
const auction = { sale_type: "Online auction", auction_end: "2099-01-01" };

// Each line: [what it is, the need, what changes in the home, expected result]
const examples = [
  ["price below the highest", { maxPrice: 500000 }, {}, "met"],
  ["price exactly the highest", { maxPrice: 485000 }, {}, "met"],
  ["price above the highest", { maxPrice: 484999 }, {}, "not met"],
  ["price missing", { maxPrice: 500000 }, { price: null }, "unknown"],

  // The bids can still go up, so a low price today proves nothing. A high one does.
  ["auction below the highest", { maxPrice: 500000 }, auction, "unknown"],
  ["auction already above", { maxPrice: 400000 }, auction, "not met"],
  ["auction finished below", { maxPrice: 500000 }, { ...auction, gone: true }, "met"],

  ["area large enough", { minArea: 165 }, {}, "met"],
  ["area too small", { minArea: 166 }, {}, "not met"],
  ["area missing", { minArea: 100 }, { living_m2: null }, "unknown"],
  ["enough bedrooms", { minBedrooms: 4 }, {}, "met"],
  ["too few bedrooms", { minBedrooms: 5 }, {}, "not met"],
  ["bedrooms missing", { minBedrooms: 3 }, { bedrooms: undefined }, "unknown"],
  ["bedrooms not a number", { minBedrooms: 3 }, { bedrooms: "several" }, "unknown"],
  ["two units", { twoUnits: true }, {}, "met"],
  ["one unit", { twoUnits: true }, { units: 1 }, "not met"],
  ["units missing", { twoUnits: true }, { units: null }, "unknown"],

  ["a chosen type", { types: ["Mixed-use", "House"] }, {}, "met"],
  ["another type", { types: ["Mixed-use"] }, {}, "not met"],
  ["type missing", { types: ["House"] }, { type: null }, "unknown"],
];
for (const [name, needs, more, expected] of examples)
  test(`Need: ${name} -> ${expected}`, () =>
    assert.equal(result(needs, { ...full, ...more }), expected));

// Châtelain is at 50.8246, 4.3603. One degree of latitude is about 111 km.
const hidden = { area: null }; // only the commune is known
const places = [
  ["a chosen commune", { communes: ["Ixelles"] }, {}, "met"],
  ["another commune", { communes: ["Etterbeek"] }, {}, "not met"],
  ["commune missing", { communes: ["Ixelles"] }, { commune: null, area: null }, "unknown"],
  ["neighbourhood named in the listing", { areas: ["Châtelain"] }, {}, "met"],
  ["another neighbourhood, 900 m away", { areas: ["Flagey"] }, {}, "not met"],
  [
    "two names, the second is chosen",
    { areas: ["Châtelain"] },
    { area: "Ma Campagne / Châtelain" },
    "met",
  ],
  [
    "exact place 330 m away",
    { areas: ["Châtelain"] },
    { ...hidden, lat: 50.8276, lng: 4.3603 },
    "met",
  ],
  [
    "exact place 780 m away",
    { areas: ["Châtelain"] },
    { ...hidden, lat: 50.8316, lng: 4.3603 },
    "not met",
  ],

  // It could be in Châtelain or not: we do not know, so we say so
  ["only the commune is known", { areas: ["Châtelain"] }, hidden, "unknown"],
  ["one of the two is enough", { areas: ["Flagey"], communes: ["Ixelles"] }, {}, "met"],
];
for (const [name, needs, more, expected] of places)
  test(`Place: ${name} -> ${expected}`, () =>
    assert.equal(result(needs, { ...full, ...more }), expected));

const all = {
  maxPrice: 500000,
  communes: ["Ixelles"],
  types: ["House"],
  minArea: 200,
  minBedrooms: 3,
  twoUnits: true,
};

// The example of the design: 4 met, 1 not met (area), 1 unknown (units)
test("Fits 4 of 6, 1 unknown", () =>
  assert.equal(run("fitText(home)", all, { ...full, units: null }), "Fits 4 of 6, 1 unknown"));

test("Nothing unknown: the text stays short", () =>
  assert.equal(run("fitText(home)", all, full), "Fits 5 of 6"));

test("Without needs, nothing is counted and nothing is shown", () => {
  for (const needs of [null, {}, { maxPrice: null, communes: [], twoUnits: false }]) {
    assert.deepEqual(run("checkNeeds(home)", needs, full), []);
    assert.equal(run("fitText(home)", needs, full), "");
  }
});

// Each line: [what you type, the highest price saved]
const typed = [
  ["700000", 700000],
  ["€700,000", 700000],
  ["700.000", 700000],
  ["700 000", 700000],
  ["700", 700000], // nobody looks for a house of 700 euros
  ["700k", 700000],
  ["", null],
  ["abc", null],
  ["0", null],
];
for (const [text, expected] of typed)
  test(`Typing "${text}" as price gives ${expected}`, () =>
    assert.equal(run(`readPrice(${JSON.stringify(text)})`), expected));

test("Typing an area or a number of bedrooms", () => {
  assert.equal(run(`readNumber("120")`), 120);
  assert.equal(run(`readNumber("120 m²")`), 120);
  assert.equal(run(`readNumber("120,5")`), 120);
  assert.equal(run(`readNumber("")`), null);
});

test("Each neighbourhood is offered once, even when it has two names", () => {
  const names = run("AREA_CHOICES");
  assert.ok(names.includes("Châtelain") && names.includes("Plasky"));
  assert.ok(!(names.includes("Louise") && names.includes("Stéphanie")));
  assert.equal(new Set(names).size, names.length);
  assert.ok(names.indexOf("Ambiorix") < names.indexOf("Plasky"), "from A to Z");
});

test("The needs on the page of a home: words from a listing are never run as code", () => {
  const html = run("needsHtml(home)", { areas: ["Châtelain"] }, { ...full, area: "<b>x</b>" });
  assert.ok(!html.includes("<b>x"));
  assert.equal(run("needsHtml(home)", {}, full), "");
});
