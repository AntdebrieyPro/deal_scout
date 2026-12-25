/*
  WORKS: the Works tab. The budget of the works of one home, line by line.
  It has three parts: Budget (this file), Quotes and Payments (quotes.js).

  Each line has a name, an amount (VAT included), a note, and how sure the amount is.
  Before an offer, it is an estimate. Later, its quotes and payments are compared with it.
  The app never suggests a price: a wrong price would look like a real one.

  Link with Finance: a works simulation gives its total to the finance simulations of the same home
  (see worksOf in simulations.js). WITHOUT the contingency, because Finance adds it itself.

  Short names: one = the works simulation on the page, id = its id.
*/

// Works you may forget. Only names, without any price.
const WORKS_IDEAS = [
  "Roof and insulation",
  "Façade",
  "Windows",
  "Electricity",
  "Plumbing and heating",
  "Kitchen",
  "Bathroom",
  "Floors and paint",
  "Splitting into units",
  "Architect and permits",
];

// How sure an amount is: [value in the data, name on screen]
const SOURCES = [
  ["guess", "Rough guess"],
  ["pro", "From a professional"],
];

// The parts of the page: [id, name on screen], and the one that is open
const WORKS_PARTS = [
  ["budget", "Budget"],
  ["quotes", "Quotes"],
  ["payments", "Payments"],
];
let worksPart = "budget";

// ---------- The lines ----------
//
// They are saved in the record of their simulation (see simulations.js). A line is:
//   { id, name, amount, source, note, subs, quotes, payments }
// amount = the total you typed, null when there is none. The amount that counts is lineAmount(line):
// without a total, it is the sum of the sub-categories, subs (see sub-works.js).
// allLines gives everything that is saved, worksLines leaves out the lines that are still empty.
const allLines = (id) => rv(simKey(id)).works || [];
const worksLines = (id) =>
  allLines(id).filter(
    (line) =>
      line.name?.trim() ||
      line.amount ||
      line.note?.trim() ||
      subsOf(line).length ||
      partsOf(line, "quotes").length ||
      partsOf(line, "payments").length,
  );

const saveLines = (id, works) => setReview(simKey(id), { works }, true);

// Add a line, and give back its id
function addLine(id, name) {
  const lineId = newId();
  saveLines(id, [...worksLines(id), { id: lineId, name, amount: null, source: "guess", note: "" }]);
  return lineId;
}

// Change one line. "...line" keeps the rest of it, also what this version does not know.
function changeLine(id, lineId, change) {
  const works = allLines(id).map((line) => (line.id === lineId ? { ...line, ...change } : line));
  saveLines(id, works);
}

const removeLine = (id, lineId) =>
  saveLines(
    id,
    allLines(id).filter((line) => line.id !== lineId),
  );

// The ideas that are not in the list yet
function suggestedLines(lines) {
  const names = lines.map((line) => simpleText(line.name).trim());
  return WORKS_IDEAS.filter((idea) => !names.includes(simpleText(idea)));
}

// ---------- The totals ----------
//
// In: the lines, and the contingency (extra for surprises) in %.
// Example: 30,000 + 20,000 with 15% -> total 50,000, contingency 7,500, together 57,500
function worksTotals(lines, percent) {
  const add = (list) => list.reduce((sum, line) => sum + lineAmount(line), 0);
  const total = add(lines);
  const pro = add(lines.filter((line) => line.source === "pro"));
  const contingency = (total * percent) / 100;
  return {
    total,
    guess: total - pro,
    pro,
    missing: lines.filter((line) => !lineAmount(line)).length,
    contingency,
    withContingency: total + contingency,
  };
}

// The total of a works simulation, without the contingency
const worksTotal = (id) => worksTotals(worksLines(id), 0).total;

// ---------- The link with Finance ----------
//
// The finance simulations that use these works
const usedIn = (one) => allSims("finance").filter((x) => worksOf(x)?.id === one.id);

// The contingency in %, from the first finance simulation that uses these works. Or 0.
const contingencyOf = (one) => usedIn(one)[0]?.sim.cont || 0;

// Where the amount goes, in words
function usedText(one) {
  const names = usedIn(one).map((x) => `"${x.name || SIM_WORDS.finance.fresh}"`);
  if (names.length) return "✓ Finance uses this amount in " + esc(names.join(", ")) + ".";
  if (visitedFrom() === "Finance") return "Go back with the cross: Finance then uses this amount.";
  if (one.isDraft) return "Finance can use this amount once you save these works.";
  if (one.home) return "Every finance simulation of this home will use this amount.";
  return "Link a home, and its finance simulations use this amount.";
}

