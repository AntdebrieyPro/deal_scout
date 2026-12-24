/*
  WORKS: the Works tab. The budget of the works of one home, line by line.
  It has three parts: Budget (this file), Quotes and Payments (quotes.js).

  Each line has a name, an amount (VAT included), a note, and how sure the amount is.
  Before an offer, it is an estimate. Later, its quotes and payments are compared with it.
  The app never suggests a price: a wrong price would look like a real one.

  Link with Finance: "Use in Finance" copies the total WITHOUT the contingency, because Finance adds
  it itself. Nothing is copied without a tap. If both amounts differ later, both pages say so.

  Short names: o = the linked home (the same as in Finance), id = its id, s = the inputs of Finance.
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
// They are saved in the same record as the hearts (see home-page.js). A line is:
//   { id, name, amount, source, note, quotes, payments }     amount = null when it is not known yet
// allLines gives everything that is saved, worksLines leaves out the lines that are still empty.
const allLines = (id) => rv(heartsKey(id)).works || [];
const worksLines = (id) =>
  allLines(id).filter(
    (line) =>
      line.name?.trim() ||
      line.amount ||
      line.note?.trim() ||
      partsOf(line, "quotes").length ||
      partsOf(line, "payments").length,
  );

const saveLines = (id, works) => setReview(heartsKey(id), { works }, true);

// A new id, made from the time and a random number, so it is never used twice
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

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
  const total = sumAmounts(lines);
  const pro = sumAmounts(lines.filter((line) => line.source === "pro"));
  const contingency = (total * percent) / 100;
  return {
    total,
    guess: total - pro,
    pro,
    missing: lines.filter((line) => !line.amount).length,
    contingency,
    withContingency: total + contingency,
  };
}

// The total of the estimate of home o, without the contingency
const worksTotal = (o) => worksTotals(worksLines(o.id), 0).total;

// ---------- The link with Finance ----------
//
// Copy the total to the "Works" amount of Finance. The other figures of the home stay.
function useInFinance(o) {
  const s = simState(o);
  s.works = worksTotal(o);
  saveSim(s, "works", o.id);
}

// Does Finance use another amount than your estimate? Without an estimate, there is nothing to compare.
function worksDiffer(o) {
  const total = worksTotal(o);
  return total > 0 && Math.round(total) !== Math.round(simState(o).works);
}

// The message in Finance when the amounts differ, or nothing
function worksNote(o) {
  if (!o || !worksDiffer(o)) return "";
  return `<p class="notice"><span>Your works estimate is ${eurF(worksTotal(o))}, before contingency.</span>
    <button data-works>Open Works</button></p>`;
}

// ---------- The page ----------
//
// One line of the budget: its name and budget, what is paid, under or over budget, and a bar.
// Tapping it opens its panel.
function lineHtml(line) {
  const source = SOURCES.find(([value]) => value === line.source)?.[1] || SOURCES[0][1];
  const { paid, signed, budget, forecast } = lineBudget(line);
  const money = paid || signed ? `${eurF(paid)} paid` : line.amount ? source : "";
  const about = [money, line.note?.trim()].filter(Boolean).join(" · ");
  const gap = budgetGap(line);
  const width = barWidths(line);
  const look = gap.isOver ? "over" : budget && signed && forecast < budget ? "under" : "";
  return `<button class="workLine" data-line="${esc(line.id)}">
    <span><b>${esc(line.name?.trim() || "Unnamed")}</b><b>${line.amount ? eurF(line.amount) : "–"}</b></span>
    <span><small>${esc(about)}</small><small class="${look}">${gap.text}</small></span>
    <i class="budgetBar"><u style="width:${width.signed}%"></u><u class="dark" style="width:${width.paid}%"></u></i></button>`;
}

// Under the lines: what the works will probably cost
function forecastHtml(lines, percent) {
  const totals = budgetTotals(lines);
  const extra = contingencyText(totals, percent);
  return `<div class="forecast"><span><b>Forecast</b><small class="${extra.isOver ? "over" : ""}">${extra.text}</small></span>
    <b>${eurF(totals.forecast)}</b></div>`;
}

// How the budget is made up, and the button to Finance
function totalsHtml(o, lines) {
  const s = simState(o);
  const totals = worksTotals(lines, s.cont);
  // Without a budget there is nothing to copy, but a signed quote already gives a forecast
  if (!totals.total) return budgetTotals(lines).forecast ? forecastHtml(lines, s.cont) : "";
  const row = (title, amount, look = "") =>
    `<div class="${look}"><dt>${title}</dt><dd>${eurF(amount)}</dd></div>`;
  const { missing } = totals;
  const noun = missing === 1 ? "line without an amount is" : "lines without an amount are";
  const finance = worksDiffer(o)
    ? `<p class="help">Finance uses ${eurF(s.works)} for the works of this home.</p>
      <button class="btn" id="useInFinance">Use ${eurF(totals.total)} in Finance</button>`
    : `<p class="help">✓ Finance uses this amount.</p>`;
  return `${forecastHtml(lines, s.cont)}<dl class="totals">
      ${row("Rough guesses", totals.guess)}
      ${row("From a professional", totals.pro)}
      ${row("Total of the lines", totals.total, "strong")}
      ${row(`Contingency ${+s.cont}%`, totals.contingency)}
      ${row("Total with contingency", totals.withContingency, "strong")}
    </dl>
    ${missing ? `<p class="warning">${missing} ${noun} not counted.</p>` : ""}
    ${finance}
    <p class="help">Finance adds the contingency itself, so only the total of the lines is copied. You can change the % there. Grants are in Finance too.</p>`;
}

// The page. In: the linked home, or null.
function worksHtml(o) {
  const choice = linkedChoice(o, "Choose a home");
  if (!o)
    return `${choice}<p class="empty">Choose a home to estimate its works, line by line, before you make an offer.</p>`;
  const lines = worksLines(o.id);
  const top = `${choice}${partTabs(WORKS_PARTS, worksPart)}`;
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
    : `<p class="muted">No works yet. Tap below what this home needs, then add your own amounts. The app never suggests a price.</p>`;
  const ideas = suggestedLines(lines).map(
    (idea) => `<button data-idea="${esc(idea)}">+ ${esc(idea)}</button>`,
  );
  return `${top}${list}${totalsHtml(o, lines)}
    <section><h2>Add works</h2>
      <div class="statuses">${ideas.join("")}<button data-idea="">+ Something else</button></div>
    </section>`;
}

// The + at the top of the page: a line of works, a quote or a payment, depending on the open part
function addToWorks(id) {
  if (worksPart === "budget") openLine(id, addLine(id, ""));
  else choosePartLine(id, worksPart);
}

// Draw the Works tab. Called by render().
function drawWorks() {
  if (!isLoaded()) return ($("works").innerHTML = `<p class="empty">Loading your works…</p>`);
  const { o } = simLinked();
  $("works").innerHTML = worksHtml(o);
  $("works").querySelector(".homeChoice").onchange = linkHome;
  $("addWork").onclick = () => addToWorks(o.id);
  $("works").onclick = (e) => {
    const part = e.target.closest(".partTabs [data-part]");
    if (part) {
      worksPart = part.dataset.part;
      return openPage("works");
    }
    tapPart(o?.id, e, closeSheet);
    const line = e.target.closest("[data-line]");
    if (line) openLine(o.id, line.dataset.line);
    const idea = e.target.closest("[data-idea]");
    if (idea) openLine(o.id, addLine(o.id, idea.dataset.idea));
    if (e.target.closest("#useInFinance")) {
      useInFinance(o);
      render();
      toast("Finance updated");
    }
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

// Every change is saved at once. When the panel closes, closeSheet draws the page again.
function openLine(id, lineId) {
  const line = allLines(id).find((x) => x.id === lineId);
  if (!line) return;
  const change = (values) => changeLine(id, lineId, values);
  // Its quotes and payments, with a button to add one
  const today = todayText();
  const quotes = partsOf(line, "quotes").map((quote) => quoteRow(line, quote));
  const payments = partsOf(line, "payments").map((payment) =>
    paymentRow(line, payment, payment.date ? fmtDate(payment.date) : "", today),
  );
  openSheet(`<div class="lineForm"><h2>${esc(line.name?.trim() || "New works")}</h2>${lineBox(line)}
    <label class="field"><span>Name</span>
      <span class="unit"><input id="lineName" autocomplete="off" placeholder="For example: new stairs" value="${esc(line.name)}" /></span></label>
    <label class="field"><span>Amount, VAT included</span>
      <span class="unit"><input id="lineAmount" inputmode="numeric" autocomplete="off" placeholder="Not known yet" value="${line.amount ? line.amount.toLocaleString("en-GB") : ""}" /><em>€</em></span></label>
    <h3>How sure is this amount?</h3>
    <div class="switch wide" id="lineSource">${SOURCES.map(([value, name]) => `<button data-source="${value}">${name}</button>`).join("")}</div>
    <label class="field"><span>Note</span>
      <textarea id="lineNote" placeholder="Who gave this amount, what is included…">${esc(line.note || "")}</textarea></label>
    <h3>Quotes</h3>${quotes.join("")}${addButton(line, "quotes", "Add a quote")}
    <h3>Payments</h3>${payments.join("")}${addButton(line, "payments", "Add a payment")}
    <button class="btn" id="lineDone">Done</button>
    <button class="btn ghost" id="lineRemove">Remove this line</button></div>`);

  $("lineName").oninput = (e) => change({ name: e.target.value });
  $("lineNote").oninput = (e) => change({ note: e.target.value });
  $("lineAmount").oninput = (e) => {
    writeCommas(e.target);
    change({ amount: readNumber(e.target.value) });
  };

  // Rough guess, or from a professional
  const showSource = (source) =>
    $("lineSource")
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", b.dataset.source === source));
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
