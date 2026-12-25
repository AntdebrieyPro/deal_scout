/*
  PROFILE TESTS: check your name and photo: what is shown, and when they are saved.
  Run all the tests of the app with:  node --test

  GitHub is simulated: a list of what was asked, and the answers we choose. The names are invented.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const PHOTO = "data:image/jpeg;base64,AAAA";
const letters = (data) => Buffer.from(JSON.stringify(data)).toString("base64");

// A fresh app each time. file = what GitHub holds (null = no file yet).
// answers = the answers to the next saves. Example: [409, 200]
function start({ file = null, answers = [], isOffline = false } = {}) {
  const sent = [];
  const boxes = {};
  const box = () => ({
    classList: { contains: () => false, toggle() {}, add() {}, remove() {} },
    querySelector: () => null,
    querySelectorAll: () => [],
  });
  const ctx = vm.createContext({
    console,
    TextEncoder,
    TextDecoder,
    btoa,
    atob,
    clearTimeout: () => {},
    setTimeout: () => 1, // nothing is saved by itself: the checks call saveProfile
    document: { title: "Dream", getElementById: (id) => (boxes[id] ??= box()) },
    fetch: async (url, settings = {}) => {
      if (isOffline) throw new Error("no connection");
      if (settings.method === "PUT") {
        const body = JSON.parse(settings.body);
        const data = JSON.parse(Buffer.from(body.content, "base64").toString());
        sent.push({ url, sha: body.sha, data });
        const status = answers.shift() ?? 200;
        return { ok: status === 200, status, json: async () => ({ content: { sha: "new" } }) };
      }
      if (!file) return { ok: false, status: 404 };
      return { ok: true, status: 200, json: async () => ({ sha: "old", content: letters(file) }) };
    },
  });
  for (const name of [
    "../../js/core/helpers.js",
    "../../js/core/storage.js",
    "../../js/core/lock.js",
    "./tools.js",
    "./profile.js",
  ])
    vm.runInContext(readFileSync(new URL(name, import.meta.url), "utf8"), ctx);
  vm.runInContext(`vault = { owner: "me", repo: "private" }; token = "t"; toast = () => {};`, ctx);
  return { sent, run: (code) => vm.runInContext(code, ctx) };
}

test("The picture: your photo, otherwise your initial, otherwise a drawing", () => {
  const { run } = start();
  assert.match(run(`avatar({ name: "zoé", photo: "${PHOTO}" })`), /<img [^>]*src="data:image/);
  assert.match(run(`avatar({ name: " zoé ", photo: null })`), />Z</);
  assert.match(run(`avatar({ name: "", photo: null })`), /<svg/);
});

test("Only a picture made by the app is shown, and a name is never read as HTML", () => {
  const { run } = start();
  assert.doesNotMatch(run(`avatar({ name: "A", photo: "https://site.example/x.jpg" })`), /<img/);
  assert.match(run(`avatar({ name: "<i>", photo: null })`), />&lt;</);
});

test("A photo is cut to a square from its middle", () => {
  const { run } = start();
  const cut = (w, h) => JSON.parse(run(`JSON.stringify(middleSquare(${w}, ${h}))`));
  assert.deepEqual(cut(400, 300), { x: 50, y: 0, side: 300 });
  assert.deepEqual(cut(300, 500), { x: 0, y: 100, side: 300 });
});

test("Name and photo have their own file. The reviews are not touched.", async () => {
  const { run, sent } = start({ file: { name: "Zoé", photo: PHOTO } });
  await run("loadProfile()");
  run(`changeProfile({ name: "Zoé B" })`);
  await run("saveProfile()");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, "https://api.github.com/repos/me/private/contents/data/profile.json");
  assert.equal(sent[0].sha, "old");
  assert.deepEqual(sent[0].data, { name: "Zoé B", photo: PHOTO });
});

test("The first time there is no file yet: it is made", async () => {
  const { run, sent } = start();
  await run("loadProfile()");
  run(`changeProfile({ name: "Zoé" })`);
  await run("saveProfile()");
  assert.deepEqual([sent[0].sha, sent[0].data.name], [undefined, "Zoé"]);
});

// Why: an empty profile saved at that moment would erase the real one
test("Nothing is saved before the profile is loaded, or when loading failed", async () => {
  const { run, sent } = start();
  run(`changeProfile({ name: "Too early" })`);
  await run("saveProfile()");
  assert.equal(sent.length, 0);

  const offline = start({ isOffline: true });
  await offline.run("loadProfile()");
  assert.equal(offline.run("isProfileLoaded"), false);
});

test("Changed on another phone in the meantime: it tries once more, with the new version code", async () => {
  const { run, sent } = start({ file: { name: "Zoé", photo: null }, answers: [409, 200] });
  await run("loadProfile()");
  run(`changeProfile({ name: "Zoé B" }); profileSha = "too old"`);
  await run("saveProfile()");
  assert.deepEqual(
    sent.map(({ sha, data }) => [sha, data.name]),
    [
      ["too old", "Zoé B"],
      ["old", "Zoé B"],
    ],
  );
});

// Why: the data loads again each time you come back to the app
test("Loading again never replaces a change that is not saved yet", async () => {
  const { run } = start({ file: { name: "Zoé", photo: null }, answers: [500] });
  await run("loadProfile()");
  run(`changeProfile({ name: "New" })`);
  await run("loadProfile()");
  assert.equal(run("profile.name"), "New");
  await run("saveProfile()"); // fails: still not saved
  await run("loadProfile()");
  assert.equal(run("profile.name"), "New");
});

test("Language and bank limit say that they come later, and are not buttons", () => {
  const html = start().run("profileHtml()");
  for (const name of ["Language", "Bank limit calculator"]) {
    const line = html.split('<div class="setting').find((part) => part.includes(name));
    assert.match(line, /Coming later/, name);
    assert.doesNotMatch(line.split("</div>")[0], /<button/, name);
  }
  for (const name of ["Reload my data", "Change token or PIN", "Lock now"])
    assert.match(html, new RegExp(`<button[^>]*>(?:(?!</button>)[\\s\\S])*${name}`), name);
});
