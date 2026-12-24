/*
  SIMULATOR MATH: all the calculations of the loan and return simulator.
  The page itself is in simulator-page.js and the PDF in pdf.js. Both use the results from here.
  simulator-math.test.mjs, in the same folder, checks this file.

  Short names used in this file:
    s  your inputs (the full list is in SIM0 below)
    P  the price or bid, in €
    c  the results calculated by simCalc or simFull

  The functions, from small to big:
    pmt         monthly payment of one loan
    simCalc     costs, loans and monthly payments
    simProject  month by month over several years
    simFull     simCalc + the 10-year returns (this is what the app shows)

  DO NOT RENAME the inputs in SIM0: your saved simulations use the same names.
  Taxes, allowances and bank rules can change: check them with the notary and the bank.
*/

// Biddit's fixed fees in Brussels, from the notary's sale conditions (art. 25).
// Each line: [price up to, fees as a share of the price].
// Example: up to €600,000 the fees are 0.135 = 13.5% of the price.
// This includes the 12.5% registration duties.
const BIDDIT_FEES = [
  [30000, 0.28],
  [40000, 0.2185],
  [50000, 0.2005],
  [60000, 0.189],
  [70000, 0.181],
  [80000, 0.1745],
  [90000, 0.169],
  [100000, 0.165],
  [110000, 0.162],
  [125000, 0.159],
  [150000, 0.156],
  [175000, 0.152],
  [200000, 0.149],
  [225000, 0.147],
  [250000, 0.1455],
  [275000, 0.144],
  [300000, 0.1425],
  [325000, 0.1415],
  [375000, 0.1405],
  [400000, 0.1385],
  [425000, 0.138],
  [500000, 0.1375],
  [550000, 0.136],
  [600000, 0.135],
  [750000, 0.1345],
  [1e6, 0.133],
  [2e6, 0.1315],
  [3e6, 0.1295],
];

// First-home allowance in Brussels: no duties on the first €200,000,
// but only if the price is €600,000 or less. Above that, you lose all of it.
const ABAT_CAP = 600000; // highest price that gets the allowance
const ABAT_BASE = 200000; // part of the price without duties
const REG = 0.125; // registration duties: 12.5%

// Inputs about you and the market. They are shared by all homes.
// The other inputs are saved separately for each home.
const FIN_KEYS = [
  "own",
  "fam",
  "famY",
  "famRate",
  "rate",
  "years",
  "cap",
  "deed",
  "grow",
  "idx",
  "stock",
];

// All the inputs, with their starting values
const SIM0 = {
  own: 100000, // your own cash, €
  fam: 0, // family loan, €
  famY: 20, // family loan length, years
  famRate: 0, // family loan rate, % per year
  rate: 3.3, // bank rate, % per year
  years: 25, // bank loan length, years
  cap: 2500, // the most you want to pay the bank, € per month
  deed: 2, // mortgage deed costs, % of the bank loan
  grow: 2, // growth of the property value, % per year
  idx: 2, // increase of rent and costs, % per year
  stock: 7, // stock market return to compare with, % per year
  bid: 0, // price or bid, €
  works: 0, // works, €
  cont: 15, // contingency (extra for surprises), % of the works
  grant: 0, // renovation grants, €
  wm: 12, // length of the works, months
  tax: 3000, // property tax, € per year
  ins: 1500, // insurance, € per year
  util: 150, // energy and water during the works, € per month
  coloc: 0, // rent, € per month
  vac: 5, // vacancy (time without a tenant), % of the rent
  abat: true, // first-home allowance: yes or no
  sale: "private", // "private" or "auction" (Biddit)
  reg: 12.5, // registration duties, %
  notary: 1.6, // notary and fees for a private sale, %
  notaryA: null, // notary and fees for Biddit, %. null = use the fixed scale
};

// Write an amount in full. Example: 1250 -> "€1,250"
const eurF = (v) => (v < 0 ? "−" : "") + "€" + Math.round(Math.abs(v)).toLocaleString("en-GB");

