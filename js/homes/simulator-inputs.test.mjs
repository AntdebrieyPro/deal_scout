/*
  SIMULATOR INPUTS TESTS: check how the fields of the simulator are read and saved.
  Run all the tests of the app with:  node --test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Run the files in a small separate space, in the same order as index.html
const ctx = vm.createContext({ console });
for (const file of ["../core/helpers.js", "homes.js", "simulator-math.js", "simulator-inputs.js"])
  vm.runInContext(readFileSync(new URL("./" + file, import.meta.url), "utf8"), ctx);

// Saving is simulated: write down what would be saved, and where
vm.runInContext(
  `const saves = []; function setReview(id, patch) { saves.push([id, patch]); reviews[id] = { ...rv(id), ...patch }; }`,
  ctx,
);

// Run a line of code with these homes and reviews, and give back plain values
function run(code, homes = [], reviews = {}) {
  ctx.example = { homes, reviews };
  vm.runInContext("props = example.homes; reviews = example.reviews; saves.length = 0;", ctx);
  return JSON.parse(vm.runInContext(`JSON.stringify(${code} ?? null)`, ctx));
}

// Each line: [field, what you type, the figure used]
const typed = [
  ["bid", "600000", 600000],
  ["bid", "600,000", 600000],
  ["bid", "", 0],
  ["rate", "3.3", 3.3],
  ["rate", "3,3", 3.3],
  ["rate", "3,3 %", 3.3],
  ["rate", "", 0],
  ["rent", "1.200", 1200],

  // Empty means: use the fixed scale of the notary
  ["notaryA", "", null],
];
for (const [field, text, expected] of typed)
  test(`Typing "${text}" in ${field} gives ${expected}`, () =>
    assert.equal(run(`readSimText("${field}", ${JSON.stringify(text)})`), expected));

test("Every input has a title and a unit, except the choices", () => {
  const without = run("Object.keys(SIM0).filter((k) => !SIM_FIELDS[k])");
  assert.deepEqual(without.sort(), ["abat", "sale"]);
});

test("Your finances are saved for all homes, the rest with the home only", () => {
  const save = (field, id) =>
    run(`(saveSim({ ...SIM0, bid: 5, own: 7 }, "${field}", ${id}), saves)`);
  const [[finances, shared]] = save("own", '"h1"');
  assert.equal(finances, "_finance");
  assert.equal(shared.sim.own, 7);
  assert.ok(!("bid" in shared.sim));

  const [[home, own]] = save("bid", '"h1"');
  assert.equal(home, "h1");
  assert.equal(own.sim.bid, 5);
  assert.ok(!("own" in own.sim));

  // No linked home: the manual figures
  assert.equal(save("bid", "null")[0][0], "_sim");
});

test("The linked home, or your manual figures", () => {
  const homes = [{ id: "h1", title: "House", price: 480000 }];
  const linked = run("simLinked()", homes, { _sim: { linked: "h1" } });
  assert.equal(linked.o.id, "h1");
  assert.equal(linked.s.bid, 480000);
  const manual = run("simLinked()", homes, { _sim: { sim: { bid: 300000 } } });
  assert.equal(manual.o, null);
  assert.equal(manual.s.bid, 300000);
});

test("Homes you can link: best score first, without the passed ones, except the linked one", () => {
  const home = (id, stars) => ({ id, title: id, scores: { a: stars } });
  const homes = [home("low", 2), home("passed", 5), home("best", 4)];
  const reviews = { passed: { status: "Passed" } };
  assert.deepEqual(run("simChoices(null).map((o) => o.id)", homes, reviews), ["best", "low"]);
  assert.equal(run("simChoices('passed').length", homes, reviews), 3);
});

// €600k on Biddit, €300k of works, €1k of own cash: far too much to borrow, and no cash for the costs
test("Warnings: the loan is too high, and your cash does not cover the costs", () => {
  const warnings = (more) => {
    ctx.more = more;
    return run(
      `(() => { const s = { ...SIM0, sale: "auction", bid: 600000, works: 300000, ...more };
        return simWarnings(s, simFull(s, s.bid)); })()`,
    );
  };
  const both = warnings({ own: 1000 });
  assert.equal(both.length, 2);
  assert.match(both[0], /Bank loan is 1\d\d% of price/);
  assert.match(both[1], /own cash \(€1,000\)/);
  assert.deepEqual(warnings({ own: 500000 }), []);

  // Just above €600,000 you lose the allowance
  const cliff = warnings({ own: 500000, bid: 605000 });
  assert.equal(cliff.length, 1);
  assert.match(cliff[0], /Allowance cliff/);
});
