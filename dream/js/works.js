/*
  WORKS: the Works tab. An estimate of the works of one home, line by line, before an offer.

  Each line has a name, an amount (VAT included), a note, and how sure the amount is.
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

// ---------- The lines ----------
//
// They are saved in the same record as the hearts (see home-page.js). A line is:
//   { id, name, amount, source, note }     amount = null when it is not known yet
// allLines gives everything that is saved, worksLines leaves out the lines that are still empty.
const allLines = (id) => rv(heartsKey(id)).works || [];
const worksLines = (id) =>
  allLines(id).filter((line) => line.name?.trim() || line.amount || line.note?.trim());

const saveLines = (id, works) => setReview(heartsKey(id), { works }, true);

// Add a line, and give back its id. The id is made from the time and a random number, so it is
// never used twice: later, the quotes and payments will need it to find their line.
function addLine(id, name) {
  const lineId = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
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
  const sum = (list) => list.reduce((total, line) => total + (line.amount || 0), 0);
  const total = sum(lines);
  const pro = sum(lines.filter((line) => line.source === "pro"));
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
// One line of the list. Tapping it opens its panel.
function lineHtml(line) {
  const source = SOURCES.find(([value]) => value === line.source)?.[1] || SOURCES[0][1];
  const about = [line.amount ? source : "No amount yet", line.note?.trim()].filter(Boolean);
  return `<button class="workLine" data-line="${esc(line.id)}">
    <span><b>${esc(line.name?.trim() || "Unnamed")}</b><small>${esc(about.join(" · "))}</small></span>
    <b>${line.amount ? eurF(line.amount) : "–"}</b></button>`;
}

// The totals under the lines, and the button to Finance
function totalsHtml(o, lines) {
  const s = simState(o);
  const totals = worksTotals(lines, s.cont);
  if (!totals.total) return "";
  const row = (title, amount, look = "") =>
    `<div class="${look}"><dt>${title}</dt><dd>${eurF(amount)}</dd></div>`;
  const { missing } = totals;
  const noun = missing === 1 ? "line without an amount is" : "lines without an amount are";
  const finance = worksDiffer(o)
    ? `<p class="help">Finance uses ${eurF(s.works)} for the works of this home.</p>
      <button class="btn" id="useInFinance">Use ${eurF(totals.total)} in Finance</button>`
    : `<p class="help">✓ Finance uses this amount.</p>`;
  return `<dl class="totals">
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
  const list = lines.length
    ? lines.map(lineHtml).join("")
    : `<p class="muted">No works yet. Tap below what this home needs, then add your own amounts. The app never suggests a price.</p>`;
  const ideas = suggestedLines(lines).map(
    (idea) => `<button data-idea="${esc(idea)}">+ ${esc(idea)}</button>`,
  );
  return `${choice}
    <section><h2>Estimate</h2>${list}${totalsHtml(o, lines)}</section>
    <section><h2>Add works</h2>
      <div class="statuses">${ideas.join("")}<button data-idea="">+ Something else</button></div>
    </section>`;
}

// Draw the Works tab. Called by render().
function drawWorks() {
  if (!isLoaded()) return ($("works").innerHTML = `<p class="empty">Loading your works…</p>`);
  const { o } = simLinked();
  $("works").innerHTML = worksHtml(o);
  $("linkedHome").onchange = linkHome;
  $("works").onclick = (e) => {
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
// Every change is saved at once. When the panel closes, closeSheet draws the page again.
function openLine(id, lineId) {
  const line = allLines(id).find((x) => x.id === lineId);
  if (!line) return;
  const change = (values) => changeLine(id, lineId, values);
  openSheet(`<div class="lineForm"><h2>Works line</h2>
    <label class="field"><span>Name</span>
      <span class="unit"><input id="lineName" autocomplete="off" placeholder="For example: new stairs" value="${esc(line.name)}" /></span></label>
    <label class="field"><span>Amount, VAT included</span>
      <span class="unit"><input id="lineAmount" inputmode="numeric" autocomplete="off" placeholder="Not known yet" value="${line.amount ? line.amount.toLocaleString("en-GB") : ""}" /><em>€</em></span></label>
    <h3>How sure is this amount?</h3>
    <div class="switch wide" id="lineSource">${SOURCES.map(([value, name]) => `<button data-source="${value}">${name}</button>`).join("")}</div>
    <label class="field"><span>Note</span>
      <textarea id="lineNote" placeholder="Who gave this amount, what is included…">${esc(line.note || "")}</textarea></label>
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

  $("lineDone").onclick = closeSheet;
  $("lineRemove").onclick = () => {
    if (!confirm("Remove this line? This cannot be undone.")) return;
    removeLine(id, lineId);
    closeSheet();
  };
}
