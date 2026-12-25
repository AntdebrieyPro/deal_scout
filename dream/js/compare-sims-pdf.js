/*
  COMPARE SIMS PDF: the comparison of two or three simulations as a PDF, from "My simulations".
  It says much more than the screen: all the lines of Finance, and the situation after 10 and 20
  years.

  Nothing is calculated here. The parts, their lines and their dashes come from finance-parts.js,
  and the drawing tools from pdf.js. A new line in Finance is in this PDF too.

  How it works:
    comparePdfBlocks()  the text of all the lines, without drawing anything
    drawComparison()    draws them, on as many pages as needed
    loadPhotos()        gets the copies of the photos from your private data repo
    openComparePdf()    a tap on "Open PDF"

  Short names: one = one simulation, s = its inputs, c = its results, o = one home, y = how far
  down the page we are, in points.
*/

// ---------- The differences ----------
//
// Cut a figure into pieces. Example: "€705k" -> { unit: "€", value: 705, end: "k" }
// null when it is not a figure, such as "–", "Within" or "Yes".
function readFigure(text) {
  const found = printable(text).match(/^([+-]?)(€?)([\d,]+(?:\.\d+)?)(.*)$/);
  if (!found) return null;
  const [, sign, unit, digits, end] = found;
  const size = Number(digits.replaceAll(",", ""));
  return { unit, value: sign === "-" ? -size : size, end };
}

// The difference with the first column. Example: "€100,000" and "€80,000" -> "+€20,000"
// Why it starts from the texts: it is then exactly what you can calculate from the paper.
// Two percentages differ in points: from 3.40% to 3.65% is +0.25 points.
function signedDifference(text, first) {
  const a = readFigure(text);
  const b = readFigure(first);
  if (!a || !b || a.unit !== b.unit) return "";

  // "€0" can be compared with "€18k". The others need the same ending: months with months.
  const isMoney = a.unit === "€" && (!a.value || !b.value);
  if (a.end !== b.end && !isMoney) return "";
  const difference = Number((a.value - b.value).toFixed(2));
  if (!difference) return "";
  const size = Math.abs(difference).toLocaleString("en-GB");
  const ending = a.end || b.end;
  const end = ending.startsWith("%") ? " points" : ending;
  return `${difference > 0 ? "+" : "-"}${a.unit}${size}${end}`;
}

// ---------- The lines ----------
//
// One line. figures = one [title, text] per simulation.
// The title can contain a %, such as "Contingency 15%". When it is not the same for all, it goes
// to the columns, next to the difference.
function comparePdfRow(figures, isStrong = false) {
  const titles = figures.map(([title]) => printable(title));
  const isSameTitle = titles.every((title) => title === titles[0]);
  const cells = figures.map(([, text], i) => {
    const percent = isSameTitle ? "" : titles[i].match(/[\d.]+%/)?.[0];
    const difference = i ? signedDifference(text, figures[0][1]) : "";
    return { text: printable(text), note: [percent, difference].filter(Boolean).join(", ") };
  });
  return {
    title: isSameTitle ? titles[0] : titles[0].replace(/ [\d.]+%/, ""),
    cells,
    isStrong,
    isSame: isSameTitle && cells.every((cell) => cell.text === cells[0].text),
  };
}

// What you pay (minus) or have left (plus) per month, for each simulation
function monthlyRows(results) {
  const write = (amount) =>
    Math.abs(amount) <= 0.5 ? "€0" : (amount < 0 ? "-" : "+") + eurF(Math.abs(amount));
  const row = (title, withRent, name) =>
    comparePdfRow(
      results.map(({ s, c }) => {
        const isKnown = isLoanReady(s, c) && (!withRent || s.coloc);
        return [title, isKnown ? write(monthlyAmounts(c, withRent)[name]) : "–"];
      }),
      name === "total",
    );
  return [
    row("No rent, total", false, "total"),
    row("No rent: bank", false, "bank"),
    row("No rent: family", false, "family"),
    row("No rent: costs", false, "costs"),
    row("With rent, total", true, "total"),
    row("With rent: bank", true, "bank"),
    row("With rent: family", true, "family"),
    row("With rent: costs", true, "costs"),
  ];
}

