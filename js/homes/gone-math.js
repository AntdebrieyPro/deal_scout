/*
  GONE MATH: the figures of the report on homes that are gone (sold, under option, removed...).
  gone-pdf.js draws them. Nothing is drawn here.

  Assumption agreed for the whole report: the last asking price is the sale price.
  For an auction, it is the last bid the scout saw.

  Uses core/helpers.js, homes.js and brussels-map.js. Short names: o = one home, r = one row of the report.
*/

// Below this number of homes, a median says little: the report shows it in a pale colour
const GONE_MIN = 5;

// From this score, a home is a "high score"
const HIGH_SCORE = 3.5;

// The middle value of a list, or null if it is empty. Empty values are ignored.
// Why not the average: one very expensive home would pull the average up.
// Example: 500, 700, 900 -> 700
function median(values) {
  const sorted = values.filter((v) => v != null).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2) return sorted[middle];
  return (sorted[middle - 1] + sorted[middle]) / 2;
}

// Number of days between two dates, or null if one is unknown.
// Example: "2026-03-01" to "2026-03-15" -> 14
function daysBetween(from, to) {
  if (!from || !to) return null;

  // 864e5 = the number of milliseconds in a day. Noon avoids time zone mistakes.
  const start = new Date(from.slice(0, 10) + "T12:00");
  const end = new Date(to.slice(0, 10) + "T12:00");
  return Math.max(0, Math.round((end - start) / 864e5));
}

// The commune without its postcode. Example: "Ixelles 1050" or "1050 Ixelles" -> "Ixelles"
const communeName = (text) => (text || "Unknown").replace(/\d{4}/, "").trim();

// Turn a home into a row of the report, with everything the tables need
function goneRow(o, today) {
  const gone = isGone(o, today);
  const status = decisionOf(o);
  const goneOn = o.gone_on || (auctionEnded(o, today) ? o.auction_end : null);
  return {
    id: o.id,
    name: (o.address || o.title || "").split(",")[0],
    commune: communeName(o.commune),
    type: o.type || "Unknown",
    peb: o.peb || "Unknown",
    price: o.price || null,
    m2: o.living_m2 || null,
    perM2: o.price && o.living_m2 ? o.price / o.living_m2 : null,
    score: score(o),
    ...placeOf(o), // lat, lng and approximate
    gone,
    goneOn,
    reason: o.sale_type === "Online auction" ? "auction ended" : o.gone_reason || null,
    shortlisted: MODES.home.short.includes(status),
    status: status === "New" ? "No decision" : status,

    // A home still for sale is counted until today
    days: daysBetween(o.listing_date, gone ? goneOn : today),
  };
}

// The figures of a group of rows: how many, prices, days online and scores
function groupFigures(rows) {
  const prices = rows.map((r) => r.price).filter((v) => v != null);
  const days = rows.map((r) => r.days).filter((v) => v != null);
  const scores = rows.map((r) => r.score).filter((v) => v != null);
  return {
    count: rows.length,
    price: median(prices),
    low: prices.length ? Math.min(...prices) : null,
    high: prices.length ? Math.max(...prices) : null,
    perM2: median(rows.map((r) => r.perM2)),
    days: median(days),
    daysKnown: days.length,
    fast: days.filter((d) => d <= 14).length,
    score: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
    highScores: scores.filter((s) => s >= HIGH_SCORE).length,
  };
}

