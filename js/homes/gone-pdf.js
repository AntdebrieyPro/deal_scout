/*
  GONE PDF: draws the report on homes that are gone. It opens from the Gone tab.
  The figures come from gone-math.js, the map borders from brussels-map.js.
  jsPDF, the viewer and the idea of drawing with x and y are explained in pdf.js.

  Page 1: key figures, your decisions, price per m². Page 2: map, your shortlist, list of homes.
  If the list is long, it continues on more pages.
*/

// The page: an A4 is 595 x 842 points. left and right are the edges of the content.
const GONE_PAGE = { width: 595, height: 842, left: 36, right: 559, bottom: 800 };

// Colours, as [red, green, blue] from 0 to 255
const GONE_COLORS = {
  navy: [15, 27, 45],
  ink: [20, 32, 46],
  muted: [107, 114, 128],
  line: [230, 224, 212],
  beige: [244, 241, 234],
  card: [255, 253, 248],
  accent: [200, 116, 58],
  pale: [236, 208, 186],
  peach: [240, 178, 122],
  gray: [138, 143, 152],
  blue: [59, 108, 168],
  green: [47, 125, 91],
  red: [181, 71, 58],
  land: [250, 247, 240],
  park: [213, 229, 208],
  parkName: [70, 120, 80],
  border: [190, 182, 168],
  white: [255, 255, 255],
};

// The columns of the list of homes: [title, position, "right" if the text ends there]
const GONE_COLUMNS = [
  ["#", 48],
  ["Address", 62],
  ["Type", 198],
  ["PEB", 243],
  ["Price", 306, "right"],
  ["m²", 331, "right"],
  ["€/m²", 367, "right"],
  ["Days", 393, "right"],
  ["Score", 422, "right"],
  ["Your status", 430],
  ["Why gone", 489],
];

// Write figures. A missing figure is shown as a dash.
const goneEuro = (v) => (v == null ? "–" : "€" + Math.round(v).toLocaleString("en-GB"));
const goneWhole = (v) => (v == null ? "–" : String(Math.round(v)));
const goneScore = (v) => (v == null ? "–" : v.toFixed(1));

// Drawing tools shared by all the blocks. In: the jsPDF document.
function goneTools(doc) {
  const C = GONE_COLORS;
  const P = GONE_PAGE;

  // Write a text. size, colour, bold and align can be left out.
  const text = (value, x, y, { size = 9, color = C.ink, bold = false, align = "left" } = {}) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text(String(value), x, y, { align });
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

  // A white box with round corners
  const card = (x, y, width, height) => {
    doc.setFillColor(...C.card);
    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.8);
    doc.roundedRect(x, y, width, height, 10, 10, "FD");
  };

  // A thin line from left to right
  const line = (x1, x2, y) => {
    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.8);
    doc.line(x1, y, x2, y);
  };

  // A numbered circle and the title of a block
  const title = (number, label, x, y) => {
    doc.setFillColor(...C.accent);
    doc.circle(x + 8, y - 3.5, 7.5, "F");
    text(number, x + 8, y - 0.3, { color: C.white, bold: true, align: "center" });
    text(label, x + 22, y, { size: 10.5, bold: true });
  };

  // The background and the small print of a page
  const page = (number) => {
    doc.setFillColor(...C.beige);
    doc.rect(0, 0, P.width, P.height, "F");
    const note =
      "Assumption: homes were sold at the last asking price (auctions: last bid seen). Real sale prices may differ.";
    text(note, P.left, P.height - 22, { size: 7.5, color: C.muted });
    const label = "Deal Scout · page " + number;
    text(label, P.right, P.height - 22, { size: 7.5, color: C.muted, align: "right" });
  };
  return { doc, C, P, text, fit, card, line, title, page };
}

