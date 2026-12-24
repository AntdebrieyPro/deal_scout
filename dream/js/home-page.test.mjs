/*
  HOME PAGE TESTS: check the coup de coeur, the next step and the figures of one home.
  Run all the tests of the app with:  node --test

  They load the real files of the app, with invented homes.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Run the files in a small separate space, in the same order as dream/index.html
const ctx = vm.createContext({ console, TextEncoder, TextDecoder });
for (const file of [
  "../../js/core/helpers.js",
  "../../js/core/storage.js",
  "../../js/core/listings.js",
  "../../js/homes/homes.js",
  "./find.js",
  "./home-page.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Do not save to GitHub during the tests
vm.runInContext(`mode = "home"; scheduleSave = () => {};`, ctx);

// Run a line of code with these reviews in memory, and give back the answer as plain data
function run(code, reviews = {}, home = { id: "h1" }) {
  ctx.example = { reviews, home };
  vm.runInContext("reviews = example.reviews", ctx);
  return JSON.parse(vm.runInContext(`JSON.stringify(${code} ?? null)`, ctx));
}

test("Without a coup de coeur, the answer is 0", () => assert.equal(run(`heartsOf("h1")`), 0));

test("Tapping the fourth heart gives 4", () =>
  assert.equal(run(`(chooseHearts("h1", 4), heartsOf("h1"))`), 4));

test("Tapping the same heart again removes the coup de coeur", () =>
  assert.equal(run(`(chooseHearts("h1", 4), chooseHearts("h1", 4), heartsOf("h1"))`), 0));

// Why: the current app writes in the record "h1". In the same record, it could erase the hearts.
test("The hearts have their own record, and the status record does not change", () => {
  const saved = run(`(chooseHearts("h1", 5), reviews)`, { h1: { status: "Shortlisted", at: "1" } });
  assert.deepEqual(saved.h1, { status: "Shortlisted", at: "1" });
  assert.equal(saved["dream:h1"].hearts, 5);
});

test("A newer status saved by the current app does not erase the hearts", () => {
  const reviews = { h1: { status: "New", at: "2026-01-01" } };
  const fromGitHub = `{ h1: { status: "Passed", at: "2099-01-01" } }`;
  const code = `(chooseHearts("h1", 3), merge(${fromGitHub}), [rv("h1").status, heartsOf("h1")])`;
  assert.deepEqual(run(code, reviews), ["Passed", 3]);
});

// Why: for a few hours, before the app was called Dream, hearts were saved under "next:"
test("Hearts given before the app was called Dream are still there", () => {
  // A function, so that each line below starts with fresh data
  const old = () => ({ "next:h1": { hearts: 4 } });
  assert.equal(run(`heartsOf("h1")`, old()), 4);
  assert.equal(run(`(chooseHearts("h1", 2), heartsOf("h1"))`, old()), 2);
  assert.equal(run(`(chooseHearts("h1", 4), heartsOf("h1"))`, old()), 0);
});

// Each line: [your status, the home, the next step shown]. null = no next step.
const steps = [
  ["Shortlisted", {}, "Plan a visit"],
  ["Visit planned", {}, "Visit, then give your coup de coeur"],
  ["Offer made", {}, "Wait for the seller's answer"],
  ["Passed", {}, null],
  [undefined, {}, null],
  ["Shortlisted", { gone: true }, null],
];
for (const [status, more, expected] of steps)
  test(`Next step for ${status ?? "no status"}${more.gone ? ", but gone" : ""}: ${expected}`, () =>
    assert.equal(
      run("nextStep(example.home)", { h1: { status } }, { id: "h1", ...more }),
      expected,
    ));

test("A missing figure is empty, never guessed", () => {
  const figures = Object.fromEntries(run("homeFigures(example.home)"));
  assert.equal(figures["Price"], null);
  assert.equal(figures["Price per m²"], null);
});

test("Notes with < are shown as text, never run as code", () => {
  const html = run(`notesField("h1")`, { h1: { notes: "</textarea><script>bad</script>" } });
  assert.ok(!html.includes("<script>"));
  assert.equal(html.split("</textarea>").length, 2);
});
