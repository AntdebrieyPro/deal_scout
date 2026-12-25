/*
  NEEDS: compares a home with what you need. The panel where you choose your needs is in my-search.js.

  Each need is "met", "not met" or "unknown". A missing figure is unknown, never "not met":
  otherwise a good home would look bad only because its listing is incomplete.
  The needs never change the score of the scout, and they never hide a home.

  Uses js/homes/places.js for the neighbourhoods. Short name: o = one home.
*/

// The needs have their own record in reviews.json, like the coup de coeur (see home-page.js)
const NEEDS_KEY = "dream:needs";

// Your needs. A need that is empty is off: it is not counted.
const myNeeds = () => ({
  maxPrice: null,
  communes: [],
  areas: [], // neighbourhoods
  types: [],
  minArea: null,
  minBedrooms: null,
  twoUnits: false,
  ...rv(NEEDS_KEY),
});

// Did you choose at least one need?
function hasNeeds() {
  const { maxPrice, communes, areas, types, minArea, minBedrooms, twoUnits } = myNeeds();
  const lists = [...communes, ...areas, ...types];
  return Boolean(lists.length || maxPrice || minArea || minBedrooms || twoUnits);
}

// ---------- What you can choose ----------
//
// The three types the scout writes in the data
const TYPE_CHOICES = ["House", "Rental building", "Mixed-use"];

// The neighbourhoods. Some have two names at the same place, such as Stéphanie and Louise:
// only the first one is offered. From A to Z.
const AREA_CHOICES = NEIGHBOURHOODS.filter(([, lat, lng], i) => {
  const first = NEIGHBOURHOODS.findIndex((other) => other[1] === lat && other[2] === lng);
  return first === i;
})
  .map(([name]) => name)
  .sort((a, b) => a.localeCompare(b));

// The communes of your homes, and those you already chose, from A to Z
function communeChoices() {
  const found = props.map((o) => communeName(o.commune)).filter((name) => COMMUNE_BORDERS[name]);
  return [...new Set([...found, ...myNeeds().communes])].sort((a, b) => a.localeCompare(b));
}

