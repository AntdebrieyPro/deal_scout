/*
  CORNERS: the round top corners of the white panel. They become straight, little by little,
  when the panel gets close to the top of the screen.
  js/main.js calls updateCorners() each time the page scrolls.
*/

// Roundness of the corners when the panel is far from the top, in pixels.
// Same value as --page-r in style.css.
const FULL_RADIUS = 26;

// The corners start to flatten this many pixels before the top
const FLATTEN_FROM = 104;

// How round the corners must be.
// In: pixels left between the panel and the top. Out: roundness in pixels, from 26 to 0.
// Example: 52 px left is half of 104, so the corners are half as round: 13 px
function cornerRadius(distance) {
  const part = Math.min(1, Math.max(0, distance / FLATTEN_FROM));
  return FULL_RADIUS * part;
}

// Measure where the white panel is, and give its corners the right roundness
function updateCorners() {
  const panel = document.querySelector(".page");

  // The blue strip behind the iPhone's clock (body::before in style.css): the panel stops under it
  const strip = parseFloat(getComputedStyle(document.body, "::before").height) || 0;
  const distance = panel.getBoundingClientRect().top - strip;
  panel.style.setProperty("--page-r", cornerRadius(distance) + "px");
}
