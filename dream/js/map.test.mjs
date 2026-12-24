/*
  MAP TESTS: check which homes are on the map, where, and what their pins look like.
  Run all the tests of the app with:  node --test

  The street map itself comes from the internet, so it is not tested here.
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
  "./map.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Run a line of code with an example and these reviews in memory, and give back plain data
function run(code, example = {}, reviews = {}) {
  ctx.example = example;
  ctx.saved = reviews;
  vm.runInContext(`mode = "home"; reviews = saved;`, ctx);
  return JSON.parse(vm.runInContext(`JSON.stringify(${code})`, ctx));
}

// Three invented homes: an exact place, only a neighbourhood, and no known place
const exact = { id: "a", title: "House", lat: 50.82, lng: 4.36, price: 485000 };
const near = { id: "b", title: "House", area: "Flagey", commune: "Ixelles 1050" };
const nowhere = { id: "c", title: "House", commune: "Namur 5000" };

test("Homes with a place get a pin, the others are counted, never guessed", () => {
  const found = run("pinsOf(example)", [exact, near, nowhere]);
  assert.deepEqual(
    found.pins.map((p) => [p.home.id, p.approximate]),
    [
      ["a", false],
      ["b", true],
    ],
  );
  assert.equal(found.missing, 1);
});

// Each line: [number of homes, homes without a place, text above the homes]
const counts = [
  [0, 0, "0 homes"],
  [1, 0, "1 home"],
  [5, 0, "5 homes"],
  [5, 1, "5 homes · 1 without a location"],
];
for (const [total, missing, expected] of counts)
  test(`Count: ${expected}`, () => assert.equal(run(`countText(${total}, ${missing})`), expected));

// Why: many listings hide the address, so several homes get exactly the same place
test("Homes at the same place move apart, a home alone stays exactly on its place", () => {
  const same = { ...near, lat: 50.8278, lng: 4.3724 };
  const homes = [exact, ...["1", "2", "3", "4"].map((id) => ({ ...same, id }))];
  const pins = run("pinsOf(example).pins", homes);
  assert.deepEqual([pins[0].x, pins[0].y], [0, 0]);

  // Each pin is about 58 x 30 pixels: side by side, or one above the other
  const moved = pins.slice(1);
  for (let i = 0; i < moved.length; i++)
    for (let j = 0; j < i; j++) {
      const across = Math.abs(moved[i].x - moved[j].x);
      const down = Math.abs(moved[i].y - moved[j].y);
      assert.ok(across > 50 || down > 24, `pins ${i} and ${j}: ${across} x ${down}`);
      assert.ok(across < 200 && down < 100, "still close to the place");
    }
});

// Each line: [what it is, the home, your review, the look of the pin]
const looks = [
  ["to review", exact, {}, "pin todo"],
  ["shortlisted", exact, { status: "Shortlisted" }, "pin short"],
  ["passed", exact, { status: "Passed" }, "pin closed"],
  ["gone", { ...exact, gone: true }, {}, "pin gone"],
  ["approximate", near, {}, "pin todo approximate"],
];
for (const [name, home, review, expected] of looks)
  test(`Pin of a home: ${name}`, () => {
    const html = run("pinHtml(pinsOf([example]).pins[0])", home, { [home.id]: review });
    assert.ok(html.includes(`class="${expected}"`), html);
  });

test("The pin shows the price, or a dash when it is unknown", () => {
  assert.match(run("pinHtml(pinsOf([example]).pins[0])", exact), />€485k</);
  assert.match(run("pinHtml(pinsOf([example]).pins[0])", near), />–</);
});

test("The card says when the place is approximate", () => {
  assert.ok(!run("pinFacts(pinsOf([example]).pins[0])", exact).includes("Approximate"));
  assert.match(run("pinFacts(pinsOf([example]).pins[0])", near), /Approximate place/);
});

// Why: OpenStreetMap asks for this line, and Leaflet is checked against its fingerprint
test("The map keeps its credit line, a fixed version and a fingerprint", () => {
  const code = readFileSync(new URL("./map.js", import.meta.url), "utf8");
  assert.match(code, /openstreetmap\.org\/copyright.*OpenStreetMap<\/a> contributors/);
  assert.match(code, /leaflet\/1\.9\.4/);
  assert.equal(code.match(/sha384-/g).length, 2);
});
