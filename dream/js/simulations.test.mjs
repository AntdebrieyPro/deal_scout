/*
  SIMULATIONS TESTS: check what is saved, what a new simulation contains, and which works it uses.
  Run all the tests of the app with:  node --test

  They load the real files of the app, with invented homes and amounts.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({ console });
for (const file of [
  "../../js/core/helpers.js",
  "../../js/core/panel.js",
  "../../js/core/listings.js",
  "../../js/homes/homes.js",
  "../../js/homes/simulator-math.js",
  "../../js/homes/simulator-inputs.js",
  "../../js/homes/finance-parts.js",
  "./tools.js",
  "./home-page.js",
  "./rates.js",
  "./simulations.js",
  "./suggestions.js",
  "./finance.js",
  "./quotes.js",
  "./sub-works.js",
  "./works.js",
  "./visits.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Saving is simulated: change only the app's memory
vm.runInContext(`function setReview(id, patch) { reviews[id] = { ...rv(id), ...patch }; }`, ctx);

const homes = [
  { id: "h1", title: "House one", price: 400000, sale_type: "Online auction" },
  { id: "h2", title: "House two", price: 300000 },
];
function run(code, reviews = {}) {
  ctx.example = structuredClone({ homes, reviews }); // a fresh copy: the code changes it
  vm.runInContext(
    `props = example.homes; reviews = example.reviews; averageRate = { month: "2026-10", rate: 4 };
     startNew("finance"); startNew("works");`,
    ctx,
  );
  return JSON.parse(vm.runInContext(`JSON.stringify((() => { ${code} })() ?? null)`, ctx));
}

const roof = (amount) => [{ id: "a", name: "Roof", amount, source: "guess" }];
const simple = (more = {}) => ({ name: "One", home: "h1", sim: { bid: 1 }, ...more });

// ---------- A new simulation ----------
test("A new simulation is empty: only the average rate is there", () => {
  const { s, isDraft } = run(
    `const one = currentSim("finance"); return { s: inputsOf(one), isDraft: one.isDraft };`,
  );
  assert.equal(isDraft, true);
  assert.equal(s.rate, 4);
  for (const [k, value] of Object.entries(s)) if (k !== "rate") assert.equal(value, null, k);
});

test("Looking at a new simulation saves nothing", () =>
  assert.deepEqual(run(`currentSim("finance"); currentSim("works"); return reviews;`), {}));

test("From a home: only what the listing says, the price and the type of sale", () => {
  const s = run(`startNew("finance", "h1"); return currentSim("finance").sim;`);
  assert.equal(s.bid, 400000);
  assert.equal(s.sale, "auction");
  for (const k of ["own", "fam", "tax", "years", "works", "abat"]) assert.equal(s[k], null, k);
});

test("Typing keeps a draft, a name makes it saved", () => {
  const result = run(`
    updateCurrent("finance", { sim: { ...currentSim("finance").sim, bid: 5 } });
    const before = savedSims("finance").length;
    updateCurrent("finance", { name: "Light works", isDraft: false });
    return { before, all: allSims("finance").length, saved: savedSims("finance").map((x) => [x.name, x.sim.bid]) };`);
  assert.deepEqual(result, { before: 0, all: 1, saved: [["Light works", 5]] });
});

test("Linking fills only what is empty: the price you typed stays", () => {
  const link = (sim) =>
    run(`updateCurrent("finance", { sim: ${JSON.stringify(sim)} }); linkHome("finance", "h1");
         const { home, sim } = currentSim("finance"); return [home, sim.bid, sim.sale];`);
  assert.deepEqual(link({ bid: 380000, sale: null }), ["h1", 380000, "auction"]);
  assert.deepEqual(link({ bid: null, sale: null }), ["h1", 400000, "auction"]);
});

test("Each simulation has its own cash and loan", () => {
  const reviews = {
    "dream:sim-a": simple({ sim: { own: 1 } }),
    "dream:sim-b": simple({ sim: { own: 2 } }),
  };
  const code = `openSims.finance = "sim-a"; updateCurrent("finance", { sim: { own: 9 } });
    return allSims("finance").map((x) => x.sim.own);`;
  assert.deepEqual(run(code, reviews), [9, 2]);
});

test("A copy is saved too, for the same home, and the first one does not change", () => {
  const code = `openSims.finance = "sim-a"; copyCurrent("finance");
    updateCurrent("finance", { sim: { bid: 9 } });
    return savedSims("finance").map((x) => [x.name, x.home, x.sim.bid]);`;
  const expected = [
    ["One", "h1", 1],
    ["One (copy)", "h1", 9],
  ];
  assert.deepEqual(run(code, { "dream:sim-a": simple({ created: "1" }) }), expected);
});

test("Reset: like a new one for its home, with the same name. The others do not change.", () => {
  const reviews = {
    "dream:sim-a": simple({
      isAverage: false,
      worksId: "works-x",
      sim: { bid: 1, own: 5, rate: 3 },
    }),
    "dream:sim-b": simple({ name: "Two", sim: { bid: 2 } }),
  };
  const code = `openSims.finance = "sim-a"; resetCurrent("finance");
    const { name, home, isAverage, worksId, sim } = currentSim("finance");
    return { name, home, isAverage, worksId, bid: sim.bid, sale: sim.sale, own: sim.own, other: rv("dream:sim-b").sim.bid };`;
  assert.deepEqual(run(code, reviews), {
    name: "One",
    home: "h1",
    isAverage: true,
    worksId: null,
    bid: 400000, // the listing
    sale: "auction",
    own: null,
    other: 2,
  });
});

test("Reset of works: no lines any more, but the name and the home stay", () => {
  const reviews = { "dream:works-a": { name: "Light", home: "h1", works: roof(50000) } };
  const code = `openSims.works = "works-a"; resetCurrent("works");
    const { name, home, works } = currentSim("works"); return [name, home, works];`;
  assert.deepEqual(run(code, reviews), ["Light", "h1", []]);
});

test("Reset of the figures of before leaves the ones of Deal Scout alone", () => {
  const code = `openSims.finance = "sim-h1"; resetCurrent("finance"); return [rv("h1"), currentSim("finance").sim.own];`;
  assert.deepEqual(run(code, before), [before.h1, null]);
});

test("A deleted simulation is gone, also when it comes back from another phone", () => {
  const code = `openSims.finance = "sim-a"; deleteSim("finance", "sim-a");
    return [allSims("finance").length, currentSim("finance").id, rv("dream:sim-a").isDeleted];`;
  assert.deepEqual(run(code, { "dream:sim-a": simple() }), [0, null, true]);
});

test("Deleting another one keeps the open one open", () => {
  const code = `openSims.finance = "sim-b"; deleteSim("finance", "sim-a");
    return [allSims("finance").map((x) => x.id), currentSim("finance").id];`;
  const reviews = { "dream:sim-a": simple(), "dream:sim-b": simple({ name: "Two" }) };
  assert.deepEqual(run(code, reviews), [["sim-b"], "sim-b"]);
});

// ---------- The bank rate ----------
test("Average follows the bank, manual stays as it is", () => {
  const reviews = {
    "dream:sim-a": simple({ isAverage: true, sim: { rate: 3.1 } }),
    "dream:sim-b": simple({ isAverage: false, sim: { rate: 3.1 } }),
  };
  const code = `return allSims("finance").map((x) => inputsOf(x).rate);`;
  assert.deepEqual(run(code, reviews), [4, 3.1]);
});

// ---------- What was filled in before simulations had a name ----------
const before = {
  _finance: { sim: { own: 70000, rate: 3.2 } },
  h1: { status: "Shortlisted", sim: { bid: 390000, works: 20000 } },
  _sim: { linked: "h1", sim: { bid: 111000 } },
};

test("The figures of before are in the list, with their own rate and cash", () => {
  const list = run(
    `return savedSims("finance").map((x) => [x.name, x.home, inputsOf(x).bid, inputsOf(x).own, inputsOf(x).rate]);`,
    before,
  );
  assert.deepEqual(list.sort(), [
    ["First simulation", "h1", 390000, 70000, 3.2],
    ["Manual figures", null, 111000, 70000, 3.2],
  ]);
});

test("A copy of them keeps their rate: it does not switch to the average", () => {
  const code = `openSims.finance = "sim-h1"; copyCurrent("finance");
    return inputsOf(currentSim("finance"));`;
  const { rate, own, bid } = run(code, before);
  assert.deepEqual([rate, own, bid], [3.2, 70000, 390000]);
});

// Why: Deal Scout still uses them
test("Changing them in Dream leaves the old records alone, and shows them once", () => {
  const code = `openSims.finance = "sim-h1"; updateCurrent("finance", { name: "Renamed" });
    return { h1: rv("h1"), names: savedSims("finance").map((x) => x.name).sort() };`;
  assert.deepEqual(run(code, before), { h1: before.h1, names: ["Manual figures", "Renamed"] });
});

test("The works of before are in the list, and the hearts stay after deleting them", () => {
  const reviews = { "dream:h1": { hearts: 4, works: roof(1000) }, "dream:h2": { hearts: 2 } };
  assert.deepEqual(run(`return savedSims("works").map((x) => [x.id, x.name, x.home]);`, reviews), [
    ["h1", "First works", "h1"],
  ]);
  const code = `openSims.works = "h1"; deleteSim("works", "h1"); return [allSims("works").length, heartsOf("h1")];`;
  assert.deepEqual(run(code, reviews), [0, 4]);
});

test("Deleting figures of before hides them in Dream, and leaves those of Deal Scout alone", () => {
  const code = `deleteSim("finance", "sim-h1");
    return [allSims("finance").map((x) => x.id), reviews.h1];`;
  assert.deepEqual(run(code, before), [["sim-manual"], before.h1]);
});

// ---------- Which works a finance simulation uses ----------
const withWorks = {
  "dream:sim-a": simple({ sim: { bid: 1, works: 7000 } }),
  "dream:works-a": { name: "Light", home: "h1", works: roof(50000), created: "1" },
  "dream:works-b": { name: "Heavy", home: "h1", works: roof(90000), created: "2" },
};
const worksUsed = (reviews) => run(`return inputsOf(allSims("finance")[0]).works;`, reviews);
const without = (...keys) =>
  Object.fromEntries(Object.entries(withWorks).filter(([key]) => !keys.includes(key)));

test("Works linked to the home are used. Without any, your own amount.", () => {
  assert.equal(worksUsed(withWorks), 50000); // the first one, so a second one changes nothing
  assert.equal(worksUsed(without("dream:works-a", "dream:works-b")), 7000);
});

test("With several, you choose", () => {
  const chosen = { ...withWorks, "dream:sim-a": simple({ worksId: "works-b" }) };
  assert.equal(worksUsed(chosen), 90000);
});

test("Not used: works without amount, of another home, or not saved yet", () => {
  const alone = without("dream:works-b");
  const change = (more) => ({ ...alone, "dream:works-a": { ...alone["dream:works-a"], ...more } });
  for (const more of [{ works: roof(null) }, { home: "h2" }, { isDraft: true }])
    assert.equal(worksUsed(change(more)), 7000, JSON.stringify(more));
});

test("Without a home, works are only used when you choose them", () => {
  const reviews = (more) => ({
    "dream:sim-a": { name: "One", home: null, sim: { works: 7000 }, ...more },
    "dream:works-a": { name: "Light", home: null, works: roof(50000) },
  });
  assert.equal(worksUsed(reviews({})), 7000);
  assert.equal(worksUsed(reviews({ worksId: "works-a" })), 50000);
});

// ---------- The main one ----------
test("Compare uses the first simulation of a home, or the one you chose", () => {
  const reviews = {
    "dream:sim-a": simple({ name: "A", created: "1" }),
    "dream:sim-b": simple({ name: "B", created: "2" }),
    "dream:sim-0": simple({ name: "Draft", isDraft: true }),
  };
  assert.equal(run(`return mainSim("h1").name;`, reviews), "A");
  assert.equal(run(`setMain("h1", "sim-b"); return mainSim("h1").name;`, reviews), "B");
  assert.equal(run(`return mainSim("h2");`, reviews), null);
});

// What happens when you come back from Works to Finance. "Not saved" works count here, because you
// planned them for this simulation.
const planned = (finance, works) =>
  run(
    `openSims.finance = "sim-p"; openSims.works = "works-p"; globalThis.told = "";
     globalThis.toast = (text) => (told = text); useOpenWorks();
     return [inputsOf(currentSim("finance")).works, told];`,
    {
      "dream:sim-p": simple({
        home: null,
        isDraft: true,
        sim: { bid: 1, works: 9000 },
        ...finance,
      }),
      "dream:works-p": { name: "", home: null, isDraft: true, works: roof(50000), ...works },
    },
  );

test("Works planned from Finance are used there, also before they have a name", () => {
  const [amount, told] = planned();
  assert.equal(amount, 50000);
  assert.match(told, /50,000/);
  assert.equal(planned({ home: "h1" }, { home: "h1" })[0], 50000);
});

test("Planned works without an amount, or of another home, change nothing", () => {
  assert.deepEqual(planned({}, { works: roof(null) }), [9000, ""]);
  const [amount, told] = planned({}, { home: "h2" });
  assert.equal(amount, 9000);
  assert.match(told, /same home/); // the app says why
});
