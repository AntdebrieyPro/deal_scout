$("tabs").onclick = (e) => {
  const b = e.target.closest("[data-t]");
  if (b) {
    if (b.dataset.t !== tab) stFilter = null;
    tab = b.dataset.t;
    render();
    scrollTo({ top: 0, behavior: "smooth" });
  }
};
$("stf").onclick = (e) => {
  const b = e.target.closest("[data-st]");
  if (b) {
    stFilter = stFilter === b.dataset.st ? null : b.dataset.st;
    render();
  }
};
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
$("list").onclick = (e) => {
  const c = e.target.closest(".card");
  if (!c) return;
  const id = c.dataset.id;
  if (!rv(id).seen) setReview(id, { seen: true }, true);
  detail(id);
};
$("veil").onclick = closeSheet;
$("gear").onclick = settings;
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
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && token) loadData();
});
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
document.addEventListener("gesturestart", (e) => e.preventDefault());
render();
vault ? showLock() : showSetup();
