/*
  SWIPE: slide a line sideways to see its buttons, like in a mailbox.
  It works in both directions: the buttons appear on the side that the line uncovers.

  The HTML it needs:
    <div class="swipeRow"> <div class="rowActions"> buttons </div> <div class="todo"> the line </div> </div>
  This file only moves the lines. What the buttons do is in agenda.js.

  Short names: dx, dy = how far the finger moved, to the right and down, in pixels.
  width = the width of the buttons together.
*/

// Below this number of pixels, the finger did not really move: it is a tap
const TAP_MOVE = 8;

// What the finger is doing. Up or down is scrolling the page: then the line must not move.
function swipeKind(dx, dy) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < TAP_MOVE) return "tap";
  return Math.abs(dx) > Math.abs(dy) ? "swipe" : "scroll";
}

// Where the line is while the finger moves: never further than its buttons
const swipePlace = (dx, width) => Math.max(-width, Math.min(width, dx));

// Where the line stops when the finger leaves: open from 40% of the buttons, otherwise closed.
// Example: buttons of 160, moved 90 to the left -> -160 (open)
function swipeEnd(place, width) {
  if (Math.abs(place) < width * 0.4) return 0;
  return place < 0 ? -width : width;
}

// Make the lines in this box slide. Called once: it also works for lines that are drawn later.
function connectSwipe(box) {
  let openRow = null; // the line whose buttons are visible
  let openAt = 0; // where that line is
  let move = null; // the movement going on: { row, x, y, from, width, kind, place }
  let isTapUsed = false; // this tap only closed a line, or ended a swipe

  // Put a line at its place. 0 = closed.
  function placeRow(row, place) {
    const actions = row.querySelector(".rowActions");
    row.querySelector(".todo").style.transform = place ? `translateX(${place}px)` : "";
    if (place) actions.classList.toggle("left", place > 0);
    // Hidden buttons do not react to a keyboard or a screen reader (see .rowActions in the style)
    actions.classList.toggle("on", place !== 0);
  }
  function closeRow() {
    if (openRow) placeRow(openRow, 0);
    openRow = null;
    openAt = 0;
  }

  box.addEventListener("pointerdown", (e) => {
    isTapUsed = false;
    move = null;
    if (openRow && !openRow.isConnected) openRow = null; // the page was drawn again since
    if (e.target.closest(".rowActions")) return; // a tap on Update or Delete
    const row = e.target.closest(".swipeRow");
    const from = row && row === openRow ? openAt : 0;

    // A touch anywhere else closes the open line, and does nothing more
    if (openRow) isTapUsed = true;
    if (openRow && row !== openRow) closeRow();
    if (!row?.querySelector(".rowActions")) return;
    const width = row.querySelector(".rowActions").offsetWidth;
    move = { row, x: e.clientX, y: e.clientY, from, width, kind: "tap", place: from };
  });

  box.addEventListener("pointermove", (e) => {
    if (!move) return;
    const dx = e.clientX - move.x;
    if (move.kind === "tap") move.kind = swipeKind(dx, e.clientY - move.y);
    if (move.kind === "scroll") move = null;
    if (move?.kind !== "swipe") return;
    move.place = swipePlace(move.from + dx, move.width);
    move.row.classList.add("moving"); // the line follows the finger, without delay
    placeRow(move.row, move.place);
  });

  // The finger leaves, or the phone takes over because the page scrolls (pointercancel)
  function endMove() {
    if (!move) return;
    const { row, kind, place, width } = move;
    move = null;
    row.classList.remove("moving");
    if (kind !== "swipe") return closeRow();
    isTapUsed = true;
    const end = swipeEnd(place, width);
    placeRow(row, end);
    openRow = end ? row : null;
    openAt = end;
  }
  // On the whole window: the finger can leave the line before it goes up
  addEventListener("pointerup", endMove);
  addEventListener("pointercancel", endMove);

  // "true" = before the buttons get the tap. Why: the end of a swipe must not open the line.
  box.addEventListener(
    "click",
    (e) => {
      if (isTapUsed) e.stopPropagation();
      else if (e.target.closest(".rowActions")) closeRow();
      isTapUsed = false;
    },
    true,
  );
}
