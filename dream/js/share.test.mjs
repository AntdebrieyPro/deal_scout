/*
  SHARE TESTS: check the message that leaves the phone, and above all what must never be in it.
  Run all the tests of the app with:  node --test

  They load the real files of the app, with an invented home.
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
  "../../js/homes/brussels-map.js",
  "../../js/homes/places.js",
  "./find.js",
  "./needs.js",
  "./home-page.js",
  "./tools.js",
  "./share.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Run a line of code with this home and these reviews, and give back plain data
function run(code, home, reviews = {}) {
  ctx.example = { home, reviews };
  vm.runInContext(`mode = "home"; props = [example.home]; reviews = example.reviews;`, ctx);
  return JSON.parse(vm.runInContext(`JSON.stringify(${code} ?? null)`, ctx));
}
const message = (home, options = {}, reviews = {}) =>
  run(`shareText(props[0], ${JSON.stringify(options)})`, home, reviews);

// An invented home with everything the data can hold
const home = {
  id: "h1",
  title: "Townhouse with garden",
  address: "Rue Exemple 12",
  commune: "Ixelles 1050",
  area: "Flagey",
  price: 485000,
  living_m2: 165,
  bedrooms: 4,
  units: 2,
  peb: "E",
  scores: { location: 4.7, value: 4.7 },
  rent_month: 2345,
  why: "Quiet street, close to the ponds.",
  watch_out: "The roof looks old.",
  link: "https://www.biddit.be/example",
};

test("The whole message, line by line", () => {
  assert.equal(
    message(home, { comment: "What do you think?", withWhy: true }),
    [
      "What do you think?",
      "",
      "Townhouse with garden",
      "Rue Exemple 12, Ixelles 1050",
      "€485k · 165 m² · 4 bedrooms",
      "",
      "Quiet street, close to the ponds.",
      "",
      "https://www.biddit.be/example",
    ].join("\n"),
  );
});

test("Without a comment and without the reason, no empty lines are left", () => {
  const text = message(home, { comment: "  ", withWhy: false });
  assert.ok(!text.startsWith("\n") && !text.includes("\n\n\n"));
  assert.ok(!text.includes("Quiet street"));
});

test("What is missing is left out: no dash, no 'null', no 'undefined'", () => {
  const text = message({ id: "h1", title: "House", link: home.link }, { withWhy: true });
  assert.equal(text, "House\n\nhttps://www.biddit.be/example");
});

test("The commune is not written twice", () => {
  const text = message({ ...home, address: "Rue Exemple 12, 1050 Ixelles" });
  assert.equal(text.match(/Ixelles/g).length, 1);
});

test("One bedroom, not 1 bedrooms", () =>
  assert.match(message({ ...home, bedrooms: 1 }), /· 1 bedroom\n/));

// The price of an open auction is only the bid of the moment
test("An open auction is announced with its end. A finished one is not.", () => {
  const auction = { ...home, sale_type: "Online auction" };
  assert.match(
    message({ ...auction, auction_end: "2099-01-05" }),
    /€485k \(current bid\) · 165 m² · 4 bedrooms\nAuction ends 5 Jan\n/,
  );
  assert.ok(!message({ ...auction, auction_end: "2020-01-05" }).includes("uction"));
});

// ---------- Nothing private ----------
//
// The strongest check: with all your private data, or with none, the message is exactly the same.
test("Finances, score, notes, status, hearts, needs and works never change the message", () => {
  const reviews = {
    h1: { status: "Offer made", notes: "SECRET NOTE", sim: { bid: 471234, works: 81234 } },
    _finance: { sim: { own: 151234, fam: 201234 } },
    _sim: { linked: "h1" },
    "dream:h1": { hearts: 5, works: [{ id: "a", name: "SECRET WORKS", amount: 61234 }] },
    "dream:needs": { maxPrice: 701234 },
  };
  const options = { comment: "Hello", withWhy: true };
  assert.equal(message(home, options, reviews), message(home, options, {}));
  for (const status of ["Passed", "Sold / gone", "Shortlisted"])
    assert.equal(message(home, options, { h1: { status } }), message(home, options, {}), status);
});

test("The score, the risks and the rent are not in the message", () => {
  const text = message(home, { comment: "", withWhy: true });
  for (const secret of ["4.7", "roof", "2345", "2,345"]) assert.ok(!text.includes(secret), secret);
});

// "Why it fits" is written for you. It could mention your money.
// Each line: [the reason, may it be included from the start?]
const reasons = [
  ["Quiet street, close to the ponds.", true],
  ["Well within your budget of €700k.", false],
  ["Your family loan covers it.", false],
  ["Low mortgage thanks to the rent.", false],
  ["Best score of the week.", false],
  ["", false],
  [undefined, false],
];
for (const [why, expected] of reasons)
  test(`Reason included from the start: "${why}" -> ${expected}`, () =>
    assert.equal(run("canShowWhy(props[0])", { ...home, why }), expected));

test("Only a web link is sent", () => {
  assert.ok(!message({ ...home, link: "javascript:alert(1)" }).includes("javascript"));
  assert.ok(message({ ...home, link: undefined }).endsWith("4 bedrooms"));
});

test("The Share button is at the top, above the comment and the message", () => {
  const html = run("shareHtml(props[0])", home);
  const place = (id) => html.indexOf(`id="${id}"`);
  assert.ok(place("shareSend") > 0 && place("shareSend") < place("shareComment"));
  assert.ok(place("shareCopy") < place("shareComment"));
  assert.ok(place("shareComment") < place("shareMessage"));
});
