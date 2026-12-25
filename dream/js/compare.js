/*
  COMPARE: two or three homes side by side, in the panel that slides up: of your shortlist, of
  To review or of Passed. The homes always come from one tab.

  It calculates nothing new: the needs come from needs.js, the costs from simulator-math.js.
  There is no overall winner on purpose, so the choice stays yours. The best value of a line is
  in bold only when every home has a figure that can be compared. Otherwise a home could look
  the cheapest only because its works are missing, or because its auction is still open.

  Short names: o = one home, id = its id, s = the inputs of its main simulation,
  c = the results of Finance.
*/

// How many homes can be compared
const FEWEST_COMPARED = 2;
const MOST_COMPARED = 3;

// Your choice for the shortlist has its own record in reviews.json: { homes: [ids] }
const COMPARE_KEY = "dream:compare";

// The tab of Find whose homes are compared: "short", "todo" (To review) or "closed" (Passed).
// In To review and Passed, the choice is only for the moment you are looking: it is not saved.
let compareTab = "short";
let otherCompared = [];

// ---------- Which homes ----------
//
// Can the homes of the open tab be compared? From two homes. Not in Gone: they are sold.
const canCompareTab = () =>
  tab !== "gone" && props.filter((o) => inTab(o)).length >= FEWEST_COMPARED;

// Start comparing the homes of this tab. In To review and Passed, it starts with the first homes
// on the screen. Why written down: they stay, also when you shortlist one of them in between.
function compareFrom(from) {
  compareTab = from;
  if (from !== "short")
    otherCompared = tabHomes()
      .slice(0, MOST_COMPARED)
      .map((o) => o.id);
}

// The homes of To review or Passed, in the order of the screen: first those that match your search
function tabHomes() {
  const matching = homesToShow(searchText);
  const others = homesToShow("").filter((o) => !matching.includes(o));
  return [...matching, ...others];
}

// The ids you chose
const chosenIds = (from) => (from === "short" ? rv(COMPARE_KEY).homes || [] : otherCompared);

// The homes you can choose: those of the tab, and the chosen ones that left it in the meantime
// (sold, or because you just decided on them)
function compareChoices(from = compareTab) {
  const chosen = chosenIds(from);
  if (from === "short") {
    const gone = props.filter((o) => chosen.includes(o.id) && isGone(o) && wasShortlisted(o));
    return [...shortlist(), ...gone];
  }
  const list = tabHomes();
  const left = props.filter((o) => chosen.includes(o.id) && !list.includes(o));
  return [...left, ...list];
}

// The homes shown side by side, in the order you chose them.
// Fewer than two, for example because you passed one: the first ones of the list are added.
function comparedHomes() {
  const choices = compareChoices();
  const chosen = chosenIds(compareTab)
    .map((id) => choices.find((o) => o.id === id))
    .filter(Boolean);
  if (chosen.length >= FEWEST_COMPARED) return chosen;
  const others = choices.filter((o) => !chosen.includes(o));
  return [...chosen, ...others].slice(0, MOST_COMPARED);
}

const comparedIds = () => comparedHomes().map((o) => o.id);

// Keep your choice. Only the one of the shortlist is saved.
function saveCompared(ids) {
  if (compareTab === "short") setReview(COMPARE_KEY, { homes: ids }, true);
  else otherCompared = ids;
}

// Add or remove a home. Out: a message if it is not possible, otherwise an empty text.
function toggleCompared(id) {
  const ids = comparedIds();
  const isIn = ids.includes(id);
  if (isIn && ids.length <= FEWEST_COMPARED)
    return "Keep at least two homes. Add another one first.";
  if (!isIn && ids.length >= MOST_COMPARED) return "Three homes at most. Remove one first.";
  saveCompared(isIn ? ids.filter((x) => x !== id) : [...ids, id]);
  return "";
}

// From the page of a shortlisted home: put it first, next to the ones you were already comparing
function addToCompare(id) {
  compareFrom("short");
  const others = comparedIds().filter((x) => x !== id);
  saveCompared([id, ...others].slice(0, MOST_COMPARED));
}

// Does the page of home o have a button Compare? It must be on your shortlist, with another one.
function canCompare(o) {
  const choices = compareChoices("short");
  return choices.length >= FEWEST_COMPARED && choices.includes(o);
}

// ---------- The best value ----------
//
// Which values are the best? In: the values, where null = cannot be compared.
// Out: true or false for each. Example, lowest first: [3, 1, 2] -> [false, true, false]
// One null, or all the same: no best at all.
function bestOf(values, lowestIsBest) {
  const isKnown = values.every((value) => value != null);
  const isSame = values.every((value) => value === values[0]);
  if (!isKnown || isSame) return values.map(() => false);
  const best = lowestIsBest ? Math.min(...values) : Math.max(...values);
  return values.map((value) => value === best);
}

