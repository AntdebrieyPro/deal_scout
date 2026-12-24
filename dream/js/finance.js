/*
  FINANCE: the Finance tab. The simulator of the current app, in the look of Dream.

  Nothing is calculated here. The figures come from js/homes/simulator-math.js, the fields from
  js/homes/simulator-inputs.js and the PDF from js/homes/pdf.js. The current app uses the same files,
  so both apps always give the same result.

  How it works:
    drawFinance()   is called by render(), and builds the page when needed
    financeHtml()   the page: the black card, four parts, and the fields of each part
    partsHtml()     the figures of the four parts: Costs, Loan, Returns and 20 years
    drawResults()   recalculates and refreshes the figures, after every change

  Short names: s = your inputs, c = the results, o = the linked home, k = the name of one input.
*/

// ---------- The fields ----------
//
// The fields of each part of the page, in this order. Their titles are in SIM_FIELDS.
const PROPERTY_FIELDS = ["bid", "works", "cont", "grant", "wm", "util"];
const LOAN_FIELDS = ["own", "fam", "famY", "famRate", "rate", "years", "cap", "deed"];
const RENT_FIELDS = ["coloc", "vac", "tax", "ins"];
const GROWTH_FIELDS = ["grow", "idx", "stock"];

// The four parts of the page: [id, name on screen], and the one that is open
const FINANCE_PARTS = [
  ["costs", "Costs"],
  ["loan", "Loan"],
  ["returns", "Returns"],
  ["years", "20 years"],
];
let financePart = "costs";

// The underlined names of the parts. Works uses them too. chosen = the open part.
const partTabs = (parts, chosen) =>
  `<div class="partTabs">${parts
    .map(
      ([id, name]) => `<button data-part="${id}" aria-pressed="${id === chosen}">${name}</button>`,
    )
    .join("")}</div>`;

// One field: its title, what you typed, and its unit. hint = the pale text when it is empty.
function simField(s, k, hint = "") {
  const [title, unit] = SIM_FIELDS[k];
  const keyboard = SIM_MONEY.includes(k) ? "numeric" : "decimal";
  return `<label class="field"><span>${esc(title)}</span>
    <span class="unit"><input data-k="${k}" inputmode="${keyboard}" autocomplete="off"
      value="${esc(simText(k, s[k]))}" placeholder="${esc(hint)}" /><em>${unit}</em></span></label>`;
}
const simFields = (s, names) =>
  `<div class="fields">${names.map((k) => simField(s, k)).join("")}</div>`;

// The list of homes you can link, under the title of the page. none = the text of the first choice, without a home.
function linkedChoice(o, none) {
  const options = simChoices(o?.id).map((x) => {
    const price = x.price ? " · " + eur(x.price) : "";
    return `<option value="${esc(x.id)}" ${x.id === o?.id ? "selected" : ""}>${esc(x.title)}${price}</option>`;
  });
  return `<select class="homeChoice" id="linkedHome" aria-label="Linked listing">
    <option value="">${none}</option>${options.join("")}</select>`;
}

// The page. In: the linked home (or null) and your inputs. drawResults fills the empty boxes.
// All four parts are there, and only the open one is shown, so a field keeps what you typed.
function financeHtml({ o, s }) {
  const part = (id, fields) => `<div id="${id}" ${id === financePart ? "" : "hidden"}>
    <div class="results"></div>${fields}</div>`;
  const costs = `
    <section><h2>${o ? "This property" : "The property"}</h2>
      ${simFields(s, PROPERTY_FIELDS)}
      <h3>Type of sale</h3>
      <div class="switch wide" id="saleType">
        <button data-sale="auction">Biddit auction</button>
        <button data-sale="private">Private sale</button>
      </div>
      <div class="fields">${simField(s, "reg")}<div id="notaryField"></div></div>
      <p class="help" id="notaryHelp"></p>
      <button class="onOff" id="allowance" role="switch"><span>First home: registration allowance</span><i></i></button>
      <p class="help">€200k with no registration duties if the price is ≤ €600k and it becomes your main residence. Above €600k you lose all of it.</p>
    </section>`;
  const loan = `
    <section><h2>Your finances</h2><p class="muted">Shared by all homes</p>
      ${simFields(s, LOAN_FIELDS)}</section>`;
  const returns = `
    <section><h2>Rent & running costs</h2>${simFields(s, RENT_FIELDS)}</section>
    <section><h2>Growth</h2><p class="muted">Shared by all homes</p>
      ${simFields(s, GROWTH_FIELDS)}</section>`;
  const years = `<p class="help">You can change the growth and the rent in Returns.</p>`;

  return `${linkedChoice(o, "Not linked · manual figures")}
    <div class="payments" id="payments"></div>
    ${partTabs(FINANCE_PARTS, financePart)}
    ${part("costs", costs)}${part("loan", loan)}${part("returns", returns)}${part("years", years)}
    <p class="help">Estimates only. Fee scale: Biddit Brussels sale conditions; check the allowance, the loan and the works budget with your notary, bank and architect. Your figures are saved in your private data repo.</p>`;
}