// Inputs for one home: the starting values, then your shared finances, then this home's own.
// The last one wins. First time for this home: take the price and type of sale from the listing.
function simState(o) {
  const s = { ...SIM0, ...(rv("_finance").sim || {}), ...(rv(o.id).sim || {}) };
  if (!rv(o.id).sim) {
    s.bid = o.price || 0;
    s.sale =
      o.sale_type === "Online auction" || /biddit/.test(o.link || "") ? "auction" : "private";
  }
  return s;
}

// Notary and fees for a Biddit sale, as a % of the price.
// This is the Biddit scale minus the 12.5% duties. Example: up to €600,000, 13.5% - 12.5% = 1%.
function bidditNotary(P) {
  // Find the first line of the scale that covers this price (or the last line if none does)
  const r = (BIDDIT_FEES.find((f) => P <= f[0]) || BIDDIT_FEES[BIDDIT_FEES.length - 1])[1];
  return Math.round((r * 100 - REG * 100) * 100) / 100;
}

// Monthly payment of a loan.
// In: amount (€), yearly rate (%), length (years). Out: € per month.
// Example: €300,000 at 0% over 20 years = €1,250 per month.
function pmt(amount, ratePct, years) {
  const i = ratePct / 1200; // yearly % -> monthly rate (÷ 12 months, ÷ 100)
  const n = Math.round(years * 12); // number of monthly payments

  // Nothing borrowed, or no length: nothing to pay
  if (!(amount > 0) || !(n > 0)) return 0;

  // With interest: the standard loan formula. At 0%: simply divide.
  return i ? (amount * i) / (1 - Math.pow(1 + i, -n)) : amount / n;
}

// The main calculation: costs, loans and monthly payments for price P.
// In: your inputs and the price. Out: a list of results, explained at the end of the function.
function simCalc(s, P) {
  // 1. Purchase costs: duties + notary
  const ab = s.abat && P <= ABAT_CAP; // true if you get the allowance
  const regPct = s.reg ?? 12.5;
  const regC = (regPct / 100) * Math.max(0, P - (ab ? ABAT_BASE : 0));
  const notPct =
    s.sale === "auction" ? (s.notaryA != null ? s.notaryA : bidditNotary(P)) : s.notary;
  const notC = (P * notPct) / 100;
  const fees = regC + notC;

  // 2. Works, all-in: works + contingency - grants
  const worksT = s.works * (1 + s.cont / 100) - s.grant;

  // Tax, insurance and energy during the works. You pay these monthly: they are not borrowed.
  const wm = Math.max(0, s.wm);
  const carry = ((s.tax + s.ins) * wm) / 12 + s.util * wm; // paid monthly, not financed

  // 3. Bank loan: what is left to pay after your cash and the family loan.
  // The deed costs are a % of the loan and are borrowed too, so the loan must cover its own costs.
  // That is why we divide. Example with 2%: to have €98,000 to spend, borrow €100,000.
  const need = P + fees + worksT;
  const bank = Math.max(0, (need - s.own - s.fam) / (1 - s.deed / 100));
  const deedC = (bank * s.deed) / 100;

  // 4. Monthly payments of both loans
  const n = s.years * 12;
  const pay = pmt(bank, s.rate, s.years);
  const fi = (s.famRate || 0) / 1200;
  const fn = (s.famY || 0) * 12;
  const famPay = pmt(s.fam, s.famRate || 0, s.famY || 0);

  // Interest on the family loan during the first year
  let fb = s.fam;
  let famInt1 = 0;
  for (let k = 0; k < 12 && fb > 0 && fn; k++) {
    const it = fb * fi;
    famInt1 += it;
    fb -= famPay - it;
  }

  // 5. Total project cost, and the fixed costs per month
  const total = need + deedC;
  const running = (s.tax + s.ins) / 12;
  const rentEff = s.coloc * (1 - (s.vac || 0) / 100); // rent after vacancy (vide locatif)

  // What you pay per month: y1 = without rent (during the works), after = with rent
  const y1 = pay + famPay + running + s.util;
  const after = pay + famPay + running - rentEff;

  // 6. Who does the rent pay? The full rent pays the bank first, then the family loan,
  // then the costs (tax, insurance and vacancy).
  // r1 = rent left after the bank, r2 = rent left after the family loan.
  const vacM = s.coloc - rentEff;
  const r1 = Math.max(0, s.coloc - pay);
  const r2 = Math.max(0, r1 - famPay);

  // The amounts shown at the top of the page. Negative = you pay, positive = rent left over.
  const rb = -Math.max(0, pay - s.coloc); // bank
  const rf = -Math.max(0, famPay - r1); // family
  const rc = r2 - running - vacM; // costs
  const ncNo = -(running + s.util); // signed: negative = you pay, positive = rent left over

  // The results
  return {
    fees, // duties + notary
    regC, // registration duties
    notC, // notary and fees, €
    notPct, // notary and fees, %
    ab, // allowance: yes or no
    worksT, // works, all-in
    carry, // tax, insurance and energy during all the works
    bank, // bank loan
    deedC, // mortgage deed costs
    total, // total project cost
    pay, // bank, per month
    famPay, // family loan, per month
    running, // tax + insurance, per month
    y1, // you pay per month without rent
    after, // you pay per month with rent
    rb,
    rf,
    rc,
    ncNo, // costs per month without rent
    interest: pay ? pay * n - bank : 0, // all the bank interest over the whole loan
    ok: pay <= s.cap + 0.5, // is the bank payment within your limit? (50 cents of margin)
    rentEff, // rent per month after vacancy
    vacY: (s.coloc - rentEff) * 12, // rent lost to vacancy, per year
    revY: s.coloc * 12, // full rent per year
    yieldT: total ? ((s.coloc * 12) / total) * 100 : 0, // rent ÷ total cost, % (no longer shown)
    cover: pay + famPay ? (rentEff / (pay + famPay)) * 100 : 0, // how much of the loan payments the rent covers, %

    // Add the results of simReturns to this list
    ...(() => {
      const R = simReturns(s, P, worksT, total, bank, rentEff, running);

      // all cash you put in: own cash + what you pay out of pocket during the works + the first rented year
      return { ...R, famInt1 };
    })(),
  };
}