// ---------- The figures ----------
//
// Each function below gives one cell:
//   { text: what you read, value: the figure to compare or null, note: small text under it,
//     open: "finance" or "works" if a tap on it must open that page }
function heartsCell(o) {
  const hearts = heartsOf(o.id);
  return hearts ? { text: hearts + " of 5", value: hearts } : { text: "Not yet", value: null };
}

function needsCell(o) {
  const { met, unknown, total } = countNeeds(o);
  return {
    text: `${met} of ${total}`,
    value: unknown ? null : met,
    note: unknown ? unknown + " unknown" : "",
  };
}

const scoreCell = (o) => ({ text: score(o) ?? "–", value: score(o) });

// The price, or the price per m². While an auction is open the bids can still go up.
function priceCell(o, text, value) {
  if (!value) return { text: text || "–", value: null };
  const isOpen = isOpenAuction(o);
  return { text, value: isOpen ? null : value, note: isOpen ? "auction still open" : "" };
}

// What to know about the costs calculated in Finance. In: home o and its inputs s.
// Out: { note, open, isFair }. isFair = false when the figure cannot be compared with others.
function costRemark(o, s) {
  if (!s.works) return { note: "without works", open: "works", isFair: false };

  // A simulation keeps the bid you gave it. Since then, the auction may have gone higher.
  if (isOpenAuction(o) && s.bid < o.price)
    return { note: `bid is now ${eur(o.price)}`, open: "finance", isFair: false };
  if (isOpenAuction(o) && s.bid === o.price)
    return { note: "at the current bid", open: "finance", isFair: false };

  if (s.bid !== o.price) {
    const word = s.sale === "auction" ? "bid" : "price";
    return { note: `with a ${word} of ${eur(s.bid)}`, open: "finance", isFair: true };
  }
  return { note: "", isFair: true };
}

// The name of the simulation used for the figures below
function simCell(o) {
  const one = mainSim(o.id);
  return { text: one ? one.name : "Add one", value: null, open: "finance" };
}

// A figure of Finance. write = how to write it, pick = which one to take from the results.
// needsLoan = true for a figure that means nothing before the bank loan is filled in.
function financeCell(o, pick, write, needsLoan = false) {
  const one = mainSim(o.id);
  if (!one) return { text: "–", value: null };
  const s = inputsOf(one);
  if (!s.bid) return { text: "Add price", value: null, open: "finance" };
  const c = simFull(forMath(s), s.bid);
  if (needsLoan && !isLoanReady(s, c)) return { text: "Add loan", value: null, open: "finance" };
  const { note, open, isFair } = costRemark(o, s);
  const value = pick(c);
  if (value == null) return { text: "–", value: null };
  return { text: write(value), value: isFair ? value : null, note, open };
}

// The return needs a rent. Without one it would be very low, and mean nothing.
function returnCell(o) {
  const one = mainSim(o.id);
  const s = one && inputsOf(one);
  if (s?.bid && !s.coloc) return { text: "Add rent", value: null, open: "finance" };
  const percent = (value) => value.toFixed(1) + "% /y";
  return financeCell(o, (c) => c.r10Tot, percent, true);
}

// Do these homes have the same cash and loans? Each simulation has its own: with more cash, the
// payment is lower, and that says nothing about the home.
function haveSameLoan(homes) {
  const loans = homes.map((o) => {
    const one = mainSim(o.id);
    if (!one) return null;
    const s = forMath(inputsOf(one));
    return [s.own, s.fam, s.famY, s.famRate, s.rate, s.years, s.deed].join();
  });
  return loans.every((loan) => loan === loans[0]);
}

// ---------- The lines ----------
//
// The lines, from top to bottom. lowest = true when a low value is better.
// help = the explanation shown when you tap the title.
const COMPARE_LINES = [
  {
    title: "Coup de coeur",
    cell: heartsCell,
    help: "Your own feeling, from 1 to 5 hearts. You give it on the page of the home.",
  },
  {
    title: "My needs",
    cell: needsCell,
    help: "How many of the needs you chose in My search are met. Unknown means that the listing does not say it, or that the auction is still open.",
  },
  {
    title: "Score",
    cell: scoreCell,
    help: "The average score of the daily search, from 1 to 5. Your hearts do not change it.",
  },
  {
    title: "Price",
    cell: (o) => priceCell(o, o.price_label || eur(o.price), o.price),
    lowest: true,
    help: "The price in the listing. In an auction, it is the bid of the moment and it can still go up.",
  },
  {
    title: "Price per m²",
    cell: (o) => priceCell(o, ppm(o), o.living_m2 ? o.price / o.living_m2 : null),
    lowest: true,
    help: "The price divided by the living area. A low price per m² can also mean a lot of works.",
  },
  {
    title: "Simulation",
    cell: simCell,
    help: "The simulation used for the figures below. A home with several uses the main one: you choose it in Finance, with the save icon.",
  },
  {
    title: "Total project cost",
    cell: (o) => financeCell(o, (c) => c.total, eurF),
    lowest: true,
    help: "Price, registration duties, notary, works with contingency, and mortgage deed. The same figure as in Finance.",
  },
  {
    title: "Bank payment per month",
    cell: (o) => financeCell(o, (c) => c.pay, eurF, true),
    lowest: true,
    needsSameLoan: true,
    help: "What you pay the bank each month, with the cash and the loan of each simulation. There is only a best when those are the same.",
  },
  {
    title: "ROI on investment",
    cell: returnCell,
    needsSameLoan: true,
    help: "What all the cash put in brings per year over 10 years: your own, the family loan and what you pay out of pocket. You can compare it with the stock market. There is only a best when the cash and the loan are the same.",
  },
];