// The living area and the prices per m². They are not in the lines of finance-parts.js.
function areaRows(results) {
  const areas = results.map(({ s, c, one }) => areaFigures(s, c, one));
  const total = areas.map((x) => ["Total per m²", x.total ? x.total[0].replace("/m²", "") : "–"]);

  // One can be an auction and the other not: then the title says both
  const listed = areas.map((x) => x.lines[1]).filter(Boolean);
  const names = [...new Set(listed.map(([title]) => title))];
  const title = names.length === 1 ? names[0] : "Listed price or bid per m²";
  const prices = areas.map((x) => [title, x.lines[1]?.[1] ?? "–"]);
  return {
    total: comparePdfRow(total),
    lines: [comparePdfRow(areas.map((x) => x.lines[0])), comparePdfRow(prices)],
  };
}

// The situation after this number of years
function yearRows(results, year) {
  const tables = results.map(({ ready, c }) => twentyYears(ready, ready.bid, c));
  return tables[0].rows.map(({ title, isStrong }, i) =>
    comparePdfRow(
      results.map(({ s, c }, k) => {
        const { years, rows } = tables[k];
        return [title, isLoanReady(s, c) ? rows[i].values[years.indexOf(year)] : "–"];
      }),
      isStrong,
    ),
  );
}

// All the blocks of the PDF, in order: { title, rows }
function comparePdfBlocks(sims) {
  const results = sims.map((one) => {
    const s = inputsOf(one);
    const ready = forMath(s);
    const c = simFull(ready, ready.bid);
    return { one, s, ready, c, find: figureFinder(s, c), inputs: pdfInputs(s).lines };
  });
  const row = (start, isStrong) =>
    comparePdfRow(
      results.map(({ find }) => find(start)),
      isStrong,
    );
  const parts = FINANCE_PARTS.filter(([id]) => id !== "return").map(([id, title]) => {
    const { large, lines } = FINANCE_LINES[id];
    const rows = [row(large[0], true), ...lines.map(([start]) => row(start))];
    if (id === "costs") {
      const area = areaRows(results);
      rows.splice(2, 0, ...area.lines); // after the price, as in the app
      rows.splice(1, 0, area.total); // after the total
    }
    return { title, rows };
  });
  const inputs = results[0].inputs.map((_, i) => comparePdfRow(results.map((x) => x.inputs[i])));
  return [
    { title: "Monthly payments", rows: monthlyRows(results) },
    ...parts,
    { title: "Also used", rows: inputs },
    { title: "After 10 years", rows: yearRows(results, 10) },
    { title: "After 20 years", rows: yearRows(results, 20) },
  ];
}

// ---------- Drawing ----------
const COMPARE_NOTE =
  "Estimates only. A dash = not filled in yet, counted as 0. The small figures are the difference with the first column; gray lines are the same for all. Check the allowance, the loan and the works with your notary, bank and architect.";
const COMPARE_ROW = 11.2; // height of one line
const COMPARE_TITLE = 25; // height of the title of a block, with the space under the block
const COMPARE_BOTTOM = 792; // the lines stop here, above the small print

// The homes of these simulations, each one once
const homesOfSims = (sims) => [...new Set(sims.map(homeOf).filter(Boolean))];

// The width and height of a photo. Two or three homes share the width of the page. A single one
// leaves room for its texts on the right: over the whole width, only a strip of it would be left.
function photoSize(count) {
  const width = (PDF_PAGE.right - PDF_PAGE.left - (count - 1) * 12) / count;
  return { width: count === 1 ? 225 : width, height: count === 1 ? 150 : 136 };
}

