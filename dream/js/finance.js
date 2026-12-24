/*
  FINANCE: the Finance tab. The simulator of the current app, in the look of Dream (mockup A).

  Nothing is calculated here. The figures come from js/homes/simulator-math.js, the fields from
  js/homes/simulator-inputs.js and the PDF from js/homes/pdf.js. The current app uses the same files,
  so both apps always give the same result.

  How it works:
    drawFinance()   is called by render(): it writes the whole page again, then connects its buttons
    financeHtml()   the page: the linked home, the black card, and the open part
    partHtml()      one part: a large figure and its lines
    openForm()      a tap on a line opens a panel, where you change the inputs behind that line

  Short names: s = your inputs, c = the results, o = the linked home, k = the name of one input.
*/

// ---------- What is open ----------
//
// The four parts of the page: [id, name on screen]
const FINANCE_PARTS = [
  ["costs", "Costs"],
  ["loan", "Loan"],
  ["returns", "Returns"],
  ["years", "20 years"],
];
let financePart = "costs";
let hasRent = false; // the black card: false = no rent, true = with rent
let isMoreOpen = false; // are the lines behind "More details" visible?

// ---------- The lines of each part ----------
//
// Each line: [the start of its title in simGroups or simBoxes, the form that a tap opens].
// Why the start: some titles contain a figure, such as "Contingency 15%".
// Without a form, the figure is only a result. A new figure of the simulator must be added here.
const FINANCE_LINES = {
  costs: {
    large: "Total project cost",
    main: [
      ["Bid / price", "price"],
      ["Registration duties", "duties"],
      ["Notary & fees", "notary"],
      ["Works, all-in", "works"],
      ["Mortgage deed costs", "deed"],
    ],
    paidWith: [
      ["Own cash in", "cash"],
      ["Family loan", "family"],
      ["Bank loan", "bank"],
    ],
    more: [
      ["Price + costs"],
      ["Maximum bid"],
      ["Works budget", "works"],
      ["Contingency", "works"],
      ["Grants", "works"],
      ["Duration", "works"],
      ["Costs during works", "works"],
    ],
  },
  loan: {
    large: "Bank loan",
    main: [
      ["Bank / month", "bank"],
      ["Bank vs your limit", "limit"],
      ["Family / month", "family"],
      ["Own cash in", "cash"],
      ["Family loan", "family"],
    ],
    paidWith: [],
    more: [
      ["Bank interest", "bank"],
      ["Mortgage deed costs", "deed"],
    ],
  },
  returns: {
    large: "Yearly ROI on cash",
    main: [
      ["ROI 10 years"],
      ["Yearly ROI on my cash"],
      ["Stocks at", "stocks"],
      ["Rent / month", "rent"],
      ["Tax & insurance", "running"],
      ["Value growth", "growth"],
      ["Net rental yield"],
    ],
    paidWith: [],
    more: [
      ["Rent / year", "rent"],
      ["Vacancy", "rent"],
      ["Net rent"],
      ["Rent covers"],
      ["You pay / year"],
      ["Cash in, 10 years"],
      ["Cash after 10 years"],
      ["Gain, 10 years"],
      ["My cash in, 10 years"],
      ["My gain, 10 years"],
    ],
  },
};

// ---------- The forms ----------
//
// One form per subject. fields = the names of its inputs, their titles are in SIM_FIELDS.
// results = the figures that change while you type, shown at the top of the form.
const COST_RESULTS = ["Total project cost", "Bank / month"];
const RETURN_RESULTS = ["Yearly ROI on cash", "ROI 10 years"];
const FINANCE_FORMS = {
  price: { title: "Price", fields: ["bid"], results: COST_RESULTS },
  duties: { title: "Registration duties", fields: ["reg"], results: COST_RESULTS },
  notary: { title: "Notary & fees", fields: ["notary"], results: COST_RESULTS },
  works: {
    title: "Works",
    fields: ["works", "cont", "grant", "wm", "util"],
    results: ["Works, all-in", ...COST_RESULTS],
  },
  deed: { title: "Mortgage deed costs", fields: ["deed"], results: COST_RESULTS },
  cash: { title: "Own cash", fields: ["own"], results: ["Bank loan", "Bank / month"] },
  family: {
    title: "Family loan",
    fields: ["fam", "famY", "famRate"],
    results: ["Family / month", "Bank loan", "Bank / month"],
  },
  bank: { title: "Bank loan", fields: ["rate", "years"], results: ["Bank loan", "Bank / month"] },
  limit: { title: "Your limit", fields: ["cap"], results: ["Bank / month", "Bank vs your limit"] },
  rent: { title: "Rent", fields: ["coloc", "vac"], results: ["Net rent", ...RETURN_RESULTS] },
  running: { title: "Tax & insurance", fields: ["tax", "ins"], results: RETURN_RESULTS },
  growth: { title: "Growth", fields: ["grow", "idx"], results: RETURN_RESULTS },
  stocks: { title: "Stock market", fields: ["stock"], results: ["Stocks at", "ROI 10 years"] },
};

