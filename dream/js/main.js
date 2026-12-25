/*
  MAIN: what happens when you tap something, and how Dream starts.
  This file loads last, because it uses functions from all the other files.
*/

// Always homes. Why: helpers.js starts with the section last used in the current app,
// which can be Companies, and this version has no companies.
mode = "home";

// Tap on a tab: To review, Shortlist, Passed or Gone
$("tabs").onclick = (e) => {
  const b = e.target.closest("[data-t]");
  if (!b) return;
  tab = b.dataset.t;
  render();
  scrollTo({ top: 0 });
};

// Tap on "My search"
$("needsButton").onclick = openMySearch;

// Tap on "Photos", "Listings" or "Map"
$("view").onclick = (e) => {
  const b = e.target.closest("[data-v]");
  if (!b) return;
  findView = b.dataset.v;
  render();
};

// Tap on "Best score" or "Newest"
$("sort").onclick = (e) => {
  const b = e.target.closest("[data-s]");
  if (!b) return;
  sort = b.dataset.s;
  render();
};

// Tap on "Compare" in Find: the homes of the open tab
$("compareButton").onclick = () => startCompare(tab);

// Tap on "Sold report PDF"
$("goneReport").onclick = () => gonePDF(openPdfTab());

// Tap on "Open PDF" at the top of Finance
$("openPdf").onclick = () => openFinancePdf();

// Tap on the cross of the map of one home
$("homeMapClose").onclick = closeHomeMap;

// Typing in the search field
$("search").oninput = (e) => {
  searchText = e.target.value;
  render();
};

// Tap on a home, on any page: remember it was seen (the New label goes away), then open it
document.querySelector("main").onclick = (e) => {
  // The score is on the card: check it first, otherwise the home would open too
  const badge = e.target.closest("[data-score]");
  if (badge) return openScore(badge.dataset.score);
  const card = e.target.closest("[data-id]");
  if (!card) return;
  const id = card.dataset.id;
  if (!rv(id).seen) setReview(id, { seen: true }, true);
  openHome(id);
};

// Tap on "Compare" on the Home tab, or on "See all in Properties": open Find on To review
$("overview").onclick = (e) => {
  if (tapAgenda(e)) return;
  if (e.target.closest("[data-compare]")) return startCompare("short");
  if (!e.target.closest("[data-all]")) return;
  tab = "todo";
  openPage("find");
};

// Swipe a line of "To do" to see Update and Delete (swipe.js)
connectSwipe($("overview"));

// Tap on the bar at the bottom
$("bar").onclick = (e) => {
  const b = e.target.closest("[data-page]");
  if (b) openTab(b.dataset.page);
};

// Tap on the line with the cross, at the top of a page opened from another one
$("visitClose").onclick = goBack;

// Tap on the dark area behind the panel: close it. Tap on your picture: open your profile.
// Tap on the bell: open the notifications.
$("veil").onclick = closeSheet;
$("profileButton").onclick = openProfile;
$("bellButton").onclick = openBell;

// Tap on the reset or the save icon, on Finance and Works
$("resetSim").onclick = () => tapReset(page);
$("saveSim").onclick = () => tapSave(page);

// When you come back to the app: load the latest data
document.addEventListener("visibilitychange", () => {
  if (document.hidden || !token) return;
  loadData();
  loadRate();
});

// Start: draw the empty page, then ask for the PIN, or show the setup if there is no token
render();
loadRate();
vault ? showLock() : showSetup();
