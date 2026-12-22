/*
  HOMES: what is only for homes: statuses, sub-scores, and the figures on a card.
  The detail panel is in home-detail.js. The simulator is in the simulator files.
  Uses MODES from core/helpers.js. o = one home.
*/

// Settings of the Homes section (each setting is explained at MODES in core/helpers.js)
MODES.home = {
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
};

// Settings of the Simulator section. It has no list of cards, so most are empty.
MODES.sim = { statuses: [], short: [], subs: [], label: "Loan simulator", noun: ["", ""] };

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

// The small figures on a home's card: [title, value]. A missing value is null.
const homeChips = (o) => [
  ["", o.price_label || eur(o.price)],
  ["", o.living_m2 ? o.living_m2 + " m²" : null],
  ["", ppm(o)],
  ["", o.units > 1 ? o.units + " units" : o.bedrooms ? o.bedrooms + " bed" : null],
  ["Yield", yld(o)],
  ["", sale(o)],
];

// The line under the title on a home's card. Example: "House · Ixelles"
const homeSubtitle = (o) => esc(o.type) + " · " + esc(o.area || o.commune);
