/*
  COMPANIES: what is only for companies: statuses, sub-scores, and the figures on a card.
  The detail panel is in company-detail.js.
  Uses MODES from core/helpers.js. o = one company.
*/

// Statuses of a company, each with its colour (the colours are defined in style.css)
const COMPANY_STATUSES = [
  ["New", "var(--blue)"],
  ["Shortlisted", "var(--green)"],
  ["Contacted", "var(--purple)"],
  ["Passed", "var(--gray)"],
  ["Sold / gone", "var(--red)"],
];

// The four sub-scores of a company: [name in the data file, text on screen]
const COMPANY_SCORES = [
  ["fit", "Fit (industry/OEM)"],
  ["affordability", "Affordability"],
  ["financial_health", "Financial health"],
  ["upside", "Upside (automation/AI)"],
];

// Settings of the Companies section (each setting is explained at MODES in core/helpers.js)
MODES.biz = {
  statuses: COMPANY_STATUSES,
  short: ["Shortlisted", "Contacted"],
  subs: COMPANY_SCORES,
  label: "Wallonia & Brussels",
  noun: ["opportunity", "opportunities"],
};

// Write an amount given in thousands. Example: 850 -> "€850k", 1200 -> "€1.2M"
const k = (v) =>
  v == null
    ? null
    : v >= 1000
      ? "€" + (v / 1000).toFixed(v % 1000 ? 1 : 0).replace(/\.0$/, "") + "M"
      : "€" + v + "k";

// The small figures on a company's card: [title, value]. A missing value is null.
const companyChips = (o) => [
  ["Price", o.price_label || k(o.price_k)],
  ["Revenue", o.revenue_label || k(o.revenue_k)],
  ["EBITDA", o.ebitda_label || k(o.ebitda_k)],
];

// The line under the title on a company's card. Example: "Metalwork · Liège"
const companySubtitle = (o) => esc(o.sector) + " · " + esc(o.location);
