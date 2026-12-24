/*
  HELPERS: shared memory and small tools, used by both homes and companies.
  This file loads first, because all the other files use what is defined here.
  What is only for homes is in homes/homes.js, only for companies in companies/companies.js.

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

// The four tabs above the list: [short name used in the code, text on screen]
const TABS = [
  ["todo", "To review"],
  ["short", "Shortlist"],
  ["closed", "Passed"],
  ["gone", "Gone"],
];

// Statuses of listings you are done with. "Sold / gone" goes to the Gone tab, the others to Passed.
const CLOSED = ["Passed", "Sold / gone", "Unverified"];

// Values already filled in on the setup screen: where your private data is stored
const DEFAULT = { owner: "AntdebrieyPro", repo: "deal_scout_data" };

// Settings of each section. It starts empty, and is filled when these files load:
//   homes/homes.js          adds MODES.home and MODES.sim (the Simulator)
//   companies/companies.js  adds MODES.biz
// Each section has:
// statuses: possible statuses. short: statuses shown in the Shortlist tab.
// subs: sub-scores. label: text under the title. noun: [singular, plural].
const MODES = {};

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

// Status chosen as a filter in the Shortlist tab (null = no filter)
let stFilter = null;

// The section to open: the last one used on this phone, otherwise Homes
let mode = store.get("ds_mode", "home");
if (!["home", "sim", "biz"].includes(mode)) mode = "home";

// The listing the Simulator page was last built for (null = not built)
let simBuilt = null;

// Settings of the current section
const M = () => MODES[mode];

// Listings of the current section
const items = () => (mode === "home" ? props : opps);

// Name of the app on screen: the title of the page (<title> in index.html).
// Why: these files are shared by two apps, Deal Scout and Dream. Each one shows its own name.
const appName = () => document.title || "Deal Scout";

// Find an element of the page by its id
const $ = (id) => document.getElementById(id);

// Your GitHub token, encrypted with the PIN: { owner, repo, salt, iv, data }
let vault = store.get("ds_vault", null);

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

// Sort homes or companies: best score first. Without a score: at the end.
const byBestScore = (a, b) => (score(b) ?? 0) - (score(a) ?? 0);

// Colour of a score: green from 4, amber from 3, red below, gray if there is no score
const col = (s) =>
  s == null ? "var(--gray)" : s >= 4 ? "var(--green)" : s >= 3 ? "var(--amber)" : "var(--red)";

// Your review of a listing, or an empty one if you have not touched it yet
const rv = (id) => reviews[id] || {};

// The websites we know: [how to recognise the link, name on screen]
const SITES = [
  [/biddit/, "Biddit"],
  [/zimmo/, "Zimmo"],
  [/dewaele/, "Dewaele"],
  [/latouretpetit/, "Latour & Petit"],
  [/immoweb/, "Immoweb"],
  [/immovlan/, "Immovlan"],
  [/cessionpro/, "CessionPro"],
  [/wallonie-entreprendre/, "WE Transmission"],
  [/fusacq/, "Fusacq"],
  [/overnamemarkt|plateformedetransmission/, "Overnamemarkt"],
];

// Name of the website a listing comes from, found by looking at its link.
// Unknown website: its address. No usable link: "web".
function site(o) {
  const link = o.link || "";
  const known = SITES.find(([pattern]) => pattern.test(link));
  if (known) return known[1];
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch (e) {
    return "web";
  }
}

// Status of a listing: yours first, otherwise what the scout found, otherwise "New"
const statusOf = (o) =>
  rv(o.id).status || (o.gone ? "Sold / gone" : o.unverified ? "Unverified" : "New");

// What you decided about a listing, even if it is gone now. "New" = no decision.
// Why: "Sold / gone" says what happened to the listing, not what you thought of it.
// Example: shortlisted, then you tapped "Sold / gone" -> "Shortlisted"
const decisionOf = (o) => {
  const r = rv(o.id);
  if (r.status === "Sold / gone") return r.before_gone || "New";
  return r.status || "New";
};

// Today's date, written like the dates in the data. Example: "2026-03-05"
const todayText = () => new Date().toLocaleDateString("sv-SE");

// Is the bidding period of this home finished? The last day itself still counts as open.
const auctionEnded = (o, today = todayText()) =>
  o.sale_type === "Online auction" && !!o.auction_end && o.auction_end < today;

// Is this home gone? Yes if the scout says so, if you say so, or if its auction is finished.
// Why not only the status: a home you passed keeps the status "Passed" when it is sold.
const isGone = (o, today = todayText()) =>
  !!o.gone || statusOf(o) === "Sold / gone" || auctionEnded(o, today);

// Colour of a status, found in the statuses of all the sections
function stColor(status) {
  if (status === "Unverified") return "var(--amber)";
  const all = Object.values(MODES).flatMap((section) => section.statuses);
  return all.find(([name]) => name === status)?.[1] || "var(--gray)";
}

// Number of days from one date to another. Example: "2026-03-05" to "2026-03-08" -> 3
// Why noon and Math.round: when the clock changes, a day has 23 or 25 hours instead of 24.
function daysUntil(from, to) {
  const start = new Date(from.slice(0, 10) + "T12:00");
  const end = new Date(to.slice(0, 10) + "T12:00");
  const millisecondsPerDay = 24 * 60 * 60 * 1000;
  return Math.round((end - start) / millisecondsPerDay);
}

// Days since the scout added a listing, or null if the date is unknown
const ageDays = (o) => (o.added_on ? daysUntil(o.added_on, todayText()) : null);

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

// Load a tool from the internet, only once. If it fails, the next call tries again.
// In: its name for the message, the tag ("script" or "link"), and the settings of that tag.
// Out: a promise, kept when the tool is ready.
const loadedTools = {};
function loadTool(name, tag, settings) {
  const address = settings.src || settings.href;
  loadedTools[address] ??= new Promise((done, failed) => {
    const element = document.createElement(tag);
    const onerror = () => {
      delete loadedTools[address];
      element.remove();
      failed(new Error(name + " could not load"));
    };
    Object.assign(element, settings, { onload: done, onerror });
    document.head.appendChild(element);
  });
  return loadedTools[address];
}