// One field: its title, what you typed, and its unit. hint = the pale text when it is empty.
function simField(s, k, hint = "") {
  const [title, unit] = SIM_FIELDS[k];
  const keyboard = SIM_MONEY.includes(k) ? "numeric" : "decimal";
  return `<label class="field"><span>${esc(title)}</span>
    <span class="unit"><input data-k="${k}" inputmode="${keyboard}" autocomplete="off"
      value="${esc(simText(k, s[k]))}" placeholder="${esc(hint)}" /><em>${unit}</em></span></label>`;
}

// ---------- The figures ----------
//
// An amount per month. White with a minus: you pay. Green with a plus: rent left over.
function signedMoney(amount) {
  if (amount < -0.5) return `<span class="out">−${eurF(-amount)}</span>`;
  if (amount > 0.5) return `<span class="in">+${eurF(amount)}</span>`;
  return `<span class="">€0</span>`;
}

// The black "Monthly payments" card, pinned at the top while you scroll.
// In: the results c, and withRent = which side of its switch is chosen.
function paymentsHtml(c, withRent) {
  const total = withRent ? -c.after : -c.y1;
  const [bank, family, costs] = withRent ? [c.rb, c.rf, c.rc] : [-c.pay, -c.famPay, c.ncNo];
  const column = (name, amount) =>
    `<span><small>${name}</small><b>${signedMoney(amount)}</b></span>`;
  const isMissing = withRent && !c.revY;
  return `<p>Monthly payments<b>${signedMoney(total)}</b></p>
    <div class="rentSwitch">
      <button data-rent="no" aria-pressed="${!withRent}">No rent</button>
      <button data-rent="yes" aria-pressed="${withRent}">With rent</button>
    </div>
    <div class="payColumns">${column("Bank", bank)}${column("Family", family)}${column("Costs", costs)}</div>
    ${isMissing ? `<small>No rent entered yet. You can add it in Returns.</small>` : ""}`;
}

// A function that finds a figure by the start of its title. It gives [title, value].
function figureFinder(s, c) {
  const groups = simGroups(s, c, s.bid, maxBid(s), eurF, false);
  const figures = [...simBoxes(c), ...groups.flatMap(([, boxes]) => boxes)];
  return (start) => figures.find(([title]) => title.startsWith(start));
}

// The small arrow of a line that you can change
const ARROW = `<svg width="7" height="12" viewBox="0 0 7 12" aria-hidden="true"><path d="M1 1l5 5-5 5" /></svg>`;

// One line. A tap opens its form (arrow) or its explanation (ⓘ). The others are plain text.
function figureLine([title, value], form) {
  const look = value.startsWith("Over ") ? "over" : "";
  const hasInfo = !form && SIM_TIPS[title];
  const text = `<span>${esc(title)}${hasInfo ? ` <i class="info">i</i>` : ""}</span><b class="${look}">${esc(value)}</b>`;
  if (form) return `<button class="figure" data-form="${form}">${text}${ARROW}</button>`;
  if (hasInfo) return `<button class="figure" data-tip="${esc(title)}">${text}</button>`;
  return `<div class="figure">${text}</div>`;
}

// The warnings of the simulator are about the loan, except one: the allowance you just lose is
// about the costs. Out: the warnings for this part, as text for the page.
function warningsHtml(s, c, name) {
  const isAboutCosts = (text) => text.includes("Allowance cliff");
  return simWarnings(s, c)
    .filter((text) => name === (isAboutCosts(text) ? "costs" : "loan"))
    .map((text) => `<p class="warning">${text}</p>`)
    .join("");
}

// ---------- The page ----------
//
// The underlined names of the parts. Works uses them too. chosen = the open part.
const partTabs = (parts, chosen) =>
  `<div class="partTabs">${parts
    .map(
      ([id, name]) => `<button data-part="${id}" aria-pressed="${id === chosen}">${name}</button>`,
    )
    .join("")}</div>`;

