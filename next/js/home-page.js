/*
  HOME PAGE: everything about one home, in the panel that slides up.
  It opens when you tap a card in Find. For now: photo, figures, status and the listing.
  Uses openSheet from js/core/panel.js and chooseStatus from js/core/listings.js.
*/

// The figures of a home: [title, value]. A missing value is shown as a dash, never guessed.
const homeFigures = (o) => [
  ["Price", o.price_label || eur(o.price)],
  ["Living area", o.living_m2 ? o.living_m2 + " m²" : null],
  ["Price per m²", ppm(o)],
  ["Bedrooms", o.bedrooms],
  ["Units", o.units],
  ["Energy (PEB)", o.peb],
];

// Show which status is chosen, without redrawing the panel. Why: it would jump to the top.
function markStatus(id) {
  const chosen = rv(id).status || "New";
  $("sheet")
    .querySelectorAll("[data-st]")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.st === chosen));
}

// Open the panel of the home with this id
function openHome(id) {
  const o = props.find((x) => x.id === id);
  if (!o) return;
  const figures = homeFigures(o)
    .map(([name, value]) => `<div><dt>${name}</dt><dd>${esc(value ?? "–")}</dd></div>`)
    .join("");
  const statuses = MODES.home.statuses
    .map(([name]) => `<button data-st="${esc(name)}">${esc(name)}</button>`)
    .join("");

  openSheet(`${photoOrTile(o, 260)}
    <h2>${esc(o.title)}</h2>
    <p class="muted">${esc(o.address || "Address on request")} · ${esc(o.area || o.commune)}</p>
    ${sale(o) ? `<p class="muted">${esc(sale(o))}</p>` : ""}
    <dl class="figures">${figures}</dl>
    <h3>Status</h3>
    <div class="statuses">${statuses}</div>
    ${o.why ? `<h3>Why it fits</h3><p>${esc(o.why)}</p>` : ""}
    ${o.watch_out ? `<h3>Watch out</h3><p>${esc(o.watch_out)}</p>` : ""}
    <a class="btn" href="${esc(o.link)}" target="_blank" rel="noopener">Open on ${esc(site(o))}</a>`);

  // Tap on a status: save it, then show it as chosen
  $("sheet").querySelector(".statuses").onclick = (e) => {
    const b = e.target.closest("[data-st]");
    if (!b) return;
    chooseStatus(id, b.dataset.st);
    markStatus(id);
  };
  markStatus(id);
}
