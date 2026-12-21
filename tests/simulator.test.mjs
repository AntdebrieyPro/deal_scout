// Automatic checks for the loan simulator in js/simulator-math.js.
// Run with:  node tests/simulator.test.mjs
// They load the simulator code straight from js/simulator-math.js, so they always test what the app runs.
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const html = read("index.html");
// every script and stylesheet that index.html loads, e.g. "js/pdf.js?v=1"
const links = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)].map(
  (m) => m[1],
);
const allCode = html + links.map((l) => read(l.split("?")[0])).join("\n");
const ctx = vm.createContext({
  Math,
  Number,
  Object,
  Array,
  isFinite,
  console,
  esc: (x) => x,
  $: () => null,
});
vm.runInContext(
  read("js/simulator-math.js") +
    "\n;globalThis.api={SIM0,simCalc,simFull,simProject,pmt,maxBid,bidditNotary};",
  ctx,
);
const { SIM0, simCalc, simFull, simProject, pmt, maxBid, bidditNotary } = ctx.api;

let failed = 0,
  passed = 0;
const near = (name, got, want, tol = 1) => {
  const ok = Number.isFinite(got) && Math.abs(got - want) <= tol;
  ok ? passed++ : failed++;
  console.log(
    `${ok ? "ok  " : "FAIL"}  ${name}: got ${Number.isFinite(got) ? got.toFixed(2) : got}, want ${want} (±${tol})`,
  );
};
const yes = (name, cond) => {
  cond ? passed++ : failed++;
  console.log(`${cond ? "ok  " : "FAIL"}  ${name}`);
};

// test scenario used throughout our checks: Place Loix, €600k on Biddit, €300k works, parents €300k at 0%, rent €1,400
const base = {
  ...SIM0,
  sale: "auction",
  bid: 600000,
  works: 300000,
  own: 100000,
  fam: 300000,
  coloc: 1400,
};

// --- purchase costs (notary's scale, art. 25 + allowance)
near("Biddit fees at €600k with allowance", simCalc(base, 600000).fees, 56000);
near("Biddit fees at €601k, allowance lost", simCalc(base, 601000).fees, 601000 * 0.1345);
near("Biddit notary part at €600k (%)", bidditNotary(600000), 1.0, 0.001);
near(
  "Private sale fees at €480k",
  simCalc({ ...base, sale: "private" }, 480000).fees,
  35000 + 480000 * 0.016,
);

// --- loan maths
near("Monthly payment €586,224 at 4% over 40 years", pmt(586224, 4, 40), 2450, 1);
near("Total interest €586,224 at 4% over 40 years", pmt(586224, 4, 40) * 480 - 586224, 589803, 5);
near("No payment when the loan length is 0", pmt(500000, 3, 0), 0, 0);
near("0% family loan €300k over 20 years", pmt(300000, 0, 20), 1250, 0.01);

// --- monthly payments in the summary
const c = simCalc(base, 600000);
near("Bank loan", c.bank, 613265, 1);
near("Pay per month without rent", c.y1, 4780, 1);
near("Pay per month with rent", c.after, 3300, 1);
near(
  "Bank + family + costs columns add up to the total (with rent)",
  c.rb + c.rf + c.rc,
  -c.after,
  0.01,
);
near(
  "Rent left over shows as a positive total",
  (() => {
    const x = simCalc({ ...base, coloc: 5000 }, 600000);
    return x.rb + x.rf + x.rc;
  })(),
  120,
  1,
);

// --- 10-year figures
const f = simFull(base, 600000);
yes("ROI 10 years is a finite number", Number.isFinite(f.roi10));
yes("Yearly ROI on cash is a finite number", Number.isFinite(f.r10Tot));
yes("Yearly ROI on my cash is a finite number", Number.isFinite(f.r10My));
near(
  "ROI 10 years = cash after 10 years ÷ cash in − 1",
  f.roi10,
  (f.p10.ourEnd / f.p10.totCash - 1) * 100,
  0.001,
);

// --- 20-year projection stays sane (this broke once with a 409,500% result)
const p20 = simProject(base, 600000, c, 20, [20])[20];
yes("20-year yearly ROI on cash between −50% and +50%", p20.rTot > -50 && p20.rTot < 50);
near("Bank loan left after 25 years is 0", simProject(base, 600000, c, 25, [25])[25].bank, 0, 1);

// --- maximum bid
yes(
  "Maximum bid keeps the bank payment within the limit",
  (() => {
    const m = maxBid(base);
    return m && simCalc(base, m).pay <= base.cap + 0.5;
  })(),
);

// --- one vocabulary for returns (old names must not come back)
for (const old of [
  "Return on investment",
  "Return on my cash",
  "Return on total cash",
  "Total return on",
  "Yearly return on invested cash",
  "Our money after",
])
  yes(`Old label "${old}" is gone`, !allCode.includes(old));

// --- all files carry the same version number, so the iPhone never mixes old and new files
yes(
  "All 9 file links in index.html have the same ?v= number",
  links.length === 9 &&
    new Set(links.map((l) => l.split("?v=")[1])).size === 1 &&
    /\?v=\d+$/.test(links[0]),
);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
