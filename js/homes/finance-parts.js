/*
  FINANCE PARTS: which figures of a simulation belong together, in which order, and under which name.
  The Finance tab of Dream and the PDF both read this list, so they always show the same thing.

  The figures themselves are calculated in simulator-math.js.
  Short names: s = the inputs (null = still empty), c = the results, k = the name of one input.
*/

// The six parts of the page, chosen by Antoine: [id, name on screen]
const FINANCE_PARTS = [
  ["costs", "Costs"],
  ["cash", "Cash"],
  ["bank", "Bank"],
  ["rent", "Rent"],
  ["index", "Index"],
  ["return", "Return"],
];

// ---------- The lines of each part ----------
//
// Each line: [the start of its title in simGroups or simBoxes, the form that a tap opens].
// Why the start: some titles contain a figure, such as "Contingency 15%".
// Without a form, the figure is only a result. A new figure of the simulator must be added here.
// large = the figure at the top, written in the same way.
const FINANCE_LINES = {
  // In the order in which the total is made. The last two are not part of it.
  costs: {
    large: ["Total project cost"],
    lines: [
      ["Bid / price", "price"],
      ["Registration duties", "duties"],
      ["Notary & fees", "notary"],
      ["Works budget", "works"],
      ["Contingency", "works"],
      ["Grants", "works"],
      ["Works, all-in", "works"],
      ["Mortgage deed costs", "deed"],
      ["Duration", "works"],
      ["Costs during works", "works"],
    ],
  },
  // The cash: yours and the family's. What the bank lends is in Bank.
  cash: {
    large: ["Total cash"],
    lines: [
      ["Own cash in", "cash"],
      ["Family loan", "family"],
      ["Family / month", "family"],
    ],
  },
  // The deed costs are not in the total: they are part of the project cost, so already paid with
  // your cash and the amount borrowed.
  bank: {
    large: ["Total to pay back"],
    lines: [
      ["Amount borrowed", "bank"],
      ["Interest rate", "bank"],
      ["Bank interest", "bank"],
      ["Mortgage deed costs", "deed"],
      ["Bank / month", "bank"],
      ["Bank vs your limit", "bank"],
    ],
  },
  rent: {
    large: ["Rent / month", "rent"],
    lines: [
      ["Rent / year", "rent"],
      ["Vacancy", "rent"],
      ["Tax & insurance", "running"],
      ["Net rent"],
      ["Rent covers"],
      ["Net rental yield"],
    ],
  },
  // How the value, the rent and the costs are expected to grow. Return is calculated with it.
  index: {
    large: ["Value growth", "growth"],
    lines: [
      ["Property value growth", "growth"],
      ["Rent & cost indexation", "growth"],
      ["Stock market return", "growth"], // only to compare: it is in the ⓘ of Return and the PDF
    ],
  },
  // Only the large figure: the table of the next 20 years, under it, says the rest
  return: { large: ["ROI on investment"], lines: [] },
};

// The % you chose, shown next to the title of its line. Example: "Notary & fees 1.6%".
// The simulator already does it for the vacancy and the contingency.
// Empty duties are the legal ones, and an empty notary field of Biddit is its fixed scale.
const LINE_PERCENT = {
  "Registration duties": (s) => s.reg ?? REG * 100,
  "Notary & fees": (s) =>
    s.sale === "auction" ? (s.notaryA ?? (s.bid ? bidditNotary(s.bid) : null)) : s.notary,
  "Mortgage deed costs": (s) => s.deed,
  "Family loan": (s) => s.famRate,
};

// ---------- What is still empty ----------
//
// The same inputs, ready to calculate: what is empty counts as 0.
// Two may stay empty, because the simulator then uses the legal duties and the scale of Biddit.
function forMath(s) {
  const ready = { ...s };
  for (const k in SIM0) if (k !== "reg" && k !== "notaryA") ready[k] ??= 0;
  return ready;
}

