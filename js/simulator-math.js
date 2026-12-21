/* ---------- financial simulator (homes) ---------- */
// Biddit fixed-fee scale for Brussels (registration 12.5% + notary + costs), from the notary's sale conditions (art. 25)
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
const ABAT_CAP = 600000;
const ABAT_BASE = 200000;
const REG = 0.125; // Brussels first-home allowance: no duties on the first €200k if price ≤ €600k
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
const SIM0 = {
  own: 100000,
  fam: 0,
  famY: 20,
  famRate: 0,
  rate: 3.3,
  years: 25,
  cap: 2500,
  deed: 2,
  grow: 2,
  idx: 2,
  stock: 7,
  bid: 0,
  works: 0,
  cont: 15,
  grant: 0,
  wm: 12,
  tax: 3000,
  ins: 1500,
  util: 150,
  coloc: 0,
  vac: 5,
  abat: true,
  sale: "private",
  reg: 12.5,
  notary: 1.6,
  notaryA: null,
};
const eurF = (v) => (v < 0 ? "−" : "") + "€" + Math.round(Math.abs(v)).toLocaleString("en-GB");
function simState(o) {
  const s = { ...SIM0, ...(rv("_finance").sim || {}), ...(rv(o.id).sim || {}) };
  if (!rv(o.id).sim) {
    s.bid = o.price || 0;
    s.sale =
      o.sale_type === "Online auction" || /biddit/.test(o.link || "") ? "auction" : "private";
  }
  return s;
}
// Biddit scale minus the 12.5% registration duty = notary, Biddit and admin part of the fixed fee
function bidditNotary(P) {
  const r = (BIDDIT_FEES.find((f) => P <= f[0]) || BIDDIT_FEES[BIDDIT_FEES.length - 1])[1];
  return Math.round((r * 100 - REG * 100) * 100) / 100;
}
// monthly payment of a loan (amount, yearly rate %, years); 0 when there is nothing to repay or no length
function pmt(amount, ratePct, years) {
  const i = ratePct / 1200;
  const n = Math.round(years * 12);
  if (!(amount > 0) || !(n > 0)) return 0;
  return i ? (amount * i) / (1 - Math.pow(1 + i, -n)) : amount / n;
}
function simCalc(s, P) {
  const ab = s.abat && P <= ABAT_CAP;
  const regPct = s.reg ?? 12.5;
  const regC = (regPct / 100) * Math.max(0, P - (ab ? ABAT_BASE : 0));
  const notPct =
    s.sale === "auction" ? (s.notaryA != null ? s.notaryA : bidditNotary(P)) : s.notary;
  const notC = (P * notPct) / 100;
  const fees = regC + notC;
  const worksT = s.works * (1 + s.cont / 100) - s.grant;
  const wm = Math.max(0, s.wm);
  const carry = ((s.tax + s.ins) * wm) / 12 + s.util * wm; // paid monthly, not financed
  const need = P + fees + worksT;
  const bank = Math.max(0, (need - s.own - s.fam) / (1 - s.deed / 100));
  const deedC = (bank * s.deed) / 100;
  const n = s.years * 12;
  const pay = pmt(bank, s.rate, s.years);
  const fi = (s.famRate || 0) / 1200;
  const fn = (s.famY || 0) * 12;
  const famPay = pmt(s.fam, s.famRate || 0, s.famY || 0);
  let fb = s.fam;
  let famInt1 = 0;
  for (let k = 0; k < 12 && fb > 0 && fn; k++) {
    const it = fb * fi;
    famInt1 += it;
    fb -= famPay - it;
  }
  const total = need + deedC;
  const running = (s.tax + s.ins) / 12;
  const rentEff = s.coloc * (1 - (s.vac || 0) / 100); // rent after vacancy (vide locatif)
  const y1 = pay + famPay + running + s.util;
  const after = pay + famPay + running - rentEff;
  // the full rent pays the bank first, then the family loan, then the costs (tax, insurance and vacancy)
  const vacM = s.coloc - rentEff;
  const r1 = Math.max(0, s.coloc - pay);
  const r2 = Math.max(0, r1 - famPay);
  const rb = -Math.max(0, pay - s.coloc);
  const rf = -Math.max(0, famPay - r1);
  const rc = r2 - running - vacM;
  const ncNo = -(running + s.util); // signed: negative = you pay, positive = rent left over
  return {
    fees,
    regC,
    notC,
    notPct,
    ab,
    worksT,
    carry,
    bank,
    deedC,
    total,
    pay,
    famPay,
    running,
    y1,
    after,
    rb,
    rf,
    rc,
    ncNo,
    interest: pay ? pay * n - bank : 0,
    ok: pay <= s.cap + 0.5,
    rentEff,
    vacY: (s.coloc - rentEff) * 12,
    revY: s.coloc * 12,
    yieldT: total ? ((s.coloc * 12) / total) * 100 : 0,
    cover: pay + famPay ? (rentEff / (pay + famPay)) * 100 : 0,
    ...(() => {
      const R = simReturns(s, P, worksT, total, bank, rentEff, running);
      // all cash you put in: own cash + what you pay out of pocket during the works + the first rented year
      return { ...R, famInt1 };
    })(),
  };
}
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
// yearly returns once rented: net rent (after vacancy, tax, insurance) + value growth of the property (price + works)
function simReturns(s, P, worksT, total, bank, rentEff, running) {
  const netRent = rentEff * 12 - running * 12;
  const growth = ((P + worksT) * (s.grow || 0)) / 100;
  let bal = bank;
  let int1 = 0;
  const i = s.rate / 1200;
  const pay = pmt(bank, s.rate, s.years);
  for (let k = 0; k < 12 && bal > 0; k++) {
    const it = bal * i;
    int1 += it;
    bal -= pay - it;
  }
  return { netRent, growth, int1, netYield: total ? (netRent / total) * 100 : 0 };
}
// the four blocks of figures under the summary, shared by the app and the PDF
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
// month-by-month projection: loan balances, property value, cash put in, and yearly returns (IRR) on your cash and on the total cash
function simProject(s, P, c, years, at) {
  const n = s.years * 12;
  const i = s.rate / 1200;
  const fn = (s.famY || 0) * 12;
  const fi = (s.famRate || 0) / 1200;
  const wm = Math.max(0, s.wm);
  const g = (s.grow || 0) / 100;
  let bank = c.bank;
  let fam = s.fam || 0;
  let myCash = s.own;
  let totCash = s.own + (s.fam || 0);
  let inWorks = 0;
  let inRented = 0;
  let rentSum = 0;
  let costSum = 0;
  let intSum = 0;
  let totBack = 0;
  let myBack = 0;
  let out = {};
  const ix = (s.idx || 0) / 100;
  const vf = s._vf || 1;
  const my = [-s.own];
  const tot = [-(s.own + (s.fam || 0))];
  for (let m = 1; m <= years * 12; m++) {
    const bp = m <= n && bank > 0.5 ? Math.min(c.pay, bank * (1 + i)) : 0;
    const fp = m <= fn && fam > 0.5 ? Math.min(c.famPay, fam * (1 + fi)) : 0;
    intSum += bp ? bank * i : 0;
    bank = bank * (1 + i) - bp;
    fam = fam * (1 + fi) - fp;
    const up = Math.pow(1 + ix, Math.floor((m - 1) / 12)); // rent and costs indexed once a year
    const works = m <= wm;
    const costs = (c.running + (works ? s.util : 0)) * up;
    const rent = works ? 0 : c.rentEff * up;
    const mine = bp + fp + costs - rent; // what leaves your pocket this month (negative = surplus)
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
    if (m % 12 === 0) {
      const y = m / 12;
      const value = (P + c.worksT) * vf * Math.pow(1 + g, y);
      const nw = value - bank - fam;
      const want = !at || at.includes(y);
      // yearly return (IRR): the monthly rate at which the money in and out balances, searched between -20% and +20% a month
      const irr = (cf) => {
        if (!want) return null;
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
        return (Math.pow(1 + (lo + hi) / 2, 12) - 1) * 100;
      };
      const spent = c.total + intSum + costSum;
      const ourEnd = value - bank + totBack; // what the family has at the end: home value − bank loan left + rent left over received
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
        roi: totCash > 0 ? (ourEnd / totCash - 1) * 100 : null,
        totGain: value - bank + totBack - totCash,
        inWorks,
        inRented,
        myBack,
        gain: nw + myBack - myCash,
        rMy: irr([...my.slice(0, -1), my[my.length - 1] + value - bank - fam]),
        rTot: irr([...tot.slice(0, -1), tot[tot.length - 1] + value - bank]),
      };
    }
  }
  return out;
}
function simTenYears(s, P, c) {
  const k = (v) =>
    Math.abs(v) < 500
      ? "€0"
      : (v < 0 ? "−" : "") + "€" + Math.round(Math.abs(v) / 1000).toLocaleString("en-GB") + "k";
  const pr = simProject(s, P, c, 20, [1, 5, 10, 20]);
  const ys = [1, 5, 10, 20].filter((y) => pr[y]);
  const pct = (v) => (v == null ? "–" : v.toFixed(1) + "%");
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
let simLast = null;
function maxBid(s) {
  let best = null;
  for (let P = 10000; P <= 3e6; P += 1000) if (simCalc(s, P).ok) best = P;
  return best;
}
