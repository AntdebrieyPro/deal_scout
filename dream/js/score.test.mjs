/*
  SCORE TESTS: check the bubble that explains the score of a home.
  Run all the tests of the app with:  node --test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({ console });
for (const file of ["../../js/core/helpers.js", "../../js/homes/homes.js", "./score.js"])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// The bubble of an invented home, as text without the HTML
const html = (home) => vm.runInContext(`mode = "home"; scoreHtml(${JSON.stringify(home)})`, ctx);
const text = (home) =>
  html(home)
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&amp;", "&")
    .replace(/\s+/g, " ");

test("The four scores and their average: (5 + 4 + 3 + 2) / 4 = 3.5", () => {
  const bubble = text({ scores: { location: 5, value: 4, potential: 3, condition: 2 } });
  assert.match(bubble, /Score 3\.5 of 5/);
  assert.match(bubble, /Location 5 .*Price \/ value 4 .*Income & potential 3 .*Condition 2/);
});

test("A missing score is a dash, not zero, and it does not count in the average", () => {
  const bubble = text({ scores: { location: 5, value: 4 } });
  assert.match(bubble, /Score 4\.5 of 5/);
  assert.match(bubble, /Condition –/);
});

test("The bars have the right length: 4 of 5 is 80%", () =>
  assert.match(html({ scores: { location: 4 } }), /width: ?80%/));