// Texts of the ⓘ buttons: "title of the box": "explanation".
// The ones starting with () => are rebuilt each time, because they contain your figures.
const SIM_TIPS = {
  "Net rental yield":
    "Rent for a year after vacancy, property tax and insurance, divided by the total project cost.",
  "Yearly ROI on my cash":
    "Your own yearly return over the first 10 years, all in: purchase costs on day 1 (duties, notary, mortgage deed), the works, rent after vacancy, tax and insurance, bank and family-loan payments, and value growth. It counts when each euro went in and what you own at year 10 (value − loans left + rent left over). Your parents' loan is a loan to you, so only your own cash counts as invested; its repayments are your costs.",
  "Paid during works (no rent)":
    "During the works there is no rent yet, but the bank, the family loan and the running costs (tax, insurance, energy) must already be paid every month. That money comes out of your own pocket, so it counts as cash you put in, like your own cash on day 1. Note: during the works banks often charge only interest on the amount already drawn, so in reality this is usually lower than shown here.",
  "Rent shortfall after works":
    "Once the house is rented, the months where the rent does not cover the bank, the family loan and the costs (tax, insurance, vacancy). You pay the difference yourself, so it adds to the cash you put in. €0 means the rent covers everything.",
  "Yearly ROI on cash":
    "The yearly return over the first 10 years on all the cash put in: your cash + your parents' loan + everything paid out of pocket. The bank loan is leverage: its interest is a cost, the borrowed amount is not your cash. All costs and value growth are included, and it counts when each euro went in. This is the number to compare with a stock market return.",
  "ROI 10 years": () =>
    simLast
      ? `What the cash the family really put in becomes after 10 years. Cash in: ${eurF(simLast.p10.totCash)} (your cash + your parents' loan + everything paid out of pocket). After 10 years the family has ${eurF(simLast.p10.ourEnd)}: home value ${eurF(simLast.p10.value)} − bank loan left ${eurF(simLast.p10.bank)}${simLast.p10.totBack > 0.5 ? " + rent left over received " + eurF(simLast.p10.totBack) : ""}. All costs are included (purchase, works, interest, tax, insurance). Before selling costs. For comparison, stocks at ${+(simLast.stock || 0)}% a year give +${((Math.pow(1 + (simLast.stock || 0) / 100, 10) - 1) * 100).toFixed(0)}% over 10 years.`
      : "What the cash really put in becomes after 10 years, with the bank loan as leverage.",
  "Property value": () =>
    `The value starts at what you pay (price + works all-in) and then grows by the value growth you entered. This assumes your works add at least their cost to the market value, which is your rule for choosing them. Energy upgrades (better PEB), an extra or better unit and quality finishes usually add value; compulsory or hidden works (roof, wiring, asbestos, regularisation) often add less than they cost, but can be needed to sell or rent at all. A valuation by an agent after the works confirms it. Sensitivity: every 10% of difference between value and cost changes your net worth at year 10 by about ${simLast ? eurF(simLast.vfImpact.nw) : "10% of the value"} and your 10-year return on your cash by about ${simLast ? simLast.vfImpact.my.toFixed(1) : "a few"} points, up or down.`,
  "Value growth / year": () => SIM_TIPS["Property value"](),
};

