/*
  CORNERS TESTS: check how round the white panel is while it moves up.
  Run all the tests of the app with:  node --test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Run the real file in a small separate space
const ctx = vm.createContext({});
vm.runInContext(readFileSync(new URL("./corners.js", import.meta.url), "utf8"), ctx);

// Each line: [pixels left before the top of the screen, expected roundness in pixels]
const examples = [
  [300, 26], // far from the top: fully round
  [104, 26], // the corners start to flatten here
  [52, 13], // halfway: half as round
  [0, 0], // at the top: straight
  [-500, 0], // further down the list: still straight
];
for (const [distance, expected] of examples)
  test(`${distance} px from the top: corners of ${expected} px`, () => {
    assert.equal(ctx.cornerRadius(distance), expected);
  });
