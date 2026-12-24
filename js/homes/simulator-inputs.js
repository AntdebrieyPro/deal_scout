/*
  SIMULATOR INPUTS: the fields of the simulator: their titles, reading what you type, and saving.
  Two pages use it: simulator-page.js in the current app, and finance.js in Dream.
  Both also share simulator-math.js, so the same inputs always give the same figures.

  Short names: s = your inputs, k = the name of one input (see SIM0), o = the linked home.
*/

// The title and the unit of each field
const SIM_FIELDS = {
  bid: ["Bid / price", "€"],
  works: ["Works incl. architect & VAT", "€"],
  coloc: ["Expected rent once rented", "€/mo"],
  vac: ["Vacancy (vide locatif)", "%"],
  wm: ["Works duration", "months"],
  reg: ["Registration duties", "%"],
  notary: ["Notary & fees", "%"],
  notaryA: ["Notary & fees", "%"],
  cont: ["Contingency (of works)", "%"],
  grant: ["Renovation grants expected", "€"],
  tax: ["Property tax", "€/y"],
  ins: ["Insurance", "€/y"],
  util: ["Energy & water during works", "€/mo"],
  own: ["Own cash", "€"],
  fam: ["Family loan", "€"],
  famY: ["Family loan length", "years"],
  rate: ["Bank rate", "%/y"],
  years: ["Bank loan length", "years"],
  cap: ["Max bank payment", "€/mo"],
  deed: ["Mortgage deed costs (of loan)", "%"],
  famRate: ["Family loan rate", "%/y"],
  grow: ["Property value growth", "%/y"],
  idx: ["Rent & cost indexation", "%/y"],
  stock: ["Stock market return (to compare)", "%/y"],
};

// Inputs in euros. They are shown with commas, such as 800,000.
const SIM_MONEY = ["own", "fam", "cap", "bid", "works", "grant", "tax", "ins", "util", "coloc"];

// How to write a value inside its field
function simText(k, value) {
  if (value == null) return "";
  return SIM_MONEY.includes(k) ? Math.round(value).toLocaleString("en-GB") : value;
}

// Turn the text of a field into a figure. Example: "3,5" -> 3.5
// Not a number: 0, or null for the Biddit notary field (null = use the fixed scale).
function readSimText(k, text) {
  let value;
  if (SIM_MONEY.includes(k)) value = parseInt(text.replace(/\D/g, ""), 10);
  else {
    // Accept "3,5" and "3.5", and read "1.200" as 1200
    let clean = text.replace(/[\s€%]/g, "");
    const hasThousands = /^\d{1,3}([.,]\d{3})+$/.test(clean);
    clean = hasThousands ? clean.replace(/[.,]/g, "") : clean.replace(",", ".");
    value = parseFloat(clean);
  }
  if (isFinite(value)) return value;
  return k === "notaryA" ? null : 0;
}

// Write the commas while you type an amount, and keep the cursor after the same digit.
// Example: 8000 becomes 8,000
function writeCommas(field) {
  const text = field.value;
  const digits = text.replace(/\D/g, "");
  const neat = digits ? parseInt(digits, 10).toLocaleString("en-GB") : "";
  if (neat === text) return;

  // How many digits are before the cursor? Put it back after the same number of digits.
  const position = field.selectionStart ?? text.length;
  const before = text.slice(0, position).replace(/\D/g, "").length;
  field.value = neat;
  let i = 0;
  let seen = 0;
  while (i < neat.length && seen < before) {
    if (/\d/.test(neat[i])) seen++;
    i++;
  }
  try {
    field.setSelectionRange(i, i);
  } catch (e) {}
}

// After each letter typed in a field: tidy its text, and give back the figure
function readSimField(field) {
  const k = field.dataset.k;
  if (SIM_MONEY.includes(k)) writeCommas(field);
  return readSimText(k, field.value);
}

// The linked home and its inputs. Without a linked home: o = null, and s = your manual figures.
function simLinked() {
  const linked = rv("_sim").linked;
  const o = props.find((x) => x.id === linked) || null;
  const manual = { ...SIM0, ...(rv("_finance").sim || {}), ...(rv("_sim").sim || {}) };
  return { o, s: o ? simState(o) : manual };
}

// Homes you can link, best score first. Left out by status: Passed, Sold / gone and Unverified,
// except the linked one. A gone home that you shortlisted stays, for example after an auction.
const simChoices = (linked) =>
  props
    .filter((x) => !CLOSED.includes(statusOf(x)) || x.id === linked)
    .sort((a, b) => (score(b) ?? 0) - (score(a) ?? 0));

// Save after a change to input k: in your shared finances, or with this home only.
// id = the linked home, or null for the manual figures.
function saveSim(s, k, id) {
  const isShared = FIN_KEYS.includes(k);
  const sim = {};
  for (const name of Object.keys(SIM0))
    if (FIN_KEYS.includes(name) === isShared) sim[name] = s[name];
  setReview(isShared ? "_finance" : id || "_sim", { sim }, true);
}