// Open another part of the page, and start at its top
function openFinancePart(id) {
  financePart = id;
  for (const [name] of FINANCE_PARTS) $(name).hidden = name !== id;
  $("finance")
    .querySelectorAll(".partTabs button")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.part === id));
  scrollTo({ top: 0 });
}

// Another home was chosen in the list, or none. Finance and Works always show the same home.
function linkHome(e) {
  setReview("_sim", { linked: e.target.value || null }, true);
  render();
}

// ---------- The results ----------
//
// An amount per month. Orange with a minus: you pay. Green with a plus: rent left over.
function signedMoney(amount) {
  if (amount < -0.5) return `<span class="out">−${eurF(-amount)}</span>`;
  return `<span class="in">${amount > 0.5 ? "+" + eurF(amount) : "€0"}</span>`;
}

// The black "Monthly payments" card, pinned at the top while you scroll.
// Two blocks, without and with rent. The names Bank, Family and Costs are above the first one only.
function paymentsHtml(c) {
  const names = ["Bank", "Family", "Costs"];
  const block = (title, total, amounts, hasNames) => {
    const columns = amounts.map(
      (amount, i) =>
        `<span>${hasNames ? `<small>${names[i]}</small>` : ""}<b>${signedMoney(amount)}</b></span>`,
    );
    return `<div class="payBlock"><p>${title}<b>${signedMoney(total)}</b></p>
      <div>${columns.join("")}</div></div>`;
  };
  const roi = c.r10Tot == null ? "–" : c.r10Tot.toFixed(1) + "% /y";
  return `${block("Monthly payments, no rent", -c.y1, [-c.pay, -c.famPay, c.ncNo], true)}
    ${block("With rent", -c.after, [c.rb, c.rf, c.rc], false)}
    <div class="payRoi"><i>* Yearly ROI on cash</i><b class="${(c.r10Tot ?? 0) < 0 ? "out" : "in"}">${roi}</b></div>`;
}

// The figures of each part, by the start of their title in simGroups and simBoxes.
// Why the start: some titles contain a figure, such as "Contingency 15%".
const COST_LINES = [
  "Bid / price",
  "Registration duties",
  "Notary & fees",
  "Works, all-in",
  "Mortgage deed costs",
];
const PAID_WITH_LINES = ["Own cash in", "Family loan", "Bank loan"];
const COST_DETAILS = [
  "Price + costs",
  "Maximum bid",
  "Works budget",
  "Contingency",
  "Grants",
  "Duration",
  "Costs during works",
];
const LOAN_LINES = [
  "Bank / month",
  "Family / month",
  "Bank vs your limit",
  "Bank interest",
  "Own cash in",
  "Family loan",
  "Mortgage deed costs",
];
const RETURN_LINES = [
  "ROI 10 years",
  "Yearly ROI on my cash",
  "Stocks at",
  "Net rental yield",
  "Value growth",
  "Cash in, 10 years",
  "Cash after 10 years",
  "Gain, 10 years",
  "My cash in, 10 years",
  "My gain, 10 years",
];
const RENT_LINES = [
  "Rent / month",
  "Rent / year",
  "Vacancy",
  "Tax & insurance",
  "Net rent",
  "Rent covers",
  "You pay / year",
];

// The ⓘ button of a figure, if it has an explanation
const infoButton = (title) =>
  SIM_TIPS[title]
    ? `<button class="info" data-tip="${esc(title)}" aria-label="What is ${esc(title)}?">i</button>`
    : "";

