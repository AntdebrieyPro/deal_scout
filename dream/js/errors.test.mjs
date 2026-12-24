/*
  ERRORS TESTS: check the message when something of the app does not work.
  Run all the tests of the app with:  node --test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const page = { addEventListener() {}, location: { origin: "https://app.example" } };
const ctx = vm.createContext({ window: page, location: page.location });
vm.runInContext(readFileSync(new URL("./errors.js", import.meta.url), "utf8"), ctx);
const text = (event) => {
  ctx.event = event;
  return vm.runInContext("problemText(event)", ctx);
};

// Each line: [what happened, the event of the browser, the text on the screen]
const file = (src) => ({ target: { tagName: "SCRIPT", src } });
const cases = [
  [
    "a file of the app is missing",
    file("https://app.example/dream/js/quotes.js?v=1"),
    "quotes.js did not load.",
  ],
  [
    "a mistake in the code",
    {
      message: "x is not defined",
      filename: "https://app.example/dream/js/works.js?v=1",
      lineno: 12,
    },
    "x is not defined (works.js, line 12)",
  ],
  // These are not problems of the app, or already have their own message
  ["a photo is missing", { target: { tagName: "IMG", src: "https://app.example/a.jpg" } }, ""],
  ["the map is offline", file("https://other.example/leaflet.js"), ""],
  ["a mistake outside the app", { message: "Script error.", filename: "", lineno: 0 }, ""],
];
for (const [name, event, expected] of cases)
  test(`Message: ${name}`, () => assert.equal(text(event), expected));
