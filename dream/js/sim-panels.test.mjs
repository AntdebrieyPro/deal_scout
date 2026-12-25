/*
  SIM PANELS TESTS: check what you see of the saved simulations: their name, the list, the homes.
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
  "../../js/homes/brussels-map.js",
  "../../js/homes/places.js",
  "./find.js",
  "./needs.js",
  "./home-page.js",
  "./overview.js",
  "./tools.js",
  "./rates.js",
  "./simulations.js",
  "./sim-panels.js",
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
  { id: "h1", title: "House <b>one</b>", price: 400000, scores: { a: 5 } },
  { id: "h2", title: "House two", price: 300000, scores: { a: 3 } },
  { id: "h3", title: "House three", price: 200000, scores: { a: 4 }, gone: true },
];
function run(code, reviews = {}) {
  ctx.example = structuredClone({ homes, reviews }); // a fresh copy: the code changes it
  vm.runInContext(
    `mode = "home"; props = example.homes; reviews = example.reviews; averageRate = { month: "2026-10", rate: 4 };
     startNew("finance"); startNew("works");`,
    ctx,
  );
  return JSON.parse(vm.runInContext(`JSON.stringify(${code} ?? null)`, ctx));
}

const sim = (name, home, more = {}) => ({ name, home, sim: { bid: 300000 }, ...more });
const three = {
  "dream:sim-a": sim("Light", "h2", { created: "1" }),
  "dream:sim-b": sim("Heavy", "h2", { created: "2" }),
  "dream:sim-c": sim("Dream house", null, { created: "3" }),
};
const buttons = (html) => [...html.matchAll(/data-sim="(\w+)"/g)].map((m) => m[1]);

test("The top of the page: only the box, with the name, the home and if it is saved", () => {
  const fromHome = run(`(startNew("finance", "h1"), simBar("finance"))`);
  const saved = run(`(openSims.finance = "sim-a", simBar("finance"))`, three);
  for (const html of [run(`simBar("finance")`), fromHome, saved])
    assert.deepEqual(buttons(html), ["list"]);
  assert.match(fromHome, /Not saved/);
  assert.match(saved, /Light.*House two/s);
  assert.ok(!saved.includes("Not saved"));
});

test("The save icon: nothing to do on an empty page, otherwise it opens the name and the home", () => {
  const isOpen = (code, reviews) => run(`(${code}, isSimOpen(currentSim("finance")))`, reviews);
  assert.equal(isOpen("0"), false);
  assert.equal(isOpen(`startNew("finance", "h1")`), true);
  assert.equal(isOpen(`openSims.finance = "sim-a"`, three), true);
});

// Why: this panel is the only place to rename, change the home and copy
test("A saved simulation can still be renamed, linked, copied and deleted", () => {
  const form = run(`(openSims.finance = "sim-a", simNameHtml("finance"))`, three);
  for (const id of ["simNameField", "simHome", "simCopy", "simDelete"])
    assert.ok(form.includes(`id="${id}"`), id);
});

test("The box says My simulations, with how many you can open", () => {
  const empty = run(`simBar("finance")`);
  assert.match(empty, /<b>My simulations<\/b>/);
  assert.match(empty, /Nothing saved yet/);
  assert.match(run(`simBar("finance")`, three), /<b>My simulations<\/b>.*Open one \(3\)/s);
  assert.match(run(`simBar("works")`), /<b>My works simulations<\/b>/);

  // Once one is open, its name is the large text, and the title stays above it
  const open = run(`(openSims.finance = "sim-a", simBar("finance"))`, three);
  assert.match(open, /My simulations.*<b>Light<\/b>/s);
});

test("Every simulation of the list has its own delete button, with its name for a screen reader", () => {
  const html = run(`simListHtml("finance")`, three);
  const ids = [...html.matchAll(/data-delete-sim="([\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.sort(), ["sim-a", "sim-b", "sim-c"]);
  assert.match(html, /aria-label="Delete Light"/);
});

test("Deleting asks first. No keeps the simulation, yes deletes only that one.", () => {
  const answer = (yes) =>
    run(
      `(globalThis.confirm = (text) => ((globalThis.asked = text), ${yes}),
        [askDelete("finance", allSims("finance")[0]), allSims("finance").map((x) => x.name), asked])`,
      three,
    );
  const [isDeletedNo, namesNo, question] = answer(false);
  assert.equal(isDeletedNo, false);
  assert.deepEqual(namesNo, ["Light", "Heavy", "Dream house"]);
  assert.match(question, /Delete "Light"\?.*cannot be undone/);
  const [isDeletedYes, namesYes] = answer(true);
  assert.equal(isDeletedYes, true);
  assert.deepEqual(namesYes, ["Heavy", "Dream house"]);
});

test("Reset asks first: No changes nothing, and the question says what is lost", () => {
  const tap = (yes, reviews, kind, id) =>
    run(
      `(globalThis.asked = "", globalThis.toast = () => {}, globalThis.render = () => {},
        globalThis.confirm = (text) => ((globalThis.asked = text), ${yes}),
        openSims.${kind} = ${JSON.stringify(id)}, tapReset("${kind}"),
        [asked, currentSim("${kind}").sim?.bid ?? null])`,
      reviews,
    );
  assert.deepEqual(tap(false, three, "finance", "sim-c")[1], 300000);
  const [question, bid] = tap(true, three, "finance", "sim-c");
  assert.match(question, /Reset "Dream house"\?.*cannot be undone/);
  assert.equal(bid, null);
  const works = {
    "dream:works-a": { name: "Light", home: null, works: [{ id: "a", name: "Roof" }] },
  };
  assert.match(tap(false, works, "works", "works-a")[0], /quotes and payments/);
  assert.equal(tap(true, {}, "finance", null)[0], ""); // an empty page: nothing to ask
});

test("The list: by home, with the main one, then those without a home", () => {
  const html = run(`simListHtml("finance")`, three);
  const places = ["House two", "Light", "Main", "Heavy", "No home linked", "Dream house"].map(
    (text) => html.indexOf(text),
  );
  assert.ok(!places.includes(-1), String(places));
  assert.deepEqual(
    places,
    [...places].sort((a, b) => a - b),
  );
  assert.equal(html.match(/>Main</g).length, 1);
});

test("The list of one home shows only its own simulations", () => {
  const html = run(`simListHtml("finance", "h2")`, three);
  assert.ok(html.includes("Light") && !html.includes("Dream house"));
  assert.match(html, /New one for this home/);
});

test("Nothing saved yet: the list says so, with a button to start", () => {
  const html = run(`simListHtml("works")`);
  assert.match(html, /Nothing saved yet/);
  assert.match(html, /data-new/);
});

// By hand: a price without a loan length gives a total, but no payment per month
test("Under a name: only the figures that are known", () => {
  const facts = (inputs) =>
    run(`simFacts("finance", { ...currentSim("finance"), sim: ${JSON.stringify(inputs)} })`);
  assert.equal(facts({}), "No price yet");
  assert.match(facts({ bid: 300000 }), /^€[\d,]+$/);
  assert.match(facts({ bid: 300000, years: 25 }), /^€[\d,]+ · €[\d,]+ per month$/);
});

test("The suggested name counts the simulations of the same home", () => {
  assert.equal(run(`nextName("finance", { home: "h2" })`, three), "Simulation 3");
  assert.equal(run(`nextName("works", { home: "h2" })`, three), "Works 1");
});

test("Homes to link: the shortlist first, then by score, never a gone one", () => {
  const ids = (text, reviews) => run(`homesToLink("${text}").map((o) => o.id)`, reviews);
  assert.deepEqual(ids("", {}), ["h1", "h2"]);
  assert.deepEqual(ids("", { h2: { status: "Shortlisted" } }), ["h2", "h1"]);
  assert.deepEqual(ids("two", {}), ["h2"]);
});

test("The choice of the main one appears only when a home has several", () => {
  const form = (id) => run(`(openSims.finance = "${id}", simNameHtml("finance"))`, three);
  assert.match(form("sim-b"), /id="simMain"[^>]*aria-checked="false"/);
  assert.match(form("sim-a"), /id="simMain"[^>]*aria-checked="true"/);
  assert.ok(!form("sim-c").includes("simMain"));
});

test("Names and titles are shown as text, never run as code", () => {
  const reviews = { "dream:sim-a": sim("<i>x</i>", "h1") };
  const html = run(
    `(openSims.finance = "sim-a", simBar("finance") + simListHtml("finance") + simNameHtml("finance"))`,
    reviews,
  );
  assert.ok(!html.includes("<i>x") && !html.includes("<b>one"));
});