// The list of homes you can link, under the title of the page. Works uses it too, so it has no id:
// both pages stay in the document, and an id would only find the first one.
// none = the text of the first choice, without a home.
function linkedChoice(o, none) {
  const options = simChoices(o?.id).map((x) => {
    const price = x.price ? " · " + eur(x.price) : "";
    return `<option value="${esc(x.id)}" ${x.id === o?.id ? "selected" : ""}>${esc(x.title)}${price}</option>`;
  });
  return `<select class="homeChoice" aria-label="Linked listing">
    <option value="">${none}</option>${options.join("")}</select>`;
}

// The open part of the page. In: your inputs, the results, and the linked home or null.
function partHtml(s, c, o) {
  // 20 years: the table, and the two rates behind it
  if (financePart === "years") {
    const rate = (k) => figureLine([SIM_FIELDS[k][0], `${+(s[k] || 0)}% /y`], "growth");
    return `<div class="tableBox">${simTenYears(s, s.bid, c)}</div>${rate("grow")}${rate("idx")}`;
  }

  const find = figureFinder(s, c);
  const lines = (list) => list.map(([start, form]) => figureLine(find(start), form)).join("");
  const { large, main, paidWith, more } = FINANCE_LINES[financePart];
  const [title, value] = find(large);
  const largeText = `<small>${esc(title)}</small>${SIM_TIPS[title] ? ` <i class="info">i</i>` : ""}<b>${esc(value)}</b>`;
  const largeFigure = SIM_TIPS[title]
    ? `<button class="large" data-tip="${esc(title)}">${largeText}</button>`
    : `<div class="large">${largeText}</div>`;

  // Only in Costs: the difference with your estimate, and the button to Works
  const isCosts = financePart === "costs";
  const toWorks = `${worksNote(o)}<button class="btn" data-works>Plan the works budget</button>`;
  const openHomeButton =
    isCosts && o ? `<button class="btn ghost" data-open>Open listing</button>` : "";
  return `${largeFigure}${lines(main)}<div class="strong">${lines(paidWith)}</div>
    ${warningsHtml(s, c, financePart)}${isCosts ? toWorks : ""}
    <button class="more" data-more aria-expanded="${isMoreOpen}">${isMoreOpen ? "Less" : "More details"}</button>
    ${isMoreOpen ? lines(more) + openHomeButton : ""}`;
}

// The whole page. In: the linked home (or null) and your inputs.
function financeHtml({ o, s }) {
  const c = simFull(s, s.bid);
  simLast = c; // for the texts of the ⓘ buttons
  return `${linkedChoice(o, "Not linked · manual figures")}
    <div class="payments">${paymentsHtml(c, hasRent)}</div>
    ${partTabs(FINANCE_PARTS, financePart)}
    ${partHtml(s, c, o)}
    <p class="help">Estimates only. Fee scale: Biddit Brussels sale conditions; check the allowance, the loan and the works budget with your notary, bank and architect. Your figures are saved in your private data repo.</p>`;
}

// The text of the page as it is now on the screen
let shownFinance = "";

// Draw the Finance tab. Called by render().
// The text of the page is ready before it replaces the old one: a mistake in a figure can never
// leave a page that looks good, but whose buttons are dead.
function drawFinance() {
  if (!isLoaded()) return ($("finance").innerHTML = `<p class="empty">Loading your figures…</p>`);
  const { o, s } = simLinked();
  const box = $("finance");
  const html = financeHtml({ o, s });

  // Nothing changed: leave the page alone. When you come back to the app, it loads your data again
  // and calls render(). Replacing the buttons at that moment could lose the tap of your finger.
  if (html === shownFinance && box.querySelector(".homeChoice")) return;
  shownFinance = html;
  box.innerHTML = html;

  box.querySelector(".homeChoice").onchange = linkHome;
  onTap(box, "[data-part]", (b) => {
    financePart = b.dataset.part;
    openPage("finance");
  });
  onTap(box, "[data-rent]", (b) => {
    hasRent = b.dataset.rent === "yes";
    render();
  });
  onTap(box, "[data-more]", () => {
    isMoreOpen = !isMoreOpen;
    render();
  });
  onTap(box, "[data-form]", (b) => openForm(b.dataset.form));
  onTap(box, "[data-tip]", (b) => simTip(b.dataset.tip));
  onTap(box, "[data-works]", () => openPage("works"));
  onTap(box, "[data-open]", () => openHome(o.id));

  // Load the PDF tool in advance, so that the button reacts fast
  loadJsPDF().catch(() => {});
}