// The blue band and the four key figures. Out: the y where the next block starts.
function drawGoneHeader(t, report) {
  const { doc, C, P, text, card } = t;
  const dates = report.gone.map((r) => r.goneOn).filter(Boolean);
  const since = dates.length ? "gone since " + fmtDate(dates.sort()[0]) : "";
  doc.setFillColor(...C.navy);
  doc.roundedRect(P.left, 28, P.right - P.left, 64, 10, 10, "F");
  const label = "DEAL SCOUT  ·  SOLD / GONE ANALYSIS";
  text(label, P.left + 14, 46, { size: 7.5, color: C.peach, bold: true });
  const name = "Brussels homes that left the market";
  text(name, P.left + 14, 66, { size: 16, color: C.beige, bold: true });
  const details = ["Report of " + fmtDate(todayText()), since].filter(Boolean).join("  ·  ");
  text(details, P.left + 14, 81, { size: 8.5, color: [180, 186, 196] });

  const all = groupFigures(report.gone);
  const boxes = [
    ["Homes gone", all.count],
    ["Median last asking price", goneEuro(all.price)],
    ["Median price per m²", goneEuro(all.perM2)],
    ["Median days online", goneWhole(all.days)],
  ];
  const width = (P.right - P.left - 24) / 4;
  boxes.forEach(([boxTitle, value], i) => {
    const x = P.left + i * (width + 8);
    card(x, 102, width, 50);
    text(boxTitle, x + 12, 118, { size: 8, color: C.muted });
    text(value, x + 12, 140, { size: 17, bold: true, color: i === 2 ? C.accent : C.ink });
  });
  return 162;
}

// Block 1: Passed / gone, Shortlisted / gone and Still for sale, side by side
function drawGoneGroups(t, report, y) {
  const { C, P, text, card, line, title } = t;
  const groups = [
    ["Passed / gone", groupFigures(report.passed), C.gray, 326],
    ["Shortlisted / gone", groupFigures(report.shortlisted), C.accent, 441],
    ["Still for sale", groupFigures(report.forSale), C.blue, P.right - 14],
  ];

  // Each line: [title, how to write it for one group (f = its figures)]
  const lines = [
    ["Number of homes", (f) => f.count],
    ["Median last asking price", (f) => goneEuro(f.price)],
    ["Lowest to highest price", (f) => (f.count ? eur(f.low) + " to " + eur(f.high) : "–")],
    ["Median price per m²", (f) => goneEuro(f.perM2)],
    ["Median days online", (f) => goneWhole(f.days)],
    ["Online 14 days or less", (f) => (f.daysKnown ? f.fast + " of " + f.daysKnown : "–")],
    ["Average score", (f) => goneScore(f.score)],
    ["Score " + HIGH_SCORE + " or more", (f) => f.highScores + " of " + f.count],
  ];
  const height = 52 + lines.length * 17;
  card(P.left, y, P.right - P.left, height);
  title(1, "What left the market, by your decision", P.left + 14, y + 20);
  for (const [name, , color, x] of groups)
    text(name, x, y + 38, { color, bold: true, align: "right" });
  lines.forEach(([label, write], i) => {
    const lineY = y + 55 + i * 17;
    line(P.left + 14, P.right - 14, lineY - 11.5);
    text(label, P.left + 14, lineY, { color: C.muted });
    for (const [, figures, , x] of groups)
      text(write(figures), x, lineY, { size: 9.5, bold: true, align: "right" });
  });
  return y + height + 10;
}

// Block 2: bars with the median price per m², by commune, type and PEB
function drawGonePerM2(t, report, y) {
  const { doc, C, P, text, card, title } = t;
  const byPeb = perM2By(report.gone, "peb").sort((a, b) => a.name.localeCompare(b.name));
  const groups = [
    ["COMMUNE", perM2By(report.gone, "commune")],
    ["TYPE", perM2By(report.gone, "type")],
    ["PEB", byPeb],
  ];
  const bars = groups.flatMap(([, list]) => list);
  const highest = Math.max(1, ...bars.map((b) => b.perM2));
  const height = 42 + bars.length * 16 + groups.length * 17;
  card(P.left, y, P.right - P.left, height);
  title(2, "Median price per m² of gone homes", P.left + 14, y + 20);
  const hint = `Pale bar = fewer than ${GONE_MIN} homes: too few to conclude`;
  text(hint, P.right - 14, y + 20, { size: 8, color: C.muted, align: "right" });

  let lineY = y + 42;
  for (const [groupTitle, list] of groups) {
    text(groupTitle, P.left + 14, lineY, { size: 8, color: C.muted, bold: true });
    lineY += 15;
    for (const bar of list) {
      text(bar.name, P.left + 14, lineY);
      const count = bar.count + (bar.count === 1 ? " home" : " homes");
      text(count, P.left + 134, lineY, { size: 8, color: C.muted, align: "right" });

      // 300 = the length of the longest bar
      doc.setFillColor(...(bar.count < GONE_MIN ? C.pale : C.accent));
      doc.roundedRect(P.left + 146, lineY - 7.5, (bar.perM2 / highest) * 300, 9, 2, 2, "F");
      const amount = goneEuro(bar.perM2);
      text(amount, P.right - 14, lineY, { size: 9.5, bold: true, align: "right" });
      lineY += 16;
    }
    lineY += 2;
  }
}

