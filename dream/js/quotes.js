/*
  QUOTES: the quotes and the payments of the works, and what they do to the budget.

  Each line of works (see works.js) can have two lists:
    quotes:   { id, name, amount, signed }       name = who gives it. signed = you accepted it.
    payments: { id, name, amount, date, paid }   name = what it is for. paid = the money has left.
  They are saved inside the line, so they stay with it.

  The four amounts of a line:
    budget     what you planned
    signed     the quotes you signed
    paid       the payments you made
    forecast   what it will probably cost: the signed quotes, or the budget while nothing is signed

  Short names: id = the id of the works simulation, kind = "quotes" or "payments".
*/

// The words of the form of each kind. flag = the name of its switch in the data.
const PART_KINDS = {
  quotes: {
    title: "Quote",
    name: "From whom",
    example: "For example: Electrician A",
    flag: "signed",
    flagTitle: "Signed",
    help: "Only signed quotes count in the forecast.",
  },
  payments: {
    title: "Payment",
    name: "What for",
    example: "For example: deposit, 30%",
    flag: "paid",
    flagTitle: "Paid",
    help: "Not paid yet? Switch this off: it shows as Later, then as Due from its date.",
  },
};

// ---------- The data ----------
//
// The quotes or payments of a line. Left out: the ones that are still completely empty.
const partsOf = (line, kind) =>
  (line[kind] || []).filter((part) => part.name?.trim() || part.amount);

// The name of a line, a quote or a payment
const nameOf = (item) => item.name?.trim() || "Unnamed";

// Change the list of one line, and save it. edit = a function from the old list to the new one.
function editParts(id, lineId, kind, edit) {
  const line = allLines(id).find((x) => x.id === lineId);
  if (line) changeLine(id, lineId, { [kind]: edit(line) });
}

// Add an empty quote or payment, and give back its id.
// A new payment starts as paid today, because that is the usual reason to write it down.
function addPart(id, lineId, kind, values = {}) {
  const partId = newId();
  const start = kind === "payments" ? { date: todayText(), paid: true } : { signed: false };
  const part = { id: partId, name: "", amount: null, ...start, ...values };
  editParts(id, lineId, kind, (line) => [...partsOf(line, kind), part]);
  return partId;
}

function changePart(id, lineId, kind, partId, values) {
  editParts(id, lineId, kind, (line) =>
    line[kind].map((part) => (part.id === partId ? { ...part, ...values } : part)),
  );
}

function removePart(id, lineId, kind, partId) {
  editParts(id, lineId, kind, (line) => line[kind].filter((part) => part.id !== partId));
}

// ---------- The budget ----------
//
// Add up the amounts of a list. A missing amount counts as 0.
const sumAmounts = (list) => list.reduce((total, x) => total + (x.amount || 0), 0);

// The four amounts of one line.
// The forecast is never below what is paid: extra works are often paid without a new quote.
// Example: budget 16,000, signed 17,900, paid 5,370 -> forecast 17,900
function lineBudget(line) {
  const budget = lineAmount(line);
  const signed = sumAmounts(partsOf(line, "quotes").filter((quote) => quote.signed));
  const paid = sumAmounts(partsOf(line, "payments").filter((payment) => payment.paid));
  const forecast = Math.max(signed || budget, paid);
  return { budget, signed, paid, forecast };
}

// The same four amounts for all the lines together
function budgetTotals(lines) {
  const total = { paid: 0, signed: 0, budget: 0, forecast: 0 };
  for (const line of lines) {
    const amounts = lineBudget(line);
    for (const name in total) total[name] += amounts[name];
  }
  return total;
}

// Is a line under or over its budget? Out: the text, and isOver = true when it costs more.
// Example: budget 28,000 and signed 26,400 -> "€1,600 under"
function budgetGap(line) {
  const { budget, signed, forecast } = lineBudget(line);
  const text = (words) => ({ text: words, isOver: false });
  if (!forecast) return text("No amount yet");
  if (!budget) return text("No budget yet");
  if (forecast > budget) return { text: `${eurF(forecast - budget)} over`, isOver: true };
  if (!signed) return text("No quote signed");
  return text(forecast < budget ? `${eurF(budget - forecast)} under` : "On budget");
}

