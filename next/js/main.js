/*
  MAIN: what happens when you tap something, and how the new version starts.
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

// Tap on "Best score" or "Newest"
$("sort").onclick = (e) => {
  const b = e.target.closest("[data-s]");
  if (!b) return;
  sort = b.dataset.s;
  render();
};

// Typing in the search field
$("search").oninput = (e) => {
  searchText = e.target.value;
  render();
};

// Tap on a home: remember it was seen (the New label goes away), then open it
$("list").onclick = (e) => {
  const card = e.target.closest(".home");
  if (!card) return;
  const id = card.dataset.id;
  if (!rv(id).seen) setReview(id, { seen: true }, true);
  openHome(id);
};

// Tap on the dark area behind the panel: close it. Tap on the gear: open Settings.
$("veil").onclick = closeSheet;
$("gear").onclick = settings;

// When you come back to the app: load the latest data
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && token) loadData();
});

// Start: draw the empty page, then ask for the PIN, or show the setup if there is no token
render();
vault ? showLock() : showSetup();