// ---------- The page ----------
//
// One line of the budget: its name and budget, what is paid, under or over budget, and a bar.
// Tapping it opens its panel.
function lineHtml(line) {
  const source = SOURCES.find(([value]) => value === line.source)?.[1] || SOURCES[0][1];
  const { paid, signed, budget, forecast } = lineBudget(line);
  const money = paid || signed ? `${eurF(paid)} paid` : budget ? source : "";
  const count = subsOf(line).length;
  const about = [money, count ? subsCount(count) : "", line.note?.trim()].filter(Boolean);

  // The sub-categories cost more than the total you typed: that comes first
  const above = aboveTotal(line);
  if (above) about.unshift(`${eurF(above)} above your total`);
  const gap = budgetGap(line);
  const width = barWidths(line);
  const look = gap.isOver ? "over" : budget && signed && forecast < budget ? "under" : "";
  return `<button class="workLine" data-line="${esc(line.id)}">
    <span><b>${esc(nameOf(line))}</b><b>${budget ? eurF(budget) : "–"}</b></span>
    <span><small class="${above ? "over" : ""}">${esc(about.join(" · "))}</small><small class="${look}">${gap.text}</small></span>
    <i class="budgetBar"><u style="width:${width.signed}%"></u><u class="dark" style="width:${width.paid}%"></u></i></button>`;
}

// Under the lines: what the works will probably cost
function forecastHtml(lines, percent) {
  const totals = budgetTotals(lines);
  const extra = contingencyText(totals, percent);
  return `<div class="forecast"><span><b>Forecast</b><small class="${extra.isOver ? "over" : ""}">${extra.text}</small></span>
    <b>${eurF(totals.forecast)}</b></div>`;
}

// How the budget is made up, and where it is used
function totalsHtml(one, lines) {
  const percent = contingencyOf(one);
  const totals = worksTotals(lines, percent);
  // Without a budget there is nothing to add up, but a signed quote already gives a forecast
  if (!totals.total) return budgetTotals(lines).forecast ? forecastHtml(lines, percent) : "";
  const row = (title, amount, look = "") =>
    `<div class="${look}"><dt>${title}</dt><dd>${eurF(amount)}</dd></div>`;
  const { missing } = totals;
  const noun = missing === 1 ? "line without an amount is" : "lines without an amount are";
  const contingency = percent
    ? row(`Contingency ${+percent}%`, totals.contingency) +
      row("Total with contingency", totals.withContingency, "strong")
    : "";
  return `${forecastHtml(lines, percent)}<dl class="totals">
      ${row("Rough guesses", totals.guess)}
      ${row("From a professional", totals.pro)}
      ${row("Total of the lines", totals.total, "strong")}
      ${contingency}
    </dl>
    ${missing ? `<p class="warning">${missing} ${noun} not counted.</p>` : ""}
    <p class="help">${usedText(one)}</p>
    <p class="help">Finance adds the contingency (extra for surprises) itself. You choose its % there, and the grants too.</p>`;
}

// The page. In: the works simulation.
function worksHtml(one) {
  const lines = one.id ? worksLines(one.id) : [];
  const top = `${simBar("works")}${partTabs(WORKS_PARTS, worksPart)}`;
  if (worksPart === "quotes") return top + quotesHtml(lines);
  if (worksPart === "payments") return top + paymentsListHtml(lines, todayText());

  const { paid, signed, budget } = budgetTotals(lines);
  const card = amountsCard([
    ["Paid", paid, "dark"],
    ["Signed", signed, "gray"],
    ["Budget", budget, "pale"],
  ]);
  const list = lines.length
    ? card + lines.map(lineHtml).join("")
    : `<p class="muted">No works yet. Tap below what is needed, then add your own amounts. The app never suggests a price.</p>`;
  const ideas = suggestedLines(lines).map(
    (idea) => `<button data-idea="${esc(idea)}">+ ${esc(idea)}</button>`,
  );
  return `${top}${list}${totalsHtml(one, lines)}
    <section><h2>Add works</h2>
      <div class="statuses">${ideas.join("")}<button data-idea="">+ Something else</button></div>
    </section>`;
}

// The id of the works on the page. New works get their record here, when you add the first line.
const worksId = () => currentSim("works").id || updateCurrent("works", {});

// Add a line of works with this name, and open it
function startLine(name) {
  const id = worksId();
  openLine(id, addLine(id, name));
}

// The + at the top of the page: a line of works, a quote or a payment, depending on the open part
function addToWorks() {
  if (worksPart === "budget") return startLine("");
  const { id } = currentSim("works");
  if (id) choosePartLine(id, worksPart);
  else toast("First add the works in Budget");
}