// How much of the contingency (extra for surprises) does the forecast need?
// Example: budget 120,000 with 15% -> 18,000 extra. A forecast of 125,000 uses 5,000 of it.
function contingencyText({ budget, forecast }, percent) {
  const contingency = (budget * percent) / 100;
  const used = Math.max(0, forecast - budget);
  if (used > contingency)
    return { text: `${eurF(used - contingency)} more than budget and contingency`, isOver: true };
  if (used > 0)
    return { text: `${eurF(used)} of the ${eurF(contingency)} contingency used`, isOver: false };
  if (!percent) return { text: "No contingency chosen yet", isOver: false };
  return { text: `Contingency of ${eurF(contingency)} untouched`, isOver: false };
}

// The lengths of the bar of a line, in %. The full length is the largest of the amounts.
// Why not always the budget: above budget, the bar would look fully paid too early.
function barWidths(line) {
  const { budget, signed, paid } = lineBudget(line);
  const full = Math.max(budget, signed, paid);
  if (!full) return { signed: 0, paid: 0 };
  return { signed: (signed / full) * 100, paid: (paid / full) * 100 };
}

// Paid, due (its date has come) or later. Dates like "2026-12-24" can be compared as text.
function paymentState(payment, today) {
  if (payment.paid) return "Paid";
  return payment.date && payment.date <= today ? "Due" : "Later";
}

// ---------- On the screen ----------
//
// One quote. The black label "Signed" shows the one you accepted.
const quoteRow = (line, quote) =>
  `<button class="partLine" data-kind="quotes" data-owner="${esc(line.id)}" data-part="${esc(quote.id)}">
    <span>${esc(nameOf(quote))}</span>
    ${quote.signed ? `<i class="signed">Signed</i>` : ""}<b>${quote.amount ? eurF(quote.amount) : "–"}</b></button>`;

// One payment. about = the small text under its name.
function paymentRow(line, payment, about, today) {
  const state = paymentState(payment, today);
  return `<button class="partLine" data-kind="payments" data-owner="${esc(line.id)}" data-part="${esc(payment.id)}">
    <span>${esc(nameOf(payment))}<small>${esc(about)}</small></span>
    <b class="${state === "Due" ? "over" : ""}">${state} ${payment.amount ? eurF(payment.amount) : "–"}</b></button>`;
}

const addButton = (line, kind, text) =>
  `<button class="addPart" data-kind="${kind}" data-owner="${esc(line.id)}">+ ${text}</button>`;

// How an action about this line of works starts. Once a quote is signed, there is none to ask for.
const quoteAction = (line) =>
  (partsOf(line, "quotes").some((quote) => quote.signed) ? "Works: " : "Ask for a quote: ") +
  nameOf(line);

// The button that starts it
const askButton = (line) =>
  `<button class="addPart" data-ask="${esc(line.id)}">+ Add action</button>`;

// Three amounts in a gray card: [title, amount, colour of the dot]
const amountsCard = (amounts) =>
  `<div class="amounts">${amounts
    .map(
      ([title, amount, dot]) =>
        `<div><span><i class="${dot}"></i>${title}</span><b>${eurF(amount)}</b></div>`,
    )
    .join("")}</div>`;

// The part Quotes: the lines of works, each with its quotes
function quotesHtml(lines) {
  if (!lines.length) return `<p class="empty">First add the works in Budget.</p>`;
  return lines
    .map((line) => {
      const rows = partsOf(line, "quotes").map((quote) => quoteRow(line, quote));
      const budget = lineAmount(line) ? `Budget ${eurF(lineAmount(line))}` : "No budget yet";
      return `<section class="quotes"><div class="lineTitle"><h3>${esc(nameOf(line))}</h3><small>${budget}</small></div>
        ${rows.join("")}<div class="addParts">${addButton(line, "quotes", "Add a quote")}${askButton(line)}</div></section>`;
    })
    .join("");
}

