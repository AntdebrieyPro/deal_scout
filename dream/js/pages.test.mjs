/*
  PAGES TESTS: check what a tap on the bar at the bottom opens.
  Run all the tests of the app with:  node --test

  The real files are used, with an invented simulation. Nothing is drawn: there is no screen here.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({ console });
for (const file of [
  "../../js/core/helpers.js",
  "../../js/core/listings.js",
  "../../js/homes/homes.js",
  "../../js/homes/simulator-math.js",
  "./simulations.js",
  "./pages.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);
vm.runInContext(`render = () => {}; scrollTo = () => {};`, ctx);

// Run the code with one unsaved simulation, open on Finance, and one of works, open on Works
function run(code) {
  vm.runInContext(
    `props = [];
     reviews = {
       "dream:sim-a": { name: "", home: "h1", isDraft: true, sim: { bid: 300000 } },
       "dream:works-a": { name: "Light", home: null, works: [] },
     };
     openSims.finance = "sim-a"; openSims.works = "works-a"; newHomes.finance = "h1";`,
    ctx,
  );
  return JSON.parse(
    vm.runInContext(
      `${code}; JSON.stringify([page, currentSim("finance"), openSims.works, allSims("finance").length])`,
      ctx,
    ),
  );
}

test("A tap on Finance opens a blank simulation, without a home. The one before stays in the list.", () => {
  const [page, one, , count] = run(`openTab("finance")`);
  assert.equal(page, "finance");
  assert.deepEqual([one.id, one.home, one.sim.bid], [null, null, null]);
  assert.equal(count, 1);
});

test("Changing something on the page itself keeps the simulation", () =>
  assert.equal(run(`openPage("finance")`)[1].id, "sim-a"));

test("A tap on Works opens blank works. The ones before stay in the list, and Finance is not touched.", () => {
  const [page, one, works] = run(`openTab("works")`);
  assert.deepEqual([page, one.id, works], ["works", "sim-a", null]);
  assert.equal(run(`openTab("works"); page = allSims("works").length`)[0], 1);
});

test("Home and Find change no simulation", () => {
  for (const id of ["overview", "find"]) {
    const [page, one, works] = run(`openTab("${id}")`);
    assert.deepEqual([page, one.id, works], [id, "sim-a", "works-a"]);
  }
});

// Why: the highlight is one shape that slides, so the style must know where the open page is
test("The highlight of the bar goes to the open page, and is as wide as one button", () => {
  const place = (id) =>
    JSON.parse(
      vm.runInContext(
        `(() => {
          const written = {};
          globalThis.fakeBar = { style: { setProperty: (name, value) => (written[name] = value) } };
          page = "${id}";
          moveHighlight(fakeBar);
          return JSON.stringify(written);
        })()`,
        ctx,
      ),
    );
  assert.deepEqual(place("overview"), { "--open": 0, "--pages": 4 });
  assert.deepEqual(place("works"), { "--open": 3, "--pages": 4 });
});

// Antoine's choice: "Find" looked odd next to Home, Finance and Works
test("The names in the bar", () => {
  const names = JSON.parse(vm.runInContext(`JSON.stringify(PAGES.map(([, name]) => name))`, ctx));
  assert.deepEqual(names, ["Home", "Properties", "Finance", "Works"]);
});
