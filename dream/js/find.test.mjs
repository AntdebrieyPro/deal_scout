/*
  FIND TESTS: check which homes the Find page shows, in which order, and what is on a card.
  Run all the tests of the app with:  node --test

  They load the real files of the app, with invented homes.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Run the files in a small separate space, in the same order as dream/index.html
const ctx = vm.createContext({ console, URL });
for (const file of [
  "core/helpers.js",
  "core/listings.js",
  "homes/homes.js",
  "homes/brussels-map.js",
  "homes/places.js",
])
  vm.runInContext(readFileSync(new URL("../../js/" + file, import.meta.url), "utf8"), ctx);
for (const file of ["./tools.js", "./find.js", "./needs.js"])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Run a line of code with example values, and give back the answer as plain data
function run(code, example = {}) {
  ctx.example = example;
  return JSON.parse(vm.runInContext(`JSON.stringify(${code})`, ctx));
}

// Put invented homes and reviews in the app's memory
function setUp(homes, reviews = {}, tab = "todo", sort = "score") {
  ctx.example = { homes, reviews, tab, sort };
  vm.runInContext(
    `mode = "home"; props = example.homes; reviews = example.reviews;
     tab = example.tab; sort = example.sort;`,
    ctx,
  );
}

const home = {
  id: "h1",
  title: "House in Rue Exemple",
  address: "Rue Exemple 12",
  area: "Châtelain",
  commune: "Ixelles 1050",
};

// Each line: [what you type, is the home found?]
const searches = [
  ["", true],
  ["exemple", true],
  ["EXEMPLE", true],
  ["chatelain", true],
  ["1050", true],
  ["ixelles exemple", true],
  ["  ixelles  ", true],
  ["uccle", false],
  ["ixelles uccle", false],
];
for (const [text, expected] of searches)
  test(`Searching "${text}" ${expected ? "finds" : "does not find"} the home`, () =>
    assert.equal(run("matchesSearch(example.home, example.text)", { home, text }), expected));

test("Searching a home without address or area does not crash", () =>
  assert.equal(run(`matchesSearch({ id: "x", title: "House" }, "uccle")`), false));

const three = [
  { id: "low", title: "Low", scores: { location: 2 }, added_on: "2026-03-03" },
  { id: "high", title: "High", scores: { location: 5 }, added_on: "2026-03-01" },
  { id: "none", title: "No score", added_on: "2026-03-05" },
];

test("Best score comes first, homes without a score last", () => {
  setUp(three);
  assert.deepEqual(run(`homesToShow("").map((o) => o.id)`), ["high", "low", "none"]);
});

test("Newest first", () => {
  setUp(three, {}, "todo", "new");
  assert.deepEqual(run(`homesToShow("").map((o) => o.id)`), ["none", "low", "high"]);
});

test("Only the homes of the open tab are shown", () => {
  setUp(three, { low: { status: "Shortlisted" } }, "short");
  assert.deepEqual(run(`homesToShow("").map((o) => o.id)`), ["low"]);
});

test("In Gone, the homes you shortlisted come first", () => {
  const gone = three.map((o) => ({ ...o, gone: true }));
  setUp(gone, { none: { status: "Shortlisted" } }, "gone");
  assert.deepEqual(run(`homesToShow("").map((o) => o.id)`), ["none", "high", "low"]);
});

// Why: the best home must be top left, the second one next to it
test("Homes go left, right, left, right", () =>
  assert.deepEqual(run("intoColumns([1, 2, 3, 4, 5])"), [
    [1, 3, 5],
    [2, 4],
  ]));

// Each line: [the home, the text under its title]
const facts = [
  [{ price: 485000, living_m2: 165 }, "€485k · 165 m²"],
  [{ price: 485000 }, "€485k"],
  [{ living_m2: 165 }, "165 m²"],
  [{ price: 485000, price_label: "From €485k" }, "From €485k"],
  [{}, "No figures published"],
];
for (const [o, expected] of facts)
  test(`Facts on a card: ${expected}`, () =>
    assert.equal(run("cardFacts(example.o)", { o }), expected));

test("A home without a photo shows its commune instead", () => {
  const html = run("photoOrTile(example.home, 150)", { home });
  assert.ok(!html.includes("<img"));
  assert.ok(html.includes("Ixelles 1050"));
});

test("A home with a photo shows the photo", () => {
  const html = run("photoOrTile(example.o, 150)", {
    o: { ...home, photo: "https://x.test/a.jpg" },
  });
  assert.ok(html.includes('src="https://x.test/a.jpg"'));
});

test("A title with < is shown as text, never run as code", () => {
  setUp([]);
  const html = run("homeCard(example.o, 0)", { o: { id: "x", title: "<script>bad</script>" } });
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;"));
});

test("The New label disappears once the home was opened", () => {
  setUp([home]);
  assert.ok(run("homeCard(example.home, 0)", { home }).includes("New</span>"));
  setUp([home], { h1: { seen: true } });
  assert.ok(!run("homeCard(example.home, 0)", { home }).includes("New</span>"));
});

// ---------- The Gone tab ----------
const goneHomes = [
  { id: "a", title: "Liked", gone: true, scores: { location: 2 } },
  { id: "b", title: "Not liked", gone: true, scores: { location: 5 } },
  { id: "c", title: "Never decided", gone: true, scores: { location: 4 } },
  { id: "d", title: "Sold after my offer", scores: { location: 3 } },
];
const goneReviews = {
  a: { status: "Shortlisted" },
  b: { status: "Passed" },
  d: { status: "Sold / gone", before_gone: "Offer made" },
};

test("Gone: first the homes you were interested in, then the ones you passed", () => {
  setUp(goneHomes, goneReviews, "gone");
  const html = run('listHtml(homesToShow(""))');
  const order = [
    "Shortlisted, then gone · 2",
    "Sold after my offer",
    "Liked",
    "Passed, then gone · 2",
    ">Not liked",
    "Never decided",
  ].map((text) => html.indexOf(text));
  assert.ok(!order.includes(-1), String(order));
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  );
});

test("Gone: a group without any home has no title", () => {
  setUp(goneHomes.slice(1, 3), goneReviews, "gone");
  const html = run('listHtml(homesToShow(""))');
  assert.ok(html.includes("Passed, then gone · 2") && !html.includes("Shortlisted, then gone"));
});

test("The other tabs have no group titles", () => {
  setUp([{ id: "x", title: "House" }]);
  assert.ok(!run('listHtml(homesToShow(""))').includes("then gone"));
});

test("The score of a card can be tapped, but not when there is none", () => {
  setUp([]);
  assert.match(run("homeCard(example.o, 0)", { o: goneHomes[0] }), /data-score="a"/);
  assert.ok(!run("homeCard(example.o, 0)", { o: { id: "n", title: "x" } }).includes("data-score"));
});

// ---------- Where a new home comes from ----------
//
// Each line: [link of the listing, name on the photo]
const sources = [
  ["https://www.immoweb.be/en/classified/1", "Immoweb"],
  ["https://www.zimmo.be/fr/1", "Zimmo"],
  ["https://www.biddit.be/1", "Biddit"],
  ["https://www.latouretpetit.be/1", "Latour &amp; Petit"],
  ["https://www.agence-exemple.be/1", "agence-exemple.be"],
];
for (const [link, name] of sources)
  test(`Source on the photo in To review: ${name}`, () => {
    setUp([]);
    const html = run("homeCard(example.o, 0)", { o: { id: "x", title: "House", link } });
    assert.ok(html.includes(`<span class="source">${name}</span>`), html);
  });

test("The source is only shown in To review, and never as an empty label", () => {
  const o = { id: "x", title: "House", link: sources[0][0] };
  for (const other of ["short", "closed", "gone"]) {
    setUp([], {}, other);
    assert.ok(!run("homeCard(example.o, 0)", { o }).includes('class="source"'), other);
  }
  setUp([]);
  assert.ok(!run("homeCard(example.o, 0)", { o: { id: "x", title: "House" } }).includes("source"));
});

// Why the height of the style: on a page that is hidden, the measured height is 0.
// Why only this photo is asked for again: replacing the whole page would make all the photos again.
test("A photo that fails becomes a tile of the same height, and gets another chance", () => {
  const shown = [];
  const failedTile = { replaceWith: (element) => shown.push(element) };
  const plainTile = { replaceWith: () => assert.fail("a home without a photo keeps its tile") };
  const img = {
    src: "photo.jpg",
    dataset: { place: "Ixelles 1050" },
    style: { height: "160px" },
    insertAdjacentHTML: (where, html) => (failedTile.html = html),
    nextElementSibling: failedTile,
    remove() {},
  };
  ctx.img = img;
  vm.runInContext("photoFailed(img)", ctx);
  assert.match(failedTile.html, /height:160px.*Ixelles 1050/s);

  // The page is drawn again and did not change: only the photo that failed comes back
  ctx.box = { querySelectorAll: () => [plainTile, failedTile] };
  vm.runInContext("retryPhotos(box)", ctx);
  assert.deepEqual(shown, [img]);
});

test("Each step towards buying has its colour, the other statuses stay black", () => {
  const looks = run(
    `["Shortlisted", "Visit planned", "Offer made", "New", "Passed", "Sold / gone"].map(statusLook)`,
  );
  assert.deepEqual(looks, ["shortlisted", "visit", "offer", "", "", ""]);
});

test("The label of a card has the colour of its status", () => {
  setUp([home], { h1: { status: "Offer made" } }, "short");
  assert.ok(run("homeCard(props[0], 0)").includes('class="label offer"'));
});

test("Fits is green only when every need is met, never with an unknown", () => {
  const needs = { "dream:needs": { minArea: 100, minBedrooms: 2 } };
  const card = (figures) => {
    setUp([{ ...home, ...figures }], needs);
    return run("homeCard(props[0], 0)");
  };
  assert.ok(card({ living_m2: 120, bedrooms: 3 }).includes('class="fit all"'));
  assert.ok(!card({ living_m2: 90, bedrooms: 3 }).includes("fit all"));
  assert.ok(!card({ living_m2: 120 }).includes("fit all"));
});

test("Listings: one line per home, with the same facts as its photo card", () => {
  const o = { ...home, price: 485000, living_m2: 165, scores: { a: 4 } };
  setUp([o], { h1: { status: "Visit planned" }, "dream:needs": { minArea: 100 } }, "short");
  const line = run("listingLine(props[0])");
  for (const part of [
    'data-id="h1"',
    'data-score="h1"',
    "House in Rue Exemple",
    "€485k · 165 m² · Ixelles",
    'class="chip visit"',
    'class="fit all"',
  ])
    assert.ok(line.includes(part), part);
});

test("Listings: a home without photo, figures or score is still a clean line", () => {
  setUp([{ id: "x", title: "<b>Bad</b>" }], { x: { seen: true } });
  const line = run("listingLine(props[0])");
  assert.ok(!/undefined|null|NaN|<b>Bad/.test(line));
  assert.ok(!line.includes("chip"));
});

test("Listings: in To review, the line says which website the home comes from", () => {
  const o = { ...home, link: "https://www.immoweb.be/1" };
  setUp([o]);
  assert.ok(run("listingLine(props[0])").includes("Immoweb"));
  setUp([o], { h1: { status: "Shortlisted" } }, "short");
  assert.ok(!run("listingLine(props[0])").includes("Immoweb"));
});

test("Listings and Photos show the same homes in the same order, with the two groups of Gone", () => {
  const homes = ["a", "b", "c"].map((id) => ({ id, title: "Home " + id, scores: { a: 3 } }));
  const gone = { status: "Sold / gone" };
  const reviews = { a: gone, b: { ...gone, before_gone: "Shortlisted" }, c: gone };
  setUp(homes, reviews, "gone");
  const html = run(`listHtml(homesToShow(""), "listings")`);
  const ids = [...html.matchAll(/data-id="(.)"/g)].map((found) => found[1]);
  assert.deepEqual(ids, ["b", "a", "c"]);
  assert.ok(html.includes("Shortlisted, then gone · 1") && html.includes("Passed, then gone · 2"));
  assert.ok(!html.includes("gallery"));
  assert.ok(run(`listHtml(homesToShow(""), "photos")`).includes("gallery"));
});
