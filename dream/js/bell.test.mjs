/*
  BELL TESTS: check what the bell tells you, and when its number goes away.
  Run all the tests of the app with:  node --test

  They load the real files of the app, with invented homes. "Today" is 5 March 2099: far away,
  because an auction whose real date has passed moves to Gone.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({ console });
for (const file of [
  "../../js/core/helpers.js",
  "../../js/core/panel.js",
  "../../js/core/listings.js",
  "../../js/homes/homes.js",
  "../../js/homes/simulator-math.js",
  "../../js/homes/simulator-inputs.js",
  "../../js/homes/finance-parts.js",
  "./tools.js",
  "./find.js",
  "./home-page.js",
  "./agenda.js",
  "./overview.js",
  "./simulations.js",
  "./sim-panels.js",
  "./finance.js",
  "./quotes.js",
  "./sub-works.js",
  "./works.js",
  "./bell.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);
vm.runInContext(
  `var saves = 0;
   function setReview(id, patch) { saves += 1; reviews[id] = { ...rv(id), ...patch }; }`,
  ctx,
);

const TODAY = "2099-03-05";
const home = (id, more = {}) => ({ id, title: "Home " + id, added_on: "2099-01-01", ...more });
const auction = (id, end) => home(id, { sale_type: "Online auction", auction_end: end });

// Put homes and reviews in the app, then run the code
function run(homes, reviews, code) {
  vm.runInContext(
    `props = ${JSON.stringify(homes)}; reviews = ${JSON.stringify(reviews)}; saves = 0;`,
    ctx,
  );
  return JSON.parse(vm.runInContext(`JSON.stringify((() => { ${code} })())`, ctx));
}
const news = (homes, reviews = {}) => run(homes, reviews, `return bellItems("${TODAY}")`);
const texts = (items) => items.map((item) => item.title + " | " + item.text);
const short = { status: "Shortlisted", seen: true };

test("Auctions of your shortlist that end within 7 days, and nothing about the others", () => {
  const homes = [
    auction("a", "2099-03-08"),
    auction("b", "2099-03-20"),
    auction("c", "2099-03-06"),
  ];
  const items = news(homes, { a: short, b: short, c: { seen: true } });
  assert.deepEqual(texts(items), ["Home a | Ends in 3 days, 8 Mar"]);
  assert.equal(items[0].isUrgent, true);
});

// Why: you may have seen it six days ago, and forgotten it
test("The day before the end, the same auction is news again", () => {
  const result = run(
    [auction("a", "2099-03-06")],
    { a: short },
    `markBellRead("2099-03-01");
     return [unreadItems("2099-03-03").length, unreadItems("2099-03-05").length];`,
  );
  assert.deepEqual(result, [0, 1]);
});

test("Your actions of today and the late ones, not the later or finished ones", () => {
  const todo = (title, date, doneOn = null) => ({ title, date, time: "", home: null, doneOn });
  const items = news([], {
    "dream:todo-1": todo("Late one", "2099-03-03"),
    "dream:todo-2": todo("Today one", TODAY),
    "dream:todo-3": todo("Later one", "2099-03-06"),
    "dream:todo-4": todo("Finished one", TODAY, TODAY),
    "dream:todo-5": todo("Without a date", ""),
  });
  assert.deepEqual(texts(items), ["Late one | Late, 3 Mar", "Today one | Today"]);
});

test("A shortlisted home that left the market. Not a passed one, not one you marked yourself.", () => {
  const gone = { gone: true, gone_on: "2099-03-02" };
  const items = news(
    [home("a", gone), home("b", gone), home("c"), home("d", { gone: true, gone_on: "2099-01-02" })],
    {
      a: short,
      b: { status: "Passed" },
      c: { status: "Sold / gone", before_gone: "Shortlisted" },
      d: short, // too long ago to be news
    },
  );
  assert.deepEqual(texts(items), ["Home a | No longer for sale, 2 Mar"]);
});

test("New homes you have not opened yet, of the last 7 days", () => {
  const isNew = { added_on: "2099-03-04", price: 400000 };
  const homes = [home("a", isNew), home("b", isNew), home("c", { added_on: "2099-02-01" })];
  const items = news(homes, { b: { seen: true } });
  assert.deepEqual(texts(items), ["Home a | New: €400k"]);
  assert.equal(items[0].isUrgent, false);
});

test("Many new homes are one line, so that the rest stays visible", () => {
  const homes = [1, 2, 3, 4].map((n) => home("n" + n, { added_on: TODAY }));
  const items = news(homes);
  assert.deepEqual([items.length, items[0].title, items[0].keys.length], [1, "4 new homes", 4]);
});

test("What cannot wait comes first", () => {
  const homes = [home("n", { added_on: TODAY }), auction("a", TODAY)];
  assert.deepEqual(
    news(homes, { a: short }).map((item) => item.isUrgent),
    [true, false],
  );
});

test("The number counts what you have not seen in the bell. Opening it clears the number.", () => {
  const homes = [home("n", { added_on: TODAY }), auction("a", TODAY)];
  const count = `unreadItems("${TODAY}").length`;
  const result = run(
    homes,
    { a: short },
    `const before = ${count}; markBellRead("${TODAY}"); const after = ${count};
     props.push(${JSON.stringify(home("m", { added_on: TODAY }))});
     return [before, after, ${count}];`,
  );
  assert.deepEqual(result, [2, 0, 1]);
});

test("Opening the bell twice saves only once, and forgets what is no longer news", () => {
  const result = run(
    [auction("a", TODAY)],
    { a: short, "dream:bell": { read: ["old"] } },
    `markBellRead("${TODAY}"); markBellRead("${TODAY}"); return [saves, reviews["dream:bell"].read.length];`,
  );
  assert.deepEqual(result, [1, 1]);
});
