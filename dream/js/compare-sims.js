/*
  COMPARE SIMS: two or three simulations of Finance side by side, in the panel "My simulations".
  Example: the same house, with and without the family loan.
  The homes of your shortlist are compared in compare.js.

  Nothing is calculated here: the figures come from simulator-math.js, and what is still empty is a
  dash, as on the Finance page. The second and third column say how much more or less they are than
  the first one. There is no "best": less to pay per month often means more cash of your own.

  Your choice is not saved: it is only for the moment you are looking.
  Short names: one = one simulation, s = its inputs, c = its results.
*/

// The ids of the simulations you chose. Empty = not chosen yet: see comparedSims.
let chosenSims = [];

// ---------- Which simulations ----------
//
// The simulations side by side. list = the ones you can choose from.
// Not chosen yet: the open one, with the others of its home. Is it alone? Then the first ones.
function comparedSims(list) {
  const chosen = chosenSims.map((id) => list.find((one) => one.id === id)).filter(Boolean);
  if (chosen.length >= FEWEST_COMPARED) return chosen;

  const open = list.find((one) => one.id === openSims.finance);
  const first = chosen[0] || open;
  if (!first) return list.slice(0, MOST_COMPARED);
  const others = list.filter((one) => one !== first);
  const sameHome = others.filter((one) => first.home && one.home === first.home);
  return [first, ...(sameHome.length ? sameHome : others)].slice(0, MOST_COMPARED);
}

// Add or remove one. Out: a message if it is not possible, otherwise an empty text.
function toggleSim(list, id) {
  const ids = comparedSims(list).map((one) => one.id);
  const isIn = ids.includes(id);
  if (isIn && ids.length <= FEWEST_COMPARED)
    return "Keep at least two simulations. Add another one first.";
  if (!isIn && ids.length >= MOST_COMPARED) return "Three simulations at most. Remove one first.";
  chosenSims = isIn ? ids.filter((x) => x !== id) : [...ids, id];
  return "";
}

// ---------- How to write a figure and a difference ----------
//
// Each kind: write = the figure, step = the smallest difference that you can see on the screen,
// size = how to write a difference. Example for money: 80,000 and 100,000 -> "€20,000 more"
const MONEY = { write: eurF, step: 1, size: eurF };
const RATE = {
  write: (v) => v.toFixed(2) + "% /y",
  step: 0.01,
  size: (v) => v.toFixed(2) + " points",
};
const RETURN = { write: yearText, step: 0.1, size: (v) => v.toFixed(1) + " points" };
const YEARS = {
  write: (v) => v + " years",
  step: 1,
  size: (v) => v + (v === 1 ? " year" : " years"),
};

// What you pay per month. Below 0, the rent brings in more than you pay.
const TO_PAY = { ...MONEY, write: (v) => (v < -0.5 ? `${eurF(-v)} left over` : eurF(v)) };

// In: the figure and the first one. Both are rounded first, so that the difference is the one you
// can calculate yourself from the screen. Empty when they are the same, or when one is unknown.
function differenceText(value, first, { step, size }) {
  if (value == null || first == null) return "";
  const steps = Math.round(value / step) - Math.round(first / step);
  if (!steps) return "";
  return `${size(Math.abs(steps) * step)} ${steps > 0 ? "more" : "less"}`;
}

// ---------- The lines ----------
//
// The lines in the order of the parts of Finance: title, pick = which figure, kind = how to write
// it. figure = its name in finance-parts.js, which knows when it is still a dash.
const withoutWorks = (s) => (s.works ? "" : "without works");
const withoutRent = (s) => (s.coloc ? "" : "without rent");
const SIM_COMPARE_LINES = [
  { title: "Bid / price", figure: "Bid / price", pick: (s) => s.bid, kind: MONEY },
  { title: "Works, all-in", figure: "Works, all-in", pick: (s, c) => c.worksT, kind: MONEY },
  {
    title: "Total project cost",
    figure: "Total project cost",
    pick: (s, c) => c.total,
    kind: MONEY,
    remark: withoutWorks,
  },
  { title: "Own cash in", figure: "Own cash in", pick: (s) => s.own, kind: MONEY },
  { title: "Family loan", figure: "Family loan", pick: (s) => s.fam, kind: MONEY },
  { title: "Amount borrowed", figure: "Amount borrowed", pick: (s, c) => c.bank, kind: MONEY },
  { title: "Interest rate", figure: "Interest rate", pick: (s) => +s.rate, kind: RATE },
  { title: "Loan length", pick: (s) => s.years || null, kind: YEARS },
  { title: "Bank / month", figure: "Bank / month", pick: (s, c) => c.pay, kind: MONEY },
  {
    title: "Total to pay back",
    figure: "Total to pay back",
    pick: (s, c) => c.bank + c.interest,
    kind: MONEY,
  },
  { title: "Rent / month", figure: "Rent / month", pick: (s) => s.coloc, kind: MONEY },
  {
    title: "You pay / month, no rent",
    pick: (s, c) => (isLoanReady(s, c) ? -monthlyAmounts(c, false).total : null),
    kind: TO_PAY,
  },
  {
    title: "You pay / month, with rent",
    pick: (s, c) => (isLoanReady(s, c) && s.coloc ? -monthlyAmounts(c, true).total : null),
    kind: TO_PAY,
  },
  {
    title: "ROI on investment",
    figure: "ROI on investment",
    pick: (s, c) => c.r10Tot,
    kind: RETURN,
    remark: withoutRent,
  },
];

