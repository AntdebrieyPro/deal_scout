/*
  HELPERS TESTS: check that a tool from the internet is loaded only once, and again after a failure.
  Run all the tests of the app with:  node --test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// A simulated page that keeps the elements added to it, so that we decide if they load or fail
const added = [];
const ctx = vm.createContext({
  localStorage: { getItem: () => null },
  document: {
    createElement: () => ({ remove() {} }),
    head: { appendChild: (element) => added.push(element) },
  },
});
vm.runInContext(readFileSync(new URL("./helpers.js", import.meta.url), "utf8"), ctx);
const load = () => vm.runInContext(`loadTool("Test tool", "script", { src: "tool.js" })`, ctx);

test("A tool is asked for once, and again after a failure", async () => {
  const first = load();
  added[0].onerror();
  await assert.rejects(first, /Test tool could not load/);

  // The next call tries again. Once it is there, it is never asked for again.
  const second = load();
  added[1].onload();
  await second;
  await load();
  assert.equal(added.length, 2);
});
