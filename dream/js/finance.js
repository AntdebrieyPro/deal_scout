/*
  FINANCE: the Finance tab. The simulator of the current app, in the look of Dream (mockup A).

  Nothing is calculated here. The figures come from js/homes/simulator-math.js, the fields from
  js/homes/simulator-inputs.js and the PDF from js/homes/pdf.js. The current app uses the same files,
  so both apps always give the same result.

  How it works:
    drawFinance()   is called by render(): it writes the whole page again, then connects its buttons
    financeHtml()   the page: the open simulation, the black card, and the open part
    partHtml()      one part: a large figure and its lines
    openForm()      a tap on a line opens a panel, where you change the inputs behind that line

  The simulation on the page, its name and its home are in simulations.js and sim-panels.js.
  An input that is still empty is null. It counts as 0 (forMath), and the page says so.

  Short names: one = the simulation, s = its inputs, c = the results, o = the linked home,
  k = the name of one input.
*/

// ---------- What is open ----------
//
// The six parts of the page, chosen by Antoine: [id, name on screen]
const FINANCE_PARTS = [
  ["costs", "Costs"],
  ["cash", "Cash"],
  ["bank", "Bank"],
  ["rent", "Rent"],
  ["index", "Index"],
  ["return", "Return"],
];
let financePart = "costs";
let hasRent = false; // the black card: false = no rent, true = with rent

// ---------- The lines of each part ----------
//
// Each line: [the start of its title in simGroups or simBoxes, the form that a tap opens].
// Why the start: some titles contain a figure, such as "Contingency 15%".
// Without a form, the figure is only a result. A new figure of the simulator must be added here.
// large = the figure at the top, written in the same way.
const FINANCE_LINES = {
  // In the order in which the total is made. The last three are not part of it.
  costs: {
    large: ["Total project cost"],
    lines: [
      ["Bid / price", "price"],
      ["Registration duties", "duties"],
      ["Notary & fees", "notary"],
      ["Price + costs"],
      ["Works budget", "works"],
      ["Contingency", "works"],
      ["Grants", "works"],
      ["Works, all-in", "works"],
      ["Mortgage deed costs", "deed"],
      ["Maximum bid"],
      ["Duration", "works"],
      ["Costs during works", "works"],
    ],
  },
  // The cash: yours and the family's. What the bank lends is in Bank.
  cash: {
    large: ["Total cash"],
    lines: [
      ["Own cash in", "cash"],
      ["Family loan", "family"],
      ["Family / month", "family"],
      ["You pay / year"],
      ["Cash in, 10 years"],
      ["My cash in, 10 years"],
    ],
  },
  // The deed costs are not in the total: they are part of the project cost, so already paid with
  // your cash and the amount borrowed.
  bank: {
    large: ["Total to pay back"],
    lines: [
      ["Amount borrowed", "bank"],
      ["Interest rate", "bank"],
      ["Bank interest", "bank"],
      ["Mortgage deed costs", "deed"],
      ["Bank / month", "bank"],
      ["Bank vs your limit", "limit"],
    ],
  },
  rent: {
    large: ["Rent / month", "rent"],
    lines: [
      ["Rent / year", "rent"],
      ["Vacancy", "rent"],
      ["Tax & insurance", "running"],
      ["Net rent"],
      ["Rent covers"],
      ["Net rental yield"],
    ],
  },
  // How the value, the rent and the costs are expected to grow. Return is calculated with it.
  index: {
    large: ["Value growth", "growth"],
    lines: [
      ["Property value growth", "growth"],
      ["Rent & cost indexation", "growth"],
    ],
  },
  return: {
    large: ["Yearly ROI on cash"],
    lines: [
      ["ROI 10 years"],
      ["Yearly ROI on my cash"],
      ["Stocks at", "stocks"],
      ["Cash after 10 years"],
      ["Gain, 10 years"],
      ["My gain, 10 years"],
    ],
  },
};

