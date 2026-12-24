/*
  TOOLS TESTS: check that a page is only replaced when something changed.
  Run all the tests of the app with:  node --test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// A simulated box that counts how many times its content is replaced
let count = 0;
const box = {
  set innerHTML(html) {
    count++;
  },
};
const ctx = vm.createContext({ $: () => box });
vm.runInContext(readFileSync(new URL("./tools.js", import.meta.url), "utf8"), ctx);
const show = (html) => vm.runInContext(`setHtml("list", ${JSON.stringify(html)})`, ctx);

// Why: replaced photos flash, and a replaced button can lose the tap of your finger
test("The same content is not written twice", () => {
  assert.equal(show("<p>a</p>"), true);
  assert.equal(show("<p>a</p>"), false);
  assert.equal(count, 1);
  assert.equal(show("<p>b</p>"), true);
  assert.equal(count, 2);
});

// Why: without internet all the photos fail. Once it is back, they must be asked for again.
test("After forgetHtml, the same content is written again", () => {
  show("<p>a</p>");
  vm.runInContext(`forgetHtml("list")`, ctx);
  assert.equal(show("<p>a</p>"), true);
});
