/*
  MAP: the map in Find, with one pin per home. It shows the same homes as the photos.

  The streets come from OpenStreetMap, and Leaflet (a free map tool) lets you move and zoom.
  Leaflet is loaded from the internet the first time you open the map, not when the app starts.
  Privacy: the map service sees which part of Brussels you look at. It never receives the homes,
  the prices or your notes: the pins are drawn on the phone.

  Uses placeOf and spreadDots of js/homes/places.js, and COMMUNE_BORDERS of js/homes/brussels-map.js.
  Short names: o = one home, L = Leaflet, lat and lng = latitude and longitude.
*/

// ---------- Which homes, and where ----------
//
// How far apart pins at the same place are, in pixels. A pin is twice as wide as it is high, so
// the distance is doubled from left to right.
const PIN_DISTANCE = 34;
const PIN_STRETCH = 2;

// Turn a list of homes into pins.
// Out: pins = [{ home, lat, lng, approximate, x, y }], and missing = the number of homes without
// a place. x and y = how many pixels the pin moves aside, 0 for a home alone at its place.
function pinsOf(list) {
  const all = list.map((home) => ({ home, ...placeOf(home), x: 0, y: 0 }));
  const pins = all.filter((pin) => pin.lat != null && pin.lng != null);

  // Put together the pins that have exactly the same place, then move them apart.
  // Why: zooming in never separates them, so without this only the top one could be tapped.
  const groups = {};
  for (const pin of pins) (groups[pin.lat + "," + pin.lng] ??= []).push(pin);
  for (const group of Object.values(groups)) {
    const moved = spreadDots(group, [], PIN_DISTANCE);
    group.forEach((pin, i) => {
      pin.x = Math.round(moved[i].x * PIN_STRETCH);
      pin.y = Math.round(moved[i].y);
    });
  }
  return { pins, missing: all.length - pins.length };
}

// The pin on the map: the price, in the colour of its tab, with a dashed border if approximate
function pinHtml(pin) {
  const { home, approximate, x, y } = pin;
  const look = ["pin", tabOf(home)];
  if (approximate) look.push("approximate");
  if (home.id === selectedId) look.push("selected");
  return `<span class="${look.join(" ")}" style="left:${x}px;top:${y}px">${esc(eur(home.price) ?? "–")}</span>`;
}

// The gray text on the card of a pin
function pinFacts({ home, approximate }) {
  const parts = [cardFacts(home), approximate ? "Approximate place" : "", fitText(home)];
  return parts.filter(Boolean).join(" · ");
}

// ---------- Loading Leaflet ----------
//
// The version is fixed. "integrity" is the fingerprint of the file: if one letter of it changes
// on the internet, the phone refuses to run it.
const LEAFLET = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/";
const LEAFLET_STYLE_PRINT =
  "sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H";
const LEAFLET_CODE_PRINT =
  "sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH";

// Add a file from the internet to the page. Out: a promise, kept when the file is loaded.
function addFile(tag, settings) {
  return new Promise((done, failed) => {
    const element = document.createElement(tag);
    Object.assign(element, settings, { crossOrigin: "anonymous", onload: done, onerror: failed });
    document.head.append(element);
  });
}

// Load Leaflet once. After a failure, the next call tries again.
let leafletLoading = null;
function loadLeaflet() {
  leafletLoading ??= Promise.all([
    addFile("link", {
      rel: "stylesheet",
      href: LEAFLET + "leaflet.css",
      integrity: LEAFLET_STYLE_PRINT,
    }),
    addFile("script", { src: LEAFLET + "leaflet.js", integrity: LEAFLET_CODE_PRINT }),
  ]).catch((error) => {
    leafletLoading = null;
    throw error;
  });
  return leafletLoading;
}

// ---------- The street map ----------
//
let streetMap = null; // the Leaflet map, made once and then kept
let pinLayer = null; // the pins, replaced each time the page is drawn
let borderLayer = null; // the commune borders, shown when the streets do not load
let needsLayer = null; // your communes and neighbourhoods from My search
let selectedId = null; // the home whose card is open
let moveTo = null; // the home to bring to the middle, after "See on the map"
let shownFor = null; // the tab and search the map was last fitted to

const STREETS = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const CREDIT =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

// The middle of the search area, used when there is no pin
const BRUSSELS = [50.833, 4.373];

// The message on the map. Empty = no message.
const mapNote = (text) => ($("mapNote").textContent = text);

// Turn outlines around for Leaflet: it wants latitude first, our borders have longitude first
const turned = (outlines) => outlines.map((outline) => outline.map(([lng, lat]) => [lat, lng]));

// Write a name on the map, for example of a commune. look = its class in style.css.
// zIndexOffset: a name goes under the pins, so it never covers a price.
function writeName(layer, look, name, lat, lng) {
  const icon = L.divIcon({ className: look, html: `<span>${esc(name)}</span>`, iconSize: [0, 0] });
  const settings = { icon, interactive: false, keyboard: false, zIndexOffset: -10000 };
  L.marker([lat, lng], settings).addTo(layer);
}

