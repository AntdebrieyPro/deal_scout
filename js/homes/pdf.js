/*
  PDF: what both reports share (loading the tool, drawing, showing the result), then the first report:
  the one-page A4 of a simulation. The second one, on gone homes, is in gone-pdf.js.

  A PDF is made on the phone with a tool called jsPDF. It is drawn like on paper: you give the
  position of each text and each box.
    x goes from left to right, y from TOP to BOTTOM, in points (an A4 page is 595 x 842)
    each function that draws a block gets the y where it starts, and gives the y of the next block

  The figures come from simulator-math.js. The simulation must stay on ONE page.
  The PDF font cannot print every character: no arrows, no ✓.

  Short names: s = your inputs, c = the results, o = the linked home, t = the drawing tools.
*/

// ---------- Starting a PDF ----------
//
// Load jsPDF, if it is not there yet
async function loadJsPDF() {
  const src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
  if (!window.jspdf) await loadTool("PDF tool", "script", { src });
  return window.jspdf.jsPDF;
}

// true when the app was opened from the iPhone home screen (not in a browser tab)
const isStandalone = () =>
  navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;

// The empty tab that will receive the PDF, or null in the home-screen app, which has its own viewer.
// Call it right at the tap: the browser would block the tab if we waited for the PDF.
const openPdfTab = () => (isStandalone() ? null : window.open("", "_blank"));

// An empty A4 document, or null if jsPDF cannot load: then the empty tab is closed, and you see why
async function newPdf(win) {
  try {
    const JsPDF = await loadJsPDF();
    return new JsPDF({ unit: "pt", format: "a4" });
  } catch (error) {
    if (win) win.close();
    toast("Check your connection: " + error.message);
    return null;
  }
}

// ---------- Drawing ----------
//
// The page, in points. left and right are the edges of the content.
const PDF_PAGE = { width: 595, height: 842, left: 36, right: 559, bottom: 800 };

// Colours, as [red, green, blue] from 0 to 255
const PDF_COLORS = {
  navy: [15, 27, 45],
  ink: [20, 32, 46],
  muted: [107, 114, 128],
  faded: [180, 186, 196],
  line: [230, 224, 212],
  beige: [244, 241, 234],
  sand: [236, 231, 221],
  card: [255, 253, 248],
  accent: [200, 116, 58],
  amber: [199, 154, 43],
  pale: [236, 208, 186],
  peach: [240, 178, 122],
  gray: [138, 143, 152],
  steel: [120, 130, 145],
  blue: [59, 108, 168],
  green: [47, 125, 91],
  red: [181, 71, 58],
  land: [250, 247, 240],
  border: [190, 182, 168],
  white: [255, 255, 255],
};

// The drawing tools. In: the jsPDF document, and how thick the lines are.
function pdfTools(doc, lineWidth) {
  const C = PDF_COLORS;
  const P = PDF_PAGE;

  // Write a text. The settings between { } can be left out.
  const text = (value, x, y, settings = {}) => {
    const { size = 9, color = C.ink, bold = false, align = "left", maxWidth } = settings;
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text(String(value), x, y, { align, maxWidth });
  };

  // Shorten a text that is too wide for its column. Example: "Avenue Louis Berta…"
  const fit = (value, width, size) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    let short = String(value);
    if (doc.getTextWidth(short) <= width) return short;
    while (short && doc.getTextWidth(short + "...") > width) short = short.slice(0, -1);
    return short.trim() + "...";
  };

  // A box with round corners in one colour
  const box = (x, y, width, height, color) => {
    doc.setFillColor(...color);
    doc.roundedRect(x, y, width, height, 10, 10, "F");
  };

  // A white box with round corners and a thin line around
  const card = (x, y, width, height) => {
    doc.setFillColor(...C.card);
    doc.setDrawColor(...C.line);
    doc.setLineWidth(lineWidth);
    doc.roundedRect(x, y, width, height, 10, 10, "FD");
  };

  // A thin line from left to right
  const line = (x1, x2, y) => {
    doc.setDrawColor(...C.line);
    doc.setLineWidth(lineWidth);
    doc.line(x1, y, x2, y);
  };

  // A numbered circle and the title of a block
  const title = (number, label, x, y) => {
    doc.setFillColor(...C.accent);
    doc.circle(x + 8, y - 3.5, 7.5, "F");
    text(number, x + 8, y - 0.3, { color: C.white, bold: true, align: "center" });
    text(label, x + 22, y, { size: 10.5, bold: true });
  };

  // The background of a page, its number, and its small print (which starts at noteY)
  const page = (number, note, noteY, maxWidth) => {
    doc.setFillColor(...C.beige);
    doc.rect(0, 0, P.width, P.height, "F");
    const small = { size: 7.5, color: C.muted };
    text(note, P.left, noteY, { ...small, maxWidth });
    text(appName() + " · page " + number, P.right, noteY, { ...small, align: "right" });
  };
  return { doc, C, P, text, fit, box, card, line, title, page };
}