// The four parts, as text for the page. In: your inputs s, the results c, and the linked home or null.
function partsHtml(s, c, o = null) {
  const groups = simGroups(s, c, s.bid, maxBid(s), eurF, false);
  const figures = [...simBoxes(c), ...groups.flatMap(([, boxes]) => boxes)];
  const find = (start) => figures.find(([title]) => title.startsWith(start));

  // One large figure, then lines with a title and an amount
  const large = (start) => {
    const [title, value] = find(start);
    return `<div class="large"><small>${esc(title)}</small>${infoButton(title)}<b>${esc(value)}</b></div>`;
  };
  const lines = (starts, look = "") => {
    const rows = starts
      .map(find)
      .map(
        ([title, value]) =>
          `<div><dt>${esc(title)}${infoButton(title)}</dt><dd>${esc(value)}</dd></div>`,
      );
    return `<dl class="lines ${look}">${rows.join("")}</dl>`;
  };

  // The warnings are in every part: they are about the whole project
  const warnings = simWarnings(s, c)
    .map((text) => `<p class="warning">${text}</p>`)
    .join("");
  return {
    costs: `${large("Total project cost")}${lines(COST_LINES)}${lines(PAID_WITH_LINES, "strong")}
      ${warnings}<div id="worksNote"></div>
      <button class="btn" data-works>Plan the works budget</button>
      ${o ? `<button class="btn ghost" id="openLinked">Open listing</button>` : ""}
      <h3>Details</h3>${lines(COST_DETAILS)}`,
    loan: `${large("Bank loan")}${lines(LOAN_LINES)}${warnings}`,
    returns: `${large("Yearly ROI on cash")}${lines(RETURN_LINES)}${warnings}
      <h3>Rent</h3>${lines(RENT_LINES)}`,
    years: `${simTenYears(s, s.bid, c)}${warnings}`,
  };
}

// The notary field. Biddit and a private sale each have their own, so it changes with the type of sale.
function drawNotary(s) {
  const isAuction = s.sale === "auction";
  const k = isAuction ? "notaryA" : "notary";
  const hint = isAuction ? "auto: " + bidditNotary(s.bid) : "";

  // Same type of sale: change only the hint. Drawing the field again would close the keyboard.
  const field = $("notaryField").querySelector("input");
  if (field?.dataset.k === k) field.placeholder = hint;
  else $("notaryField").innerHTML = simField(s, k, hint);
  $("notaryHelp").textContent = isAuction
    ? `Biddit: leave notary empty to use the notary's fixed scale (${bidditNotary(s.bid)}% at this price, incl. Biddit and admin costs).`
    : "Private sale: notary fees, deed costs and admin, about 1.5–2% of the price.";
}

// Recalculate everything and refresh the figures. The fields stay as they are.
function drawResults(s, o) {
  const c = simFull(s, s.bid);
  simLast = c; // for the texts of the ⓘ buttons

  // Where is the field you are typing in? A new warning above it would push it down.
  const field = $("finance").contains(document.activeElement) ? document.activeElement : null;
  const before = field?.getBoundingClientRect().top;

  $("payments").innerHTML = paymentsHtml(c);
  const parts = partsHtml(s, c, o);
  for (const id in parts) $(id).querySelector(".results").innerHTML = parts[id];
  $("saleType")
    .querySelectorAll("button")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.sale === s.sale));
  $("worksNote").innerHTML = worksNote(o);
  $("allowance").setAttribute("aria-checked", Boolean(s.abat));
  drawNotary(s);

  // Move the page by the same distance, so that the field stays under your finger
  if (field) scrollBy(0, field.getBoundingClientRect().top - before);
}

// ---------- The page ----------
//
// Draw the Finance tab. Called by render().
function drawFinance() {
  if (!isLoaded()) return ($("finance").innerHTML = `<p class="empty">Loading your figures…</p>`);

  // You are typing: leave the page alone, otherwise the keyboard would close
  const active = document.activeElement;
  if (active?.dataset.k && $("finance").contains(active)) return;

  const { o, s } = simLinked();
  $("finance").innerHTML = financeHtml({ o, s });
  drawResults(s, o);
  bindFinance(s, o);

  // Load the PDF tool in advance, so that the button reacts fast
  loadJsPDF().catch(() => {});
}

// Make the fields and buttons work
function bindFinance(s, o) {
  // Change one input: save it, then recalculate
  const change = (k, value) => {
    s[k] = value;
    saveSim(s, k, o?.id);
    drawResults(s, o);
  };
  $("finance").oninput = (e) => {
    if (e.target.dataset.k) change(e.target.dataset.k, readSimField(e.target));
  };
  $("finance").onclick = (e) => {
    const sale = e.target.closest("[data-sale]");
    if (sale) change("sale", sale.dataset.sale);
    if (e.target.closest("#allowance")) change("abat", !s.abat);
    const info = e.target.closest("[data-tip]");
    if (info) simTip(info.dataset.tip);
    if (e.target.closest("[data-works]")) openPage("works");
    if (e.target.closest("#openLinked")) openHome(o.id);
    const part = e.target.closest("[data-part]");
    if (part) openFinancePart(part.dataset.part);
  };

  $("linkedHome").onchange = linkHome;

  // The button is at the top of the page, in index.html.
  // Open the empty tab right at the tap: the browser would block it if we waited for the PDF
  $("openPdf").onclick = () => {
    const win = isStandalone() ? null : window.open("", "_blank");
    simPDF(s, o, win);
  };
}