// Show the places of My search: a light outline around your communes, and the names of your
// neighbourhoods, because the app knows their centre but not their borders
function drawNeeds() {
  const { communes, areas } = myNeeds();
  needsLayer.clearLayers();
  for (const name of communes)
    L.polygon(turned(COMMUNE_BORDERS[name] || []), {
      color: "#111111",
      weight: 2,
      opacity: 0.55,
      fillOpacity: 0.04,
      interactive: false,
    }).addTo(needsLayer);
  for (const [name, lat, lng] of NEIGHBOURHOODS)
    if (areas.includes(name)) writeName(needsLayer, "chosenArea", name, lat, lng);
}

// The commune borders and names
function makeBorders() {
  const lines = turned(Object.values(COMMUNE_BORDERS).flat());
  const layer = L.layerGroup([
    L.polygon(lines, { color: "#9a9a97", weight: 1.5, fill: false, interactive: false }),
  ]);
  for (const [name, lat, lng] of COMMUNE_LABELS) writeName(layer, "commune", name, lat, lng);
  return layer;
}

// Make the street map in its box
function makeMap() {
  // zoomSnap 0.5 allows half zoom levels: the first view is closer, and the prices overlap less
  streetMap = L.map("map", { zoomControl: false, zoomSnap: 0.5 });
  streetMap.attributionControl.setPrefix(false);
  L.control.zoom({ position: "topright" }).addTo(streetMap);
  needsLayer = L.layerGroup().addTo(streetMap);
  pinLayer = L.layerGroup().addTo(streetMap);
  borderLayer = makeBorders();

  // The streets are square images. If none of them arrives, show the borders instead.
  let arrived = 0;
  L.tileLayer(STREETS, { maxZoom: 19, attribution: CREDIT })
    .on("loading", () => (arrived = 0))
    .on("tileload", () => arrived++)
    .on("load", () => {
      if (arrived) borderLayer.remove();
      else borderLayer.addTo(streetMap);
    })
    .addTo(streetMap);

  // Tap next to the pins: close the card
  streetMap.on("click", () => {
    selectedId = null;
    render();
  });
}

// Choose the part of Brussels to show. Only when the tab or the search changes.
// Why not each time: the map would jump back while you look at a street.
function fitMap(pins) {
  const wanted = pins.find((pin) => pin.home.id === moveTo);
  const now = tab + "|" + searchText;
  if (wanted) streetMap.setView([wanted.lat, wanted.lng], 15);
  else if (shownFor !== now && pins.length)
    streetMap.fitBounds(
      pins.map((pin) => [pin.lat, pin.lng]),
      // Free space around the pins, in pixels. More at the right, for the zoom buttons.
      { paddingTopLeft: [45, 35], paddingBottomRight: [95, 35], maxZoom: 15 },
    );
  else if (!shownFor) return streetMap.setView(BRUSSELS, 12);
  moveTo = null;
  if (pins.length) shownFor = now;
}

// Draw one pin. The icon has no size of its own: pinHtml puts the price around the exact point.
function drawPin(pin) {
  const isSelected = pin.home.id === selectedId;
  const icon = L.divIcon({ className: "", html: pinHtml(pin), iconSize: [0, 0] });
  const marker = L.marker([pin.lat, pin.lng], {
    icon,
    title: pin.home.title,
    zIndexOffset: isSelected ? 10000 : 0,
  });

  // keypress = the Enter key, for someone who uses a keyboard
  marker.on("click keypress", () => {
    selectedId = pin.home.id;
    render();

    // The card covers the bottom of the map: move the map if the pin is behind it
    streetMap.panInside([pin.lat, pin.lng], {
      paddingTopLeft: [50, 40],
      paddingBottomRight: [60, 150],
    });
  });
  marker.addTo(pinLayer);
}

// Draw the map with these pins. Called each time the Find page is drawn on Map.
function drawMap(pins) {
  // The first time: load Leaflet, then draw the page again
  if (!window.L) {
    mapNote("Loading the map…");
    loadLeaflet().then(render, () =>
      mapNote("The map could not load. Check your connection, then tap Map again."),
    );
    return;
  }
  if (!streetMap) makeMap();

  // The box may have changed size since the last time, for example if the phone was turned
  streetMap.invalidateSize({ animate: false });
  fitMap(pins);
  drawNeeds();
  pinLayer.clearLayers();
  pins.forEach(drawPin);
  mapNote(pins.length ? "" : emptyText());

  // The card of the chosen home. Tapping it opens the home (see main.js).
  const selected = pins.find((pin) => pin.home.id === selectedId);
  $("mapCard").innerHTML = selected
    ? homeLine(selected.home, pinFacts(selected), score(selected.home) ?? "–")
    : "";
}

// "See on the map" on the page of a home: open its tab in Find, on Map, with the home in the middle.
// The search is emptied, because it could hide the home.
function showOnMap(o) {
  tab = tabOf(o);
  searchText = "";
  $("search").value = "";
  findView = "map";
  selectedId = o.id;
  moveTo = o.id;
  page = "find";
  closeSheet();
  scrollTo({ top: 0 });
}
