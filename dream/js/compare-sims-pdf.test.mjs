/*
  COMPARE SIMS PDF TESTS: check what the PDF of the comparison says, and that it fits on its pages.
  Run all the tests of the app with:  node --test

  They load the real files of the app, with invented homes and amounts.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({ console, TextEncoder, TextDecoder });
for (const file of [
  "../../js/core/helpers.js",
  "../../js/core/storage.js",
  "../../js/core/panel.js",
  "../../js/core/listings.js",
  "../../js/homes/homes.js",
  "../../js/homes/simulator-math.js",
  "../../js/homes/simulator-inputs.js",
  "../../js/homes/finance-parts.js",
  "../../js/homes/attention-points.js",
  "../../js/homes/pdf.js",
  "../../js/homes/brussels-map.js",
  "../../js/homes/places.js",
  "./find.js",
  "./needs.js",
  "./home-page.js",
  "./overview.js",
  "./tools.js",
  "./rates.js",
  "./simulations.js",
  "./sim-panels.js",
  "./suggestions.js",
  "./finance.js",
  "./quotes.js",
  "./sub-works.js",
  "./works.js",
  "./visits.js",
  "./compare.js",
  "./compare-sims.js",
  "./compare-sims-pdf.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// Saving is simulated: change only the app's memory
vm.runInContext(`function setReview(id, patch) { reviews[id] = { ...rv(id), ...patch }; }`, ctx);

const homes = [
  { id: "h1", title: "House <b>one</b>", price: 300000 },
  { id: "h2", title: "House two", price: 320000 },
];
function run(code, reviews = {}) {
  ctx.example = structuredClone({ homes, reviews }); // a fresh copy: the code changes it
  vm.runInContext(
    `mode = "home"; props = example.homes; reviews = example.reviews; averageRate = { month: "2026-10", rate: 4 };
     startNew("finance"); startNew("works"); chosenSims = [];`,
    ctx,
  );
  return JSON.parse(vm.runInContext(`JSON.stringify(${code} ?? null)`, ctx));
}

// Two ways to buy the same house, and others. Private sales, with all that is needed for the loan.
const inputs = { sale: "private", bid: 300000, reg: 12.5, notary: 0, deed: 0, works: 0, cont: 0 };
const loan = { own: 100000, fam: 0, rate: 3.4, years: 25 };
const sim = (name, home, more = {}, created = "1") => ({
  name,
  home,
  created,
  sim: { ...inputs, ...loan, ...more },
});
const reviews = {
  "dream:sim-a": sim("Less cash", "h1", { own: 80000 }, "1"),
  "dream:sim-b": sim("More cash", "h1", {}, "2"),
  "dream:sim-c": sim("Other house", "h2", {}, "3"),
  "dream:sim-d": sim("No house", null, {}, "4"),
};
const all = `allSims("finance")`;
const ids = (code) => `${code}.map((one) => one.id)`;

const both = `${all}.slice(0, 2)`; // Less cash, then More cash
const rowOf = (block, title, sims = both, more = reviews) =>
  run(
    `comparePdfBlocks(${sims}).find((x) => x.title === "${block}").rows.find((x) => x.title === "${title}")`,
    more,
  );

test("The difference with the first column, with its sign", () => {
  const note = (text, first) => run(`signedDifference("${text}", "${first}")`);
  assert.equal(note("€100,000", "€80,000"), "+€20,000");
  assert.equal(note("−€2,500", "−€2,000"), "-€500");
  assert.equal(note("€705k", "€1,005k"), "-€300k");
  assert.equal(note("€0", "−€18k"), "+€18k"); // 0 has no "k"
  assert.equal(note("€5k", "€0"), "+€5k");
  assert.equal(note("3.65% /y", "3.40% /y"), "+0.25 points");
  assert.equal(note("6 months", "12 months"), "-6 months");
  // The same, unknown, or not a figure: nothing to say
  for (const [a, b] of [
    ["€5", "€5"],
    ["–", "€5"],
    ["€5", "–"],
    ["Within ✓", "Over €100"],
    ["Yes", "No"],
  ])
    assert.equal(note(a, b), "", `${a} and ${b}`);
});

test("Every line of every part of Finance is in it", () => {
  const blocks = run(`comparePdfBlocks(${both})`, reviews);
  assert.deepEqual(
    blocks.map((x) => x.title),
    [
      "Monthly payments",
      "Costs",
      "Cash",
      "Bank",
      "Rent",
      "Index",
      "Also used",
      "After 10 years",
      "After 20 years",
    ],
  );
  const parts = run(
    "FINANCE_PARTS.filter(([id]) => id !== 'return').map(([id, name]) => [name, FINANCE_LINES[id].lines.length + 1])",
  );
  for (const [name, count] of parts) {
    const { rows } = blocks.find((x) => x.title === name);
    // Costs has three more: the living area and two prices per m²
    assert.equal(rows.length, count + (name === "Costs" ? 3 : 0), name);
  }
});

// By hand: 300,000 + 12.5% = 337,500. Minus the cash: 257,500 and 237,500 to borrow.
test("A line: the figures of each simulation, and the difference", () => {
  const borrowed = rowOf("Bank", "Amount borrowed");
  assert.deepEqual(
    borrowed.cells.map((x) => [x.text, x.note]),
    [
      ["€257,500", ""],
      ["€237,500", "-€20,000"],
    ],
  );
  assert.equal(borrowed.isSame, false);
  assert.equal(rowOf("Costs", "Bid / price").isSame, true);
});

test("A % that differs goes to its column, and is in the title when it is the same", () => {
  assert.ok(rowOf("Costs", "Registration duties 12.5%"));
  const more = { ...reviews, "dream:sim-b": sim("B", "h1", { reg: 6 }, "2") };
  // By hand: 12.5% and 6% of 300,000 = 37,500 and 18,000
  const duties = rowOf("Costs", "Registration duties", both, more);
  assert.deepEqual(
    duties.cells.map((x) => [x.text, x.note]),
    [
      ["€37,500", "12.5%"],
      ["€18,000", "6%, -€19,500"],
    ],
  );
});

test("What is not filled in is a dash", () => {
  const more = { ...reviews, "dream:sim-b": sim("B", "h1", { rate: null, coloc: null }, "2") };
  for (const [block, title] of [
    ["Monthly payments", "No rent, total"],
    ["Bank", "Bank / month"],
    ["After 10 years", "Net worth"],
  ])
    assert.equal(rowOf(block, title, both, more).cells[1].text, "–", title);
});

// The fake paper of js/homes/pdf.test.mjs, with the pictures that are placed on it
vm.runInContext(
  `globalThis.document = { title: "Dream" };
  function fakePaper() {
    const texts = [];
    const pictures = [];
    let size = 9;
    let page = 1;
    const width = (value) => String(value).length * size * 0.5;
    const known = {
      texts,
      pictures,
      setFontSize: (x) => (size = x),
      getTextWidth: width,
      splitTextToSize: (value, max) => value.match(new RegExp(".{1," + Math.floor(max / size / 0.5) + "}", "g")),
      text: (value, x, y) => texts.push({ value: String(value), x, y, page }),
      addImage: (data, kind, x, y, w, h) => pictures.push({ x, y, w, h, page }),
      addPage: () => (page += 1),
    };
    return new Proxy(known, { get: (paper, name) => paper[name] ?? (() => {}) });
  }`,
  ctx,
);
const draw = (sims, photos = "{}", more = reviews) =>
  run(
    `(() => { const paper = fakePaper(); drawComparison(pdfTools(paper, 0.4), ${sims}, ${photos});
    return { texts: paper.texts, pictures: paper.pictures }; })()`,
    more,
  );

test("Three simulations, all warnings: two or three pages, everything inside the margins", () => {
  const long = "A very long name for a simulation, to see if it still fits";
  const risky = { bid: 605000, abat: true, own: 1000, works: 999000, cont: 10, coloc: 900 };
  const more = { ...reviews, "dream:sim-a": sim(long, "h1", risky, "1") };
  const { texts } = draw(`${all}.slice(0, 3)`, "{}", more);
  const pages = Math.max(...texts.map((t) => t.page));
  assert.ok(pages >= 2 && pages <= 3, `${pages} pages`);
  for (const { value, x, y } of texts) {
    assert.ok(x >= 36 && x <= 559 && y >= 30 && y <= 830, `${value}: ${x}, ${y}`);
    assert.doesNotMatch(value, /[−✓→]|undefined|NaN/);
  }
  // The names are on every page
  for (let page = 1; page <= pages; page++)
    assert.ok(
      texts.some((t) => t.page === page && t.value === "More cash"),
      `page ${page}`,
    );
});

test("The photos: one per home, at the top of the first page. None could be copied: no empty place.", () => {
  const photos = `{ h1: "data:image/jpeg;base64,x" }`;
  assert.equal(draw(both, photos).pictures.length, 1); // two simulations of the same home
  assert.deepEqual(
    draw(`${all}.slice(0, 3)`, photos).pictures.map((x) => x.page),
    [1],
  );
  const firstLine = (photo) =>
    draw(both, photo).texts.find((t) => t.value === "Monthly payments").y;
  assert.ok(firstLine("{}") < firstLine(photos) - 80);
});

test("Two simulations of one home, with a photo and without warnings: two pages", () => {
  const { texts } = draw(both, `{ h1: "data:image/jpeg;base64,x" }`);
  assert.equal(Math.max(...texts.map((t) => t.page)), 2);
});

test("A long figure never covers its difference", () => {
  const more = {
    ...reviews,
    "dream:sim-a": sim("A", "h1", { coloc: 1100 }, "1"),
    "dream:sim-b": sim("B", "h1", { coloc: 2600 }, "2"),
  };
  const { texts } = draw(both, "{}", more);
  const y = texts.find((t) => t.value === "Rent covers").y;
  const [, , note, value] = texts.filter((t) => t.y === y && t.value).sort((a, b) => a.x - b.x);
  assert.match(note.value, /points/);
  // Both are written towards the left. A letter of the fake paper is half as wide as its size.
  assert.ok(note.x <= value.x - value.value.length * 8.5 * 0.5);
});

test("The main points of each simulation are on the first page, before the figures", () => {
  const { texts } = draw(both);
  const first = texts.filter((t) => t.page === 1);
  const y = (value) => first.find((t) => t.value.startsWith(value)).y;
  assert.ok(y("Main points") < y("Monthly payments"));
  const count = first.filter((t) => t.y > y("Main points") && t.y < y("Monthly payments"));
  assert.ok(
    count.some((t) => t.value === "Less cash") && count.some((t) => t.value === "More cash"),
  );
  assert.ok(count.some((t) => t.value.startsWith("Not filled in yet")));
});

// ---------- The copies of the photos ----------
//
// The sites do not allow copying, so the copies are in the private repo, on the branch "photos".
// The internet and the canvas are simulated. Out: what was asked, and the photos that came back.
async function askPhotos(status) {
  const asked = [];
  ctx.fetch = async (url, settings) => {
    asked.push({ url, headers: settings.headers });
    return { ok: status === 200, status, blob: async () => "bytes" };
  };
  ctx.AbortSignal = AbortSignal;
  ctx.createImageBitmap = async () => ({ width: 900, height: 600 });
  ctx.document.createElement = () => ({
    getContext: () => ({ drawImage: () => {} }),
    toDataURL: () => "data:image/jpeg;base64,copy",
  });
  vm.runInContext(`vault = { owner: "me", repo: "private" }; token = "secret";`, ctx);
  const homes = `[{ id: "h1", photo: "https://site.example/1.jpg" }, { id: "h2" }]`;
  const photos = await vm.runInContext(`loadPhotos(${homes})`, ctx);
  return { asked, photos: { ...photos } };
}

test("A photo comes from the private repo, never from the site or anywhere else", async () => {
  const { asked, photos } = await askPhotos(200);
  assert.deepEqual(photos, { h1: "data:image/jpeg;base64,copy" });
  assert.equal(asked.length, 1); // h2 has no photo
  assert.equal(asked[0].url, "https://api.github.com/repos/me/private/contents/h1.jpg?ref=photos");
  assert.equal(asked[0].headers.Authorization, "Bearer secret");
  assert.match(asked[0].headers.Accept, /raw/); // the picture itself, not text about it
});

test("No copy yet: the PDF is made without that photo", async () =>
  assert.deepEqual((await askPhotos(404)).photos, {}));
