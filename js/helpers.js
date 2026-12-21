/*
  HELPERS: settings, shared memory and small tools.
  This file loads first, because all the other files use what is defined here.

  Short names you will see everywhere in the app:
    $("id")  the element of the page with that id
    o        one listing (a home or a company)
    rv(id)   your review of a listing: status, notes, "seen"...
    M()      the settings of the current section (Homes, Simulator or Companies)
    e        an event: what just happened (a tap, some typing...)
    b        the button that was tapped
    st       a status, such as "Shortlisted"

  Two bits of JavaScript that are used a lot:
    a ? b : c   means "if a, then b, otherwise c"
    a ?? b      means "a, or b if a is empty"
*/

// Statuses of a company, each with its colour (the colours are defined in style.css)
const STATUSES = [
  ["New", "var(--blue)"],
  ["Shortlisted", "var(--green)"],
  ["Contacted", "var(--purple)"],
  ["Passed", "var(--gray)"],
  ["Sold / gone", "var(--red)"],
];

// The four tabs above the list: [short name used in the code, text on screen]
const TABS = [
  ["todo", "To review"],
  ["short", "Shortlist"],
  ["closed", "Archive"],
  ["all", "All"],
];

// Listings with one of these statuses go to the Archive tab
const CLOSED = ["Passed", "Sold / gone", "Unverified"];

// The four sub-scores of a company: [name in the data file, text on screen]
const SUB = [
  ["fit", "Fit (industry/OEM)"],
  ["affordability", "Affordability"],
  ["financial_health", "Financial health"],
  ["upside", "Upside (automation/AI)"],
];

// Values already filled in on the setup screen: where your private data is stored
const DEFAULT = { owner: "AntdebrieyPro", repo: "deal_scout_data" };

// Settings of each section.
// statuses: possible statuses. short: statuses shown in the Shortlist tab.
// subs: sub-scores. label: text under the title. noun: [singular, plural].
const MODES = {
  biz: {
    statuses: STATUSES,
    short: ["Shortlisted", "Contacted"],
    subs: SUB,
    label: "Wallonia & Brussels",
    noun: ["opportunity", "opportunities"],
  },
  home: {
    statuses: [
      ["New", "var(--blue)"],
      ["Shortlisted", "var(--green)"],
      ["Visit planned", "var(--purple)"],
      ["Offer made", "var(--accent)"],
      ["Passed", "var(--gray)"],
      ["Sold / gone", "var(--red)"],
    ],
    short: ["Shortlisted", "Visit planned", "Offer made"],
    subs: [
      ["location", "Location"],
      ["value", "Price / value"],
      ["potential", "Income & potential"],
      ["condition", "Condition"],
    ],
    label: "Brussels homes",
    noun: ["property", "properties"],
  },
  sim: { statuses: [], short: [], subs: [], label: "Loan simulator", noun: ["", ""] },
};

// The app's memory while it is open. "let" means the value can change.
let opps = []; // companies
let props = []; // homes
let reviews = {}; // your statuses, notes and simulator inputs, by listing id
let tab = "todo"; // the open tab
let sort = "score"; // "score" or "new"
let sha = null; // GitHub's version code of reviews.json, needed to save it
let saveTimer = null; // waiting time before a save
let token = null; // GitHub key, only known once the PIN is entered
let updated = null; // last update of the companies file
let propsUpdated = null; // last update of the homes file

// Read a value saved on this phone. Gives d (the default) if there is nothing.
// It is needed here because the full "store" tool is only created further down.
const store0 = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch (e) {
    return d;
  }
};

// Status chosen as a filter in the Shortlist tab (null = no filter)
let stFilter = null;

// The section to open: the last one used on this phone, otherwise Homes
let mode = ["home", "sim", "biz"].includes(store0("ds_mode", "home"))
  ? store0("ds_mode", "home")
  : "home";

// The listing the Simulator page was last built for (null = not built)
let simBuilt = null;

// Settings of the current section
const M = () => MODES[mode];

// Listings of the current section
const items = () => (mode === "home" ? props : opps);

// Find an element of the page by its id
const $ = (id) => document.getElementById(id);

// Small values kept on this phone: get = read, set = save, del = delete.
// "try ... catch" means: if it fails, carry on instead of crashing.
const store = {
  get: (k, d) => {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? d;
    } catch (e) {
      return d;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  },
  del: (k) => {
    try {
      localStorage.removeItem(k);
    } catch (e) {}
  },
};
let vault = store.get("ds_vault", null); // {owner, repo, salt, iv, data} : token encrypted with the PIN

// Make a text safe to put in the page. Without this, a listing title containing
// "<" could be read as HTML code.
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

