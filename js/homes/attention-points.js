/*
  ATTENTION POINTS: the main points of a simulation, for someone who sees it for the first time.
  Both PDFs of a simulation show them at the top.

  Each point is one short sentence and a look:
    warn = needs attention (orange), good = a strong point (green), note = what it is based on (gray)
  Nothing new is calculated: the figures come from simulator-math.js and finance-parts.js.
  A point is left out as long as its figures are not filled in.

  Short names: s = the inputs (null = still empty), c = the results.
*/

// The problems that the app warns about too (simProblems), in one line each
const PROBLEM_POINTS = {
  loan: ({ percent }) =>
    `The bank loan is ${percent}% of price + works. Belgian banks usually lend at most about 90%.`,
  cash: ({ own, upfront }) =>
    `Own cash (${own}) does not cover the duties, notary and mortgage deed (${upfront}).`,
  allowance: ({ price, lost, limit }) =>
    `At ${price} you lose the ${lost} allowance. Exactly ${limit} is cheaper overall.`,
};

// The inputs that change the result a lot, with their name in a sentence
const POINT_INPUTS = [
  ["own", "own cash"],
  ["fam", "family loan"],
  ["rate", "bank rate"],
  ["years", "loan length"],
  ["deed", "mortgage deed"],
  ["works", "works"],
  ["coloc", "rent"],
  ["tax", "property tax"],
  ["ins", "insurance"],
  ["grow", "value growth"],
];
const MOST_NAMES = 5; // more names would not fit on one line

const warnPoint = (text) => ({ look: "warn", text });
const goodPoint = (text) => ({ look: "good", text });

// The bank payment and the limit chosen in Finance
function limitPoint(s, c) {
  if (!c.bank || !s.cap || !isLoanReady(s, c)) return null;
  const payment = `The bank payment of ${eurF(c.pay)} a month is`;
  if (isWithinLimit(s, c.pay)) return goodPoint(`${payment} within the limit of ${eurF(s.cap)}.`);
  return warnPoint(`${payment} ${eurF(c.pay - s.cap)} above the limit of ${eurF(s.cap)}.`);
}

// Does the rent pay for everything?
function rentPoint(s, c) {
  if (!s.coloc || !isLoanReady(s, c)) return null;
  const { total } = monthlyAmounts(c, true);
  const amount = eurF(Math.abs(total));
  if (total < -0.5)
    return warnPoint(`The rent does not cover everything: ${amount} a month to add.`);
  return goodPoint(`The rent covers the loans and the costs: ${amount} a month left over.`);
}

// The return next to the stock market, which is the other thing the cash could do
function returnPoint(s, c) {
  if (s.stock == null || c.r10Tot == null || !isLoanReady(s, c)) return null;
  const isBetter = c.r10Tot >= s.stock;
  const side = isBetter ? "at least as good as" : "below";
  const text = `ROI on investment is ${rateText(c.r10Tot)} a year over 10 years, ${side} the stock market (${+s.stock}%).`;
  return isBetter ? goodPoint(text) : warnPoint(text);
}

// Old houses bring surprises: works without a reserve look cheaper than they are
function contingencyPoint(s) {
  if (!s.works || s.cont) return null;
  return warnPoint(`No reserve for surprises in the works (${eurF(s.works)}).`);
}

// What is still empty counts as 0, so the result can look better than it is
function emptyPoint(s) {
  const names = POINT_INPUTS.filter(([k]) => s[k] == null).map(([, name]) => name);
  if (!names.length) return null;
  const others = names.length - MOST_NAMES;
  const end = others > 0 ? ` and ${others} more` : "";
  return warnPoint(
    `Not filled in yet, so counted as 0: ${names.slice(0, MOST_NAMES).join(", ")}${end}.`,
  );
}

// The expectations behind the figures: nobody knows them for certain
function basisPoint(s, c) {
  const parts = [
    c.bank && s.rate != null && s.years && `a bank rate of ${+s.rate}% for ${s.years} years`,
    s.grow != null && `value growth of ${+s.grow}% a year`,
    s.idx != null && `rent and costs rising ${+s.idx}% a year`,
  ].filter(Boolean);
  return parts.length ? { look: "note", text: `Based on ${parts.join(", ")}.` } : null;
}

// All the points: first what needs attention, then the strong points, then what it is based on.
// Out: [{ look, text }], empty without a price.
function attentionPoints(s, c) {
  if (!s.bid) return [];
  // As in the app: too early to warn about the loan before the cash is known
  const problems = isFilled(s, "own") ? simProblems(forMath(s), c) : [];
  const points = [
    ...problems.map((problem) => warnPoint(PROBLEM_POINTS[problem.kind](problem))),
    limitPoint(s, c),
    rentPoint(s, c),
    returnPoint(s, c),
    contingencyPoint(s),
    emptyPoint(s),
    basisPoint(s, c),
  ].filter(Boolean);
  return ["warn", "good", "note"].flatMap((look) => points.filter((point) => point.look === look));
}