// Block 3: the map. The dots have the same numbers as the list of homes.
function drawGoneMap(t, report, y, width, height) {
  const { doc, C, P, text, card, title } = t;
  card(P.left, y, width, height);
  title(3, "Where they were", P.left + 14, y + 20);

  // The part of Brussels shown: from south to north, centred on one longitude
  const south = 50.811;
  const north = 50.859;
  const centre = 4.373;
  const box = { x: P.left + 10, y: y + 30, width: width - 20, height: height - 58 };
  const perLat = box.height / (north - south);

  // In Brussels, one degree of longitude is only 0.632 times as long as one of latitude.
  // Without this, the map would look stretched.
  const perLng = perLat * 0.632;
  const toX = (lng) => box.x + box.width / 2 + (lng - centre) * perLng;
  const toY = (lat) => box.y + (north - lat) * perLat;

  // Everything until restoreGraphicsState is cut off at the edges of the box
  doc.saveGraphicsState();
  doc.rect(box.x, box.y, box.width, box.height, null);
  doc.clip();
  doc.discardPath();
  doc.setFillColor(...C.land);
  doc.setDrawColor(...C.border);
  doc.setLineWidth(0.8);
  doc.rect(box.x, box.y, box.width, box.height, "F");

  // Draw an outline. style: "S" = only the line, "F" = filled with colour.
  const drawOutline = (outline, style) => {
    // jsPDF wants a start point, then the step from each point to the next
    const points = outline.map(([lng, lat]) => [toX(lng), toY(lat)]);
    const steps = points.slice(1).map((p, i) => [p[0] - points[i][0], p[1] - points[i][1]]);
    doc.lines(steps, points[0][0], points[0][1], [1, 1], style, true);
  };

  // The landmarks, from the bottom up: parks and squares, then borders, then homes, then names
  for (const { isPark, outline } of LANDMARKS) {
    doc.setFillColor(...(isPark ? C.park : C.navy));
    drawOutline(outline, "F");
  }
  for (const outline of Object.values(COMMUNE_BORDERS).flat()) drawOutline(outline, "S");
  for (const [name, lat, lng] of COMMUNE_LABELS)
    text(name, toX(lng), toY(lat), { size: 6.5, color: C.border, bold: true, align: "center" });

  const isShown = (r) =>
    r.lat != null &&
    r.lng != null &&
    r.lat > south &&
    r.lat < north &&
    Math.abs(toX(r.lng) - box.x - box.width / 2) < box.width / 2;
  // Drawn from last to first, so that the lowest numbers stay on top
  for (let i = report.gone.length - 1; i >= 0; i--) {
    const r = report.gone[i];
    if (!isShown(r)) continue;
    doc.setFillColor(...(r.shortlisted ? C.accent : C.gray));
    doc.setDrawColor(...C.white);
    doc.circle(toX(r.lng), toY(r.lat), 6.5, "FD");
    const options = { size: 6.5, color: C.white, bold: true, align: "center" };
    text(i + 1, toX(r.lng), toY(r.lat) + 2.3, options);
  }

  // After the homes, so that the thin lines to the landmarks stay visible
  drawLandmarkNames(t, box, toX, toY, report.gone.filter(isShown));

  // The owners of the landmark shapes ask to be named
  const source = "Landmarks: © OpenStreetMap contributors";
  text(source, box.x + box.width - 3, box.y + box.height - 3, {
    size: 4.5,
    color: C.gray,
    align: "right",
  });
  doc.restoreGraphicsState();

  // The legend, and how many homes could not be placed
  const legendY = y + height - 11;
  [
    ["Passed / gone", C.gray, P.left + 16],
    ["Shortlisted / gone", C.accent, P.left + 88],
  ].forEach(([name, color, x]) => {
    doc.setFillColor(...color);
    doc.circle(x, legendY - 3, 4, "F");
    text(name, x + 8, legendY, { size: 8, color: C.muted });
  });
  const missing = report.gone.filter((r) => !isShown(r)).length;
  const note = missing ? missing + " not on the map" : "Numbers = list below";
  text(note, P.left + width - 14, legendY, { size: 7, color: C.muted, align: "right" });
}