// Overall score of a listing: the average of its sub-scores, with one decimal
const score = (o) => {
  const v = Object.values(o.scores || {}).filter((x) => typeof x === "number");
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
};

// Colour of a score: green from 4, amber from 3, red below, gray if there is no score
const col = (s) =>
  s == null ? "var(--gray)" : s >= 4 ? "var(--green)" : s >= 3 ? "var(--amber)" : "var(--red)";

// Write an amount given in thousands. Example: 850 -> "€850k", 1200 -> "€1.2M"
const k = (v) =>
  v == null
    ? null
    : v >= 1000
      ? "€" + (v / 1000).toFixed(v % 1000 ? 1 : 0).replace(/\.0$/, "") + "M"
      : "€" + v + "k";

// Your review of a listing, or an empty one if you have not touched it yet
const rv = (id) => reviews[id] || {};

// Name of the website a listing comes from, found by looking at its link.
// Unknown website: show its address. No usable link: show "web".
const site = (o) => {
  const l = o.link || "";
  return /biddit/.test(l)
    ? "Biddit"
    : /zimmo/.test(l)
      ? "Zimmo"
      : /dewaele/.test(l)
        ? "Dewaele"
        : /immoweb/.test(l)
          ? "Immoweb"
          : /immovlan/.test(l)
            ? "Immovlan"
            : /cessionpro/.test(l)
              ? "CessionPro"
              : /wallonie-entreprendre/.test(l)
                ? "WE Transmission"
                : /fusacq/.test(l)
                  ? "Fusacq"
                  : /overnamemarkt|plateformedetransmission/.test(l)
                    ? "Overnamemarkt"
                    : (() => {
                        try {
                          return new URL(l).hostname.replace(/^www\./, "");
                        } catch (e) {
                          return "web";
                        }
                      })();
};

// Status of a listing: yours first, otherwise what the scout found, otherwise "New"
const statusOf = (o) =>
  rv(o.id).status || (o.gone ? "Sold / gone" : o.unverified ? "Unverified" : "New");

// Colour of a status
const stColor = (s) =>
  s === "Unverified"
    ? "var(--amber)"
    : ([...STATUSES, ...MODES.home.statuses].find((x) => x[0] === s) || [0, "var(--gray)"])[1];

// Write an amount given in euros, shortened. Example: 480000 -> "€480k"
const eur = (v) =>
  v == null
    ? null
    : "€" +
      (v >= 1e6 ? (v / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M" : Math.round(v / 1000) + "k");

// Price per m² of a home, or null if the price or the area is missing
const ppm = (o) =>
  o.price && o.living_m2
    ? "€" + Math.round(o.price / o.living_m2).toLocaleString("en-GB") + "/m²"
    : null;

// Short date. Example: "2026-03-05" -> "5 Mar".
// "T12:00" (noon) avoids landing on the wrong day because of time zones.
const dm = (d) =>
  d ? new Date(d + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";

// How a home is sold: auction dates, notary sale, or null if unknown
const sale = (o) =>
  o.sale_type === "Online auction"
    ? o.auction_start && o.auction_start > new Date().toISOString().slice(0, 10)
      ? `Auction ${dm(o.auction_start)}–${dm(o.auction_end)}`
      : `Auction ends ${dm(o.auction_end)}`
    : o.sale_type
      ? "Notary sale"
      : null;

// Yearly rent divided by the price, as a %. Shown on the home listings.
const yld = (o) =>
  o.price && o.rent_month ? (((o.rent_month * 12) / o.price) * 100).toFixed(1) + "%" : null;

// Days since the scout added a listing, or null if the date is unknown
const ageDays = (o) => {
  if (!o.added_on) return null;
  const a = new Date(String(o.added_on).slice(0, 10) + "T12:00");
  const n = new Date();
  n.setHours(12, 0, 0, 0);

  // 864e5 = 86,400,000 = the number of milliseconds in a day
  return Math.round((n - a) / 864e5);
};

// Colour of the dot on a listing: green under 3 days, orange up to 10, red after
const ageColor = (d) =>
  d == null ? "var(--accent)" : d < 3 ? "var(--green)" : d <= 10 ? "#e08a2e" : "var(--red)";

// Full date. Example: "2026-03-05" -> "5 Mar 2026"
const fmtDate = (d) =>
  d
    ? new Date(String(d).slice(0, 10) + "T12:00").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "date unknown";

// Show a short message at the bottom of the screen for 2.2 seconds (2200 ms)
function toast(t) {
  $("toast").textContent = t;
  $("toast").classList.add("on");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => $("toast").classList.remove("on"), 2200);
}
