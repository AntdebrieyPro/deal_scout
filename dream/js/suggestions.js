/*
  SUGGESTIONS: the figures that a form of Finance fills in for you, until you agree or change them.
  They are shown and counted in the form, but only saved with the button "Agree and continue".

  Three kinds of inputs:
    - of the project, such as the works: they start at 0, and you change them if there are any;
    - common to your homes, such as your cash: from your latest simulation, or the usual figure;
    - of the home: the price and the type of sale. They are never suggested.

  Short names: one = the simulation, s = its inputs, k = the name of one input.
*/

const START_AT_ZERO = ["works", "cont", "grant", "wm", "util", "coloc"];
const NEVER_SUGGESTED = ["bid", "sale", "rate"]; // the rate has its own switch

// Without an earlier simulation, only you know these. No family loan, and no allowance, until you
// say so: a wrong allowance would hide €25,000 of costs.
const NO_USUAL_FIGURE = { own: null, cap: null, fam: 0, abat: false };

// Input k in the simulation you changed last, or undefined. The one on the page does not count.
function latestValue(one, k) {
  const others = savedSims("finance").filter((x) => x.id !== one.id && x.sim[k] != null);
  others.sort((a, b) => ((a.at || "") < (b.at || "") ? 1 : -1));
  return others[0]?.sim[k];
}

// The figure to suggest for input k, or null
function suggestedValue(one, k) {
  if (START_AT_ZERO.includes(k)) return 0;
  return latestValue(one, k) ?? (k in NO_USUAL_FIGURE ? NO_USUAL_FIGURE[k] : SIM0[k]);
}

// The suggestions for one form. Example: { deed: 2 }. Nothing when the form is complete.
// The boxes that are still hidden get theirs too: they are ready when the box appears.
function suggestionsFor(one, s, name) {
  const { fields } = FINANCE_FORMS[name];
  const isToFill = (k) => isMissing(one, s, k) || (s[k] == null && !isShown(s, k));
  if (!fields.some(isToFill)) return {};
  const list = {};
  for (const k of name === "duties" ? [...fields, "abat"] : fields) {
    if (s[k] != null || NEVER_SUGGESTED.includes(k)) continue;
    const value = suggestedValue(one, k);
    if (value != null) list[k] = value;
  }
  return list;
}

// Around a part of a form: "toFill" = you have to fill it in, "guess" = a suggestion to check.
// It becomes plain as soon as you change something in it.
function marked(html, look) {
  if (!look) return html;
  return `<div class="mark ${look}"><i>${look === "toFill" ? "To fill in" : "Suggested"}</i>${html}</div>`;
}
