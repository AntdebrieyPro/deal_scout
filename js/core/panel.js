/*
  PANEL: the panel that slides up from the bottom of the screen.
  Used for the details of a home, the details of a company, and the Settings.
*/

// Open the panel that slides up from the bottom, with this HTML inside
function openSheet(html) {
  $("sheet").innerHTML =
    '<div class="sheettop" id="stop"><div class="grab"></div><button class="x" id="sx" aria-label="Close"><svg width="14" height="14" viewBox="0 0 14 14" stroke="#14202e" stroke-width="2.2" stroke-linecap="round"><path d="M2 2l10 10M12 2L2 12"/></svg></button></div>' +
    html;
  $("sx").onclick = closeSheet;
  swipeToClose();
  $("sheet").scrollTop = 0;
  $("sheet").classList.add("on");
  $("veil").classList.add("on");
}

// Close the panel when you drag its top down by more than 90 pixels
function swipeToClose() {
  const sh = $("sheet");
  const top = $("stop");
  let y0 = null; // where the finger started
  let dy = 0; // how far it moved down
  top.addEventListener(
    "touchstart",
    (e) => {
      y0 = e.touches[0].clientY;
      dy = 0;
      sh.style.transition = "none";
    },
    { passive: true },
  );
  top.addEventListener(
    "touchmove",
    (e) => {
      if (y0 == null) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      sh.style.transform = `translateY(${dy}px)`;
    },
    { passive: true },
  );
  top.addEventListener("touchend", () => {
    sh.style.transition = "";
    sh.style.transform = "";
    if (dy > 90) closeSheet();
    y0 = null;
  });
}

// What else to do once the panel is closed. Nothing here; an app can replace it.
let onSheetClosed = () => {};

// Close the panel and redraw the list
function closeSheet() {
  $("sheet").classList.remove("on");
  $("veil").classList.remove("on");
  render();
  onSheetClosed();
}
