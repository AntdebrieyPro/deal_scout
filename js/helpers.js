const STATUSES = [
  ["New", "var(--blue)"],
  ["Shortlisted", "var(--green)"],
  ["Contacted", "var(--purple)"],
  ["Passed", "var(--gray)"],
  ["Sold / gone", "var(--red)"],
];
const TABS = [
  ["todo", "To review"],
  ["short", "Shortlist"],
  ["closed", "Archive"],
  ["all", "All"],
];
const CLOSED = ["Passed", "Sold / gone", "Unverified"];
const SUB = [
  ["fit", "Fit (industry/OEM)"],
  ["affordability", "Affordability"],
  ["financial_health", "Financial health"],
  ["upside", "Upside (automation/AI)"],
];
const DEFAULT = { owner: "AntdebrieyPro", repo: "deal_scout_data" };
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
let opps = [];
let props = [];
let reviews = {};
let tab = "todo";
let sort = "score";
let sha = null;
let saveTimer = null;
let token = null;
let updated = null;
let propsUpdated = null;
const store0 = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch (e) {
    return d;
  }
};
let stFilter = null;
let mode = ["home", "sim", "biz"].includes(store0("ds_mode", "home"))
  ? store0("ds_mode", "home")
  : "home";
let simBuilt = null;
const M = () => MODES[mode];
const items = () => (mode === "home" ? props : opps);
const $ = (id) => document.getElementById(id);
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

const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const score = (o) => {
  const v = Object.values(o.scores || {}).filter((x) => typeof x === "number");
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
};
const col = (s) =>
  s == null ? "var(--gray)" : s >= 4 ? "var(--green)" : s >= 3 ? "var(--amber)" : "var(--red)";
const k = (v) =>
  v == null
    ? null
    : v >= 1000
      ? "€" + (v / 1000).toFixed(v % 1000 ? 1 : 0).replace(/\.0$/, "") + "M"
      : "€" + v + "k";
const rv = (id) => reviews[id] || {};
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
const statusOf = (o) =>
  rv(o.id).status || (o.gone ? "Sold / gone" : o.unverified ? "Unverified" : "New");
const stColor = (s) =>
  s === "Unverified"
    ? "var(--amber)"
    : ([...STATUSES, ...MODES.home.statuses].find((x) => x[0] === s) || [0, "var(--gray)"])[1];
const eur = (v) =>
  v == null
    ? null
    : "€" +
      (v >= 1e6 ? (v / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M" : Math.round(v / 1000) + "k");
const ppm = (o) =>
  o.price && o.living_m2
    ? "€" + Math.round(o.price / o.living_m2).toLocaleString("en-GB") + "/m²"
    : null;
const dm = (d) =>
  d ? new Date(d + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
const sale = (o) =>
  o.sale_type === "Online auction"
    ? o.auction_start && o.auction_start > new Date().toISOString().slice(0, 10)
      ? `Auction ${dm(o.auction_start)}–${dm(o.auction_end)}`
      : `Auction ends ${dm(o.auction_end)}`
    : o.sale_type
      ? "Notary sale"
      : null;
const yld = (o) =>
  o.price && o.rent_month ? (((o.rent_month * 12) / o.price) * 100).toFixed(1) + "%" : null;
// days since the scout added a listing (from its added_on date), or null when unknown
const ageDays = (o) => {
  if (!o.added_on) return null;
  const a = new Date(String(o.added_on).slice(0, 10) + "T12:00");
  const n = new Date();
  n.setHours(12, 0, 0, 0);
  return Math.round((n - a) / 864e5);
};
const ageColor = (d) =>
  d == null ? "var(--accent)" : d < 3 ? "var(--green)" : d <= 10 ? "#e08a2e" : "var(--red)";
const fmtDate = (d) =>
  d
    ? new Date(String(d).slice(0, 10) + "T12:00").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "date unknown";

function toast(t) {
  $("toast").textContent = t;
  $("toast").classList.add("on");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => $("toast").classList.remove("on"), 2200);
}
