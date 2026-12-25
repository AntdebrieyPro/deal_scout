/*
  TESTS OF DREAM: check dream/index.html and the files it loads.
  Run all the tests of the app with:  node --test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

// Read a file, with its place counted from the dream/ folder
const read = (path) => readFileSync(new URL("./" + path, import.meta.url), "utf8");
const exists = (path) => existsSync(new URL("./" + path, import.meta.url));

// Every script and stylesheet that dream/index.html loads, with and without the version number
const html = read("index.html");
const links = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)].map(
  (m) => m[1],
);
const files = links.map((l) => l.split("?")[0]);

test("Every file that dream/index.html loads exists", () => {
  for (const file of files) assert.ok(exists(file), file);
});

test("Every file in dream/js/ is loaded once, and main.js is last", () => {
  const own = readdirSync(new URL("./js/", import.meta.url))
    .filter((f) => f.endsWith(".js"))
    .map((f) => "js/" + f);
  assert.deepEqual(files.filter((f) => f.startsWith("js/")).sort(), own.sort());
  assert.equal(files.at(-1), "js/main.js");
});

// Why: pages.js replaces the render() of listings.js, which only works if it loads later
test("pages.js loads after the old listings.js", () =>
  assert.ok(files.indexOf("js/pages.js") > files.indexOf("../js/core/listings.js")));

// Why: with different numbers, an iPhone could mix old and new files
test("All file links have the same ?v= number", () => {
  assert.equal(new Set(links.map((l) => l.split("?v=")[1])).size, 1);
  assert.match(links[0], /\?v=\d+$/);
});

// Why: ds_mode is the section last used in the current app. It can be Companies.
test("Dream never uses the section saved by the current app", () => {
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

// Why: Dream has its own logo. The icons in ../icons/ are the ones of Deal Scout.
// A PNG file says its width, height and kind of colours in bytes 16 to 25.
// Kind 2 = no transparency: an iPhone fills transparent parts with black.
test("Dream has its own icons, with the right size and no transparency", () => {
  const icons = JSON.parse(read("manifest.json")).icons;
  const headIcon = html.match(/<link rel="apple-touch-icon" href="([^"]+)"/)[1];
  assert.equal(headIcon, "icons/icon-180.png");
  assert.deepEqual(
    icons.map((i) => i.src),
    ["icons/icon-180.png", "icons/icon-512.png"],
  );
  for (const icon of icons) {
    const png = readFileSync(new URL("./" + icon.src, import.meta.url));
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    const colours = png[25];
    assert.equal(`${width}x${height}`, icon.sizes);
    assert.equal(colours, 2, icon.src);
  }
});

test("The app is called Dream: page title, home screen and manifest", () => {
  assert.match(html, /<title>Dream<\/title>/);
  assert.match(html, /name="apple-mobile-web-app-title" content="Dream"/);
  const manifest = JSON.parse(read("manifest.json"));
  assert.deepEqual([manifest.name, manifest.short_name], ["Dream", "Dream"]);
});

// Why: the PIN screen is shared by both apps, so the name must not be written in the shared files.
// Only helpers.js may hold it, as the name to use when a page has no title.
test("The name Deal Scout appears nowhere in Dream", () => {
  for (const file of files.filter((f) => !f.endsWith("helpers.js")))
    assert.ok(!/deal scout/i.test(read(file)), file);
  assert.ok(!/deal scout/i.test(html));
});

// Why: the first address of the app was /next/, and someone may have saved it
test("The old address sends you to Dream", () =>
  assert.match(read("../next/index.html"), /http-equiv="refresh" content="0; url=\.\.\/dream\/"/));

// Why: before your data is loaded, the app thinks everything is empty. A change saved at that
// moment would be the newest one, and would erase your real figures.
test("Finance, Works and My search wait until your data is loaded", () => {
  assert.match(read("js/finance.js"), /function drawFinance\(\) \{[^}]*isLoaded\(\)/);
  assert.match(read("js/works.js"), /function drawWorks\(\) \{[^}]*isLoaded\(\)/);
  assert.match(read("js/my-search.js"), /function openMySearch\(\) \{[^}]*isLoaded\(\)/);
});

// Why: all the files share their names. With twice the same name, the last file wins without a
// word, and the other one calculates with the wrong function. render() is replaced on purpose.
test("No two files of Dream use the same name, except render", () => {
  const names = files
    .filter((f) => f.endsWith(".js"))
    .flatMap((f) => [
      ...new Set(
        [...read(f).matchAll(/^(?:async function|function|const|let) (\w+)/gm)].map((m) => m[1]),
      ),
    ]);
  const twice = names.filter((name, i) => names.indexOf(name) !== i);
  assert.deepEqual(twice, ["render"]);
});

test("Dream loads the gone homes report, the same as the current app", () => {
  for (const file of ["../js/homes/gone-math.js", "../js/homes/gone-pdf.js"])
    assert.ok(files.includes(file), file);
});

// The buttons of the Shortlist and of Gone share one line with Photos, Listings and Map. Sorting is lower.
test("Find: buttons next to Photos and Map, sorting next to the number of homes", () => {
  const order = ["view", "compareButton", "goneReport", "count", "sort", "list"];
  const places = order.map((id) => html.indexOf(`id="${id}"`));
  assert.ok(!places.includes(-1));
  assert.deepEqual(
    places,
    [...places].sort((a, b) => a - b),
  );
  assert.match(html, /id="goneReport"[^>]*>\s*Sold report PDF\s*</);
});

// Why: a file that is missing must be announced, also when it is one of the first
test("errors.js loads before all the other scripts", () =>
  assert.equal(
    files.find((f) => f.endsWith(".js")),
    "js/errors.js",
  ));

// Antoine's choice: Listings is the second one
test("Find: the three views are Photos, Listings and Map, in this order", () => {
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  const views = [...html.matchAll(/data-v="(\w+)"/g)].map((found) => found[1]);
  assert.deepEqual(views, ["photos", "listings", "map"]);
});