// The homes at the top: photo, title and main facts. In: photos = { home id: the picture }.
// Without any photo there is no empty place, only the texts. Out: the next y.
function drawComparedHomes({ doc, C, P, text, fit, box }, homes, photos, y) {
  if (!homes.length) return y;
  const { width, height } = photoSize(homes.length);
  const hasPhotos = homes.some((o) => photos[o.id]);
  const isBeside = hasPhotos && homes.length === 1; // the texts are on the right of the photo
  const textY = isBeside ? y + 14 : hasPhotos ? y + height + 15 : y + 11;
  const textWidth = homes.length === 1 ? P.right - P.left - (isBeside ? width + 16 : 0) : width;
  homes.forEach((o, i) => {
    const x = P.left + i * (width + 12);
    if (photos[o.id]) doc.addImage(photos[o.id], "JPEG", x, y, width, height);
    else if (hasPhotos) {
      box(x, y, width, height, C.soft);
      const middle = y + height / 2 + 3;
      text(o.commune || "No photo", x + width / 2, middle, { color: C.muted, align: "center" });
    }
    const letter = pebLetter(o.peb);
    const facts = [
      cardFacts(o),
      o.bedrooms && `${o.bedrooms} bedrooms`,
      letter && `PEB ${letter}`,
      o.commune,
    ].filter(Boolean);

    // On the right there is room for one fact per line, under the photo they share one line
    const textX = isBeside ? x + width + 16 : x;
    text(fit(o.title, textWidth * 0.92, 10), textX, textY, { size: 10, bold: true });
    const lines = isBeside ? facts : [facts.join(" · ")];
    lines.forEach((fact, k) =>
      text(fit(fact, textWidth, 8.5), textX, textY + 14 + k * 13, { size: 8.5, color: C.muted }),
    );
  });
  return isBeside ? y + height + 12 : textY + 26;
}

// The main points of each simulation, under its name. Out: the next y.
// Without the gray notes: the rates and the growth are in the lines below.
function drawComparePoints(t, sims, startY) {
  const lists = sims.map((one) => {
    const s = inputsOf(one);
    const ready = forMath(s);
    const points = attentionPoints(s, simFull(ready, ready.bid));
    return { one, shown: points.filter((point) => point.look !== "note") };
  });
  const filled = lists.filter(({ shown }) => shown.length);
  if (!filled.length) return startY; // no price yet: nothing to say

  let y = startY;
  t.title("Main points", t.P.left, y + 10);
  y += 26;
  for (const { one, shown } of filled) {
    t.text(one.name || SIM_WORDS.finance.fresh, t.P.left, y, { bold: true });
    y = drawPoints(t, shown, y + 12) + 5;
  }
  return y + 2;
}

// The black bar with the name of each simulation, at the top of every page. Out: the next y.
function drawCompareNames({ C, P, text, fit, box }, sims, columns, y) {
  const hasHomes = homesOfSims(sims).length > 1;
  const height = hasHomes ? 36 : 26;
  box(P.left, y, P.right - P.left, height, C.ink);
  text("Simulations", P.left + 12, y + 16.5, { size: 8.5, color: C.faded });
  sims.forEach((one, i) => {
    const name = fit(one.name || SIM_WORDS.finance.fresh, columns.width * 0.86, 9);
    text(name, columns.right(i), y + 16.5, { color: C.white, bold: true, align: "right" });
    if (!hasHomes) return;
    const home = fit(homeOf(one)?.title || "No home linked", columns.width - 8, 7.5);
    text(home, columns.right(i), y + 28, { size: 7.5, color: C.faded, align: "right" });
  });
  return y + height + 8;
}

// One line: its title, then the figure of each simulation with the difference on its left
function drawCompareRow({ doc, C, P, text, line }, { title, cells, isStrong, isSame }, columns, y) {
  line(P.left, P.right, y - 8.1);
  text(title, P.left, y, { size: 8.5, color: isStrong ? C.ink : C.muted, bold: isStrong });
  cells.forEach((cell, i) => {
    const special = figureColor(cell.text, title);
    const color = isSame && special === C.ink ? C.gray : special;
    text(cell.text, columns.right(i), y, {
      size: 8.5,
      color,
      bold: isStrong || !isSame,
      align: "right",
    });
    // The differences are under each other, except next to a long figure such as "72% of loans"
    const space = Math.max(53, doc.getTextWidth(cell.text) + 5);
    text(cell.note, columns.right(i) - space, y, { size: 7, color: C.muted, align: "right" });
  });
}