// Draw the Works tab. Called by render().
function drawWorks() {
  if (!isLoaded()) return setHtml("works", `<p class="empty">Loading your works…</p>`);
  const one = currentSim("works");
  setHtml("works", worksHtml(one));
  connectSimBar("works");
  $("addWork").onclick = addToWorks;
  $("works").onclick = (e) => {
    const part = e.target.closest(".partTabs [data-part]");
    if (part) {
      worksPart = part.dataset.part;
      return openPage("works");
    }
    tapPart(one.id, e, closeSheet);
    const ask = e.target.closest("[data-ask]");
    if (ask) {
      const about = worksLines(one.id).find((x) => x.id === ask.dataset.ask);
      openTodo(newTodo(quoteAction(about), one.home));
    }
    const line = e.target.closest("[data-line]");
    if (line) openLine(one.id, line.dataset.line);
    const idea = e.target.closest("[data-idea]");
    if (idea) startLine(idea.dataset.idea);
  };
}

// ---------- The panel of one line ----------
//
// The gray box at the top: budget, signed, paid, and the difference. Nothing signed or paid: no box.
function lineBox(line) {
  const { budget, signed, paid } = lineBudget(line);
  if (!signed && !paid) return "";
  const gap = budgetGap(line);
  return `<dl class="totals">
    <div><dt>Budget</dt><dd>${budget ? eurF(budget) : "–"}</dd></div>
    <div><dt>Signed quote</dt><dd>${signed ? eurF(signed) : "–"}</dd></div>
    <div><dt>Paid</dt><dd>${eurF(paid)}</dd></div>
    <div class="strong"><dt>Difference</dt><dd class="${gap.isOver ? "over" : ""}">${gap.text}</dd></div></dl>`;
}

// What is in the panel, from top to bottom
function lineFormHtml(line) {
  const today = todayText();
  const quotes = partsOf(line, "quotes").map((quote) => quoteRow(line, quote));
  const payments = partsOf(line, "payments").map((payment) =>
    paymentRow(line, payment, payment.date ? fmtDate(payment.date) : "", today),
  );
  const sources = SOURCES.map(([value, name]) => `<button data-source="${value}">${name}</button>`);
  return `<div class="lineForm"><h2>${esc(line.name?.trim() || "New works")}</h2>${lineBox(line)}
    ${textField("Name", `id="lineName" placeholder="For example: new stairs"`, line.name)}
    ${amountField("lineAmount", line.amount, totalHint(line), "Total amount, VAT included")}
    <div id="lineSubs">${subsHtml(line)}</div>
    <h3>How sure is this amount?</h3>
    <div class="switch wide" id="lineSource">${sources.join("")}</div>
    <label class="field"><span>Note</span>
      <textarea id="lineNote" placeholder="Who gave this amount, what is included…">${esc(line.note || "")}</textarea></label>
    <h3>Quotes</h3>${quotes.join("")}${addButton(line, "quotes", "Add a quote")}
    <h3>Payments</h3>${payments.join("")}${addButton(line, "payments", "Add a payment")}
    <button class="btn" id="lineDone">Done</button>
    <button class="btn ghost" id="lineRemove">Remove this line</button></div>`;
}

// Open the panel. Every change is saved at once. When it closes, closeSheet draws the page again.
function openLine(id, lineId) {
  const line = allLines(id).find((x) => x.id === lineId);
  if (!line) return;
  const change = (values) => changeLine(id, lineId, values);
  openSheet(lineFormHtml(line));

  $("lineName").oninput = (e) => change({ name: e.target.value });
  $("lineNote").oninput = (e) => change({ note: e.target.value });
  $("lineAmount").oninput = (e) => {
    writeCommas(e.target);
    change({ amount: readNumber(e.target.value) });
    refreshSubs(id, lineId);
  };
  connectSubs(id, lineId);

  // Rough guess, or from a professional
  const showSource = (source) =>
    showChosen($("lineSource"), "button", (b) => b.dataset.source === source);
  $("lineSource").onclick = (e) => {
    const b = e.target.closest("[data-source]");
    if (!b) return;
    change({ source: b.dataset.source });
    showSource(b.dataset.source);
  };
  showSource(line.source || "guess");

  // A quote or payment opens in the same panel. Its button Done comes back to this line.
  $("sheet").querySelector(".lineForm").onclick = (e) =>
    tapPart(id, e, (owner) => openLine(id, owner));

  $("lineDone").onclick = closeSheet;
  $("lineRemove").onclick = () => {
    // Read the line again: you may have added quotes since the panel opened
    const now = allLines(id).find((x) => x.id === lineId);
    const hasParts = partsOf(now, "quotes").length || partsOf(now, "payments").length;
    const question = hasParts
      ? "Remove this line, with its quotes and payments?"
      : "Remove this line?";
    if (!confirm(`${question} This cannot be undone.`)) return;
    removeLine(id, lineId);
    closeSheet();
  };
}
