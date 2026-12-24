/*
  FINANCE: the Finance tab. The simulator of the current app, in the look of Dream.

  Nothing is calculated here. The figures come from js/homes/simulator-math.js, the fields from
  js/homes/simulator-inputs.js and the PDF from js/homes/pdf.js. The current app uses the same files,
  so both apps always give the same result.

  How it works:
    drawFinance()   is called by render(), and builds the page when needed
    financeHtml()   the page with all the fields
    drawResults()   recalculates and refreshes the results, after every change

  Short names: s = your inputs, c = the results, o = the linked home, k = the name of one input.
*/

// ---------- The fields ----------
//
// The fields of each part of the page, in this order. Their titles are in SIM_FIELDS.
const PROPERTY_FIELDS = ["bid", "works", "coloc", "vac", "wm"];
const RUNNING_FIELDS = ["cont", "grant", "tax", "ins", "util"];
const FINANCE_FIELDS = [
  "own",
  "fam",
  "famY",
  "famRate",
  "rate",
  "years",
  "cap",
  "deed",
  "grow",
  "idx",
  "stock",
];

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

// The list of homes you can link. none = the text of the first choice, without a home.
function linkedChoice(o, none) {
  const options = simChoices(o?.id).map((x) => {
    const price = x.price ? " · " + eur(x.price) : "";
    return `<option value="${esc(x.id)}" ${x.id === o?.id ? "selected" : ""}>${esc(x.title)}${price}</option>`;
  });
  return `<label class="field"><span>Linked listing</span>
    <select id="linkedHome"><option value="">${none}</option>${options.join("")}</select></label>`;
}

// The page. In: the linked home (or null) and your inputs. The empty boxes are filled by drawResults.
function financeHtml({ o, s }) {
  return `${linkedChoice(o, "Not linked · manual figures")}
    <div class="payments" id="payments"></div>
    <div class="pair">
      ${o ? `<button class="btn ghost" id="openLinked">Open listing</button>` : ""}
      <button class="btn ghost" id="openPdf">Open PDF</button>
    </div>

    <section><h2>${o ? "This property" : "The property"}</h2>
      ${simFields(s, PROPERTY_FIELDS)}
      <div id="worksNote"></div>
      <h3>Type of sale</h3>
      <div class="switch wide" id="saleType">
        <button data-sale="auction">Biddit auction</button>
        <button data-sale="private">Private sale</button>
      </div>
      <div class="fields">${simField(s, "reg")}<div id="notaryField"></div></div>
      <p class="help" id="notaryHelp"></p>
      <button class="onOff" id="allowance" role="switch"><span>First home: registration allowance</span><i></i></button>
      <p class="help">€200k with no registration duties if the price is ≤ €600k and it becomes your main residence. Above €600k you lose all of it.</p>
    </section>

    <section><h2>Works & running costs</h2>${simFields(s, RUNNING_FIELDS)}</section>

    <section><h2>Your finances</h2>
      <p class="muted">Shared by all homes</p>${simFields(s, FINANCE_FIELDS)}
      <div class="boxes" id="returns"></div>
    </section>

    <section><h2>Executive summary</h2><div id="summary"></div>
      <p class="help">Estimates only. Fee scale: Biddit Brussels sale conditions; check the allowance, the loan and the works budget with your notary, bank and architect. Your figures are saved in your private data repo.</p>
    </section>`;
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

// The black "Monthly payments" card, pinned at the top while you scroll
function paymentsHtml(c) {
  const line = (title, total, amounts) => `<div class="payLine">
    <span>${title}<b>${signedMoney(total)}</b></span>${amounts.map(signedMoney).join("")}</div>`;
  const roi = c.r10Tot == null ? "–" : c.r10Tot.toFixed(1) + "% /y";
  return `<div class="payLine payTitles"><b>Monthly payments</b><span>Bank</span><span>Family</span><span>Costs</span></div>
    ${line("No rent", -c.y1, [-c.pay, -c.famPay, c.ncNo])}
    ${line("With rent", -c.after, [c.rb, c.rf, c.rc])}
    <div class="payRoi"><i>* Yearly ROI on cash</i><b class="${(c.r10Tot ?? 0) < 0 ? "out" : "in"}">${roi}</b></div>`;
}

// Boxes with a title and a figure. A box with an explanation gets an ⓘ button.
const boxesHtml = (boxes) =>
  boxes
    .map(([title, value]) => {
      const info = SIM_TIPS[title]
        ? `<button class="info" data-tip="${esc(title)}" aria-label="What is ${esc(title)}?">i</button>`
        : "";
      return `<div class="box"><span>${esc(title)}</span><b>${esc(value)}</b>${info}</div>`;
    })
    .join("");

// The executive summary: the warnings, four blocks of figures, then the 20-year table
function summaryHtml(s, c) {
  const warnings = simWarnings(s, c).map((text) => `<p class="warning">${text}</p>`);
  const groups = simGroups(s, c, s.bid, maxBid(s), eurF, false);
  const blocks = groups.map(
    ([title, boxes], i) =>
      `<h3>${i + 1}. ${esc(title)}</h3><div class="boxes">${boxesHtml(boxes)}</div>`,
  );
  return `${warnings.join("")}${blocks.join("")}
    <h3>${groups.length + 1}. 20-year view</h3>${simTenYears(s, s.bid, c)}`;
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

// Recalculate everything and refresh the results. The fields stay as they are.
function drawResults(s, o) {
  const c = simFull(s, s.bid);
  simLast = c; // for the texts of the ⓘ buttons
  $("payments").innerHTML = paymentsHtml(c);
  $("returns").innerHTML = boxesHtml(simBoxes(c));
  $("summary").innerHTML = summaryHtml(s, c);
  $("saleType")
    .querySelectorAll("button")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.sale === s.sale));
  $("worksNote").innerHTML = worksNote(o);
  $("allowance").setAttribute("aria-checked", Boolean(s.abat));
  drawNotary(s);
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
  };

  $("linkedHome").onchange = linkHome;
  if (o) $("openLinked").onclick = () => openHome(o.id);

  // Open the empty tab right at the tap: the browser would block it if we waited for the PDF
  $("openPdf").onclick = () => {
    const win = isStandalone() ? null : window.open("", "_blank");
    simPDF(s, o, win);
  };
}