// Draw all the pages. In: the tools, the simulations, and photos = { home id: the picture }.
function drawComparison(t, sims, photos = {}) {
  const { doc, C, P, text, title } = t;
  const homes = homesOfSims(sims);
  const width = sims.length === 2 ? 165 : 122;
  const columns = {
    width,
    right: (i) => P.right - 8 - (sims.length - 1 - i) * width,
  };

  // Each page has its number, its small print and the names of the simulations
  let number = 1;
  const smallPrint = () => t.page(number, COMPARE_NOTE, PDF_PAGE.height - 28, 400);
  const nextPage = () => {
    doc.addPage();
    number += 1;
    smallPrint();
    return drawCompareNames(t, sims, columns, 34);
  };

  smallPrint();
  const today = { day: "numeric", month: "long", year: "numeric" };
  const [o] = homes;
  const name = homes.length === 1 ? o.address || o.title : `${sims.length} simulations`;
  const details = [
    homes.length === 1 && `${sims.length} simulations`,
    new Date().toLocaleDateString("en-GB", today),
  ];
  let y = t.header("Comparison", name, details);
  y = drawComparedHomes(t, homes, photos, y);
  y = drawComparePoints(t, sims, y);
  y = drawCompareNames(t, sims, columns, y);

  // A block that does not fit on the page goes to the next one as a whole
  for (const block of comparePdfBlocks(sims)) {
    const height = COMPARE_TITLE + block.rows.length * COMPARE_ROW;
    if (y + height > COMPARE_BOTTOM) y = nextPage();
    title(block.title, P.left, y + 11);
    block.rows.forEach((row, i) => drawCompareRow(t, row, columns, y + 23 + i * COMPARE_ROW));
    y += height;
  }
}

// ---------- The photos ----------
//
// Immoweb, Zimmo and Biddit let the app show their photos, but not copy them into a file. So a small
// job in the private data repo keeps a copy of each photo, on its branch "photos": <home id>.jpg.
// It runs when the scout adds homes. See .github/ in that repo.

// One photo from there, cut to the right shape. Out: the picture as text for the PDF, or null when
// there is no copy yet.
async function copyPhoto(homeId, { width, height }) {
  try {
    const answer = await fetch(api(`${encodeURIComponent(homeId)}.jpg`) + "?ref=photos", {
      headers: { ...hdr(), Accept: "application/vnd.github.raw+json" }, // the picture itself
      signal: AbortSignal.timeout(6000), // a slow photo must not hold up the PDF
    });
    if (!answer.ok) return null;
    const photo = await createImageBitmap(await answer.blob());
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * 2.5); // sharp enough on paper
    canvas.height = Math.round(height * 2.5);

    // Fill the whole shape: what is too high or too wide falls outside, the same on both sides
    const scale = Math.max(canvas.width / photo.width, canvas.height / photo.height);
    const w = photo.width * scale;
    const h = photo.height * scale;
    canvas.getContext("2d").drawImage(photo, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch (error) {
    return null;
  }
}

// The photos of these homes that have a copy: { home id: the picture }
async function loadPhotos(homes) {
  const size = photoSize(homes.length);
  const photos = {};
  await Promise.all(
    homes.map(async (o) => {
      const picture = o.photo && (await copyPhoto(o.id, size));
      if (picture) photos[o.id] = picture;
    }),
  );
  return photos;
}

// ---------- A tap on "Open PDF" ----------
//
// In: the simulations side by side. The empty tab is opened first: after waiting, it is refused.
async function openComparePdf(sims) {
  const win = openPdfTab();
  const [doc, photos] = await Promise.all([newPdf(win), loadPhotos(homesOfSims(sims))]);
  if (!doc) return;
  drawComparison(pdfTools(doc, 0.4), sims, photos);
  showPDF(doc, "Comparison of simulations.pdf", win);
}