// The lines with their cells, for these simulations: { title, isSame, cells: [{ text, note }] }
function simCompareLines(sims) {
  const results = sims.map((one) => {
    const s = inputsOf(one);
    return { s, c: simFull(forMath(s), s.bid || 0) };
  });
  return SIM_COMPARE_LINES.map(({ title, figure, pick, kind, remark }) => {
    const values = results.map(({ s, c }) =>
      figure && !isFigureReady(figure, s, c) ? null : pick(s, c),
    );
    const cells = values.map((value, i) => {
      if (value == null) return { text: "–", note: "" };
      const difference = i ? differenceText(value, values[0], kind) : "";
      const note = [difference, remark?.(results[i].s)].filter(Boolean).join(", ");
      return { text: kind.write(value), note };
    });
    const isSame = cells.every((cell) => cell.text === cells[0].text);
    return { title, figure, isSame, cells };
  });
}

// ---------- On the screen ----------
//
// The names at the top, then line by line. A tap on a name opens that simulation.
function simTableHtml(list) {
  const sims = comparedSims(list);
  const columns = (cells, look) =>
    `<div class="columns ${look}" style="--count:${sims.length}">${cells.join("")}</div>`;
  const heads = sims.map((one) => {
    const home = homeOf(one)?.title || "No home linked";
    return `<button class="compareHead" data-open-sim="${esc(one.id)}">
      <b class="title">${esc(one.name || SIM_WORDS.finance.fresh)}</b><small>${esc(home)}</small></button>`;
  });
  const lines = simCompareLines(sims).map(({ title, isSame, cells }) => {
    const inside = cells.map(
      ({ text, note }) =>
        `<div class="cell"><span>${esc(text)}</span>${note ? `<small>${esc(note)}</small>` : ""}</div>`,
    );
    return `<div class="compareLine simLine ${isSame ? "same" : ""}"><p>${esc(title)}</p>${columns(inside, "")}</div>`;
  });
  return `${columns(heads, "heads names")}${lines.join("")}
    <p class="help">"More" and "less" are compared with the first column. Gray lines are the same for all. Tap a name to open that simulation.</p>`;
}

// The names to choose from, then the table. The chosen ones are black, and come first: at the end
// of the row they would be out of sight.
// The home is in the name when there are several homes: two can both be called "Simulation 1".
function simCompareHtml(list) {
  const chosen = comparedSims(list);
  const names = [...chosen, ...list.filter((one) => !chosen.includes(one))];
  const hasHomes = new Set(list.map((one) => one.home || null)).size > 1;
  const choices = names.map((one) => {
    const home = hasHomes && homeOf(one)?.title;
    const name = [one.name || SIM_WORDS.finance.fresh, home].filter(Boolean).join(" · ");
    return `<button data-choose-sim="${esc(one.id)}" aria-pressed="${chosen.includes(one)}">${esc(name)}</button>`;
  });
  return `<p class="muted">Choose two or three simulations.</p>
    <div class="choices" id="simChoices">${choices.join("")}</div>
    <div id="simTable">${simTableHtml(list)}</div>`;
}

// Tap on a name to choose from. Only the table is drawn again, so the names stay where they are.
function chooseSim(list, id) {
  const message = toggleSim(list, id);
  if (message) return toast(message);
  const ids = comparedSims(list).map((one) => one.id);
  showChosen($("simChoices"), "button", (b) => ids.includes(b.dataset.chooseSim));
  $("simTable").innerHTML = simTableHtml(list);
}