// Another home was chosen in the list, or none. Finance and Works always show the same home.
function linkHome(e) {
  setReview("_sim", { linked: e.target.value || null }, true);
  render();
}

// The button "Open PDF", at the top of the page.
// Open the empty tab right at the tap: the browser would block it if we waited for the PDF.
function openFinancePdf() {
  const { o, s } = simLinked();
  const win = isStandalone() ? null : window.open("", "_blank");
  simPDF(s, o, win);
}

// ---------- The panel of one form ----------
//
// What only one form has: the type of sale, the allowance, the notary field of a Biddit auction
function formExtra(s, name) {
  if (name === "price")
    return `<h3>Type of sale</h3>
      <div class="switch wide">
        <button data-sale="auction" aria-pressed="${s.sale === "auction"}">Biddit auction</button>
        <button data-sale="private" aria-pressed="${s.sale !== "auction"}">Private sale</button>
      </div>
      <p class="help">This changes the notary fees.</p>`;
  if (name === "duties")
    return `<button class="onOff" id="allowance" role="switch" aria-checked="${Boolean(s.abat)}"><span>First home: registration allowance</span><i></i></button>
      <p class="help">€200k with no registration duties if the price is ≤ €600k and it becomes your main residence. Above €600k you lose all of it.</p>`;
  if (name === "notary")
    return s.sale === "auction"
      ? `<p class="help">Biddit: leave it empty to use the notary's fixed scale (${bidditNotary(s.bid)}% at this price, incl. Biddit and admin costs).</p>`
      : `<p class="help">Private sale: notary fees, deed costs and admin, about 1.5–2% of the price.</p>`;
  if (name === "growth")
    return `<p class="help">The value starts at price + works, then grows by the first rate. Rent and costs grow by the second one. More about it: the ⓘ of "Property value", in 20 years.</p>`;
  return "";
}

// The figures at the top of a form. They change while you type.
function formResults(s, name) {
  const c = simFull(s, s.bid);
  simLast = c;
  const find = figureFinder(s, c);
  const rows = FINANCE_FORMS[name].results
    .map(find)
    .map(
      ([title, value]) => `<div class="strong"><dt>${esc(title)}</dt><dd>${esc(value)}</dd></div>`,
    );
  return rows.join("");
}

// The form. In: your inputs, the linked home or null, and the name of the form.
function formHtml(s, o, name) {
  const { title, fields } = FINANCE_FORMS[name];
  const results = formResults(s, name);
  const isAuction = s.sale === "auction";
  const inputs = fields.map((k) => {
    // Biddit and a private sale each have their own notary field
    if (k === "notary" && isAuction) return simField(s, "notaryA", "auto: " + bidditNotary(s.bid));
    return simField(s, k);
  });
  const isShared = FIN_KEYS.includes(fields[0]);
  const about = isShared ? "Shared by all homes" : o ? `Only for ${o.title}` : "Manual figures";
  return `<div class="figureForm"><h2>${esc(title)}</h2><p class="muted">${esc(about)}</p>
    <dl class="totals" id="formResults">${results}</dl>
    <div class="fields ${fields.length === 1 ? "one" : ""}">${inputs.join("")}</div>
    ${formExtra(s, name)}
    <button class="btn" id="formDone">Done</button></div>`;
}

// Open a form. Every change is saved at once. When the panel closes, the page is drawn again.
function openForm(name) {
  const { o, s } = simLinked();
  openSheet(formHtml(s, o, name));
  const sheet = $("sheet");

  // Change one input: save it, then show the new figures. The fields stay as they are.
  const change = (k, value) => {
    s[k] = value;
    saveSim(s, k, o?.id);
    $("formResults").innerHTML = formResults(s, name);
  };
  sheet.querySelectorAll("[data-k]").forEach((field) => {
    field.oninput = () => change(field.dataset.k, readSimField(field));
  });
  onTap(sheet, "[data-sale]", (b) => {
    change("sale", b.dataset.sale);
    sheet.querySelectorAll("[data-sale]").forEach((x) => x.setAttribute("aria-pressed", x === b));
  });
  onTap(sheet, "#allowance", (b) => {
    change("abat", !s.abat);
    b.setAttribute("aria-checked", s.abat);
  });
  $("formDone").onclick = closeSheet;
}
