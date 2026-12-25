/*
  PLACES TESTS: check where a home goes on a map, with invented homes.
  Run all the tests of the app with:  node --test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Run the files in a small separate space, in the same order as index.html
const ctx = vm.createContext({ console });
for (const file of ["../core/helpers.js", "homes.js", "brussels-map.js", "places.js"])
  vm.runInContext(readFileSync(new URL("./" + file, import.meta.url), "utf8"), ctx);

// Run one function of the app with these homes, and give back plain values
function run(code, homes) {
  ctx.example = { homes };
  vm.runInContext("props = example.homes;", ctx);
  return JSON.parse(vm.runInContext(`JSON.stringify(${code})`, ctx));
}
const home = (id, more) => ({ id, title: id, commune: "Ixelles 1050", type: "House", ...more });

test("The commune is written without its postcode, wherever the postcode is", () => {
  assert.equal(run("communeName('Ixelles 1050')", []), "Ixelles");
  assert.equal(run("communeName('1060 Saint-Gilles')", []), "Saint-Gilles");
});

test("Where a home goes on the map: its exact place, its neighbourhood, or its commune", () => {
  const place = (more) => run("placeOf(props[0])", [home("x", more)]);
  assert.deepEqual(place({ lat: 50.82, lng: 4.36 }), { lat: 50.82, lng: 4.36, approximate: false });

  // The address is hidden, but the scout wrote the neighbourhood
  const flagey = { lat: 50.8278, lng: 4.3724, approximate: true };
  assert.deepEqual(place({ area: "Near Place Flagey" }), flagey);

  // Only the commune is known: somewhere inside Ixelles
  const ixelles = place({ area: "Somewhere" });
  assert.equal(ixelles.approximate, true);
  assert.ok(ixelles.lat > 50.79 && ixelles.lat < 50.84);

  // Nothing is known: no place, never a guess
  const nowhere = { lat: null, lng: null, approximate: false };
  assert.deepEqual(place({ commune: "Namur 5000" }), nowhere);
});

test("Dots that cover each other move apart, the others stay in place", () => {
  ctx.dots = [
    { x: 50, y: 50 },
    { x: 50, y: 50 },
    { x: 53, y: 50 },
    { x: 200, y: 50 },
  ];
  ctx.landmarks = [{ x: 50, y: 58 }];
  const moved = run("spreadDots(dots, landmarks, 11)", []);
  assert.deepEqual(moved[3], { x: 200, y: 50 });
  const all = [...moved, ctx.landmarks[0]];
  for (let i = 0; i < all.length; i++)
    for (let j = 0; j < i; j++)
      assert.ok(Math.hypot(all[i].x - all[j].x, all[i].y - all[j].y) > 10.5, `${i} and ${j}`);
});

// Why: a dot that is pushed over the edge is cut off, and its home is no longer on the map
test("Dots that move apart stay inside the map", () => {
  // Eight homes at the same place, 8 points above the bottom of a map of 200 x 100
  const same = Array.from({ length: 8 }, () => ({ x: 100, y: 92 }));
  const map = { left: 6, right: 194, top: 6, bottom: 94 };
  const moved = run(`spreadDots(${JSON.stringify(same)}, [], 12, ${JSON.stringify(map)})`, []);
  for (const { x, y } of moved)
    assert.ok(x >= 6 && x <= 194 && y >= 6 && y <= 94, `${x.toFixed(1)}, ${y.toFixed(1)}`);
  moved.forEach((a, i) =>
    moved.slice(0, i).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 11.8)),
  );
});