// The part Payments: all of them together, the oldest first. Without a date: at the end.
function paymentsListHtml(lines, today) {
  const all = lines.flatMap((line) =>
    partsOf(line, "payments").map((payment) => ({ line, payment })),
  );
  if (!all.length)
    return `<p class="empty">No payments yet. Tap + to write down a deposit, an invoice or a payment to come.</p>`;
  const date = (x) => x.payment.date || "9999";
  all.sort((a, b) => date(a).localeCompare(date(b)));
  const total = (state) =>
    sumAmounts(all.map((x) => x.payment).filter((p) => paymentState(p, today) === state));
  const rows = all.map(({ line, payment }) => {
    const about = [line.name?.trim(), payment.date && fmtDate(payment.date)].filter(Boolean);
    return paymentRow(line, payment, about.join(" · "), today);
  });
  return `${amountsCard([
    ["Paid", total("Paid"), "dark"],
    ["Due", total("Due"), "orange"],
    ["Later", total("Later"), "pale"],
  ])}${rows.join("")}`;
}

// ---------- Taps and forms ----------
//
// A tap on a quote, a payment or "+ Add": open its form.
// back = what to do when the form is done: close the panel, or go back to the line of works.
function tapPart(id, e, back) {
  const b = e.target.closest("[data-owner]");
  if (!b) return;
  const { owner, kind } = b.dataset;
  openPart(id, owner, kind, b.dataset.part || addPart(id, owner, kind), () => back(owner));
}

// The + at the top, in Quotes and Payments: for which works? With one line, there is nothing to ask.
function choosePartLine(id, kind) {
  const lines = worksLines(id);
  if (!lines.length) return toast("First add the works in Budget");
  const open = (lineId) => openPart(id, lineId, kind, addPart(id, lineId, kind), closeSheet);
  if (lines.length === 1) return open(lines[0].id);
  const choices = lines.map(
    (line) =>
      `<button class="partLine" data-line="${esc(line.id)}"><span>${esc(nameOf(line))}</span></button>`,
  );
  openSheet(`<div id="partChoice"><h2>For which works?</h2>${choices.join("")}</div>`);
  $("partChoice").onclick = (e) => {
    const b = e.target.closest("[data-line]");
    if (b) open(b.dataset.line);
  };
}

// The field for an amount. hint = the pale text when it is empty.
const amountField = (id, amount, hint = "", title = "Amount, VAT included") =>
  textField(
    title,
    `id="${id}" inputmode="numeric" placeholder="${hint}"`,
    amount ? amount.toLocaleString("en-GB") : "",
    "€",
  );

// The form of one quote or payment. Every change is saved at once.
function openPart(id, lineId, kind, partId, back) {
  const line = allLines(id).find((x) => x.id === lineId);
  const part = line?.[kind]?.find((x) => x.id === partId);
  if (!part) return;
  const words = PART_KINDS[kind];
  const change = (values) => changePart(id, lineId, kind, partId, values);
  openSheet(`<div class="lineForm"><h2>${words.title}</h2><p class="muted">${esc(line.name || "")}</p>
    ${textField(words.name, `id="partName" placeholder="${words.example}"`, part.name || "")}
    ${amountField("partAmount", part.amount)}
    ${kind === "payments" ? textField("Date", `id="partDate" type="date"`, part.date || "") : ""}
    ${onOffSwitch("partFlag", words.flagTitle, part[words.flag])}
    <p class="help">${words.help}</p>
    <button class="btn" id="partDone">Done</button>
    <button class="btn ghost" id="partRemove">Remove this ${words.title.toLowerCase()}</button></div>`);

  $("partName").oninput = (e) => change({ name: e.target.value });
  $("partAmount").oninput = (e) => {
    writeCommas(e.target);
    change({ amount: readNumber(e.target.value) });
  };
  if (kind === "payments") $("partDate").onchange = (e) => change({ date: e.target.value });
  $("partFlag").onclick = () => {
    const isOn = $("partFlag").getAttribute("aria-checked") !== "true";
    $("partFlag").setAttribute("aria-checked", isOn);
    change({ [words.flag]: isOn });
  };
  $("partDone").onclick = back;
  $("partRemove").onclick = () => {
    if (!confirm(`Remove this ${words.title.toLowerCase()}? This cannot be undone.`)) return;
    removePart(id, lineId, kind, partId);
    back();
  };
}
