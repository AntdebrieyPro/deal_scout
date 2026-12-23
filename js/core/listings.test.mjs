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
// In: section ("home" or "biz"), the listing, and your review of it. Example out: ["Archive"]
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

test("The four tabs are To review, Shortlist, Archive and Gone", () => {
  const labels = vm.runInContext("TABS.map(([id, label]) => label)", ctx);
  assert.deepEqual([...labels], ["To review", "Shortlist", "Archive", "Gone"]);
});

// Why: each listing must be in one tab only, so that the four numbers add up to "tracked".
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
  ["a passed listing", {}, { status: "Passed", reviewed: true }, "Archive"],
  ["an unverified listing", { unverified: true }, {}, "Archive"],
  ["a reviewed listing still on New", {}, { status: "New", reviewed: true }, "Archive"],
  ["a listing you marked as sold", {}, { status: "Sold / gone", reviewed: true }, "Gone"],
  ["a listing the scout found gone", { gone: true }, {}, "Gone"],
];
for (const section of ["home", "biz"])
  for (const [what, listing, review, expected] of examples)
    test(`${section}: ${what} is only in ${expected}`, () =>
      assert.deepEqual(tabsShowing(section, listing, review), [expected]));
