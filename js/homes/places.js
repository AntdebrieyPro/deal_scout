/*
  PLACES: where a home goes on a map, and how to keep homes at the same place apart.
  Used by the gone homes report (gone-math.js, gone-pdf.js) and by the map in Dream.

  Uses the lists of places of brussels-map.js. Short name: o = one home.
*/

// The commune without its postcode. Example: "Ixelles 1050" or "1050 Ixelles" -> "Ixelles"
const communeName = (text) => (text || "Unknown").replace(/\d{4}/, "").trim();

// In Brussels, one degree of longitude is only 0.632 times as long as one of latitude.
// Without this, the map would look stretched.
const LNG_RATIO = 0.632;

// Is this neighbourhood named in the listing? Example: "Flagey" in "Near Place Flagey" -> true
function isNamedIn(o, name) {
  const words = `${o.area || ""} ${o.title || ""}`.toLowerCase();
  return words.includes(name.toLowerCase());
}

// The neighbourhood named in the listing: [name, latitude, longitude], or undefined if none is
const neighbourhoodOf = (o) => NEIGHBOURHOODS.find(([name]) => isNamedIn(o, name));

// Where a home goes on the map. approximate = true if only its neighbourhood or commune is known.
// Why: some listings hide their address, and every home must still appear on the map.
// Example: "European quarter (Schuman)" -> the Schuman roundabout, approximate
function placeOf(o) {
  if (o.lat != null && o.lng != null) return { lat: o.lat, lng: o.lng, approximate: false };
  const near = neighbourhoodOf(o);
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

// Move the dots that cover each other slightly apart, so that every number can be read.
// In: dots = the homes { x, y }, landmarks = their middles { x, y } (they do not move), and the smallest
// distance allowed. Out: the new positions, in the same order.
// edges = { left, right, top, bottom } of the map, if there are any: a dot never goes over them.
function spreadDots(dots, landmarks, distance, edges) {
  const moved = dots.map(({ x, y }) => ({ x, y }));

  // Bring back the dots that went over an edge
  const keepInside = () => {
    if (!edges) return;
    for (const dot of moved) {
      dot.x = Math.min(edges.right, Math.max(edges.left, dot.x));
      dot.y = Math.min(edges.bottom, Math.max(edges.top, dot.y));
    }
  };

  // Moving two dots apart can push one onto a third, so we start again until all is well.
  // 300 = a limit, so that it always ends.
  for (let round = 0; round < 300; round++) {
    keepInside();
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
  keepInside();
  return moved;
}
