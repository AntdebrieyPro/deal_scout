/*
  APP TESTS: check the app as a whole, starting from index.html.
  Run all the tests of the app with:  node --test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

// Read a file of the project. Example: read("js/main.js")
const read = (path) => readFileSync(new URL("./" + path, import.meta.url), "utf8");

// Every script and stylesheet that index.html loads. Example: "js/homes/pdf.js?v=1"
const html = read("index.html");
const links = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)].map(
  (m) => m[1],
);

// The same links without the version number. Example: "js/homes/pdf.js"
const linkedFiles = links.map((l) => l.split("?")[0]);

// Why: a file that is not in index.html is never loaded, so its code would silently not run
test("Every file in js/ is loaded once by index.html, and main.js is last", () => {
  const files = readdirSync(new URL("./js/", import.meta.url), { recursive: true })
    .map((f) => "js/" + f.replaceAll("\\", "/"))
    .filter((f) => f.endsWith(".js"));
  const scripts = linkedFiles.filter((f) => f.endsWith(".js"));
  assert.deepEqual([...scripts].sort(), files.sort());
  assert.equal(scripts.at(-1), "js/main.js");
});

// Why: with different numbers, an iPhone could mix old and new files
test("All file links in index.html have the same ?v= number", () => {
  const versions = new Set(links.map((l) => l.split("?v=")[1]));
  assert.equal(versions.size, 1);
  assert.match(links[0], /\?v=\d+$/);
});

// Why: we agreed on one name for each return, so the old names must not come back
const allCode = html + linkedFiles.map(read).join("\n");
for (const old of [
  "Return on investment",
  "Return on my cash",
  "Return on total cash",
  "Total return on",
  "Yearly return on invested cash",
  "Our money after",
])
  test(`Old label "${old}" is gone`, () => assert.ok(!allCode.includes(old)));

// Why: inside an <iframe>, an iPhone shows only the first page of a PDF, and at the wrong size
test("No PDF is shown inside an <iframe>", () => assert.ok(!allCode.includes("<iframe")));

// Why: a wrong path gives no error on screen, only a blank icon on the iPhone home screen
test("The manifest and all the icons exist", () => {
  const manifest = JSON.parse(read("manifest.json"));
  const headLinks = [...html.matchAll(/<link rel="(?:apple-touch-icon|manifest)" href="([^"]+)"/g)];
  const paths = [...headLinks.map((m) => m[1]), ...manifest.icons.map((i) => i.src)];
  assert.equal(paths.length, 4);
  for (const path of paths) assert.ok(existsSync(new URL("./" + path, import.meta.url)), path);
});
