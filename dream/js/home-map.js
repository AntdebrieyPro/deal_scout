/*
  HOME MAP: "See on the map" on the page of a home. The map of this one home fills the screen,
  above its page. The cross closes it, and you are back on the page where you were.

  The streets and the look of the pin are the same as in Find (map.js).
  Short name: o = one home.
*/

// The open map, or null. It is made again for each home, and removed when you close it.
let homeMap = null;

// The id of the home whose map you asked for, or null when it is closed
let homeMapId = null;

const homeMapNote = (text) => ($("homeMapNote").textContent = text);

// Open the map of home o
async function openHomeMap(o) {
  homeMapId = o.id;
  $("homeMapBox").hidden = false;
  homeMapNote("Loading the map…");
  try {
    await loadLeaflet();
  } catch {
    return homeMapNote("The map could not load. Check your connection, then try again.");
  }

  // While it was loading, you may have closed the map, or asked for the one of another home
  if (homeMapId !== o.id || homeMap) return;

  const pin = { ...placeOf(o), home: o, x: 0, y: 0 };
  homeMap = newStreetMap("homeMap", "bottomright");
  homeMap.setView([pin.lat, pin.lng], 16);
  const icon = L.divIcon({ className: "", html: pinHtml(pin), iconSize: [0, 0] });
  L.marker([pin.lat, pin.lng], { icon, interactive: false, keyboard: false }).addTo(homeMap);

  // Never let an approximate place look like the exact address
  homeMapNote(pin.approximate ? "Approximate place" : "");
}

// Close the map
function closeHomeMap() {
  homeMap?.remove();
  homeMap = null;
  homeMapId = null;
  $("homeMapBox").hidden = true;
}
