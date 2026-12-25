/*
  PDF: what both reports share (loading the tool, drawing, showing the result), then the first report:
  the one-page A4 of a simulation. The second one, on gone homes, is in gone-pdf.js.

  A PDF is made on the phone with a tool called jsPDF. It is drawn like on paper: you give the
  position of each text and each box.
    x goes from left to right, y from TOP to BOTTOM, in points (an A4 page is 595 x 842)
    each function that draws a block gets the y where it starts, and gives the y of the next block

  Both have the look of Dream: white, black and light gray, with a few soft colours. The report of a simulation is a summary of
  the Finance tab: its parts, names and lines come from finance-parts.js, so both always match.
  It must stay on ONE page. The PDF font cannot print every character: no arrows, no ✓.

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

// Colours, as [red, green, blue] from 0 to 255. The first five are those of dream/style.css.
const PDF_COLORS = {
  ink: [17, 17, 17],
  muted: [102, 102, 102],
  soft: [243, 243, 242],
  line: [232, 232, 230],
  warn: [176, 74, 18],
  gray: [140, 140, 138],
  pale: [212, 212, 210],
  faded: [170, 170, 168], // muted text on black
  mint: [143, 214, 168], // rent left over, on black
  green: [47, 125, 91],
  red: [181, 71, 58],
  land: [250, 250, 249],
  border: [190, 190, 188],
  // Soft colours: a colour always means something. Orange = you pay, or look out. Green = good.
  out: [243, 180, 139], // what you pay, on black
  good: [31, 107, 74],
  warnSoft: [251, 239, 230],
  goodSoft: [229, 241, 234],
  // The parts of the total project cost
  sky: [43, 100, 124],
  skyMid: [140, 184, 203],
  skySoft: [228, 239, 244],
  violet: [106, 82, 150],
  white: [255, 255, 255],
};

// A text as the PDF font can print it: a normal minus sign, and no tick
const printable = (value) => String(value).replaceAll("−", "-").replace(" ✓", "");

// The colour of a figure on white: orange when it is negative or above the limit, green when it has a
// plus or is within the limit, black for the others. title = the name of its line: a grant has a minus
// because it makes the works cheaper, and a loan that is left is not a payment.
function figureColor(value, title = "") {
  if (/^Grants|loan left$/.test(title)) return PDF_COLORS.ink;
  const text = printable(value);
  if (/^-.*[1-9]/.test(text) || text.startsWith("Over ")) return PDF_COLORS.warn;
  if (/^\+.*[1-9]/.test(text) || text.startsWith("Within")) return PDF_COLORS.good;
  return PDF_COLORS.ink;
}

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
    doc.text(printable(value), x, y, { align, maxWidth });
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
    doc.setFillColor(...C.white);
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

  // The title of a block
  const title = (label, x, y) => text(label, x, y, { size: 11.5, bold: true });

  // The top of the first page: a small label, a large title and a line of details.
  // Out: the y where the next block starts.
  const header = (label, name, details) => {
    const maxWidth = P.right - P.left;
    text(`${appName()}  ·  ${label}`, P.left, 42, { size: 8.5, color: C.muted, bold: true });
    text(fit(name, maxWidth * 0.9, 21), P.left, 64, { size: 21, bold: true });
    text(fit(details.filter(Boolean).join("  ·  "), maxWidth, 9), P.left, 80, { color: C.muted });
    return 94;
  };

  // The number of a page, and its small print (which starts at noteY)
  const page = (number, note, noteY, maxWidth) => {
    const small = { size: 7.5, color: C.muted };
    text(note, P.left, noteY, { ...small, maxWidth });
    text(appName() + " · page " + number, P.right, noteY, { ...small, align: "right" });
  };
  return { doc, C, P, text, fit, box, card, line, title, header, page };
}

// ---------- The report of a simulation ----------
//
// The blocks, from top to bottom: header, two key figures, monthly payments, the main points, where
// the money goes, the parts of Finance in two columns, and the next 20 years.
const SIMULATION_NOTE =
  "Estimates only. A dash = not filled in yet, counted as 0. Biddit fee scale: Brussels sale conditions, art. 25. Check the allowance, the loan and the works with your notary, bank and architect.";

const saleText = (s) => (s.sale === "auction" ? "Biddit auction" : "Private sale");

// The address, then the reference, the name of the simulation, the type of sale and the date
function drawSimHeader(t, s, o, simName) {
  const reference = o ? o.ref || o.reference || o.id : "";
  const today = { day: "numeric", month: "long", year: "numeric" };
  const details = [
    o && simName,
    reference && "Ref. " + reference,
    s.sale && saleText(s),
    new Date().toLocaleDateString("en-GB", today),
  ];
  return t.header(
    "Loan simulation",
    o ? o.address || o.title : simName || "Manual figures",
    details,
  );
}

// The two key figures. perArea = the total per m², written next to the total (only from Dream).
// The return is green when it beats the stock market, and orange when it does not (returnPoint).
function drawSimKeyFigures({ C, P, text, box }, s, c, find, perArea, y) {
  const looks = { good: C.goodSoft, warn: C.warnSoft };
  const colors = [C.skySoft, looks[returnPoint(s, c)?.look] || C.soft];
  const width = (P.right - P.left - 8) / 2;
  const notes = [perArea, ["over the first 10 years"]];
  ["Total project cost", "ROI on investment"].forEach((start, i) => {
    const x = P.left + i * (width + 8);
    const [title, value] = find(start);
    box(x, y, width, 52, colors[i]);
    text(title, x + 14, y + 17, { size: 8.5, color: C.muted });
    text(value, x + 14, y + 41, { size: 21, bold: true });

    // Up to three short lines, the last one at the height of the figure
    notes[i].forEach((note, k) => {
      const lineY = y + 41 - (notes[i].length - 1 - k) * 11;
      text(note, x + width - 14, lineY, { size: 8, color: C.muted, align: "right" });
    });
  });
  return y + 59;
}

// The black card of the app, with both sides of its switch: no rent and with rent
function drawSimPayments({ C, P, text, box }, s, c, y) {
  const columns = [250, 345, 440, P.right - 14]; // where the amounts end
  box(P.left, y, P.right - P.left, 62, C.ink);
  text("Monthly payments", P.left + 14, y + 18, { size: 10.5, color: C.white, bold: true });
  ["Total", "Bank", "Family", "Costs"].forEach((name, i) =>
    text(name, columns[i], y + 18, { size: 8.5, color: C.faded, align: "right" }),
  );

  // Without a loan or a rent, an amount would look like a result: then a dash
  const lines = [
    ["No rent", false, isLoanReady(s, c)],
    ["With rent", true, isLoanReady(s, c) && c.revY > 0],
  ];
  lines.forEach(([name, withRent, isReady], i) => {
    const lineY = y + 35 + i * 16;
    const { total, bank, family, costs } = monthlyAmounts(c, withRent);
    text(name, P.left + 14, lineY, { color: C.faded });
    [total, bank, family, costs].forEach((amount, column) => {
      // Less than 50 cents is nothing
      const isNothing = Math.abs(amount) <= 0.5;
      const sign = amount > 0 ? "+" : "";
      const value = !isReady ? "–" : isNothing ? "€0" : sign + eurF(amount);
      const color = !isReady || isNothing ? C.white : amount > 0 ? C.mint : C.out;
      text(value, columns[column], lineY, { size: 10.5, color, bold: true, align: "right" });
    });
  });
  return y + 70;
}

// "Main points": one line per point, with a dot in its colour. Out: the next y.
const POINT_ROW = 10.2; // height of one line
function drawPoints({ doc, C, P, text }, points, y) {
  const looks = { warn: C.warn, good: C.good, note: C.gray };
  points.forEach(({ look, text: sentence }, i) => {
    const lineY = y + i * POINT_ROW;
    doc.setFillColor(...looks[look]);
    doc.circle(P.left + 3.5, lineY - 2.8, 2.6, "F");
    const color = look === "note" ? C.muted : looks[look];
    text(sentence, P.left + 11, lineY, { size: 8.5, color });
  });
  return y + points.length * POINT_ROW;
}

function drawSimPoints(t, points, y) {
  if (!points.length) return y;
  t.title("Main points", t.P.left, y + 12);
  return drawPoints(t, points, y + 25) - 4;
}

// "Where the money goes": the total project cost as one bar cut into parts, with a legend under it
function drawSimBar({ doc, C, P, text, title }, s, c, find, y) {
  const parts = [
    ["Bid / price", s.bid, C.ink],
    ["Registration duties", c.regC, C.sky],
    ["Notary & fees", c.notC, C.skyMid],
    ["Works, all-in", c.worksT, C.violet],
    ["Mortgage deed costs", c.deedC, C.pale],
  ];
  const total = parts.reduce((sum, [, amount]) => sum + Math.max(0, amount), 0) || 1;
  title("Where the money goes", P.left, y + 14);

  let barX = P.left;
  parts.forEach(([name, amount, color], i) => {
    const width = (Math.max(0, amount) / total) * (P.right - P.left);
    doc.setFillColor(...color);
    doc.rect(barX, y + 22, width, 9, "F");
    barX += width;

    // The legend: a dot, the name, the amount and its share
    const x = P.left + (i * (P.right - P.left)) / parts.length;
    const share = Math.round((amount / total) * 100);
    doc.circle(x + 3.5, y + 41, 3, "F");
    text(name, x + 11, y + 44, { size: 8, color: C.muted });
    const isEmpty = find(name)[1] === "–"; // not filled in yet
    text(isEmpty ? "–" : `${eurF(amount)} (${share}%)`, x + 11, y + 55, { bold: true });
  });
  return y + 66;
}

// The parts of the Finance tab: { title, large, lines }, each line = [title, value].
// Return has no lines: its table is drawn apart.
function pdfParts(find) {
  return FINANCE_PARTS.filter(([id]) => id !== "return").map(([id, title]) => ({
    title,
    large: find(FINANCE_LINES[id].large[0]),
    lines: FINANCE_LINES[id].lines.map(([start]) => find(start)),
  }));
}

// The inputs that the app shows only in its forms. On paper you cannot open them.
function pdfInputs(s) {
  const write = (k) => {
    const [title, unit] = SIM_FIELDS[k];
    if (s[k] == null) return [title, "–"];
    if (!SIM_MONEY.includes(k)) return [title, `${+s[k]} ${unit}`];
    return [title, eurF(s[k]) + unit.replace("€", "")]; // "€/y" -> "€1,800/y"
  };
  const allowance = s.abat == null ? "–" : s.abat ? "Yes" : "No";
  return {
    title: "Also used",
    large: ["", ""],
    lines: [
      ["First-home allowance", allowance],
      ...["years", "cap", "famY", "tax", "ins", "util"].map(write),
    ],
  };
}

// One part: its title, its large figure on the right, then its lines
function drawSimPart({ text, line, title, C }, part, x, width, rowHeight, y) {
  const right = x + width;
  const [largeTitle, large] = part.large;
  title(part.title, x, y + 12);
  text(large, right, y + 12, { size: 11.5, bold: true, align: "right" });
  text(largeTitle, right - 72, y + 12, { size: 8, color: C.muted, align: "right" });
  part.lines.forEach(([name, value], i) => {
    const lineY = y + 26 + i * rowHeight;
    line(x, right, lineY - 8.4);
    text(name, x, lineY, { size: 8.5, color: C.muted });
    text(value, right, lineY, { color: figureColor(value, name), bold: true, align: "right" });
  });
  return y + 26 + part.lines.length * rowHeight + 4;
}

// All the parts in two columns. The lines about the living area come under the price, as in the app.
function drawSimParts(t, s, find, areaLines, rowHeight, startY) {
  const { P } = t;
  const [costs, cash, bank, rent, index] = pdfParts(find);
  costs.lines.splice(1, 0, ...areaLines);
  const gap = 24;
  const width = (P.right - P.left - gap) / 2;
  const columns = [
    [costs, cash, index],
    [bank, rent, pdfInputs(s)],
  ];
  const ends = columns.map((parts, i) => {
    const x = P.left + i * (width + gap);
    return parts.reduce((y, part) => drawSimPart(t, part, x, width, rowHeight, y), startY);
  });
  return Math.max(...ends);
}

// Return: the table of the next 20 years
function drawSimYears({ C, P, text, line, title }, s, c, rowHeight, y) {
  const { years, rows } = twentyYears(forMath(s), s.bid, c);
  const columns = [330, 406, 482, P.right];
  title("Return", P.left, y + 12);
  text("after", 280, y + 12, { size: 8, color: C.muted, align: "right" });
  years.forEach((year, i) => {
    const label = year + (year === 1 ? " year" : " years");
    text(label, columns[i], y + 12, { size: 8.5, bold: true, align: "right" });
  });
  rows.forEach(({ title: name, values, isStrong }, i) => {
    const lineY = y + 24 + i * rowHeight;
    line(P.left, P.right, lineY - 8.1);
    text(name, P.left, lineY, { size: 8.5, color: isStrong ? C.ink : C.muted, bold: isStrong });
    values.forEach((value, k) => {
      const shown = isLoanReady(s, c) ? value : "–";
      text(shown, columns[k], lineY, {
        size: 8.5,
        color: figureColor(shown, name),
        bold: isStrong,
        align: "right",
      });
    });
  });
  return y + 24 + rows.length * rowHeight;
}

// Draw the whole page. In: the tools, the inputs (null = still empty), the linked home or null, and
// what only Dream knows: { name of the simulation, perArea = its total per m², areaLines = its living
// area and listed price per m² }.
function drawSimulation(t, s, o, { name = "", perArea = [], areaLines = [] } = {}) {
  const c = simFull(forMath(s), s.bid);
  const find = figureFinder(s, c);
  t.page(1, SIMULATION_NOTE, PDF_PAGE.height - 24, PDF_PAGE.right - PDF_PAGE.left - 110);
  let y = drawSimHeader(t, s, o, name);
  y = drawSimKeyFigures(t, s, c, find, perArea, y);
  y = drawSimPayments(t, s, c, y);
  const points = attentionPoints(s, c);
  y = drawSimPoints(t, points, y);
  y = drawSimBar(t, s, c, find, y);
  // With many points the lines are a little closer to each other: it must stay on one page
  const rowHeight = points.length > 6 ? 10 : 11;
  y = drawSimParts(t, s, find, areaLines, rowHeight, y);
  drawSimYears(t, s, c, rowHeight, y);
}

// Build the report of a simulation and show it.
// win = the empty tab opened in advance (or null). The others: see drawSimulation.
async function simPDF(s, o, win, more = {}) {
  const doc = await newPdf(win);
  if (!doc) return;
  drawSimulation(pdfTools(doc, 0.4), s, o, more);

  // The name of the file keeps only letters, numbers and simple signs
  const name = ("Loan simulation " + (o ? o.title : more.name || "manual"))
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