// Median price per m² for each value of a field, the largest group first.
// In: rows, and the field: "commune", "type" or "peb".
// Example out: [{ name: "Ixelles", count: 4, perM2: 3400 }]
function perM2By(rows, field) {
  const known = rows.filter((r) => r.perM2 != null);
  const names = [...new Set(known.map((r) => r[field]))];
  return names
    .map((name) => {
      const group = known.filter((r) => r[field] === name);
      return { name, count: group.length, perM2: median(group.map((r) => r.perM2)) };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

// Compare a home you may buy with gone homes of the same commune.
// gap = difference in %. Example: 3850 per m² against 3250 -> +18.5
function compareWithGone(r, gone) {
  const near = gone.filter((g) => g.commune === r.commune && g.perM2 != null);
  const gonePerM2 = median(near.map((g) => g.perM2));
  const gap = r.perM2 && gonePerM2 ? (r.perM2 / gonePerM2 - 1) * 100 : null;
  return { ...r, goneCount: near.length, gonePerM2, gap };
}

// The order of the list of gone homes: by commune from A to Z, then the most expensive first.
// A home without a price goes last in its commune. Used by sort(): a and b are two rows.
function byCommuneThenPrice(a, b) {
  return a.commune.localeCompare(b.commune) || (b.price ?? 0) - (a.price ?? 0);
}

// Cut the list of gone homes into pages, with a title line above each commune.
// In: the sorted rows, and how many lines fit on the first page and on the other pages.
// Out: a list of pages. Each page is a list of lines, and a line is one of these:
//   { commune: "Ixelles", count: 12, continued: false }   the title of a commune
//   { row, number: 5 }                                    a home, with its number on the map
function goneListPages(rows, firstRoom, otherRoom) {
  const pages = [];
  let page = [];
  const titleOf = (commune, continued) => {
    const count = rows.filter((r) => r.commune === commune).length;
    return { commune, count, continued };
  };
  rows.forEach((row, i) => {
    const isNewCommune = i === 0 || rows[i - 1].commune !== row.commune;

    // A new commune needs 2 lines: a title alone at the bottom of a page would be useless
    const needed = isNewCommune ? 2 : 1;
    const room = pages.length ? otherRoom : firstRoom;
    const isFull = page.length > 0 && page.length + needed > room;
    if (isFull) {
      pages.push(page);
      page = [];
    }
    if (isNewCommune || isFull) page.push(titleOf(row.commune, !isNewCommune));
    page.push({ row, number: i + 1 });
  });
  if (page.length) pages.push(page);
  return pages;
}

// Where a home goes on the map. approximate = true if only its neighbourhood or commune is known.
// Why: some listings hide their address, and every home must still appear on the map.
// Example: "European quarter (Schuman)" -> the Schuman roundabout, approximate
function placeOf(o) {
  if (o.lat != null && o.lng != null) return { lat: o.lat, lng: o.lng, approximate: false };
  const words = `${o.area || ""} ${o.title || ""}`.toLowerCase();
  const near = NEIGHBOURHOODS.find(([name]) => words.includes(name.toLowerCase()));
  if (near) return { lat: near[1], lng: near[2], approximate: true };

  // No known neighbourhood: use the place where the name of the commune is written
  const commune = communeName(o.commune);
  const label = COMMUNE_LABELS.find((l) => l[3] === commune);
  if (label) return { lat: label[1], lng: label[2], approximate: true };

  // A commune without a name on the map: use the middle of its borders
  const points = (COMMUNE_BORDERS[commune] || []).flat();
  if (!points.length) return { lat: null, lng: null, approximate: false };
  const middle = (values) => (Math.min(...values) + Math.max(...values)) / 2;
  const lat = middle(points.map((p) => p[1]));
  const lng = middle(points.map((p) => p[0]));
  return { lat, lng, approximate: true };
}

// In Brussels, one degree of longitude is only 0.632 times as long as one of latitude.
// Without this, the map would look stretched.
const LNG_RATIO = 0.632;

// The part of Brussels shown on the map. It grows if a home is outside the usual part.
// In: the homes, and the size of the map. Out: the point in the middle (lat, lng), and how
// long one degree is on the map (perLat, perLng).
function mapFrame(points, width, height) {
  // The usual part, from south to north. West and east follow from the shape of the map.
  const south = 50.807;
  const north = 50.859;
  const middleLng = 4.373;
  const halfLng = (((north - south) / height) * width) / LNG_RATIO / 2;

  // 0.002 = about 200 metres of free space around a home, so that its dot is not cut off
  const margin = 0.002;
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const bottom = Math.min(south, ...lats.map((v) => v - margin));
  const top = Math.max(north, ...lats.map((v) => v + margin));
  const left = Math.min(middleLng - halfLng, ...lngs.map((v) => v - margin / LNG_RATIO));
  const right = Math.max(middleLng + halfLng, ...lngs.map((v) => v + margin / LNG_RATIO));
  const perLat = Math.min(height / (top - bottom), width / ((right - left) * LNG_RATIO));
  return { lat: (bottom + top) / 2, lng: (left + right) / 2, perLat, perLng: perLat * LNG_RATIO };
}

// The shape of a landmark at a chosen size, for example in the legend.
// In: its outlines (lists of [longitude, latitude] points), where its middle goes (x, y), and the
// size of its longest side. Out: the same outlines, as points [x, y] to draw.
function shapeAround(outlines, x, y, size) {
  const xs = outlines.flat().map(([lng]) => lng * LNG_RATIO);
  const ys = outlines.flat().map(([, lat]) => lat);
  const width = Math.max(...xs) - Math.min(...xs);
  const height = Math.max(...ys) - Math.min(...ys);
  const scale = size / Math.max(width, height);
  const middleX = Math.min(...xs) + width / 2;
  const middleY = Math.min(...ys) + height / 2;

  // On paper y goes down, but latitude goes up: this is why the second part is reversed
  const place = ([lng, lat]) => [
    x + (lng * LNG_RATIO - middleX) * scale,
    y - (lat - middleY) * scale,
  ];
  return outlines.map((outline) => outline.map(place));
}

// Move the dots that cover each other slightly apart, so that every number can be read.
// In: dots = the homes { x, y }, landmarks = their middles { x, y } (they do not move), and the smallest
// distance allowed. Out: the new positions, in the same order.
function spreadDots(dots, landmarks, distance) {
  const moved = dots.map(({ x, y }) => ({ x, y }));

  // Moving two dots apart can push one onto a third, so we start again until all is well.
  // 300 = a limit, so that it always ends.
  for (let round = 0; round < 300; round++) {
    let isDone = true;
    moved.forEach((dot, i) => {
      for (const other of [...landmarks, ...moved.slice(0, i)]) {
        let dx = dot.x - other.x;
        let dy = dot.y - other.y;

        // Exactly the same place: choose a direction, different for each dot
        if (!dx && !dy) {
          dx = Math.cos(i);
          dy = Math.sin(i);
        }
        const length = Math.hypot(dx, dy);
        const current = Math.hypot(dot.x - other.x, dot.y - other.y);
        if (current > distance - 0.1) continue;
        isDone = false;

        // Two homes share the move. A landmark stays, so the home does all of it.
        const isLandmark = landmarks.includes(other);
        const step = (distance - current) / (isLandmark ? 1 : 2);
        dot.x += (dx / length) * step;
        dot.y += (dy / length) * step;
        if (isLandmark) continue;
        other.x -= (dx / length) * step;
        other.y -= (dy / length) * step;
      }
    });
    if (isDone) break;
  }
  return moved;
}

// Everything the report needs. today is given, so that the checks can choose the date.
function goneReport(today = todayText()) {
  const rows = props.map((o) => goneRow(o, today));

  // The order of the list. The numbers on the map follow it too.
  const gone = rows.filter((r) => r.gone).sort(byCommuneThenPrice);

  // "Unverified" homes are left out: we do not know if they are really for sale
  const unverified = props.filter((o) => statusOf(o) === "Unverified").map((o) => o.id);
  const forSale = rows.filter((r) => !r.gone && !unverified.includes(r.id));
  return {
    gone,
    shortlisted: gone.filter((r) => r.shortlisted),

    // A home you never decided on counts as passed
    passed: gone.filter((r) => !r.shortlisted),
    forSale,
    shortlistNow: forSale
      .filter((r) => r.shortlisted)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
      .map((r) => compareWithGone(r, gone)),
  };
}