// ---------- The report of a simulation ----------
//
// How to write the figures. They use a normal minus sign, which the PDF font can print.
const pdfEuro = (v) => (v < 0 ? "-" : "") + "€" + Math.round(Math.abs(v)).toLocaleString("en-GB");
const pdfPercent = (v) => (+v).toLocaleString("en-GB", { maximumFractionDigits: 2 }) + "%";

// With a + for what you receive. Less than 50 cents is nothing.
const pdfSigned = (v) => (Math.abs(v) <= 0.5 ? "€0" : (v > 0 ? "+" : "") + pdfEuro(v));

const saleText = (s) => (s.sale === "auction" ? "Biddit auction" : "Private sale");

const SIMULATION_NOTE =
  "Estimates only. Biddit fee scale: Brussels sale conditions, art. 25. First-home allowance: no duties on the first €200,000 if the total price is at most €600,000. Check with your notary, bank and architect.";

// The blue band: address, reference, price, type of sale and date
function drawSimHeader({ C, P, text, box }, s, o, simName) {
  const x = P.left + 14;
  const reference = o ? o.ref || o.reference || o.id : "";
  const today = { day: "numeric", month: "long", year: "numeric" };
  const details = [
    reference && "Ref. " + reference,
    o && simName,
    "Bid " + pdfEuro(s.bid),
    saleText(s),
    new Date().toLocaleDateString("en-GB", today),
  ];
  const name = o ? o.address || o.title : simName || "Manual scenario";
  const maxWidth = P.right - P.left - 28;
  box(P.left, 28, P.right - P.left, 70, C.navy);
  const label = appName().toUpperCase() + "  ·  LOAN SIMULATION";
  text(label, x, 46, { size: 7.5, color: C.peach, bold: true });
  text(name, x, 66, { size: 15, color: C.beige, bold: true, maxWidth });
  text(details.filter(Boolean).join("  ·  "), x, 84, { size: 8.5, color: C.faded });
  return 108;
}

// The three key figures, side by side
function drawSimKeyFigures({ C, P, text, card }, c, y) {
  const about = "bid + duties + notary + works + mortgage deed";
  const boxes = [
    ["Total project cost", pdfEuro(c.total), C.ink, about],
    ["Yearly ROI on cash", rateText(c.r10Tot), C.accent, ""],
    ["ROI 10 years", gainText(c.roi10), C.accent, ""],
  ];
  const width = (P.right - P.left - 16) / 3;
  boxes.forEach(([title, value, color, note], i) => {
    const x = P.left + i * (width + 8);
    const maxWidth = width - 24;
    card(x, y, width, 58);
    text(title, x + 12, y + 16, { size: 8, color: C.muted, maxWidth });
    text(value, x + 12, y + 38, { size: 17, color, bold: true });
    text(note, x + 12, y + 50, { size: 7, color: C.muted, maxWidth }); // 7: fits on one line
  });
  return y + 70;
}

// "Where the money goes": one bar cut into parts, with a legend under it
function drawSimBar({ doc, C, P, text, card }, s, c, y) {
  const parts = [
    ["Bid", s.bid, C.navy],
    ["Registration duties", c.regC, C.accent],
    ["Notary & fees", c.notC, C.amber],
    ["Works all-in", c.worksT, C.green],
    ["Mortgage deed", c.deedC, C.steel],
  ];
  const total = parts.reduce((sum, [, amount]) => sum + Math.max(0, amount), 0) || 1;
  const left = P.left + 14;
  const right = P.right - 14;
  card(P.left, y, P.right - P.left, 70);
  text("Where the money goes", left, y + 19, { size: 10, bold: true });
  text(pdfEuro(total), right, y + 19, { size: 10, bold: true, align: "right" });

  let barX = left;
  parts.forEach(([name, amount, color], i) => {
    const width = (Math.max(0, amount) / total) * (right - left);
    doc.setFillColor(...color);
    doc.rect(barX, y + 27, width, 10, "F");
    barX += width;

    // The legend: a dot, the name, the amount and its share
    const x = left + (i * (right - left)) / parts.length;
    const share = Math.round((amount / total) * 100);
    doc.circle(x + 4, y + 51, 3.5, "F");
    text(name, x + 12, y + 48, { size: 8, color: C.muted });
    text(`${pdfEuro(amount)}  (${share}%)`, x + 12, y + 60, { size: 9.5, bold: true });
  });
  return y + 80;
}

