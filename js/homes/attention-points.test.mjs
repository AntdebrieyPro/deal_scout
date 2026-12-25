/*
  ATTENTION POINTS TESTS: check what the PDFs say first to someone who reads a simulation.
  Run all the tests of the app with:  node --test

  By hand: €300,000 at 0% over 20 years = €1,250 per month for the bank, and no family loan.
  Tax €1,200 + insurance €1,200 a year = €200 per month. No works.
  With €2,000 of rent: 2,000 - 1,250 - 200 = €550 left over. With €1,000: €450 to add.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({ console });
for (const file of [
  "../core/helpers.js",
  "simulator-math.js",
  "simulator-inputs.js",
  "finance-parts.js",
  "attention-points.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

const base = `...SIM0, bid: 300000, reg: 0, notary: 0, own: 0, fam: 0, deed: 0, rate: 0, years: 20,
  tax: 1200, ins: 1200, works: 0, coloc: 2000, vac: 0, cap: 1500, grow: 2, stock: 1`;
const points = (more = "") =>
  JSON.parse(
    vm.runInContext(
      `JSON.stringify((() => { const s = { ${base}, ${more} };
        return attentionPoints(s, simFull(forMath(s), s.bid || 0)); })())`,
      ctx,
    ),
  );
const find = (list, words) => list.find((point) => point.text.includes(words));

test("The limit: how far above it, or that it is respected", () => {
  assert.deepEqual(find(points(), "limit"), {
    look: "good",
    text: "The bank payment of €1,250 a month is within the limit of €1,500.",
  });
  assert.deepEqual(find(points("cap: 1000"), "limit"), {
    look: "warn",
    text: "The bank payment of €1,250 a month is €250 above the limit of €1,000.",
  });
  assert.equal(find(points("cap: null"), "limit"), undefined);
});

test("The rent: what is left over, or what still has to be added", () => {
  assert.deepEqual(find(points(), "The rent"), {
    look: "good",
    text: "The rent covers the loans and the costs: €550 a month left over.",
  });
  assert.deepEqual(find(points("coloc: 1000"), "The rent"), {
    look: "warn",
    text: "The rent does not cover everything: €450 a month to add.",
  });
  assert.equal(find(points("coloc: 0"), "The rent"), undefined);
});

test("The return is compared with the stock market, on both sides", () => {
  assert.equal(find(points("stock: 1"), "stock market").look, "good");
  assert.equal(find(points("stock: 90"), "stock market").look, "warn");
  assert.equal(find(points("stock: null"), "stock market"), undefined);
});

test("The warnings of the app are all in it, in one short sentence", () => {
  // The loan is 100% of the price, and there is no cash for the duties
  const list = points("reg: 12.5, abat: true, bid: 605000");
  for (const words of ["price + works", "Own cash", "allowance"])
    assert.equal(find(list, words)?.look, "warn", words);
});

test("What is still empty is named, because it counts as 0", () => {
  const { look, text } = find(points("works: null, coloc: null"), "Not filled in yet");
  assert.equal(look, "warn");
  assert.match(text, /works, rent/);
  assert.equal(find(points(), "Not filled in yet"), undefined);
});

test("Works without a contingency", () => {
  assert.equal(find(points("works: 50000, cont: 0"), "surprises").look, "warn");
  assert.equal(find(points("works: 50000, cont: 10"), "surprises"), undefined);
  assert.equal(find(points("works: 0, cont: 0"), "surprises"), undefined);
});

test("First what needs attention, then what is good, then what it is based on", () => {
  const looks = points("cap: 1000").map((point) => point.look);
  assert.deepEqual(
    looks,
    [...looks].sort((a, b) => "warn good note".indexOf(a) - "warn good note".indexOf(b)),
  );
  assert.equal(looks.at(-1), "note");
});

test("Each point is one line on paper, and says no more than it knows", () => {
  for (const more of [
    "",
    "bid: 605000, abat: true, reg: 12.5, own: 1000000, cap: 100",
    "bid: 9999999, own: 1000, reg: 12.5, works: 900000, cont: 0, coloc: 100, tax: null, stock: 50",
  ])
    for (const { text } of points(more)) {
      assert.ok(text.length <= 125, `${text.length}: ${text}`);
      assert.doesNotMatch(text, /<|undefined|NaN|null|[−→✓]/);
    }
  assert.deepEqual(points("bid: null"), []); // nothing to say without a price
});