// The % you chose, shown next to the title of its line. Example: "Notary & fees 1.6%".
// The simulator already does it for the vacancy, the contingency and the stocks.
// Empty duties are the legal ones, and an empty notary field of Biddit is its fixed scale.
const LINE_PERCENT = {
  "Registration duties": (s) => s.reg ?? REG * 100,
  "Notary & fees": (s) =>
    s.sale === "auction" ? (s.notaryA ?? (s.bid ? bidditNotary(s.bid) : null)) : s.notary,
  "Mortgage deed costs": (s) => s.deed,
  "Family loan": (s) => s.famRate,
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
  bank: { title: "Bank loan", fields: ["years", "rate"], results: ["Bank loan", "Bank / month"] },
  limit: { title: "Your limit", fields: ["cap"], results: ["Bank / month", "Bank vs your limit"] },
  rent: { title: "Rent", fields: ["coloc", "vac"], results: ["Net rent", ...RETURN_RESULTS] },
  running: { title: "Tax & insurance", fields: ["tax", "ins"], results: RETURN_RESULTS },
  growth: { title: "Growth", fields: ["grow", "idx"], results: RETURN_RESULTS },
  stocks: { title: "Stock market", fields: ["stock"], results: ["Stocks at", "ROI 10 years"] },
};

// ---------- What is still empty ----------
//
// The order in which the forms are filled in, with the button "Agree and continue"
const FORM_ORDER = [
  "price",
  "duties",
  "notary",
  "works",
  "deed",
  "cash",
  "family",
  "bank",
  "limit",
  "rent",
  "running",
  "growth",
  "stocks",
];

// Is there something to fill in for input k? Not when the app knows it, or does not need it.
function isMissing(one, s, k) {
  if (k === "bid") return s.bid == null || s.sale == null; // the type of sale is in the same form
  if (k === "reg") return s.abat == null; // the percentage is known, not if you get the allowance
  if (s[k] != null || k === "grant") return false;
  if (k === "notary") return s.sale !== "auction"; // Biddit has a fixed scale
  if (k === "rate") return !one.isAverage;
  if (k === "famY" || k === "famRate") return s.fam > 0;
  if (k === "vac") return s.coloc > 0;
  if (["cont", "wm", "util"].includes(k)) return s.works > 0;
  return true;
}

// The forms with something to fill in, in order
function emptyForms(one) {
  const s = inputsOf(one);
  return FORM_ORDER.filter((name) => FINANCE_FORMS[name].fields.some((k) => isMissing(one, s, k)));
}

// The next form to fill in after this one, or undefined when all the others are done
function nextForm(one, name) {
  const others = emptyForms(one).filter((x) => x !== name);
  return others.find((x) => FORM_ORDER.indexOf(x) > FORM_ORDER.indexOf(name)) || others[0];
}

// What a figure needs before it means something: [the start of its title, the test].
// Before that, the page shows a dash: €0 would look like a result. The others need the price.
const isFilled = (s, ...names) => names.every((k) => s[k] != null);
const isLoanReady = (s, c) => s.bid > 0 && (!c.bank || (s.years > 0 && isFilled(s, "rate")));
const FIGURE_NEEDS = [
  ["Own cash", (s) => isFilled(s, "own")],
  ["Family loan", (s) => isFilled(s, "fam")],
  ["Family / month", (s) => s.fam === 0 || isFilled(s, "fam", "famY")],
  ["Works", (s) => isFilled(s, "works")],
  ["Contingency", (s) => isFilled(s, "works", "cont")],
  ["Grants", (s) => isFilled(s, "grant")],
  ["Duration", (s) => isFilled(s, "wm")],
  ["Costs during", (s) => isFilled(s, "wm")],
  ["Maximum bid", (s) => isFilled(s, "cap", "years", "rate")],
  ["Bank vs", (s, c) => isLoanReady(s, c) && isFilled(s, "cap")],
  ["Interest rate", (s) => isFilled(s, "rate")],
  ["Total cash", (s) => isFilled(s, "own", "fam")],
  ["Total to pay", isLoanReady],
  ["Bank /", isLoanReady],
  ["Bank interest", isLoanReady],
  ["Property value growth", (s) => isFilled(s, "grow")],
  ["Rent & cost", (s) => isFilled(s, "idx")], // before "Rent": the first match counts
  ["Rent covers", (s, c) => isLoanReady(s, c) && isFilled(s, "coloc")],
  ["Rent", (s) => isFilled(s, "coloc")],
  ["Vacancy", (s) => isFilled(s, "coloc", "vac")],
  ["Net rental", (s) => s.bid > 0 && isFilled(s, "coloc")],
  ["Net rent", (s) => isFilled(s, "coloc")],
  ["Tax &", (s) => isFilled(s, "tax") || isFilled(s, "ins")],
  ["Value growth", (s) => s.bid > 0 && isFilled(s, "grow")],
  ["Stocks at", (s) => isFilled(s, "stock")],
  ["You pay", isLoanReady],
  ["Yearly ROI", isLoanReady],
  ["ROI 10", isLoanReady],
  ["Cash", isLoanReady],
  ["Gain", isLoanReady],
  ["My ", isLoanReady],
];
function isFigureReady(title, s, c) {
  const rule = FIGURE_NEEDS.find(([start]) => title.startsWith(start));
  return rule ? rule[1](s, c) : s.bid > 0;
}

