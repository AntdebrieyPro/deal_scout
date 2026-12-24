/*
  VISITS: when a button sends you to another page or panel, the cross brings you back exactly
  where you were. Example: Find, a home, its button Finance, the cross: the same home is open
  again, scrolled to the same place.

  How: before leaving, the app writes down the place where you are. Closing takes the last place
  of the list. So several steps in a row work too: each cross goes back one step.
*/

// The places to go back to, the last one first to be used. Each one has:
//   closes    what brings you back: closing the "page" on top, or closing the "panel"
//   page, y   the open page, and how far it was scrolled
//   panel     the open panel, "compare" or "home:<id>", or null. panelY = how far it was scrolled
//   sim, home the simulation that was open on that page (only Finance and Works)
const places = [];

// The panel on the screen, if it is one to come back to. Forms and lists are not: they have no
// data-panel.
function panelOnScreen() {
  const sheet = $("sheet");
  if (!sheet.classList.contains("on")) return null;
  return sheet.querySelector("[data-panel]")?.dataset.panel || null;
}

// Write down where you are
function rememberPlace(closes) {
  places.push({
    closes,
    page,
    y: scrollY,
    panel: panelOnScreen(),
    panelY: $("sheet").scrollTop,
    sim: openSims[page],
    home: newHomes[page],
  });
}

// Open Finance or Works on top of where you are
function visitPage(kind) {
  rememberPlace("page");
  page = kind;
  closeSheet();
  scrollTo({ top: 0 });
}

// Open a panel in place of the one on the screen. Example: Share, from the panel of a home.
function openOver(show) {
  rememberPlace("panel");
  show();
}

// Go back to the last place
function goBack() {
  const place = places.pop();
  if (!place) return;
  page = place.page;

  // Finance and Works show again the simulation you were looking at
  if (page in openSims) {
    openSims[page] = place.sim;
    newHomes[page] = place.home;
  }
  render();
  scrollTo({ top: place.y });
  if (!place.panel) return;
  if (place.panel === "compare") openCompare();
  else openHome(place.panel.slice("home:".length));
  $("sheet").scrollTop = place.panelY;
}

// The panel is closed: was it opened from another panel? Then that one comes back.
onSheetClosed = () => {
  if (places.at(-1)?.closes === "panel") goBack();
};

// Where the cross of the visited page goes, in words. null = this page is not a visit.
function visitedFrom() {
  const place = places.filter((x) => x.closes === "page").at(-1);
  if (!place) return null;
  if (place.panel === "compare") return "Compare";
  const home = place.panel && props.find((o) => "home:" + o.id === place.panel);
  return home ? home.title : PAGES.find(([id]) => id === place.page)[1];
}
