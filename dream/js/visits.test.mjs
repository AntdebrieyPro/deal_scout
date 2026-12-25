/*
  VISITS TESTS: check that closing a page or a panel brings you back exactly where you were.
  Run all the tests of the app with:  node --test

  The screen is simulated: "shown" remembers which panel is opened, and where it is scrolled.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// A new, simulated app: on Find, scrolled down 700 pixels
function newApp() {
  const ctx = vm.createContext({});
  const load = (code) => vm.runInContext(code, ctx);
  load(`
    let shown = null;                        // the open panel, for example "home:h1"
    let page = "find";
    let scrollY = 700;
    const openSims = { finance: "sim-mine", works: null };
    const newHomes = { finance: null, works: null };
    const PAGES = [["find", "Find"], ["finance", "Finance"], ["works", "Works"]];
    const props = [{ id: "h1", title: "House one" }];
    const sheet = {
      scrollTop: 0,
      classList: { contains: () => shown !== null },
      querySelector: () => (shown === "list" ? null : { dataset: { panel: shown } }),
    };
    const $ = () => sheet;
    const render = () => {};
    const scrollTo = ({ top }) => (scrollY = top);
    const show = (name) => ((shown = name), (sheet.scrollTop = 0));
    const openHome = (id) => show("home:" + id);
    const openForm = (name) => show("form:" + name);
    let compareTab = "short";
    const openCompare = () => show("compare:" + compareTab);`);
  load(readFileSync(new URL("../../js/core/panel.js", import.meta.url), "utf8"));
  load(readFileSync(new URL("./visits.js", import.meta.url), "utf8"));
  // Closing for real needs a screen: here it only forgets the panel, then says it is closed
  load(`closeSheet = () => ((shown = null), render(), onSheetClosed());`);
  return (code) =>
    JSON.parse(
      vm.runInContext(`${code}; JSON.stringify([page, scrollY, shown, sheet.scrollTop])`, ctx),
    );
}

test("From a home to Finance and back: the same page, the same place, the same home", () => {
  const run = newApp();
  assert.deepEqual(run(`openHome("h1"); sheet.scrollTop = 450; visitPage("finance")`), [
    "finance",
    0,
    null,
    450,
  ]);
  assert.deepEqual(run(`goBack()`), ["find", 700, "home:h1", 450]);
  assert.deepEqual(run(`closeSheet()`), ["find", 700, null, 450]);
});

test("Closing a form inside the visited page does not leave the page", () => {
  const run = newApp();
  run(`openHome("h1"); visitPage("finance"); show("list")`);
  assert.equal(run(`closeSheet()`)[0], "finance");
});

test("Compare, then a home, then its Finance: each cross goes back one step", () => {
  const run = newApp();
  run(`openCompare(); sheet.scrollTop = 200; openOver(() => openHome("h1")); visitPage("finance")`);
  assert.equal(run(`goBack()`)[2], "home:h1");
  assert.deepEqual(run(`closeSheet()`), ["find", 700, "compare:short", 200]);
  assert.equal(run(`closeSheet()`)[2], null);
});

// Why: the page of a home always compares with the shortlist, the panel under it may not
test("Back in a comparison: it is again the one of the same tab", () => {
  const run = newApp();
  run(`compareTab = "todo"; openCompare(); openOver(() => openHome("h1"))`);
  run(`openOver(() => { compareTab = "short"; openCompare(); })`);
  assert.equal(run(`closeSheet()`)[2], "home:h1");
  assert.equal(run(`closeSheet()`)[2], "compare:todo");
});

test("From the works form of Finance to Works and back: what you planned is used, then the form", () => {
  const run = newApp();
  run(`page = "finance"; let used = 0; openForm("works"); visitPage("works", () => (used = page))`);
  assert.equal(run(`shown = visitedFrom()`)[2], "Finance");
  assert.deepEqual(run(`shown = null; goBack()`), ["finance", 700, "form:works", 0]);
  assert.equal(run(`shown = used`)[2], "finance"); // called once Finance is open again
});

test("Back on Finance, the simulation you were looking at is open again", () => {
  const run = newApp();
  run(`page = "finance"; openHome("h1"); visitPage("finance"); openSims.finance = "sim-other"`);
  assert.equal(run(`goBack(); shown = openSims.finance`)[2], "sim-mine");
});

test("The line at the top says where the cross goes", () => {
  const run = newApp();
  assert.equal(run(`shown = visitedFrom()`)[2], null); // on a normal page, there is no line
  assert.equal(run(`openHome("h1"); visitPage("finance"); shown = visitedFrom()`)[2], "House one");
  assert.equal(run(`shown = null; visitPage("works"); shown = visitedFrom()`)[2], "Finance");
});