// Show the ⓘ card for title t. It closes only with its ✕.
function simTip(t) {
  let b = $("tipbox");
  if (!b) {
    b = document.createElement("div");
    b.id = "tipbox";
    b.className = "tipbox";
    document.body.appendChild(b);
    b.onclick = (e) => {
      if (e.target.closest(".tx")) b.classList.remove("on");
    };
  }
  const tx = SIM_TIPS[t];
  b.innerHTML = `<b>${esc(t)}</b><p>${esc((typeof tx === "function" ? tx() : tx) || "")}</p><button class="tx" aria-label="Close">✕</button>`;
  b.classList.add("on");
}

// Yearly figures once rented: net rent, value growth and net rental yield.
// Net rent = rent after vacancy - tax - insurance.
function simReturns(s, P, worksT, total, bank, rentEff, running) {
  const netRent = rentEff * 12 - running * 12;
  const growth = ((P + worksT) * (s.grow || 0)) / 100;

  // Bank interest during the first year, month by month
  let bal = bank;
  let int1 = 0;
  const i = s.rate / 1200;
  const pay = pmt(bank, s.rate, s.years);
  for (let k = 0; k < 12 && bal > 0; k++) {
    const it = bal * i;
    int1 += it;
    bal -= pay - it;
  }

  // netYield = net rental yield, in %
  return { netRent, growth, int1, netYield: total ? (netRent / total) * 100 : 0 };
}

// The four blocks of figures in the executive summary. The app and the PDF both use them.
// m = the function that writes amounts, mb = maximum bid, pdf = true when called for the PDF
// (the PDF font cannot print ✓).
function simGroups(s, c, P, mb, m, pdf) {
  const ok = pdf ? "" : " ✓";
  return [
    [
      "Acquisition costs",
      [
        ["Total project cost", m(c.total)],
        ["Bid / price", m(P)],
        ["Registration duties" + (c.ab ? (pdf ? " (allowance)" : " ✓") : ""), m(c.regC)],
        ["Notary & fees", m(c.notC)],
        ["Price + costs", m(P + c.fees)],
        ["Maximum bid", mb ? m(mb) : "Not affordable"],
      ],
    ],
    [
      "Works",
      [
        ["Works budget", m(s.works)],
        ["Contingency " + +s.cont + "%", m((s.works * s.cont) / 100)],
        ["Grants", m(-s.grant)],
        ["Works, all-in", m(c.worksT)],
        ["Duration", s.wm + " months"],
        ["Costs during works", m(c.carry)],
      ],
    ],
    [
      "Rent & returns",
      [
        ["Rent / month", m(s.coloc)],
        ["Rent / year", m(c.revY)],
        ["Vacancy " + +(s.vac || 0) + "% / year", m(-c.vacY)],
        ["Tax & insurance / year", m(-c.running * 12)],
        ["Net rent / year", m(c.revY - c.vacY - c.running * 12)],
        ["Net rental yield", c.netYield.toFixed(1) + "%"],
        ["Value growth " + +(s.grow || 0) + "% / year", m(c.growth)],
        [
          "ROI 10 years",
          c.roi10 == null ? "–" : (c.roi10 > 0 ? "+" : "") + c.roi10.toFixed(0) + "%",
        ],
        ["Yearly ROI on cash", c.r10Tot == null ? "–" : c.r10Tot.toFixed(1) + "% /y"],
        ["Yearly ROI on my cash", c.r10My == null ? "–" : c.r10My.toFixed(1) + "% /y"],
        ["Rent covers", Math.round(c.cover) + "% of loans"],
        ["You pay / year once rented", m(c.after * 12)],
      ],
    ],
    [
      "Financing",
      [
        ["Total project cost", m(c.total)],
        ["Own cash in", m(s.own)],
        ["Family loan", m(s.fam)],
        ["Bank loan", m(c.bank)],
        ["Mortgage deed costs", m(c.deedC)],
        ["Bank interest, total", m(c.interest)],
        ["Bank / month", m(c.pay)],
        ["Family / month", m(c.famPay)],
        ["Bank vs your limit", c.ok ? "Within" + ok : "Over " + m(s.cap)],
      ],
    ],
  ];
}

