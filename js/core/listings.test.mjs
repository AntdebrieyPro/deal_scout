/*
  LISTINGS TESTS: check that every listing lands in the right tab.
  Run all the tests of the app with:  node --test

  They load the real files of the app, with invented listings.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Run the app's files in a small separate space, in the same order as index.html
const ctx = vm.createContext({ console });
for (const file of ["helpers.js", "listings.js", "../homes/homes.js", "../companies/companies.js"])
  vm.runInContext(readFileSync(new URL("./" + file, import.meta.url), "utf8"), ctx);

// Give the names of all the tabs that show a listing.
// In: section ("home" or "biz"), the listing, and your review of it. Example out: ["Passed"]
function tabsShowing(section, listing, review) {
  ctx.example = { section, listing: { id: "x", ...listing }, review };
  const found = vm.runInContext(
    `mode = example.section;
     reviews = { x: example.review };
     TABS.filter(([id]) => inTab(example.listing, id)).map(([id, label]) => label);`,
    ctx,
  );
  return [...found];
}

test("The four tabs are To review, Shortlist, Passed and Gone", () => {
  const labels = vm.runInContext("TABS.map(([id, label]) => label)", ctx);
  assert.deepEqual([...labels], ["To review", "Shortlist", "Passed", "Gone"]);
});

// Why: each listing must be in one tab only, so that the four numbers add up to all the listings.
// Each line: [what it is, the listing, your review, the only tab that must show it]
const examples = [
  ["a new listing", {}, {}, "To review"],
  ["a shortlisted listing", {}, { status: "Shortlisted", reviewed: true }, "Shortlist"],
  [
    "a shortlisted listing with Reviewed switched off",
    {},
    { status: "Shortlisted", reviewed: false },
    "Shortlist",
  ],
  ["a passed listing", {}, { status: "Passed", reviewed: true }, "Passed"],
  ["an unverified listing", { unverified: true }, {}, "Passed"],
  ["a reviewed listing still on New", {}, { status: "New", reviewed: true }, "Passed"],
  ["a listing you marked as sold", {}, { status: "Sold / gone", reviewed: true }, "Gone"],
  ["a listing the scout found gone", { gone: true }, {}, "Gone"],
  ["a passed listing that is gone", { gone: true }, { status: "Passed", reviewed: true }, "Gone"],
  ["a shortlisted listing that is gone", { gone: true }, { status: "Shortlisted" }, "Gone"],
  [
    "an auction that is finished",
    { sale_type: "Online auction", auction_end: "2020-01-31" },
    { status: "Shortlisted" },
    "Gone",
  ],
];
for (const section of ["home", "biz"])
  for (const [what, listing, review, expected] of examples)
    test(`${section}: ${what} is only in ${expected}`, () =>
      assert.deepEqual(tabsShowing(section, listing, review), [expected]));

// Why: the Gone tab shows two groups. Without a decision, a gone listing counts as passed.
// Each line: [what it is, your review, is it "Shortlisted, then gone"?]
const groups = [
  ["shortlisted", { status: "Shortlisted" }, true],
  ["passed", { status: "Passed" }, false],
  ["never decided on", {}, false],
  ["marked as sold after a shortlist", { status: "Sold / gone", before_gone: "Shortlisted" }, true],
  ["marked as sold after a pass", { status: "Sold / gone", before_gone: "Passed" }, false],
];
for (const section of ["home", "biz"])
  for (const [what, review, expected] of groups)
    test(`${section}: gone, ${what}`, () => {
      ctx.example = { section, review };
      const answer = vm.runInContext(
        `mode = example.section;
         reviews = { x: example.review };
         wasShortlisted({ id: "x", gone: true });`,
        ctx,
      );
      assert.equal(answer, expected);
    });

test("Choosing Sold / gone remembers the status you had before", () => {
  // A second tap on Sold / gone must not erase the memory
  const saved = vm.runInContext(
    `reviews = { x: { status: "Visit planned" } };
     setReview = (id, patch) => (reviews[id] = { ...rv(id), ...patch });
     chooseStatus("x", "Sold / gone");
     chooseStatus("x", "Sold / gone");
     JSON.stringify(reviews.x);`,
    ctx,
  );
  assert.deepEqual(JSON.parse(saved), {
    status: "Sold / gone",
    before_gone: "Visit planned",
    reviewed: true,
  });
});