// Write the names of the landmarks, each on the side where the fewest homes would cover it.
// In: the map box, toX and toY (from a longitude or latitude to a position), the homes shown.
function drawLandmarkNames(t, box, toX, toY, homes) {
  const { doc, C, text } = t;
  const size = 6.5;

  // Space between a landmark and its name: close if there is room, otherwise further away
  const gaps = [3, 14, 26, 38, 50];

  // What the names should not cover: the homes, and the names of the communes
  const inTheWay = homes.map((r) => {
    return { x: toX(r.lng) - 6.5, y: toY(r.lat) - 6.5, width: 13, height: 13 };
  });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(size);
  for (const [name, lat, lng] of COMMUNE_LABELS) {
    const width = doc.getTextWidth(name);
    inTheWay.push({ x: toX(lng) - width / 2, y: toY(lat) - size, width, height: size });
  }

  for (const { name, isPark, outline } of LANDMARKS) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(size);
    const width = doc.getTextWidth(name);
    const xs = outline.map(([lng]) => toX(lng));
    const ys = outline.map(([, lat]) => toY(lat));
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    const centreX = (left + right) / 2 - width / 2;
    const centreY = (top + bottom) / 2 - size / 2;

    // The possible places, the preferred one first. Inside is only possible for the park.
    const spots = isPark ? [{ x: centreX, y: centreY }] : [];
    for (const gap of gaps) {
      const toRight = right + gap;
      const toLeft = left - gap - width;
      const above = top - gap - size;
      const below = bottom + gap;
      spots.push({ x: toRight, y: centreY }, { x: toLeft, y: centreY });
      spots.push({ x: centreX, y: above }, { x: centreX, y: below });
      spots.push({ x: toRight, y: above }, { x: toRight, y: below });
      spots.push({ x: toLeft, y: above }, { x: toLeft, y: below });
    }
    const inside = spots
      .map((spot) => ({ ...spot, width, height: size }))
      .filter((spot) => spot.x > box.x && spot.x + width < box.x + box.width)
      .filter((spot) => spot.y > box.y && spot.y + size < box.y + box.height);
    const spot = freestSpot(inside, inTheWay);
    const color = isPark ? C.parkName : C.navy;
    text(name, spot.x, spot.y + size - 1, { size, color, bold: true });

    // A thin line from the landmark to the nearest point of its name. The park needs none.
    if (!isPark) {
      const placeX = (left + right) / 2;
      const placeY = (top + bottom) / 2;
      const nameX = Math.min(Math.max(placeX, spot.x - 1), spot.x + width + 1);
      const nameY = Math.min(Math.max(placeY, spot.y - 1), spot.y + size + 1);
      doc.setDrawColor(...C.navy);
      doc.setLineWidth(0.6);
      doc.line(placeX, placeY, nameX, nameY);
    }

    // The next names must not cover this one
    inTheWay.push(spot);
  }
}

// Block 4: the homes on your shortlist, compared with gone homes of the same commune
function drawGoneShortlist(t, report, x, y, height) {
  const { C, P, text, fit, card, line, title } = t;
  const right = P.right - 14;
  card(x, y, P.right - x, height);
  title(4, "Your shortlist today", x + 14, y + 20);
  text("Price per m² against gone homes", x + 14, y + 35, { size: 8, color: C.muted });
  text("in the same commune", x + 14, y + 45, { size: 8, color: C.muted });

  // Room for 5 homes: the best scores
  const shown = report.shortlistNow.slice(0, 5);
  shown.forEach((r, i) => {
    const lineY = y + 67 + i * 44;
    line(x + 14, right, lineY - 12);
    text(fit(r.name, 125, 9), x + 14, lineY, { bold: true });
    const own = r.perM2 ? goneEuro(r.perM2) + "/m²" : "m² unknown";
    text(r.commune + " · " + own, x + 14, lineY + 11, { size: 8 });
    const gone = r.gonePerM2
      ? `Gone: ${goneEuro(r.gonePerM2)}/m² (${r.goneCount} home${r.goneCount === 1 ? "" : "s"})`
      : "No gone home to compare";
    text(gone, x + 14, lineY + 22, { size: 8, color: C.muted });
    if (r.gap == null) return;

    // Gray when there are too few gone homes to conclude
    const color = r.goneCount < GONE_MIN ? C.gray : r.gap > 0 ? C.red : C.green;
    const gap = (r.gap > 0 ? "+" : "") + r.gap.toFixed(0) + "%";
    text(gap, right, lineY + 11, { size: 13, color, bold: true, align: "right" });
  });
  if (!shown.length) text("No home on your shortlist.", x + 14, y + 72, { color: C.muted });
  const more = report.shortlistNow.length - shown.length;
  const hint = more > 0 ? `and ${more} more` : `Gray % = fewer than ${GONE_MIN} gone homes`;
  if (shown.length) text(hint, x + 14, y + height - 9, { size: 7, color: C.muted });
}

