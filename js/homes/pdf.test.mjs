/*
  PDF TESTS: check what both reports write on paper, and that it fits on the page.
  Run all the tests of the app with:  node --test

  The reports are drawn on a fake paper, which only remembers each text and its place.
  How it looks must be checked with your own eyes.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Run the app's files in a small separate space, in the same order as index.html
const ctx = vm.createContext({ console });
for (const file of [
  "../core/helpers.js",
  "../core/listings.js",
  "homes.js",
  "../companies/companies.js",
  "simulator-math.js",
  "simulator-inputs.js",
  "finance-parts.js",
  "attention-points.js",
  "pdf.js",
  "brussels-map.js",
  "places.js",
  "gone-math.js",
  "gone-pdf.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);

// The fake paper. A letter is about half as wide as its size, which is close to the real font.
vm.runInContext(
  `globalThis.document = { title: "Dream" };
  function fakePaper() {
    const texts = [];
    let size = 9;
    let page = 1;
    const width = (value) => String(value).length * size * 0.5;
    const known = {
      texts,
      setFontSize: (x) => (size = x),
      getTextWidth: width,
      splitTextToSize: (value, max) => {
        const lines = [""];
        for (const word of value.split(" ")) {
          if (width(lines.at(-1) + word) > max) lines.push("");
          lines[lines.length - 1] += word + " ";
        }
        return lines;
      },
      text: (value, x, y) => texts.push({ value: String(value), x, y, size, page }),
      addPage: () => (page += 1),
    };
    return new Proxy(known, { get: (paper, name) => paper[name] ?? (() => {}) });
  }`,
  ctx,
);
const run = (code) => JSON.parse(vm.runInContext(`JSON.stringify(${code})`, ctx));

/*
  By hand: €300,000 at 0% over 20 years = €1,250 per month for the bank, and no family loan.
  Tax €1,200 + insurance €1,200 a year = €200 per month. Energy during the works: €100.
  Without rent, you pay 1,250 + 200 + 100 = €1,550.
  With €2,000 of rent and no vacancy: 2,000 - 1,250 - 200 = €550 left over.
*/
const figures = `{ ...SIM0, bid: 300000, reg: 0, notary: 0, own: 0, fam: 0, deed: 0, rate: 0,
  years: 20, tax: 1200, ins: 1200, util: 100, coloc: 2000, vac: 0 }`;
const home = `{ id: "h1", title: "Example house", address: "Rue Exemple 12", price: 300000 }`;

// The texts of the report of a simulation
const simTexts = (inputs = figures, more = "{}") =>
  run(`(() => { const paper = fakePaper();
    drawSimulation(pdfTools(paper, 0.2), ${inputs}, ${home}, ${more}); return paper.texts; })()`);
const valuesOf = (texts) => texts.map((t) => t.value);

test("Simulation: the monthly payments, without and with rent", () => {
  const values = valuesOf(simTexts());
  for (const text of ["Monthly payments", "No rent", "-€1,550", "With rent", "+€550"])
    assert.ok(values.includes(text), text);
});

test("Simulation: every part of Finance, with the same names, lines and values as the app", () => {
  const inputs = `{ ...SIM0, bid: 450000, works: 70000, grant: 5000, fam: 40000, coloc: 1900 }`;
  const values = valuesOf(simTexts(inputs));
  const expected =
    run(`(() => { const s = ${inputs}; const find = figureFinder(s, simFull(s, s.bid));
    return FINANCE_PARTS.flatMap(([id, name]) => [name,
      ...[FINANCE_LINES[id].large[0], ...FINANCE_LINES[id].lines.map(([start]) => start)].flatMap((start) => find(start))]); })()`);
  assert.ok(expected.length > 50);
  // The font of a PDF has no long minus and no tick
  for (const text of expected.map((x) => x.replace("−", "-").replace(" ✓", "")))
    assert.ok(values.includes(text), text);
  for (const title of ["Property value", "Net worth", "Your gain", "Yearly ROI on my cash"])
    assert.ok(values.includes(title), title);
});

test("Simulation: what Antoine removed from the app is not in the PDF either", () => {
  const all = valuesOf(simTexts()).join("\n");
  assert.doesNotMatch(
    all,
    /Maximum bid|Price \+ costs|ROI 10 years|once rented|Yearly ROI on cash/,
  );
});

