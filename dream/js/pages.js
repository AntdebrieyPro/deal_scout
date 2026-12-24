/*
  PAGES: the bar at the bottom, and which page is open.

  render() has the same name as the one in js/core/listings.js. This file loads later, so this
  one is used. Why the same name: storage, panel and PIN call render() after every change.

  To add a page: add a line to PAGES here, and an empty box with the same id in index.html.
*/

// The pages, in the order of the bar: [id, name on screen, drawing of the icon, how to draw it]
const PAGES = [
  ["overview", "Home", "M3 11l9-7 9 7v9h-6v-6H9v6H3z", () => drawOverview()],
  [
    "find",
    "Find",
    "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21",
    () => drawFind(),
  ],
];

// The open page. The app always starts on Home.
let page = "overview";

// Open a page, and start at its top
function openPage(id) {
  page = id;
  render();
  scrollTo({ top: 0 });
}

// Redraw the bar and the open page, from the app's memory
function render() {
  $("sub").textContent = propsUpdated ? "Updated " + fmtDate(propsUpdated) : "";
  $("pageTitle").textContent = PAGES.find(([id]) => id === page)[1];

  // Show only the open page. Before the PIN, no page at all, so no home can be seen.
  for (const [id, , , draw] of PAGES) {
    const open = id === page && Boolean(token);
    $(id).hidden = !open;
    if (open) draw();
  }

  // The bar. aria-current tells a screen reader which page is open.
  $("bar").innerHTML = PAGES.map(
    ([id, name, icon]) => `<button data-page="${id}" ${id === page ? 'aria-current="page"' : ""}>
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}" /></svg>
      ${name}</button>`,
  ).join("");
}
