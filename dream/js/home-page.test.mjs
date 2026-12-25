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
  "../../js/homes/places.js",
  "./find.js",
  "./home-page.js",
  "./share.js",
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

test("Agency and date added, in one line. What is missing is left out.", () => {
  const text = (home) => run("sourceText(example.home)", {}, home);
  assert.equal(
    text({ agency: "Agence Exemple", source: "Immoweb", added_on: "2026-12-05" }),
    "Agence Exemple · added 5 Dec 2026",
  );
  assert.equal(text({ source: "Immoweb", added_on: "2026-12-05" }), "Immoweb · added 5 Dec 2026");
  assert.equal(text({ agency: "Agence Exemple" }), "Agence Exemple");
  assert.equal(text({}), "");
});

// With only a commune, Google Maps would show the middle of the commune, as if it were the home
test("Google Maps: only when the address is known, and only the address is sent", () => {
  const link = (home) => run("googleMapsLink(example.home)", {}, home);
  assert.equal(
    link({ address: "Rue Exemple 12 & 14", commune: "Ixelles 1050", price: 485000 }),
    "https://www.google.com/maps/search/?api=1&query=Rue%20Exemple%2012%20%26%2014%2C%20Ixelles%201050",
  );
  assert.equal(link({ commune: "Ixelles 1050" }), "");
});

// ---------- Status buttons ----------
//
// Each line: [what the home is, your review, the home, is the button "To review" there?]
const passedHomes = [
  ["passed", { status: "Passed" }, {}, true],
  ["reviewed without a decision, so in Passed too", { status: "New", reviewed: true }, {}, true],
  ["unverified", {}, { unverified: true }, true],
  ["still to review", {}, {}, false],
  ["shortlisted", { status: "Shortlisted" }, {}, false],
  ["passed, then gone", { status: "Passed" }, { gone: true }, false],
];
for (const [name, review, more, expected] of passedHomes)
  test(`Button "To review", home ${name}: ${expected}`, () => {
    const home = { id: "h1", ...more };
    assert.equal(run("canReviewAgain(example.home)", { h1: review }, home), expected);

    // Pressing it must really move the home, and keep the notes
    if (!expected) return;
    const reviews = { h1: { ...review, notes: "Nice garden" } };
    const after = run(
      `(reviewAgain("h1"), { tab: tabOf(example.home), notes: rv("h1").notes })`,
      reviews,
      home,
    );
    assert.deepEqual(after, { tab: "todo", notes: "Nice garden" });
  });

test("The status buttons never say New", () => {
  const names = run("STATUS_CHOICES");
  assert.deepEqual(names, ["Shortlisted", "Visit planned", "Offer made", "Passed", "Sold / gone"]);
});

test("The energy label has the colour of its letter, only when the letter is certain", () => {
  const letters = run(
    `["A", "A++", "C-", "F (430 kWh)", "Being made", "Unknown", "E or F", "", null].map(pebLetter)`,
  );
  assert.deepEqual(letters, ["A", "A", "C", "F", "", "", "", "", ""]);
});
