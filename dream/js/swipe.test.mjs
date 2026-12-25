/*
  SWIPE TESTS: check when a finger moves a line sideways, and where the line stops.
  Run all the tests of the app with:  node --test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({});
vm.runInContext(readFileSync(new URL("./swipe.js", import.meta.url), "utf8"), ctx);
const run = (code) => vm.runInContext(code, ctx);

test("Up or down is scrolling the page, sideways is a swipe, and a tiny move is still a tap", () => {
  assert.equal(run("swipeKind(3, 2)"), "tap");
  assert.equal(run("swipeKind(-30, 8)"), "swipe");
  assert.equal(run("swipeKind(30, 8)"), "swipe");
  assert.equal(run("swipeKind(12, 40)"), "scroll");
});

// The buttons are 160 pixels wide in these examples
test("The line stays open once a good part of the buttons shows, on both sides", () => {
  assert.equal(run("swipeEnd(-90, 160)"), -160);
  assert.equal(run("swipeEnd(90, 160)"), 160);
  assert.equal(run("swipeEnd(-30, 160)"), 0); // too short: it goes back
  assert.equal(run("swipeEnd(0, 160)"), 0);
});

test("The line never moves further than its buttons", () => {
  assert.equal(run("swipePlace(-400, 160)"), -160);
  assert.equal(run("swipePlace(400, 160)"), 160);
  assert.equal(run("swipePlace(-50, 160)"), -50);
});
