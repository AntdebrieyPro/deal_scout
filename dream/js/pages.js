/*
  PAGES: the bar at the bottom, and which page is open.

  render() has the same name as the one in js/core/listings.js. This file loads later, so this
  one is used. Why the same name: storage, panel and PIN call render() after every change.

  To add a page: add a line to PAGES here, and an empty box with the same id in index.html.
*/

// Properties was called Find before: its id and its file (find.js) still are.
// The pages, in the order of the bar: [id, name on screen, drawing of the icon, how to draw it]
const PAGES = [
  ["overview", "Home", "M3 11l9-7 9 7v9h-6v-6H9v6H3z", () => drawOverview()],
  [
    "find",
    "Properties",
    "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21",
    () => drawFind(),
  ],
  [
    "finance",
    "Finance",
    "M6 3h12v18H6zM9.5 7h5M9.5 12h.01M14.5 12h.01M9.5 16.5h.01M14.5 16.5h.01",
    () => drawFinance(),
  ],
  [
    "works",
    "Works",
    "M13 7l4 4M4 20l9.5-9.5M10 4.5c3-1.5 6-.5 8 1.5l2.5 2.5-3.5 3.5L14.5 9.5",
    () => drawWorks(),
  ],
];

// The open page. The app always starts on Home.
let page = "overview";

// Is your data loaded? After the PIN, this takes a moment.
// Why it matters: until then everything looks empty. A change saved at that moment would be the
// newest one, and would erase your real figures.
const isLoaded = () => props.length > 0 || Object.keys(reviews).length > 0;

// Open a page, and start at its top
function openPage(id) {
  page = id;
  render();
  scrollTo({ top: 0 });
}

// A tap on the bar at the bottom. Finance and Works always start blank: the simulations
// you made, also the ones without a name yet, are in the list at the top of their page.
// Why not in openPage: it is also used inside these pages, which must keep what you see.
function openTab(id) {
  if (id in openSims) startNew(id); // only Finance and Works have simulations
  openPage(id);
}

// The top of the page: its title, the date of the listings, and the button that belongs to the page.
// Finance and Works show the name of the simulation under the title instead of the date.
// Their buttons wait until your data is loaded, because they need it.
function drawHeader() {
  const hasSim = page === "finance" || page === "works";
  $("pageTitle").textContent = PAGES.find(([id]) => id === page)[1];
  $("sub").textContent = propsUpdated ? "Updated " + fmtDate(propsUpdated) : "";
  $("sub").hidden = hasSim;

  // Opened from another page: a line with a cross at the top, and no bar at the bottom (visits.js)
  const from = visitedFrom();
  $("visitClose").hidden = from === null;
  $("visitFrom").textContent = "Back to " + from;
  $("bar").hidden = from !== null;
  document.body.classList.toggle("visiting", from !== null);
  $("openPdf").hidden = page !== "finance" || !isLoaded() || !isPdfReady();
  $("addWork").hidden = page !== "works" || !isLoaded();

  // The bell and your picture only on Home. Finance and Works have reset and save in its place, pale while the
  // page is empty.
  $("profileButton").hidden = page !== "overview"; // the id of Home
  $("bellButton").hidden = $("profileButton").hidden;
  drawProfileButton();
  drawBell();
  $("saveSim").hidden = !hasSim || !isLoaded();
  $("resetSim").hidden = $("saveSim").hidden;
  if (!$("saveSim").hidden) {
    const one = currentSim(page);
    $("saveSim").classList.toggle("pale", !isSimOpen(one));
    $("resetSim").classList.toggle("pale", !one.id);
  }
}

// Slide the highlight of the bar to the open page. The style reads these two numbers.
// Why not a mark in the buttons: they are made again at each change, so nothing could slide.
function moveHighlight(bar) {
  bar.style.setProperty(
    "--open",
    PAGES.findIndex(([id]) => id === page),
  );
  bar.style.setProperty("--pages", PAGES.length);
}

// Redraw the bar and the open page, from the app's memory
function render() {
  closeScore(); // the bubble belongs to what was on the screen before
  drawHeader();

  // The bar. aria-current tells a screen reader which page is open.
  // It is drawn before the page: if the page fails, you can still go to another one.
  const buttons = PAGES.map(
    ([id, name, icon]) => `<button data-page="${id}" ${id === page ? 'aria-current="page"' : ""}>
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}" /></svg>
      ${name}</button>`,
  );
  setHtml("bar", buttons.join(""));
  moveHighlight($("bar"));

  // Show only the open page. Before the PIN, no page at all, so no home can be seen.
  for (const [id, , , draw] of PAGES) {
    const open = id === page && Boolean(token);
    $(id).hidden = !open;
    if (open) draw();
  }
}