// One field: its title, what you typed, and its unit. hint = the pale text when it is empty.
function simField(s, k, hint = "") {
  const [title, unit] = SIM_FIELDS[k];
  const keyboard = SIM_MONEY.includes(k) ? "numeric" : "decimal";
  const settings = `data-k="${k}" inputmode="${keyboard}" placeholder="${esc(hint)}"`;
  return textField(esc(title), settings, simText(k, s[k]), unit);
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
// In: the results c, withRent = which side of its switch is chosen, and isReady = false while the
// price or the loan is missing: then dashes, because €0 per month would look like a result.
function paymentsHtml(c, withRent, isReady = true) {
  const money = (amount) => (isReady ? signedMoney(amount) : "–");
  const total = withRent ? -c.after : -c.y1;
  const [bank, family, costs] = withRent ? [c.rb, c.rf, c.rc] : [-c.pay, -c.famPay, c.ncNo];
  const column = (name, amount) => `<span><small>${name}</small><b>${money(amount)}</b></span>`;
  const noRent = isReady && withRent && !c.revY;
  return `<p>Monthly payments<b>${money(total)}</b></p>
    <div class="rentSwitch">
      <button data-rent="no" aria-pressed="${!withRent}">No rent</button>
      <button data-rent="yes" aria-pressed="${withRent}">With rent</button>
    </div>
    <div class="payColumns">${column("Bank", bank)}${column("Family", family)}${column("Costs", costs)}</div>
    ${noRent ? `<small>No rent entered yet. You can add it in Rent.</small>` : ""}`;
}

// A function that finds a figure by the start of its title. It gives [title, value].
// The title contains the % you chose, if there is one.
function figureFinder(s, c) {
  const ready = forMath(s);
  const groups = simGroups(ready, c, ready.bid, maxBid(ready), eurF, false);
  const figures = [
    ["Total cash", eurF(ready.own + ready.fam)],
    ["Total to pay back", eurF(c.bank + c.interest)],
    ["Amount borrowed", eurF(c.bank)],
    ["Interest rate", (+ready.rate).toFixed(2) + "% /y"],
    [SIM_FIELDS.grow[0], +ready.grow + "% /y"],
    [SIM_FIELDS.idx[0], +ready.idx + "% /y"],
    ...simBoxes(c),
    ...groups.flatMap(([, boxes]) => boxes),
  ];
  return (start) => {
    const [title, value] = figures.find(([name]) => name.startsWith(start));
    const percent = LINE_PERCENT[start]?.(s);
    const text = percent == null ? title : title.replace(start, `${start} ${+percent}%`);
    return [text, isFigureReady(title, s, c) ? value : "–"];
  };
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
  if (!isFilled(s, "bid", "own")) return ""; // too early to warn
  const isAboutCosts = (text) => text.includes("Allowance cliff");
  return simWarnings(forMath(s), c)
    .filter((text) => name === (isAboutCosts(text) ? "costs" : "bank"))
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

// The small texts next to the total project cost: what one m² of living area costs, and the area.
// In: the inputs, the results, the simulation. Out: a list of texts.
// Example: 150 m² listed at €450,000, total €600,000
//          -> €4,000/m² all-in, €3,000/m² listed price, 150 m²
function areaPrices(s, c, one) {
  const area = areaOf(one);
  const o = homeOf(one);
  if (!area) return ["Add living area"];
  const texts = [];

  // Works that are still empty count as 0: then the total is not "all-in" yet
  const totalWord = s.works == null ? "without works" : "all-in";
  if (s.bid > 0) texts.push(`${eurF(c.total / area)}/m² ${totalWord}`);

  // During an auction, the price of the listing is only the highest bid of the moment
  if (o?.price) {
    const priceWord = isOpenAuction(o) ? "current bid" : "listed price";
    texts.push(`${eurF(o.price / area)}/m² ${priceWord}`);
  }
  texts.push(`${area} m²${one.area ? " (yours)" : ""}`);
  return texts;
}

// Those texts as one button: a tap changes the living area. The arrow is on the last line.
function areaButton(texts) {
  const lines = texts.map((text, i) => {
    const arrow = i === texts.length - 1 ? ARROW : "";
    return `<span>${esc(text)}${arrow}</span>`;
  });
  return `<button class="perArea" data-area>${lines.join("")}</button>`;
}

// The large figure at the top of a part. A tap opens its form (arrow) or its explanation (ⓘ).
// beside = what comes next to the figure.
function largeFigure([title, value], form, beside = "") {
  const hasInfo = !form && SIM_TIPS[title];
  const text = `<small>${esc(title)}</small>${hasInfo ? ` <i class="info">i</i>` : ""}<span class="largeRow"><b>${esc(value)}${form ? ARROW : ""}</b>${beside}</span>`;
  if (form) return `<button class="large" data-form="${form}">${text}</button>`;
  if (hasInfo) return `<button class="large" data-tip="${esc(title)}">${text}</button>`;
  return `<div class="large">${text}</div>`;
}

// The next 20 years, at the bottom of Return. The two rates behind it are in Index.
function yearsHtml(s, c) {
  const table = isLoanReady(s, c)
    ? `<div class="tableBox">${simTenYears(forMath(s), s.bid, c)}</div>`
    : `<p class="empty">Fill in the price and the bank loan to see the next 20 years.</p>`;
  return `<section><h2>Next 20 years</h2>${table}</section>`;
}

// The open part of the page. In: the inputs, the results, the linked home or null, the simulation.
function partHtml(s, c, o, one = {}) {
  const find = figureFinder(s, c);
  const { large, lines } = FINANCE_LINES[financePart];
  const linesText = lines.map(([start, form]) => figureLine(find(start), form)).join("");

  // Only in Costs: where the amount of works comes from, and the button to Works
  const isCosts = financePart === "costs";
  const works = worksOf(one);
  const source = works
    ? `<p class="help">Works: ${eurF(worksTotal(works.id))} from "${esc(works.name || SIM_WORDS.works.fresh)}", before contingency.</p>`
    : "";
  const toWorks = `${source}<button class="btn ghost" data-works>${works ? "Open these works" : "Plan the works"}</button>`;
  const openHomeButton =
    isCosts && o ? `<button class="btn ghost" data-open>Open listing</button>` : "";

  // Only in Bank: an action in the agenda, to discuss these figures with the bank
  const seeBank =
    financePart === "bank" ? `<button class="btn ghost" data-ask>+ Add action</button>` : "";
  const beside = isCosts ? areaButton(areaPrices(s, c, one)) : "";
  return `${largeFigure(find(large[0]), large[1], beside)}${linesText}
    ${warningsHtml(s, c, financePart)}${seeBank}${isCosts ? toWorks : ""}${openHomeButton}
    ${financePart === "return" ? yearsHtml(s, c) : ""}`;
}

// The button that leads through the empty figures, or nothing when all is filled in
function fillButton(one, s) {
  const [first, ...others] = emptyForms(one);
  if (!first) return "";
  const text = s.bid ? `Fill in ${others.length + 1} more` : "Fill in the figures";
  const help = s.bid
    ? "What is still empty counts as 0."
    : "Start with the price. What you type is kept.";
  return `<button class="btn" data-form="${first}">${text}</button><p class="help">${help}</p>`;
}

// The whole page. In: the open simulation.
function financeHtml(one) {
  const s = inputsOf(one);
  const ready = forMath(s);
  const c = simFull(ready, ready.bid);
  simLast = c; // for the texts of the ⓘ buttons
  return `${simBar("finance")}
    <div class="payments">${paymentsHtml(c, hasRent, isLoanReady(s, c))}</div>
    ${fillButton(one, s)}
    ${partTabs(FINANCE_PARTS, financePart)}
    ${partHtml(s, c, homeOf(one), one)}
    <p class="help">Estimates only. Fee scale: Biddit Brussels sale conditions; check the allowance, the loan and the works budget with your notary, bank and architect. Your figures are saved in your private data repo.</p>`;
}

// Draw the Finance tab. Called by render().
// The text of the page is ready before it replaces the old one: a mistake in a figure can never
// leave a page that looks good, but whose buttons are dead.
function drawFinance() {
  if (!isLoaded()) return setHtml("finance", `<p class="empty">Loading your figures…</p>`);
  const box = $("finance");

  // Nothing changed: the page and its buttons are still there
  if (!setHtml("finance", financeHtml(currentSim("finance")))) return;

  connectSimBar("finance");
  onTap(box, "[data-part]", (b) => {
    financePart = b.dataset.part;
    openPage("finance");
  });
  onTap(box, "[data-rent]", (b) => {
    hasRent = b.dataset.rent === "yes";
    render();
  });
  onTap(box, "[data-form]", (b) => openForm(b.dataset.form));
  onTap(box, "[data-area]", openArea);
  onTap(box, "[data-tip]", (b) => simTip(b.dataset.tip));
  onTap(box, "[data-works]", planWorks);
  onTap(box, "[data-ask]", () => openTodo(newTodo("See the bank", currentSim("finance").home)));
  onTap(box, "[data-open]", () => openHome(currentSim("finance").home));

  // Load the PDF tool in advance, so that the button reacts fast
  loadJsPDF().catch(() => {});
}

// Go to the works of this simulation: the ones it uses, or those of its home, or new ones
function planWorks() {
  const one = currentSim("finance");
  const works = worksOf(one) || (one.home && simsOfHome("works", one.home)[0]);
  visitPage("works", useOpenWorks);
  if (works) openSims.works = works.id;
  else startNew("works", one.home);
  render();
}

// Can the simulation on the page be printed? Without a price or a loan, the PDF would say €0.
function isPdfReady() {
  const s = inputsOf(currentSim("finance"));
  return isLoanReady(s, simCalc(forMath(s), s.bid || 0));
}

// The button "Open PDF", at the top of the page
function openFinancePdf() {
  const one = currentSim("finance");
  simPDF(forMath(inputsOf(one)), homeOf(one), openPdfTab(), one.name);
}

// ---------- The panel of the living area ----------
//
// It is not an input of the calculations, only of the prices per m²: so it has its own small form.
// The prices in it change while you type.
function areaResults(one) {
  const s = inputsOf(one);
  const ready = forMath(s);
  const texts = areaOf(one) ? areaPrices(s, simFull(ready, ready.bid), one).slice(0, -1) : [];
  return texts.map((text) => `<div class="strong"><dt>${esc(text)}</dt></div>`).join("");
}

function areaForm(one) {
  const listed = homeOf(one)?.living_m2;
  const source = listed
    ? `The listing says ${listed} m². Empty the field to use it again.`
    : one.home
      ? "The listing does not give it."
      : "This simulation has no home linked.";
  const settings = `id="areaField" inputmode="numeric" placeholder="${listed || ""}"`;
  return `<div class="figureForm"><h2>Living area</h2><p class="muted">Only for this simulation</p>
    <dl class="totals" id="areaResults">${areaResults(one)}</dl>
    <div class="fields one">${textField("Living area", settings, areaOf(one) || "", "m²")}</div>
    <p class="help">${source}</p>
    <button class="btn" id="areaDone">Done</button></div>`;
}

// Every change is saved at once. When the panel closes, the page is drawn again.
function openArea() {
  openSheet(areaForm(currentSim("finance")));
  $("areaField").oninput = (e) => {
    saveArea(readNumber(e.target.value));
    $("areaResults").innerHTML = areaResults(currentSim("finance"));
  };
  $("areaDone").onclick = closeSheet;
}

// ---------- The panel of one form ----------
//
// What only one form has: the type of sale, the allowance, the notary field of a Biddit auction
function formExtra(s, name, suggested) {
  if (name === "price") {
    const choice = `<div class="switch wide">
        <button data-sale="auction" aria-pressed="${s.sale === "auction"}">Biddit auction</button>
        <button data-sale="private" aria-pressed="${s.sale === "private"}">Private sale</button>
      </div>`;
    return `<h3>Type of sale</h3>${marked(choice, s.sale == null ? "todo" : "")}
      <p class="help">This changes the notary fees.</p>`;
  }
  if (name === "duties")
    return `${marked(onOffSwitch("allowance", "First home: registration allowance", s.abat), "abat" in suggested ? "guess" : "")}
      <p class="help">€200k with no registration duties if the price is ≤ €600k and it becomes your main residence. Above €600k you lose all of it.</p>`;
  if (name === "notary")
    return s.sale === "auction"
      ? `<p class="help">Biddit: leave it empty to use the notary's fixed scale (${s.bid ? bidditNotary(s.bid) + "% at this price, " : ""}incl. Biddit and admin costs).</p>`
      : `<p class="help">Private sale: notary fees, deed costs and admin, about 1.5–2% of the price.</p>`;
  if (name === "growth")
    return `<p class="help">The value starts at price + works, then grows by the first rate. Rent and costs grow by the second one. More about it: the ⓘ of "Property value", in Return.</p>`;
  return "";
}

// The figures at the top of a form. They change while you type.
function formResults(s, name) {
  const ready = forMath(s);
  const c = simFull(ready, ready.bid);
  simLast = c;
  const find = figureFinder(s, c);
  const rows = FINANCE_FORMS[name].results
    .map(find)
    .map(
      ([title, value]) => `<div class="strong"><dt>${esc(title)}</dt><dd>${esc(value)}</dd></div>`,
    );
  return rows.join("");
}

// The bank rate: the average one, or your own
function rateChoice(one, s) {
  const button = (value, text) =>
    `<button data-average="${value}" aria-pressed="${Boolean(one.isAverage) === (value === "yes")}">${text}</button>`;
  const about = `<b>${averageRate.rate.toFixed(2)}%</b> in ${rateMonth()}: what Belgian banks charged on average for new home loans, fixed for more than 10 years. Source: European Central Bank. It follows each new month.`;
  return `<h3>Bank rate</h3>
    <div class="switch wide">${button("yes", "Average")}${button("no", "Manual")}</div>
    ${
      one.isAverage
        ? `<p class="help">${about}</p>`
        : `<div class="fields one">${simField(s, "rate")}</div>
      <p class="help">Your own rate stays as it is, for this simulation only.</p>`
    }`;
}

// The amount of works: from a works simulation, or your own amount
function worksChoiceHtml(one) {
  const choices = worksChoices(one);
  const used = worksOf(one);
  const plan = `<button class="btn ghost" data-works>${used ? "Open these works" : "Plan the works in detail"}</button>`;
  if (!choices.length)
    return `${plan}<p class="help">Line by line in Works: roof, kitchen, quotes… The total comes back here. Or type one amount below.</p>`;
  const rows = choices.map(
    (works) => `<button class="partLine" data-use-works="${esc(works.id)}">
      <span>${esc(works.name || SIM_WORDS.works.fresh)}</span>${works.id === used?.id ? `<i class="signed">Used</i>` : ""}<b>${eurF(worksTotal(works.id))}</b></button>`,
  );
  const own =
    used && !one.home
      ? `<button class="partLine" data-use-works=""><span>Type my own amount</span></button>`
      : "";
  return `<h3>From my works simulations</h3>${rows.join("")}${own}${plan}
    ${one.home ? `<p class="help">This home has a works simulation, so its amount is used here. You change it in Works.</p>` : ""}`;
}

// The form. In: the inputs, the simulation, and the name of the form.
// What is still empty is highlighted, with a suggestion if there is one (suggestions.js).
function formHtml(inputs, one, name) {
  const { title, fields } = FINANCE_FORMS[name];
  const suggested = suggestionsFor(one, inputs, name);
  const s = { ...inputs, ...suggested };
  const results = formResults(s, name);
  const works = name === "works" && worksOf(one);

  // Two inputs are not always a field: the rate has a switch, and the works can have their own page
  const typed = fields.filter((k) => k !== "rate" && !(k === "works" && works));
  const typedFields = typed.map((k) => {
    // Biddit and a private sale each have their own notary field
    if (k === "notary" && s.sale === "auction")
      return simField(s, "notaryA", s.bid ? "auto: " + bidditNotary(s.bid) : "auto");
    const look = k in suggested ? "guess" : s[k] == null && isMissing(one, s, k) ? "todo" : "";
    return marked(simField(s, k, k === "reg" ? "12.5" : ""), look);
  });
  const next = nextForm(one, name);
  const isToAgree = next || fields.some((k) => isMissing(one, inputs, k));
  const about = Object.keys(suggested).length
    ? "Check the suggested figures. Change what is not right, then agree."
    : "Only for this simulation";
  return `<div class="figureForm" data-panel="form:${name}"><h2>${esc(title)}</h2><p class="muted">${about}</p>
    <dl class="totals" id="formResults">${results}</dl>
    ${name === "works" ? worksChoiceHtml(one) : ""}
    <div class="fields ${typedFields.length === 1 ? "one" : ""}">${typedFields.join("")}</div>
    ${name === "bank" ? rateChoice(one, s) : ""}
    ${formExtra(s, name, suggested)}
    ${isToAgree ? `<button class="btn" id="formNext">Agree and continue</button>` : ""}
    ${next ? `<p class="help next">Next: ${esc(FINANCE_FORMS[next].title.toLowerCase())}</p>` : ""}
    <button class="btn ${isToAgree ? "ghost" : ""}" id="formDone">${isToAgree ? "Close" : "Done"}</button></div>`;
}

// Open a form. Every change is saved at once. When the panel closes, the page is drawn again.
function openForm(name) {
  const one = currentSim("finance");
  openSheet(formHtml(inputsOf(one), one, name));
  const suggested = suggestionsFor(one, inputsOf(one), name); // what you did not change yet
  const s = { ...inputsOf(one), ...suggested };
  const sheet = $("sheet");

  // Change one input: save it, then show the new figures. The fields stay as they are.
  // Why not save s: it contains the average rate and the works, which are not yours to keep.
  const change = (k, value) => {
    const now = currentSim("finance");
    updateCurrent("finance", { sim: { ...now.sim, [k]: value } });
    s[k] = value;
    delete suggested[k]; // now it is yours, also if you emptied it
    const shown = { ...inputsOf(currentSim("finance")), ...suggested };
    $("formResults").innerHTML = formResults(shown, name);
  };

  // What you change is no longer highlighted. An empty field stays highlighted: it is still to do.
  const unmark = (element) => {
    const mark = element.closest(".mark");
    if (!mark) return;
    const isEmpty = element.matches("input") && !element.value.trim();
    mark.className = isEmpty ? "mark todo" : "mark";
    mark.querySelector("i").textContent = isEmpty ? "To fill in" : "";
  };

  // A field you empty again is unknown, not 0
  sheet.querySelectorAll("[data-k]").forEach((field) => {
    field.oninput = () => {
      change(field.dataset.k, field.value.trim() ? readSimField(field) : null);
      unmark(field);
    };
  });
  onTap(sheet, "[data-sale]", (b) => {
    change("sale", b.dataset.sale);
    showChosen(sheet, "[data-sale]", (x) => x === b);
    unmark(b);
  });
  onTap(sheet, "#allowance", (b) => {
    change("abat", !s.abat);
    b.setAttribute("aria-checked", s.abat);
    unmark(b);
  });

  // Average or manual. Manual starts with the rate of the moment, and keeps it.
  onTap(sheet, "[data-average]", (b) => {
    const isAverage = b.dataset.average === "yes";
    const now = currentSim("finance");
    if (isAverage === Boolean(now.isAverage)) return;
    const { rate } = inputsOf(now);
    updateCurrent("finance", { isAverage, sim: { ...now.sim, rate } });
    openForm(name);
  });
  onTap(sheet, "[data-works]", planWorks);
  onTap(sheet, "[data-use-works]", (b) => {
    updateCurrent("finance", { worksId: b.dataset.useWorks || null });
    openForm(name);
  });
  // Agree: the suggestions you did not change are saved, then the next form opens
  onTap(sheet, "#formNext", () => {
    if (Object.keys(suggested).length)
      updateCurrent("finance", { sim: { ...currentSim("finance").sim, ...suggested } });
    const next = nextForm(currentSim("finance"), name);
    next ? openForm(next) : closeSheet();
  });
  $("formDone").onclick = closeSheet;
}
