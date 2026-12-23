/*
  MAIN: what happens when you tap something on the main screen, and how the app starts.
  This file loads last, because it uses functions from all the other files.

  Taps are handled for a whole area at once. For example, the list waits for a tap, then
  e.target.closest(".card") finds which card was tapped.
  Buttons carry a hidden note: data-t="short" in the HTML is read here as b.dataset.t.
*/

// Tap on a tab: To review, Shortlist, Passed or Gone
$("tabs").onclick = (e) => {
  const b = e.target.closest("[data-t]");
  if (b) {
    if (b.dataset.t !== tab) stFilter = null;
    tab = b.dataset.t;
    render();
    scrollTo({ top: 0, behavior: "smooth" });
  }
};

// Tap on a status filter. A second tap on the same one removes it.
$("stf").onclick = (e) => {
  const b = e.target.closest("[data-st]");
  if (b) {
    stFilter = stFilter === b.dataset.st ? null : b.dataset.st;
    render();
  }
};

// Tap on "Open PDF" in the Gone tab.
// Open the empty tab right at the tap: the browser would block it if we waited for the PDF.
$("gonePdf").onclick = () => {
  const win = isStandalone() ? null : window.open("", "_blank");
  gonePDF(win);
};

// Tap on "Best score" or "Newest"
$("sort").onclick = (e) => {
  const b = e.target.closest("[data-s]");
  if (b) {
    sort = b.dataset.s;
    $("sort")
      .querySelectorAll("button")
      .forEach((x) => x.classList.toggle("on", x === b));
    render();
  }
};

// Tap on a card: remember it was seen (the NEW badge goes away), then open it
$("list").onclick = (e) => {
  const c = e.target.closest(".card");
  if (!c) return;
  const id = c.dataset.id;
  if (!rv(id).seen) setReview(id, { seen: true }, true);
  detail(id);
};

// Tap on the dark area behind the panel: close it. Tap on the gear: open Settings.
$("veil").onclick = closeSheet;
$("gear").onclick = settings;

// Tap on Homes, Simulator or Companies
$("mode").onclick = (e) => {
  const b = e.target.closest("[data-m]");
  if (!b || b.dataset.m === mode) return;
  mode = b.dataset.m;
  store.set("ds_mode", mode);
  tab = "todo";
  stFilter = null;
  simBuilt = null;
  render();
  scrollTo({ top: 0 });
};

// While the page scrolls: flatten the corners of the white panel near the top.
// "passive" tells the phone we never block the scroll, so it stays smooth.
document.addEventListener("scroll", updateCorners, { passive: true });

// When you come back to the app: load the latest data
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && token) loadData();
});

// On an iPhone, two quick taps zoom the page. Block the zoom, but still count the second tap.
// (350 = two taps within 0.35 seconds)
let lastTouch = 0;
document.addEventListener(
  "touchend",
  (e) => {
    const now = Date.now();
    if (now - lastTouch < 350 && !e.target.closest("input,textarea")) {
      e.preventDefault();
      const el = e.target.closest("button:not([data-k]),a,.card,.toggle");
      if (el) el.click();
    }
    lastTouch = now;
  },
  { passive: false },
);

// Block zooming with two fingers
document.addEventListener("gesturestart", (e) => e.preventDefault());

// ---------- START ----------
// Draw the empty screen, then ask for the PIN, or show the setup if there is no saved token
render();
vault ? showLock() : showSetup();