// The lines with their cells, for these homes. My needs only when you chose some.
function compareLines(homes) {
  const lines = COMPARE_LINES.filter((line) => line.title !== "My needs" || hasNeeds());
  const isSameLoan = haveSameLoan(homes);
  return lines.map(({ title, help, cell, lowest, needsSameLoan }) => {
    let cells = homes.map(cell);
    if (needsSameLoan && !isSameLoan) cells = cells.map((x) => ({ ...x, value: null }));
    const best = bestOf(
      cells.map((x) => x.value),
      lowest,
    );
    return { title, help, cells: cells.map((x, i) => ({ ...x, best: best[i] })) };
  });
}

// ---------- On the screen ----------
//
// The status in words. Without a decision ("New"), it is the name of its tab.
function compareLabel(o) {
  if (isGone(o)) return "Sold / gone";
  if (statusOf(o) !== "New") return statusOf(o);
  return tabOf(o) === "todo" ? "To review" : "Passed";
}

// The top of one column: photo, status and title. A tap opens the home.
function compareHead(o) {
  const label = compareLabel(o);
  return `<button class="compareHead" data-open="${esc(o.id)}">
    ${photoOrTile(o, 84)}
    <small>${esc(label)}</small><b class="title">${esc(o.title)}</b></button>`;
}

// One cell. With "open", it is a button to Finance or Works.
function cellHtml(cell, o) {
  const text = `<span class="${cell.best ? "best" : ""}">${esc(cell.text)}</span>`;
  const inside = text + (cell.note ? `<small>${esc(cell.note)}</small>` : "");
  if (!cell.open) return `<div class="cell">${inside}</div>`;
  return `<button class="cell toPage" data-go="${cell.open}" data-home="${esc(o.id)}">${inside}</button>`;
}

// The columns, line by line
function compareHtml() {
  const homes = comparedHomes();
  const columns = (cells, look = "") =>
    `<div class="columns ${look}" style="--count:${homes.length}">${cells}</div>`;
  const lines = compareLines(homes).map(
    ({ title, help, cells }) => `<div class="compareLine">
      <button class="compareTitle" aria-expanded="false">${esc(title)}</button>
      <p class="help" hidden>${esc(help)}</p>
      ${columns(cells.map((cell, i) => cellHtml(cell, homes[i])).join(""))}</div>`,
  );
  return `${columns(homes.map(compareHead).join(""), "heads")}${lines.join("")}
    <p class="help">Bold is the best of a line, only when all the figures can be compared. There is no overall winner: the choice is yours.</p>`;
}

// The homes to choose from. The chosen ones are black.
function compareChoicesHtml() {
  const ids = comparedIds();
  return compareChoices()
    .map(
      (o) =>
        `<button data-choose="${esc(o.id)}" aria-pressed="${ids.includes(o.id)}">${esc(o.title)}</button>`,
    )
    .join("");
}

// Draw the inside of the panel again after a choice. The panel itself stays where it is.
function refreshCompare() {
  $("compareTable").innerHTML = compareHtml();
  const ids = comparedIds();
  showChosen($("compareChoices"), "button", (b) => ids.includes(b.dataset.choose));
}

// Start comparing the homes of a tab, and open the panel
function startCompare(from) {
  compareFrom(from);
  openCompare();
}

// Open the panel, with the homes you were comparing. The tab is in data-panel, to come back to it.
function openCompare() {
  const name = TABS.find(([id]) => id === compareTab)[1];
  openSheet(`<h2 data-panel="compare:${compareTab}">Compare</h2>
    <p class="muted">Choose two or three homes from ${name}. Tap the name of a line to see what it means.</p>
    <div class="choices" id="compareChoices">${compareChoicesHtml()}</div>
    <div id="compareTable">${compareHtml()}</div>`);

  $("compareChoices").onclick = (e) => {
    const b = e.target.closest("[data-choose]");
    if (!b) return;
    const message = toggleCompared(b.dataset.choose);
    if (message) toast(message);
    else refreshCompare();
  };

  $("compareTable").onclick = (e) => {
    // The name of a line: show or hide its explanation
    const title = e.target.closest(".compareTitle");
    if (title) {
      const help = title.nextElementSibling;
      help.hidden = !help.hidden;
      title.setAttribute("aria-expanded", !help.hidden);
    }
    const head = e.target.closest("[data-open]");
    if (head) openOver(() => openHome(head.dataset.open));
    const link = e.target.closest("[data-go]");
    if (link) openHomeSims(link.dataset.home, link.dataset.go);
  };
}