test("Simulation: what is still empty is a dash, not €0", () => {
  const empty = `{ ...Object.fromEntries(Object.keys(SIM0).map((k) => [k, null])), bid: 300000, years: 20, rate: 3 }`;
  const texts = simTexts(empty);
  // The value on the same line as a title: the first text on its right
  const valueOf = (title) => {
    const name = texts.findLast((t) => t.value === title); // the first one can be in the bar
    return texts.filter((t) => t.y === name.y && t.x > name.x).sort((a, b) => a.x - b.x)[0].value;
  };
  for (const title of [
    "Notary & fees",
    "Mortgage deed costs",
    "Works budget",
    "Rent / year",
    "Property tax",
    "Family loan",
    "With rent",
  ])
    assert.equal(valueOf(title), "–", title);
  assert.equal(valueOf("Bid / price"), "€300,000");
  // By hand: 300,000 + 12.5% of duties = 337,500, so the price is 89% of it. No other €0 on paper.
  const values = valuesOf(texts);
  assert.ok(values.includes("€300,000 (89%)"));
  assert.ok(!values.some((v) => v.startsWith("€0 (")));
});

test("Simulation: the prices per m² and the name of the simulation, when the app gives them", () => {
  const more = `{ name: "Second try", perArea: ["€3,738/m² all-in"], areaLines: [["Living area", "107 m²"], ["Listed price per m²", "€3,048"]] }`;
  const all = valuesOf(simTexts(figures, more)).join("\n");
  assert.match(all, /Second try/);
  assert.match(all, /€3,738\/m² all-in/);
  assert.match(all, /Bid \/ price\n[^\n]*\nLiving area\n107 m²\nListed price per m²\n€3,048/);
});

// The worst case: all three warnings, large amounts, a long address
test("Simulation: always one page, inside its margins, with letters the font can print", () => {
  const inputs = `{ ...SIM0, bid: 605000, abat: true, own: 1000, fam: 1000, works: 999000, cont: 0, coloc: 100, tax: null }`;
  const warnings = run(
    `(() => { const s = ${inputs}; return simWarnings(s, simFull(s, s.bid)); })()`,
  );
  assert.equal(warnings.length, 3);
  const more = `{ name: "A very long name for a simulation, to see if it still fits", perArea: ["1"], areaLines: [["Living area", "107 m²"], ["Listed price per m²", "€3,048"]] }`;
  const texts = simTexts(inputs, more);
  const all = valuesOf(texts).join("\n");
  assert.match(all, /you lose the €25k allowance/);
  assert.match(all, /loan is \d+% of price/);
  assert.match(all, /No reserve for surprises/);
  assert.match(all, /Not filled in yet/);
  assert.doesNotMatch(all, /[−✓→]|<b>/);
  const note = texts.find((t) => t.value.startsWith("Estimates only")).y;
  for (const { value, x, y, page } of texts) {
    assert.equal(page, 1, value);
    assert.ok(x >= 36 && x <= 559, `${value}: x ${x}`);
    const isFooter = value.startsWith("Estimates only") || value.includes("page 1");
    if (!isFooter) assert.ok(y <= note - 9, `${value}: y ${y}`);
  }
});

test("Colours: orange for what you pay or what is too high, green for what is good", () => {
  const colorOf = (...words) => {
    const color = run(`figureColor(${words.map((word) => JSON.stringify(word)).join()})`);
    const colors = Object.entries(run("PDF_COLORS"));
    return colors.find(([, value]) => value.join() === color.join())[0];
  };
  assert.equal(colorOf("−€2,400", "Tax & insurance"), "warn");
  assert.equal(colorOf("Over by €200", "Bank vs your limit"), "warn");
  assert.equal(colorOf("+€550"), "good");
  assert.equal(colorOf("Within", "Bank vs your limit"), "good");
  assert.equal(colorOf("€300,000"), "ink");
  assert.equal(colorOf("-€0"), "ink");
  // A minus sign that is not bad news
  assert.equal(colorOf("−€10,000", "Grants"), "ink");
  assert.equal(colorOf("−€285k", "Bank loan left"), "ink");
});

test("Simulation: the attention points come before the details", () => {
  const values = valuesOf(simTexts());
  const at = (text) => values.findIndex((value) => value.startsWith(text));
  assert.ok(at("Main points") > at("Monthly payments"));
  assert.ok(at("The rent covers") > at("Main points"));
  assert.ok(at("The rent covers") < at("Where the money goes"));
});

test("Gone homes: the same names as in the Gone tab", () => {
  const values = valuesOf(
    run(`(() => { props = [
        { id: "a", title: "A", commune: "Ixelles", price: 300000, living_m2: 100 },
        { id: "b", title: "B", commune: "Ixelles", price: 400000, living_m2: 100 }];
      reviews = { a: { status: "Sold / gone", before_gone: "Shortlisted" }, b: { status: "Sold / gone" } };
      const paper = fakePaper(); drawGoneReport(pdfTools(paper, 0.8), goneReport()); return paper.texts; })()`),
  );
  // Once above the table, once in the legend of the map
  for (const name of ["Passed, then gone", "Shortlisted, then gone"])
    assert.equal(values.filter((v) => v === name).length, 2, name);
  assert.ok(!values.some((v) => /(Passed|Shortlisted) \/ gone/.test(v)));
});
