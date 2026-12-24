/*
  TESTS OF THE NEW VERSION: check next/index.html and the files it loads.
  Run all the tests of the app with:  node --test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

// Read a file, with its place counted from the next/ folder
const read = (path) => readFileSync(new URL("./" + path, import.meta.url), "utf8");
const exists = (path) => existsSync(new URL("./" + path, import.meta.url));

// Every script and stylesheet that next/index.html loads, with and without the version number
const html = read("index.html");
const links = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)].map(
  (m) => m[1],
);
const files = links.map((l) => l.split("?")[0]);

test("Every file that next/index.html loads exists", () => {
  for (const file of files) assert.ok(exists(file), file);
});

test("Every file in next/js/ is loaded once, and main.js is last", () => {
  const own = readdirSync(new URL("./js/", import.meta.url))
    .filter((f) => f.endsWith(".js"))
    .map((f) => "js/" + f);
  assert.deepEqual(files.filter((f) => f.startsWith("js/")).sort(), own.sort());
  assert.equal(files.at(-1), "js/main.js");
});

// Why: find.js replaces the render() of listings.js, which only works if it loads later
test("find.js loads after the old listings.js", () =>
  assert.ok(files.indexOf("js/find.js") > files.indexOf("../js/core/listings.js")));

// Why: with different numbers, an iPhone could mix old and new files
test("All file links have the same ?v= number", () => {
  assert.equal(new Set(links.map((l) => l.split("?v=")[1])).size, 1);
  assert.match(links[0], /\?v=\d+$/);
});

// Why: ds_mode is the section last used in the current app. It can be Companies.
test("The new version never uses the section saved by the current app", () => {
  for (const file of files.filter((f) => f.startsWith("js/")))
    assert.ok(!/store\.\w+\("ds_mode"/.test(read(file)), file);
  assert.match(read("js/main.js"), /^mode = "home";$/m);
});

test("The icons and the manifest exist", () => {
  const icons = JSON.parse(read("manifest.json")).icons.map((i) => i.src);
  const head = [...html.matchAll(/<link rel="(?:apple-touch-icon|manifest)" href="([^"]+)"/g)];
  assert.equal(head.length, 2);
  for (const path of [...icons, ...head.map((m) => m[1])]) assert.ok(exists(path), path);
});