// What a figure needs before it means something: [the start of its title, the test].
// Before that, the page shows a dash: €0 would look like a result. The others need the price.
const isFilled = (s, ...names) => names.every((k) => s[k] != null);
const isLoanReady = (s, c) => s.bid > 0 && (!c.bank || (s.years > 0 && isFilled(s, "rate")));
// No works at all (0): then the contingency and the duration are known too, they are 0.
const noWorks = (s) => s.works === 0;
const FIGURE_NEEDS = [
  // Biddit has its own fixed scale, so its notary fees are known without typing anything
  ["Notary", (s) => s.bid > 0 && (s.sale === "auction" || isFilled(s, "notary"))],
  ["Mortgage deed", (s, c) => isLoanReady(s, c) && isFilled(s, "deed")],
  ["Own cash", (s) => isFilled(s, "own")],
  ["Family loan", (s) => isFilled(s, "fam")],
  ["Family / month", (s) => s.fam === 0 || isFilled(s, "fam", "famY")],
  ["Works", (s) => isFilled(s, "works")],
  ["Contingency", (s) => noWorks(s) || isFilled(s, "works", "cont")],
  ["Grants", (s) => noWorks(s) || isFilled(s, "grant")],
  ["Duration", (s) => noWorks(s) || isFilled(s, "wm")],
  ["Costs during", (s) => noWorks(s) || isFilled(s, "wm")],
  ["Bank vs", (s, c) => isLoanReady(s, c) && isFilled(s, "cap")],
  ["Interest rate", (s) => isFilled(s, "rate")],
  ["Total cash", (s) => isFilled(s, "own", "fam")],
  ["Total to pay", isLoanReady],
  ["Bank /", isLoanReady],
  ["Bank interest", isLoanReady],
  ["Property value growth", (s) => isFilled(s, "grow")],
  ["Rent & cost", (s) => isFilled(s, "idx")], // before "Rent": the first match counts
  ["Rent covers", (s, c) => isLoanReady(s, c) && isFilled(s, "coloc")],
  ["Rent", (s) => isFilled(s, "coloc")],
  ["Vacancy", (s) => s.coloc === 0 || isFilled(s, "coloc", "vac")],
  ["Net rental", (s) => s.bid > 0 && isFilled(s, "coloc")],
  ["Net rent", (s) => isFilled(s, "coloc")],
  ["Tax &", (s) => isFilled(s, "tax") || isFilled(s, "ins")],
  ["Value growth", (s) => s.bid > 0 && isFilled(s, "grow")],
  ["Stock", (s) => isFilled(s, "stock")],
  ["ROI on", isLoanReady],
  ["ROI 10", isLoanReady],
];
function isFigureReady(title, s, c) {
  const rule = FIGURE_NEEDS.find(([start]) => title.startsWith(start));
  return rule ? rule[1](s, c) : s.bid > 0;
}

// ---------- The monthly payments ----------
//
// What you pay per month, in total and for each part. Negative = you pay, positive = left over.
// In: the results, and withRent = is the house rented?
function monthlyAmounts(c, withRent) {
  if (withRent) return { total: -c.after, bank: c.rb, family: c.rf, costs: c.rc };
  return { total: -c.y1, bank: -c.pay, family: -c.famPay, costs: c.ncNo };
}

// ---------- Finding a figure ----------
//
// A function that finds a figure by the start of its title. It gives [title, value].
// The title contains the % you chose, if there is one.
function figureFinder(s, c) {
  const ready = forMath(s);
  const groups = simGroups(ready, c, ready.bid, maxBid(ready), eurF, false);
  const figures = [
    ["Total cash", eurF(ready.own + ready.fam)],
    ["Total to pay back", eurF(c.bank + c.interest)],
    ["Amount borrowed", eurF(c.bank)],
    ["Interest rate", (+ready.rate).toFixed(2) + "% /y"],
    [SIM_FIELDS.grow[0], +ready.grow + "% /y"],
    [SIM_FIELDS.idx[0], +ready.idx + "% /y"],
    [SIM_FIELDS.stock[0], +ready.stock + "% /y"],
    ...simBoxes(c),
    ...groups.flatMap(([, boxes]) => boxes),
  ];
  return (start) => {
    const [title, value] = figures.find(([name]) => name.startsWith(start));
    const percent = LINE_PERCENT[start]?.(s);
    const text = percent == null ? title : title.replace(start, `${start} ${+percent}%`);
    return [text, isFigureReady(title, s, c) ? value : "–"];
  };
}