// Block 5: the list of all gone homes, by commune. It adds pages when needed.
function drawGoneList(t, report, startY) {
  const { doc, C, P, text, card, title, page } = t;
  const rowHeight = 16.5;
  const nextY = 30; // where the list starts on the other pages

  // How many lines fit under y: 50 = the title and the names of the columns
  const room = (y) => Math.floor((P.bottom - y - 50) / rowHeight);
  const pages = goneListPages(report.gone, room(startY), room(nextY));
  pages.forEach((lines, pageIndex) => {
    const y = pageIndex ? nextY : startY;
    if (pageIndex) {
      doc.addPage();

      // The list starts on page 2
      page(pageIndex + 2);
    }
    card(P.left, y, P.right - P.left, 46 + lines.length * rowHeight);
    title(5, pageIndex ? "All gone homes (continued)" : "All gone homes", P.left + 14, y + 20);
    const hint = `Orange score = ${HIGH_SCORE} or more  ·  most expensive first`;
    text(hint, P.right - 14, y + 20, { size: 8, color: C.muted, align: "right" });
    for (const [name, x, align] of GONE_COLUMNS)
      text(name, x, y + 38, { size: 7.5, color: C.muted, bold: true, align });
    lines.forEach((entry, i) => {
      const lineY = y + 54 + i * rowHeight;
      if (entry.row) drawGoneHome(t, entry.row, entry.number, lineY);
      else drawGoneCommune(t, entry, lineY);
    });
  });
}

// The title line of a commune in the list. Example: "Ixelles · 12 homes"
function drawGoneCommune(t, { commune, count, continued }, lineY) {
  const { doc, C, P, text } = t;
  doc.setFillColor(...C.beige);
  doc.rect(P.left + 8, lineY - 11, P.right - P.left - 16, 15.5, "F");
  text(commune, P.left + 14, lineY, { size: 9, bold: true });

  // The width is measured right after writing the name, with the same letters
  const x = P.left + 14 + doc.getTextWidth(commune) + 6;
  const homes = count + (count === 1 ? " home" : " homes") + (continued ? " (continued)" : "");
  text("·  " + homes, x, lineY, { size: 8, color: C.muted });
}

// One home of the list. number = its number, the same as on the map.
function drawGoneHome(t, r, number, lineY) {
  const { C, P, text, fit, line } = t;
  line(P.left + 14, P.right - 14, lineY - 11.5);
  const values = [
    number,
    fit(r.name, 130, 8),
    r.type.split(/[ -]/)[0],
    r.peb === "Unknown" ? "–" : r.peb,
    goneEuro(r.price),
    goneWhole(r.m2),
    goneEuro(r.perM2),
    goneWhole(r.days),
    goneScore(r.score),
    r.status,
    fit(r.reason || "–", 56, 8),
  ];
  values.forEach((value, column) => {
    const [name, x, align] = GONE_COLUMNS[column];
    const isHigh = name === "Score" && r.score >= HIGH_SCORE;
    const color = isHigh ? C.accent : C.ink;
    text(value, x, lineY, { size: 8, bold: isHigh || name === "€/m²", color, align });
  });
}

// Build the report and show it. win = the empty tab opened in advance (or null).
async function gonePDF(win) {
  let JsPDF;
  try {
    JsPDF = await loadJsPDF();
  } catch (error) {
    if (win) win.close();
    toast("Check your connection: " + error.message);
    return;
  }
  const report = goneReport();
  const doc = new JsPDF({ unit: "pt", format: "a4" });
  const t = goneTools(doc);
  t.page(1);
  const groupsY = drawGoneHeader(t, report);
  const barsY = drawGoneGroups(t, report, groupsY);
  drawGonePerM2(t, report, barsY);

  doc.addPage();
  t.page(2);
  drawGoneMap(t, report, 30, 300, 290);
  drawGoneShortlist(t, report, 346, 30, 290);
  drawGoneList(t, report, 330);
  showPDF(doc, "Gone homes " + todayText() + ".pdf", win);
}