// The assumptions behind the figures, in 3 columns
function drawSimAssumptions({ C, P, text, box }, s, c, y) {
  const isScale = s.sale === "auction" && s.notaryA == null;
  const assumptions = [
    ["Sale", saleText(s)],
    ["First-home allowance", s.abat ? "Yes" : "No"],
    ["Registration duties", pdfPercent(s.reg ?? 12.5)],
    ["Notary & fees", pdfPercent(c.notPct) + (isScale ? " (scale)" : "")],
    ["Property tax", pdfEuro(s.tax) + "/y"],
    ["Insurance", pdfEuro(s.ins) + "/y"],
    ["Energy in works", pdfEuro(s.util) + "/mo"],
    ["Vacancy", pdfPercent(s.vac || 0)],
    ["Bank rate", pdfPercent(s.rate) + "/y"],
    ["Bank loan", s.years + " years"],
    ["Family loan", s.famY + " years, " + pdfPercent(s.famRate || 0)],
    ["Mortgage deed", pdfPercent(s.deed) + " of loan"],
    ["Value growth", pdfPercent(s.grow || 0) + "/y"],
    ["Rent & cost indexation", pdfPercent(s.idx || 0) + "/y"],
    ["Stock market (compare)", pdfPercent(s.stock || 0) + "/y"],
  ];
  const height = 20 + Math.ceil(assumptions.length / 3) * 12.5;
  const width = (P.right - P.left - 28) / 3;
  box(P.left, y, P.right - P.left, height, C.sand);
  text("ASSUMPTIONS", P.left + 14, y + 16, { size: 8, color: C.muted, bold: true });
  assumptions.forEach(([name, value], i) => {
    const x = P.left + 14 + (i % 3) * width;
    const lineY = y + 28 + Math.floor(i / 3) * 12.5;
    text(name, x, lineY, { size: 8.5, color: C.muted });
    text(value, x + width - 12, lineY, { size: 8.5, bold: true, align: "right" });
  });
  return y + height + 10;
}

// Figures of simGroups that are already somewhere else on the page
const PDF_LEFT_OUT = [
  "Total project cost",
  "Price + costs",
  "Maximum bid",
  "Works, all-in",
  "Bank / month",
  "Family / month",
  "Tax & insurance / year",
  "You pay / year once rented",
  "Yearly ROI on my cash",
];

// The numbered sections, in the order of the page: { title, total, figures: [name, value] }.
// The total is written next to the title.
function pdfSections(s, c) {
  const groups = simGroups(s, c, s.bid, null, pdfEuro, true).map(([title, figures]) => ({
    title,
    figures: figures.filter(([name]) => !PDF_LEFT_OUT.includes(name)),
  }));
  const [costs, works, returns, financing] = groups;
  const payments = [
    ["Bank loan / month", pdfEuro(-c.pay)],
    ["Family loan / month", pdfEuro(-c.famPay)],
    ["Property tax / month", pdfEuro(-s.tax / 12)],
    ["Insurance / month", pdfEuro(-s.ins / 12)],
    ["Vacancy / month", pdfEuro(-c.vacY / 12)],
    ["Energy & water (works only)", pdfEuro(-s.util)],
    ["Rent / month", pdfEuro(s.coloc)],
    ["Tax & insurance / year", pdfEuro(-c.running * 12)],
    ["You pay / year once rented", pdfEuro(-c.after * 12)],
  ];
  const perMonth = `No rent ${pdfSigned(-c.y1)}   ·   With rent ${pdfSigned(-c.after)}  / month`;
  return [
    { ...costs, total: pdfEuro(s.bid + c.fees) },
    { ...works, total: pdfEuro(c.worksT) },
    { ...financing, total: pdfEuro(c.total) },
    { ...returns, total: "Yearly ROI on cash " + rateText(c.r10Tot) },
    { title: "Monthly payments", figures: payments, total: perMonth },
  ];
}