// ---------- Reading what you type ----------
//
// The first whole number in a text, or null. Zero counts as empty.
// Example: "700,000" -> 700000. "120 m²" -> 120
function readNumber(text) {
  // Remove what separates the thousands: a space, a dot or a comma before 3 digits
  const joined = String(text).replace(/(\d)[\s.,'](?=\d{3}(\D|$))/g, "$1");
  const digits = joined.match(/\d+/);
  return digits ? Number(digits[0]) || null : null;
}

// A price in euros. Below 10,000, it means thousands. Example: "700" or "700k" -> 700000
function readPrice(text) {
  const price = readNumber(text);
  return price && price < 10000 ? price * 1000 : price;
}

// ---------- Comparing ----------
//
// Compare one figure of a home. isEnough = the test it must pass.
// In: a value that can be missing, or a text such as "several". Out: the result.
function compareFigure(value, isEnough) {
  const figure = Number(value);
  if (!figure) return "unknown";
  return isEnough(figure) ? "met" : "not met";
}

// Is this an auction where you can still bid?
const isOpenAuction = (o) => o.sale_type === "Online auction" && !isGone(o);

// The price. During an auction the bids can still go up, so a price below your limit proves
// nothing yet: unknown. A price above it is already too high.
function comparePrice(o, highest) {
  const result = compareFigure(o.price, (price) => price <= highest);
  return isOpenAuction(o) && result === "met" ? "unknown" : result;
}

// The type. A text that is not one of the three types is unknown.
function compareType(o, types) {
  if (!TYPE_CHOICES.includes(o.type)) return "unknown";
  return types.includes(o.type) ? "met" : "not met";
}

// A home belongs to a neighbourhood up to this distance from its centre, in metres.
// Why a distance: the app knows the centre of each neighbourhood, not its borders.
const AREA_METRES = 500;

// Distance between two places, in metres. One degree of latitude is about 111,320 metres.
function metresBetween(a, b) {
  const down = (a.lat - b.lat) * 111320;
  const across = (a.lng - b.lng) * 111320 * LNG_RATIO;
  return Math.hypot(down, across);
}

// The neighbourhood: named in the listing, or close enough to its centre
function compareAreas(o, areas) {
  if (areas.some((name) => isNamedIn(o, name))) return "met";

  // Only the commune is known: the home could be anywhere in it
  const place = placeOf(o);
  if (place.lat == null || (place.approximate && !neighbourhoodOf(o))) return "unknown";

  const centres = NEIGHBOURHOODS.filter(([name]) => areas.includes(name));
  const isNear = centres.some(([, lat, lng]) => metresBetween(place, { lat, lng }) <= AREA_METRES);
  return isNear ? "met" : "not met";
}

// The place: one of your communes or one of your neighbourhoods is enough
function comparePlace(o, communes, areas) {
  const results = [];
  if (communes.length) {
    const isChosen = communes.includes(communeName(o.commune));
    results.push(!o.commune ? "unknown" : isChosen ? "met" : "not met");
  }
  if (areas.length) results.push(compareAreas(o, areas));
  if (results.includes("met")) return "met";
  return results.includes("unknown") ? "unknown" : "not met";
}

// Compare home o with each need that is on.
// Out: a list of { name: what you need, value: what the home has, result }
function checkNeeds(o) {
  const needs = myNeeds();
  const checks = [];
  const add = (name, value, result) => checks.push({ name, value: value || "Unknown", result });

  if (needs.maxPrice) {
    const result = comparePrice(o, needs.maxPrice);
    const price = o.price_label || eur(o.price);
    const isOpenBid = price && result === "unknown";
    add(`Up to ${eur(needs.maxPrice)}`, isOpenBid ? price + ", auction still open" : price, result);
  }
  if (needs.communes.length || needs.areas.length) {
    const result = comparePlace(o, needs.communes, needs.areas);
    const where = [...new Set([o.area, communeName(o.commune)])].filter(Boolean).join(", ");
    add([...needs.areas, ...needs.communes].join(" or "), o.area || o.commune ? where : "", result);
  }
  if (needs.types.length) add(needs.types.join(" or "), o.type, compareType(o, needs.types));
  if (needs.minArea) {
    const result = compareFigure(o.living_m2, (area) => area >= needs.minArea);
    add(`At least ${needs.minArea} m²`, o.living_m2 ? o.living_m2 + " m²" : "", result);
  }
  if (needs.minBedrooms) {
    const result = compareFigure(o.bedrooms, (count) => count >= needs.minBedrooms);
    const noun = needs.minBedrooms === 1 ? "bedroom" : "bedrooms";
    add(`At least ${needs.minBedrooms} ${noun}`, o.bedrooms, result);
  }
  if (needs.twoUnits)
    add(
      "At least 2 units",
      o.units,
      compareFigure(o.units, (n) => n >= 2),
    );
  return checks;
}

// ---------- On the screen ----------
//
// How many needs home o meets. Example: { met: 4, unknown: 1, total: 6 }
function countNeeds(o) {
  const results = checkNeeds(o).map((check) => check.result);
  const count = (result) => results.filter((x) => x === result).length;
  return { met: count("met"), unknown: count("unknown"), total: results.length };
}

// The short text for a card. Example: "Fits 4 of 6, 1 unknown". Empty without any need.
function fitText(o) {
  const { met, unknown, total } = countNeeds(o);
  if (!total) return "";
  return `Fits ${met} of ${total}` + (unknown ? `, ${unknown} unknown` : "");
}

// Green ("all") only when every need is met: an unknown one could still disappoint you
function fitLook(o) {
  const { met, total } = countNeeds(o);
  return total && met === total ? "all" : "";
}

// The sign in front of each need. The word is for screen readers.
const SIGNS = { met: "✓", "not met": "✕", unknown: "?" };

// The needs on the page of a home, one line each. Empty without any need.
function needsHtml(o) {
  const checks = checkNeeds(o);
  if (!checks.length) return "";
  const lines = checks.map(
    ({ name, value, result }) => `<li class="${result.replace(" ", "-")}">
      <i role="img" aria-label="${result}">${SIGNS[result]}</i>
      <span>${esc(name)}</span><b>${esc(value)}</b></li>`,
  );
  return `<h3>My needs</h3><p class="muted ${fitLook(o)}">${fitText(o)}</p>
    <ul class="needs">${lines.join("")}</ul>`;
}
