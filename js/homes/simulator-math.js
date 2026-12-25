/*
  SIMULATOR MATH: all the calculations of the loan and return simulator.
  The page itself is in simulator-page.js and the PDF in pdf.js. Both use the results from here.
  simulator-math.test.mjs, in the same folder, checks this file.

  Short names used in this file:
    s  your inputs (the full list is in SIM0 below)
    P  the price or bid, in €
    c  the results calculated by simCalc or simFull

  The functions, from small to big:
    pmt            monthly payment of one loan
    purchaseCosts  duties and notary
    bankLoan       what is left to borrow
    simCalc        costs, loans and monthly payments
    yearlyReturn   one yearly rate for money that goes in and out at different moments
    simProject     month by month over several years
    simFull        simCalc + the 10-year returns (this is what the app shows)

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

// Write a return. A return that cannot be calculated is a dash.
// Examples: gainText(48.2) -> "+48%" (in total), rateText(4.13) -> "4.1%", yearText -> "4.1% /y"
const gainText = (v) => (v == null ? "–" : (v > 0 ? "+" : "") + v.toFixed(0) + "%");
const rateText = (v) => (v == null ? "–" : v.toFixed(1) + "%");
const yearText = (v) => (v == null ? "–" : rateText(v) + " /y");

// The type of sale of a home: "auction" (Biddit) or "private"
const saleOf = (o) =>
  o.sale_type === "Online auction" || /biddit/.test(o.link || "") ? "auction" : "private";

// Inputs for one home: the starting values, then your shared finances, then this home's own.
// The last one wins. First time for this home: take the price and type of sale from the listing.
function simState(o) {
  const s = { ...SIM0, ...(rv("_finance").sim || {}), ...(rv(o.id).sim || {}) };
  if (!rv(o.id).sim) {
    s.bid = o.price || 0;
    s.sale = saleOf(o);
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

// Duties and notary for price P
function purchaseCosts(s, P) {
  const hasAllowance = s.abat && P <= ABAT_CAP;
  const taxed = Math.max(0, P - (hasAllowance ? ABAT_BASE : 0)); // the part of the price with duties
  const duties = ((s.reg ?? 12.5) / 100) * taxed;
  const notaryPct = s.sale === "auction" ? (s.notaryA ?? bidditNotary(P)) : s.notary;
  const notary = (P * notaryPct) / 100;
  return { hasAllowance, duties, notaryPct, notary, fees: duties + notary };
}

// Works, all-in: works + contingency - grants
const worksAllIn = (s) => s.works * (1 + s.cont / 100) - s.grant;

// The bank loan for price P: what is left to pay after your cash and the family loan.
// The deed costs are a % of the loan and are borrowed too, so the loan must cover its own costs.
// That is why we divide. Example with 2%: to have €98,000 to spend, borrow €100,000.
function bankLoan(s, P) {
  const toPay = P + purchaseCosts(s, P).fees + worksAllIn(s);
  return Math.max(0, (toPay - s.own - s.fam) / (1 - s.deed / 100));
}

// Is this bank payment within your limit? (with a margin of 50 cents)
const isWithinLimit = (s, payment) => payment <= s.cap + 0.5;

// The main calculation: costs, loans and monthly payments for price P.
// In: your inputs and the price. Out: a list of results, explained at the end of the function.
function simCalc(s, P) {
  // 1. What it costs, and the bank loan
  const { hasAllowance, duties, notaryPct, notary, fees } = purchaseCosts(s, P);
  const works = worksAllIn(s);
  const bank = bankLoan(s, P);
  const deed = (bank * s.deed) / 100;
  const total = P + fees + works + deed;

  // 2. What you pay per month: both loans, and the running costs (tax and insurance)
  const pay = pmt(bank, s.rate, s.years);
  const famPay = pmt(s.fam, s.famRate || 0, s.famY || 0);
  const running = (s.tax + s.ins) / 12;

  // Tax, insurance and energy during all the works. You pay these monthly: they are not borrowed.
  const worksMonths = Math.max(0, s.wm);
  const carry = ((s.tax + s.ins) * worksMonths) / 12 + s.util * worksMonths;

  // 3. Who does the rent pay? The full rent pays the bank first, then the family loan,
  // then the costs (tax, insurance and vacancy).
  const rentEff = s.coloc * (1 - (s.vac || 0) / 100); // rent after vacancy (vide locatif)
  const vacancy = s.coloc - rentEff;
  const afterBank = Math.max(0, s.coloc - pay);
  const afterFamily = Math.max(0, afterBank - famPay);

  // 4. The return on the whole project, from the rent only
  const netRent = rentEff * 12 - running * 12;

  // The results
  return {
    fees, // duties + notary
    regC: duties, // registration duties
    notC: notary, // notary and fees, €
    notPct: notaryPct, // notary and fees, %
    ab: hasAllowance, // allowance: yes or no
    worksT: works, // works, all-in
    carry, // tax, insurance and energy during all the works
    bank, // bank loan
    deedC: deed, // mortgage deed costs
    total, // total project cost
    interest: pay ? pay * (s.years * 12) - bank : 0, // all the bank interest over the whole loan
    ok: isWithinLimit(s, pay),

    // Per month
    pay, // bank
    famPay, // family loan
    running, // tax + insurance
    rentEff, // rent after vacancy
    y1: pay + famPay + running + s.util, // you pay without rent (during the works)
    after: pay + famPay + running - rentEff, // you pay with rent

    // The amounts of the summary, per month. Negative = you pay, positive = rent left over.
    rb: -Math.max(0, pay - s.coloc), // bank, with rent
    rf: -Math.max(0, famPay - afterBank), // family, with rent
    rc: afterFamily - running - vacancy, // costs, with rent
    ncNo: -(running + s.util), // costs, without rent

    // Per year
    revY: s.coloc * 12, // full rent
    vacY: vacancy * 12, // rent lost to vacancy
    netRent, // rent after vacancy, tax and insurance
    growth: ((P + works) * (s.grow || 0)) / 100, // growth of the value
    netYield: total ? (netRent / total) * 100 : 0, // net rental yield, %
    cover: pay + famPay ? (rentEff / (pay + famPay)) * 100 : 0, // part of the loans the rent pays, %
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
  "ROI on investment": () => {
    const stock = simLast?.stock;
    const compare = stock
      ? ` To compare with the stock market: ${+stock}% a year in your figures.`
      : " You can compare it with a stock market return.";
    return `What the money you all put in earns per year, on average over the first 10 years. Example: 5% a year turns €100 into about €163 after 10 years. Money put in: your cash, your parents' loan and everything paid out of pocket. Earned: value growth and rent, after all the costs (purchase, works, bank interest, tax, insurance). The amount borrowed from the bank is not counted as money put in. Before selling costs.${compare}`;
  },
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
        ["Net rental yield", rateText(c.netYield)],
        ["Value growth " + +(s.grow || 0) + "% / year", m(c.growth)],
        ["ROI 10 years", gainText(c.roi10)],
        ["ROI on investment", yearText(c.r10Tot)],
        ["Yearly ROI on my cash", yearText(c.r10My)],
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
  const stocks = (Math.pow(1 + c.stock / 100, 10) - 1) * 100;
  return [
    ["Net rent / year", eurF(c.netRent)],
    ["Value growth / year", eurF(c.growth)],
    ["Net rental yield", rateText(c.netYield)],
    ["Cash in, 10 years", eurF(c.p10.totCash)],
    ["Cash after 10 years", eurF(c.p10.ourEnd)],
    ["Gain, 10 years", eurF(c.p10.totGain)],
    ["ROI 10 years", gainText(c.roi10)],
    ["ROI on investment", yearText(c.r10Tot)],
    ["Stocks at " + +c.stock + "%, 10 years", gainText(stocks)],
    ["My cash in, 10 years", eurF(c.p10.myCash)],
    ["My gain, 10 years", eurF(c.p10.gain)],
    ["Yearly ROI on my cash", yearText(c.r10My)],
  ];
}

// The warnings about these figures, as a list of texts. Empty if all is well.
function simWarnings(s, c) {
  return simProblems(s, c).map((problem) => WARNING_TEXTS[problem.kind](problem));
}

// The sentences of the warnings. The PDFs have shorter ones, in attention-points.js.
const WARNING_TEXTS = {
  loan: ({ percent }) =>
    `<b>Bank loan is ${percent}% of price + works.</b> Belgian banks usually lend at most about 90% of the property's value, so they may refuse this as entered.`,
  cash: ({ own, upfront }) =>
    `<b>Your own cash (${own}) doesn't cover the duties, notary and mortgage deed (${upfront}).</b> Banks usually require these to be paid from your own funds.`,
  allowance: ({ price, lost, limit }) =>
    `<b>Allowance cliff:</b> at ${price} you lose the ${lost} allowance. Bidding exactly ${limit} is cheaper overall.`,
};

// What is wrong with a simulation: the rules, without the sentences.
// Out: a list of { kind, and the figures as text }. The kinds are those of WARNING_TEXTS.
function simProblems(s, c) {
  const P = s.bid;
  const problems = [];

  // ltv = bank loan as a % of price + works
  const ltv = P + c.worksT > 0 ? (c.bank / (P + c.worksT)) * 100 : 0;
  if (ltv > 90) problems.push({ kind: "loan", percent: ltv.toFixed(0) });

  // upfront = costs due at the purchase
  const upfront = c.fees + c.deedC;
  if (s.own < upfront) problems.push({ kind: "cash", own: eurF(s.own), upfront: eurF(upfront) });

  // Just above €600,000, bidding exactly €600,000 would cost less in total,
  // because of the allowance you lose
  const lost = ABAT_BASE * ((s.reg ?? 12.5) / 100);
  if (s.abat && P > ABAT_CAP && P <= ABAT_CAP + lost / 0.865)
    problems.push({
      kind: "allowance",
      price: eurF(P),
      lost: `€${(lost / 1000).toFixed(0)}k`,
      limit: eurF(ABAT_CAP),
    });
  return problems;
}

// The yearly return, in % (called IRR): one yearly rate that also counts WHEN each euro went in or out.
// In: the money of each month, starting with day 1. Negative = paid, positive = received.
// Example: [-100, then 11 times 0, then 110] -> 10
function yearlyReturn(flows) {
  // What all this money is worth today, at this monthly rate. The rate we look for gives 0.
  const worthAt = (rate) => {
    let worth = 0;
    let factor = 1;
    const oneMonth = 1 / (1 + rate);
    for (const amount of flows) {
      worth += amount * factor;
      factor *= oneMonth;
    }
    return worth;
  };

  // There is no direct formula, so we search between -20% and +20% per month.
  // If the answer is not in there, give nothing.
  let low = -0.2;
  let high = 0.2;
  let worthLow = worthAt(low);
  const worthHigh = worthAt(high);
  if (!isFinite(worthLow) || !isFinite(worthHigh) || worthLow * worthHigh > 0) return null;

  // Try the middle, keep the half that contains the answer, and repeat 60 times
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    const worth = worthAt(middle);
    if (worthLow * worth <= 0) high = middle;
    else {
      low = middle;
      worthLow = worth;
    }
  }

  // Monthly rate -> yearly rate, in %
  return (Math.pow(1 + (low + high) / 2, 12) - 1) * 100;
}

// Play the project month by month: loans, value, cash put in and returns.
// In: years = how far to go, at = the years for which we want the returns (they are slow to calculate).
// Out: one set of results per year. Example: out[10] = the situation after 10 years.
function simProject(s, P, c, years, at) {
  const bankMonths = s.years * 12; // number of payments
  const familyMonths = (s.famY || 0) * 12;
  const bankRate = s.rate / 1200; // rates per month
  const familyRate = (s.famRate || 0) / 1200;
  const growth = (s.grow || 0) / 100; // per year
  const indexation = (s.idx || 0) / 100; // of rent and costs, per year
  const startValue = (P + c.worksT) * (s._vf || 1); // _vf = 0.9: test with a value 10% lower

  // Running totals, updated every month
  let bank = c.bank; // bank loan left
  let fam = s.fam || 0; // family loan left
  let myCash = s.own; // all the cash you put in
  let totCash = s.own + fam; // all the cash the family put in
  let inWorks = 0; // paid by you during the works
  let inRented = 0; // paid by you once rented
  let myBack = 0; // rent left over, for you
  let totBack = 0; // rent left over, for the family as a whole

  // Money in and out each month, starting with day 1. Negative = paid, positive = received.
  const myFlows = [-myCash];
  const familyFlows = [-totCash];
  const out = {};
  for (let m = 1; m <= years * 12; m++) {
    // This month's payments (0 once the loan is repaid). Then add one month of interest to
    // each loan, and take off the payment.
    const toBank = m <= bankMonths && bank > 0.5 ? Math.min(c.pay, bank * (1 + bankRate)) : 0;
    const toFamily =
      m <= familyMonths && fam > 0.5 ? Math.min(c.famPay, fam * (1 + familyRate)) : 0;
    bank = bank * (1 + bankRate) - toBank;
    fam = fam * (1 + familyRate) - toFamily;

    // Rent and costs. They are indexed once a year. During the works: energy, and no rent.
    const isWorks = m <= Math.max(0, s.wm);
    const indexed = Math.pow(1 + indexation, Math.floor((m - 1) / 12));
    const costs = (c.running + (isWorks ? s.util : 0)) * indexed;
    const rent = isWorks ? 0 : c.rentEff * indexed;

    // What leaves your pocket this month, and that of the family as a whole. For the family, the
    // payments of the family loan stay inside. Negative = rent left over.
    const mine = toBank + toFamily + costs - rent;
    const ours = toBank + costs - rent;

    // Add this month to the totals. Math.max(0, ...) keeps only the positive part.
    myCash += Math.max(0, mine);
    myBack += Math.max(0, -mine);
    if (isWorks) inWorks += Math.max(0, mine);
    else inRented += Math.max(0, mine);
    totCash += Math.max(0, ours);
    totBack += Math.max(0, -ours);
    myFlows.push(-mine);
    familyFlows.push(-ours);
    if (m % 12) continue;

    // At the end of each year: write down the situation
    const y = m / 12;
    const value = startValue * Math.pow(1 + growth, y);
    const nw = value - bank - fam; // net worth: value - both loans
    const ourEnd = value - bank + totBack; // what the family has: value - bank loan + rent left over

    // The return as if everything stopped this year: the last month also receives the value of
    // the house, minus the loans left
    const returnOf = (flows, end) => {
      if (at && !at.includes(y)) return null;
      return yearlyReturn([...flows.slice(0, -1), flows[flows.length - 1] + end]);
    };
    out[y] = {
      value,
      bank,
      fam,
      nw,
      myCash,
      totCash,
      totBack,
      inWorks,
      inRented,
      ourEnd,
      totGain: ourEnd - totCash,
      gain: nw + myBack - myCash, // what you own + rent left over - cash you put in
      roi: totCash > 0 ? (ourEnd / totCash - 1) * 100 : null, // this is "ROI 10 years" when y = 10
      rMy: returnOf(myFlows, nw), // Yearly ROI on my cash
      rTot: returnOf(familyFlows, value - bank), // ROI on investment
    };
  }
  return out;
}

// The 20-year table: the situation after 1, 5, 10 and 20 years. The app and the PDF both use it.
// Out: { years, rows }, each row = { title, values: [one text per year], isStrong }
function twentyYears(s, P, c) {
  const years = [1, 5, 10, 20];
  const at = simProject(s, P, c, 20, years);

  // Write an amount in thousands. Example: 250000 -> "€250k"
  const short = (v) => {
    if (Math.abs(v) < 500) return "€0";
    return (v < 0 ? "−" : "") + "€" + Math.round(Math.abs(v) / 1000).toLocaleString("en-GB") + "k";
  };

  // Each row: [title, its text for one year (p = the situation of that year), highlighted or not]
  const rows = [
    ["Property value", (p) => short(p.value)],
    ["Bank loan left", (p) => short(-p.bank)],
    ["Family loan left", (p) => short(-p.fam)],
    ["Net worth", (p) => short(p.nw), true],
    ["Own cash", () => short(s.own)],
    ["Paid during works (no rent)", (p) => short(p.inWorks)],
    ["Rent shortfall after works", (p) => short(p.inRented)],
    ["Your cash in, total", (p) => short(p.myCash), true],
    ["Your gain", (p) => short(p.gain), true],
    ["ROI on investment", (p) => rateText(p.rTot)],
    ["Yearly ROI on my cash", (p) => rateText(p.rMy)],
  ];
  const toRow = ([title, write, isStrong = false]) => {
    return { title, values: years.map((y) => write(at[y])), isStrong };
  };
  return { years, rows: rows.map(toRow) };
}

// HTML of the 20-year table
function simTenYears(s, P, c) {
  const { years, rows } = twentyYears(s, P, c);
  const info = (title) =>
    ` <button class="info" data-tip="${title}" aria-label="What is ${title}?">i</button>`;
  const lines = rows.map(
    ({ title, values, isStrong }) => `<tr${isStrong ? ' class="me"' : ""}>
      <td>${title}${SIM_TIPS[title] ? info(title) : ""}</td>
      ${values.map((value) => `<td>${value}</td>`).join("")}</tr>`,
  );
  return `<table class="tbl ten">
      <tr><th>End of year</th>${years.map((y) => `<th>${y}</th>`).join("")}</tr>
      ${lines.join("")}</table>
    <div class="help">Value grows ${+(s.grow || 0)}%/year from price + works. Net worth = value − loans left. Your gain = net worth + rent left over received − all the cash you put in. Returns are per year, counting when each euro went in. Before selling costs.</div>`;
}

// Everything the app shows: simCalc + the situation after 10 years.
// The second projection uses a value 10% lower, to show in the ⓘ how much the value matters.
function simFull(s, P) {
  const c = simCalc(s, P);
  const p10 = simProject(s, P, c, 10, [10])[10];
  const lower = simProject({ ...s, _vf: 0.9 }, P, c, 10, [10])[10];
  return {
    ...c,
    p10,
    r10My: p10.rMy,
    r10Tot: p10.rTot,
    roi10: p10.roi,
    stock: s.stock || 0,
    vfImpact: { nw: p10.value - lower.value, my: (p10.rMy ?? 0) - (lower.rMy ?? 0) },
  };
}

// The latest results, kept for the texts of the ⓘ buttons
let simLast = null;

// Highest price where the bank payment stays within your limit, or null if there is none.
// It tries every price in steps of €1,000, from €3 million down to €10,000, and stops at the first
// one that fits. Only the loan is calculated, because this runs at every key you type.
function maxBid(s) {
  for (let P = 3e6; P >= 10000; P -= 1000)
    if (isWithinLimit(s, pmt(bankLoan(s, P), s.rate, s.years))) return P;
  return null;
}