// One section: a numbered title with its total, then the figures in 2 columns
function drawSimSection({ C, P, text, card, line, title }, section, number, y) {
  const left = P.left + 14;
  const right = P.right - 14;
  const rowHeight = 13.2;
  const height = 32 + Math.ceil(section.figures.length / 2) * rowHeight;
  card(P.left, y, P.right - P.left, height);
  title(number, section.title, left, y + 19);
  text(section.total, right, y + 19, { size: 10, color: C.accent, bold: true, align: "right" });
  line(left, right, y + 26);

  const gap = 20; // between the 2 columns
  const width = (right - left - gap) / 2;
  section.figures.forEach(([name, value], i) => {
    const x = left + (i % 2) * (width + gap);
    const lineY = y + 39 + Math.floor(i / 2) * rowHeight;
    const color = value.startsWith("-") ? C.red : C.ink;
    text(name, x, lineY, { size: 8.8, color: C.muted });
    text(value, x + width, lineY, { size: 9.5, color, bold: true, align: "right" });
  });
  return y + height + 8;
}

// Build the report of a simulation and show it.
// In: s = inputs, o = linked home (or null), win = the empty tab opened in advance (or null),
// simName = the name of the simulation, only in Dream.
async function simPDF(s, o, win, simName) {
  const doc = await newPdf(win);
  if (!doc) return;
  const c = simFull(s, s.bid);
  const t = pdfTools(doc, 0.2);
  t.page(1, SIMULATION_NOTE, PDF_PAGE.height - 24, PDF_PAGE.right - PDF_PAGE.left - 110);
  let y = drawSimHeader(t, s, o, simName);
  y = drawSimKeyFigures(t, c, y);
  y = drawSimBar(t, s, c, y);
  y = drawSimAssumptions(t, s, c, y);
  pdfSections(s, c).forEach((section, i) => {
    y = drawSimSection(t, section, i + 1, y);
  });

  // The name of the file keeps only letters, numbers and simple signs
  const name = ("Loan simulation " + (o ? o.title : simName || "manual"))
    .replace(/[^\p{L}\p{N} ._-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  showPDF(doc, name + ".pdf", win);
}

// ---------- Showing a PDF ----------
//
// Show a finished PDF. In: the jsPDF document, the file name, the empty tab opened earlier (or null).
function showPDF(doc, name, win) {
  const file = new File([doc.output("blob")], name, { type: "application/pdf" });
  const url = URL.createObjectURL(file);

  // In a browser: show it in the tab opened earlier. In the home-screen app: use our own viewer.
  if (win && !win.closed) {
    win.location.href = url;
    return;
  }
  pdfViewer(url, file, name);
}

// Show the PDF full screen inside the app, with Close and Share buttons.
// The pages are drawn by pdf-pages.js.
function pdfViewer(url, file, name) {
  const v = document.createElement("div");
  v.className = "pdfv";
  v.innerHTML = `<div class="pdfbar"><button id="pdfX">✕ Close</button><span>${esc(name)}</span><button id="pdfS">Share</button></div><div class="pdfscroll"><p>Loading…</p><div class="pdfpages"></div></div>`;
  document.body.appendChild(v);
  const message = v.querySelector("p");
  const scroller = v.querySelector(".pdfscroll");
  const box = v.querySelector(".pdfpages");
  box.onclick = (e) => zoomPdf(scroller, box, e);
  drawPdfPages(file, box)
    .then(() => (message.textContent = "Tap a page to zoom"))
    .catch(
      () => (message.textContent = "The pages could not be shown. Tap Share to open the PDF."),
    );
  v.querySelector("#pdfX").onclick = () => {
    v.remove();
    URL.revokeObjectURL(url);
  };
  v.querySelector("#pdfS").onclick = async () => {
    try {
      // Use the phone's Share menu if it exists, otherwise download the file
      if (navigator.canShare && navigator.canShare({ files: [file] }))
        await navigator.share({ files: [file], title: name });
      else {
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        a.click();
      }
    } catch (e) {}
  };
}