// The 12 boxes above the executive summary: [title, value]. Both apps show them.
function simBoxes(c) {
  // How to write a return: percent = with one decimal, total = with a + sign and no decimal
  const percent = (v) => (v == null ? "–" : v.toFixed(1) + "%");
  const total = (v) => (v == null ? "–" : (v > 0 ? "+" : "") + v.toFixed(0) + "%");
  const stocks = (Math.pow(1 + c.stock / 100, 10) - 1) * 100;
  return [
    ["Net rent / year", eurF(c.netRent)],
    ["Value growth / year", eurF(c.growth)],
    ["Net rental yield", c.netYield.toFixed(1) + "%"],
    ["Cash in, 10 years", eurF(c.p10.totCash)],
    ["Cash after 10 years", eurF(c.p10.ourEnd)],
    ["Gain, 10 years", eurF(c.p10.totGain)],
    ["ROI 10 years", total(c.roi10)],
    ["Yearly ROI on cash", percent(c.r10Tot) + " /y"],
    ["Stocks at " + +c.stock + "%, 10 years", total(stocks)],
    ["My cash in, 10 years", eurF(c.p10.myCash)],
    ["My gain, 10 years", eurF(c.p10.gain)],
    ["Yearly ROI on my cash", percent(c.r10My) + " /y"],
  ];
}

// The warnings about these figures, as a list of texts. Empty if all is well.
function simWarnings(s, c) {
  const P = s.bid;
  const warnings = [];

  // ltv = bank loan as a % of price + works
  const ltv = P + c.worksT > 0 ? (c.bank / (P + c.worksT)) * 100 : 0;
  if (ltv > 90)
    warnings.push(
      `<b>Bank loan is ${ltv.toFixed(0)}% of price + works.</b> Belgian banks usually lend at most about 90% of the property's value, so they may refuse this as entered.`,
    );

  // upfront = costs due at the purchase
  const upfront = c.fees + c.deedC;
  if (s.own < upfront)
    warnings.push(
      `<b>Your own cash (${eurF(s.own)}) doesn't cover the duties, notary and mortgage deed (${eurF(upfront)}).</b> Banks usually require these to be paid from your own funds.`,
    );

  // Just above €600,000, bidding exactly €600,000 would cost less in total,
  // because of the allowance you lose
  const lost = ABAT_BASE * ((s.reg ?? 12.5) / 100);
  if (s.abat && P > ABAT_CAP && P <= ABAT_CAP + lost / 0.865)
    warnings.push(
      `<b>Allowance cliff:</b> at ${eurF(P)} you lose the €${(lost / 1000).toFixed(0)}k allowance. Bidding exactly ${eurF(ABAT_CAP)} is cheaper overall.`,
    );
  return warnings;
}

