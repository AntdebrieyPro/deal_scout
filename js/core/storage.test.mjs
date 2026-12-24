/*
  STORAGE TESTS: check what the app says about loading and saving.
  Run all the tests of the app with:  node --test

  GitHub is simulated: nothing goes on the internet.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Save one review with a simulated GitHub, then give the text of the line in the blue header.
// In: works = true if GitHub accepts the save, false if there is no internet.
async function lineAfterSaving(works) {
  const elements = {};
  const newElement = () => ({ textContent: "", classList: { add() {}, remove() {} } });
  const ctx = vm.createContext({
    document: { getElementById: (id) => (elements[id] ??= newElement()) },
    localStorage: { getItem: () => null },
    TextEncoder,
    TextDecoder,
    btoa,
    atob,
    setTimeout: () => 0,
    clearTimeout() {},
    fetch: async () => {
      if (!works) throw new Error("no internet");
      return { ok: true, status: 200, json: async () => ({ content: { sha: "1" } }) };
    },
  });
  for (const file of ["helpers.js", "storage.js"])
    vm.runInContext(readFileSync(new URL("./" + file, import.meta.url), "utf8"), ctx);
  vm.runInContext(`vault = { owner: "o", repo: "r" }; token = "t"; setReview("x", {})`, ctx);
  await vm.runInContext("pushReviews(true)", ctx);
  return elements.sync?.textContent ?? "";
}

test("Nothing is written in the header when all is well", async () => {
  assert.equal(await lineAfterSaving(true), "");
});

// Why: without this warning, you could lose a note without knowing it
test("A save that fails is still shown", async () => {
  assert.match(await lineAfterSaving(false), /Not saved yet.*no internet/);
});

// Load the data with a simulated GitHub. Out: the names of the files that were downloaded.
// hasCompanies = is it an app with a section Companies? (companies.js adds MODES.biz)
async function downloadedFiles(hasCompanies) {
  const asked = [];
  const element = { textContent: "", classList: { add() {}, remove() {} } };
  const ctx = vm.createContext({
    document: { getElementById: () => element },
    localStorage: { getItem: () => null },
    TextEncoder,
    TextDecoder,
    btoa,
    atob,
    render() {},
    fetch: async (address) => {
      asked.push(address.match(/(\w+)\.json/)[1]);
      return { ok: true, status: 200, json: async () => ({ sha: "1", content: btoa("{}") }) };
    },
  });
  for (const file of ["helpers.js", "storage.js"])
    vm.runInContext(readFileSync(new URL("./" + file, import.meta.url), "utf8"), ctx);
  const section = `{ statuses: [], label: "" }`;
  vm.runInContext(`vault = { owner: "o", repo: "r" }; token = "t"; MODES.home = ${section}`, ctx);
  if (hasCompanies) vm.runInContext(`MODES.biz = ${section}`, ctx);
  await vm.runInContext("loadData()", ctx);
  return asked.sort();
}

test("An app with companies downloads the three files", async () => {
  assert.deepEqual(await downloadedFiles(true), ["opportunities", "properties", "reviews"]);
});

// Why: Dream shows no companies, so downloading them each time only costs time and data
test("An app without companies does not download them", async () => {
  assert.deepEqual(await downloadedFiles(false), ["properties", "reviews"]);
});