// Play the project month by month: loans, value, cash put in and returns.
// In: years = how far to go, at = the years for which we want the returns (they are slow to calculate).
// Out: one set of results per year. Example: out[10] = the situation after 10 years.
function simProject(s, P, c, years, at) {
  const n = s.years * 12; // number of bank payments
  const i = s.rate / 1200; // bank rate per month
  const fn = (s.famY || 0) * 12; // number of family loan payments
  const fi = (s.famRate || 0) / 1200; // family loan rate per month
  const wm = Math.max(0, s.wm); // months of works
  const g = (s.grow || 0) / 100; // value growth per year

  // Running totals, updated every month
  let bank = c.bank; // bank loan left
  let fam = s.fam || 0; // family loan left
  let myCash = s.own; // all the cash you put in
  let totCash = s.own + (s.fam || 0); // all the cash the family put in
  let inWorks = 0; // paid by you during the works
  let inRented = 0; // paid by you once rented
  let rentSum = 0; // rent received
  let costSum = 0; // tax, insurance and energy paid
  let intSum = 0; // bank interest paid
  let totBack = 0; // rent left over, for the family as a whole
  let myBack = 0; // rent left over, for you
  let out = {};
  const ix = (s.idx || 0) / 100;
  const vf = s._vf || 1; // value factor: 1 = normal, 0.9 = test with a value 10% lower

  // Money in and out each month, starting with day 1. Negative = paid, positive = received.
  // my = you alone, tot = the whole family.
  const my = [-s.own];
  const tot = [-(s.own + (s.fam || 0))];
  for (let m = 1; m <= years * 12; m++) {
    // This month's payments: bp = bank, fp = family loan (0 once the loan is repaid)
    const bp = m <= n && bank > 0.5 ? Math.min(c.pay, bank * (1 + i)) : 0;
    const fp = m <= fn && fam > 0.5 ? Math.min(c.famPay, fam * (1 + fi)) : 0;

    // Add one month of interest to each loan, then take off the payment
    intSum += bp ? bank * i : 0;
    bank = bank * (1 + i) - bp;
    fam = fam * (1 + fi) - fp;
    const up = Math.pow(1 + ix, Math.floor((m - 1) / 12)); // rent and costs indexed once a year
    const works = m <= wm;
    const costs = (c.running + (works ? s.util : 0)) * up;
    const rent = works ? 0 : c.rentEff * up;
    const mine = bp + fp + costs - rent; // what leaves your pocket this month (negative = surplus)

    // Add this month to the totals. Math.max(0, ...) keeps only the positive part.
    myCash += Math.max(0, mine);
    myBack += Math.max(0, -mine);
    if (works) inWorks += Math.max(0, mine);
    else inRented += Math.max(0, mine);
    totCash += Math.max(0, bp + costs - rent);
    totBack += Math.max(0, rent - bp - costs);
    rentSum += rent;
    costSum += costs;
    my.push(-mine);
    tot.push(-(bp + costs - rent)); // the family as a whole: family-loan payments stay inside

    // At the end of each year: write down the situation
    if (m % 12 === 0) {
      const y = m / 12;
      const value = (P + c.worksT) * vf * Math.pow(1 + g, y);
      const nw = value - bank - fam; // net worth: value - both loans
      const want = !at || at.includes(y);

      // Yearly return (called IRR): one yearly rate that also counts WHEN each euro went in or out.
      // There is no direct formula, so we search: take a monthly rate in the middle of a range,
      // see if it is too high or too low, keep the half that contains the answer, and repeat 60 times.
      const irr = (cf) => {
        if (!want) return null;

        // Value today of all the money in and out, at monthly rate r. We look for the r that gives 0.
        const f = (r) => {
          let a = 0;
          let d = 1;
          const q = 1 / (1 + r);
          for (let k = 0; k < cf.length; k++) {
            a += cf[k] * d;
            d *= q;
          }
          return a;
        };

        // Search between -20% and +20% per month. If there is no answer in there, show nothing.
        let lo = -0.2;
        let hi = 0.2;
        let flo = f(lo);
        const fhi = f(hi);
        if (!isFinite(flo) || !isFinite(fhi) || flo * fhi > 0) return null;
        for (let k = 0; k < 60; k++) {
          const mid = (lo + hi) / 2;
          const fm = f(mid);
          if (flo * fm <= 0) hi = mid;
          else {
            lo = mid;
            flo = fm;
          }
        }

        // Monthly rate -> yearly rate, in %
        return (Math.pow(1 + (lo + hi) / 2, 12) - 1) * 100;
      };
      const spent = c.total + intSum + costSum; // everything spent so far
      const ourEnd = value - bank + totBack; // what the family has at the end: home value − bank loan left + rent left over received

      // rMy and rTot are the returns as if everything stopped this year:
      // add the value of the house, then take off the loans left (rMy: both loans, rTot: the bank loan only)
      out[y] = {
        value,
        bank,
        fam,
        nw,
        myCash,
        totCash,
        totBack,
        ourEnd,
        rentSum,
        costSum,
        intSum,
        spent,
        roi: totCash > 0 ? (ourEnd / totCash - 1) * 100 : null, // total % gained: this is "ROI 10 years" when y = 10
        totGain: value - bank + totBack - totCash,
        inWorks,
        inRented,
        myBack,
        gain: nw + myBack - myCash, // what you own + rent left over - cash you put in
        rMy: irr([...my.slice(0, -1), my[my.length - 1] + value - bank - fam]), // Yearly ROI on my cash
        rTot: irr([...tot.slice(0, -1), tot[tot.length - 1] + value - bank]), // Yearly ROI on cash
      };
    }
  }
  return out;
}

// HTML of the 20-year table, with the situation after 1, 5, 10 and 20 years
function simTenYears(s, P, c) {
  // Write an amount in thousands. Example: 250000 -> "€250k"
  const k = (v) =>
    Math.abs(v) < 500
      ? "€0"
      : (v < 0 ? "−" : "") + "€" + Math.round(Math.abs(v) / 1000).toLocaleString("en-GB") + "k";
  const pr = simProject(s, P, c, 20, [1, 5, 10, 20]);
  const ys = [1, 5, 10, 20].filter((y) => pr[y]);
  const pct = (v) => (v == null ? "–" : v.toFixed(1) + "%");

  // Each row: [title, how to get its value for year y, 1 = highlighted row]
  const rows = [
    ["Property value", (y) => k(pr[y].value)],
    ["Bank loan left", (y) => k(-pr[y].bank)],
    ["Family loan left", (y) => k(-pr[y].fam)],
    ["Net worth", (y) => k(pr[y].nw), 1],
    ["Own cash", (y) => k(s.own)],
    ["Paid during works (no rent)", (y) => k(pr[y].inWorks)],
    ["Rent shortfall after works", (y) => k(pr[y].inRented)],
    ["Your cash in, total", (y) => k(pr[y].myCash), 1],
    ["Your gain", (y) => k(pr[y].gain), 1],
    ["Yearly ROI on cash", (y) => pct(pr[y].rTot)],
    ["Yearly ROI on my cash", (y) => pct(pr[y].rMy)],
  ];
  return `<table class="tbl ten"><tr><th>End of year</th>${ys.map((y) => `<th>${y}</th>`).join("")}</tr>${rows.map(([l, f, b]) => `<tr${b ? ' class="me"' : ""}><td>${l}${SIM_TIPS[l] ? ` <button class="info" data-tip="${l}" aria-label="What is ${l}?">i</button>` : ""}</td>${ys.map((y) => `<td>${f(y)}</td>`).join("")}</tr>`).join("")}</table>
   <div class="help">Value grows ${+(s.grow || 0)}%/year from price + works. Net worth = value − loans left. Your gain = net worth + rent left over received − all the cash you put in. Returns are per year, counting when each euro went in. Before selling costs.</div>`;
}

// Everything the app shows: simCalc + the situation after 10 years.
// The second projection uses a value 10% lower, to show in the ⓘ how much the value matters.
function simFull(s, P) {
  const c = simCalc(s, P);
  const p = simProject(s, P, c, 10, [10])[10];
  const lo = simProject({ ...s, _vf: 0.9 }, P, c, 10, [10])[10];
  return {
    ...c,
    p10: p,
    r10My: p.rMy,
    r10Tot: p.rTot,
    roi10: p.roi,
    stock: s.stock || 0,
    vfImpact: {
      nw: p.value - lo.value,
      my: (p.rMy ?? 0) - (lo.rMy ?? 0),
      tot: (p.rTot ?? 0) - (lo.rTot ?? 0),
    },
  };
}

// The latest results, kept for the texts of the ⓘ buttons
let simLast = null;

// Highest price where the bank payment stays within your limit.
// It simply tries every price from €10,000 to €3 million, in steps of €1,000.
function maxBid(s) {
  let best = null;
  for (let P = 10000; P <= 3e6; P += 1000) if (simCalc(s, P).ok) best = P;
  return best;
}
