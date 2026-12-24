/*
  HOME PAGE: everything about one home, in the panel that slides up.
  It opens when you tap a card in Find: photo, figures, next step, coup de coeur, your needs,
  why it fits, status, notes and the listing.

  Uses openSheet from js/core/panel.js, chooseStatus from js/core/listings.js and setReview
  from js/core/storage.js, which saves 1.2 seconds after the last change.

  Short names: o = one home, id = its id in the data.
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

// Who sells it, and since when the app knows it. Example: "Agence Exemple · added 5 Dec 2026"
function sourceText(o) {
  const added = o.added_on ? "added " + fmtDate(o.added_on) : "";
  return [o.agency || o.source, added].filter(Boolean).join(" · ");
}

// The address of the home on Google Maps, or an empty text if only the commune is known: the map
// would show the middle of the commune, as if the home were there. Only the address is sent.
function googleMapsLink(o) {
  if (!o.address) return "";
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(shareAddress(o));
}

// ---------- Status ----------
//
// The statuses you can choose. Not "New": it is what a home is before you decide, not a decision.
const STATUS_CHOICES = MODES.home.statuses.map(([name]) => name).filter((name) => name !== "New");

// Can home o go back to To review? Only from the Passed tab, when you change your mind.
const canReviewAgain = (o) => tabOf(o) === "closed";

// Put a passed home back in To review. Your notes and hearts stay.
// Why also "reviewed": a home without a decision but marked as reviewed stays in Passed (see tabOf).
function reviewAgain(id) {
  setReview(id, { status: "New", reviewed: false }, true);
}

// ---------- Next step ----------
//
// What to do next, for each status of a shortlisted home
const NEXT_STEPS = {
  Shortlisted: "Plan a visit",
  "Visit planned": "Visit, then give your coup de coeur",
  "Offer made": "Wait for the seller's answer",
};

// The next step for home o, or null if there is nothing to do (passed, gone, not decided yet)
const nextStep = (o) => (isGone(o) ? null : NEXT_STEPS[statusOf(o)] || null);

// ---------- Coup de coeur ----------
//
// The hearts are saved in their own record: "dream:" + the id of the home.
// Why: the current app saves the whole record of a home at once. An old open screen could
// then erase the hearts. It never touches a record that starts with "dream:".
const heartsKey = (id) => "dream:" + id;

// Your coup de coeur for a home, from 1 to 5. 0 = not given yet.
// The second place is where they were saved before the app was called Dream.
const heartsOf = (id) => rv(heartsKey(id)).hearts ?? rv("next:" + id).hearts ?? 0;

// Save the heart you tapped. A second tap on the same heart removes the coup de coeur.
// Example: 4 hearts, then a tap on the fourth heart -> 0
function chooseHearts(id, count) {
  const hearts = heartsOf(id) === count ? 0 : count;
  setReview(heartsKey(id), { hearts }, true);
}

// The five hearts, as buttons
const HEART = `<svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z" /></svg>`;
const heartButtons = () =>
  [1, 2, 3, 4, 5]
    .map((n) => `<button data-heart="${n}" aria-label="${n} of 5 hearts">${HEART}</button>`)
    .join("");

// ---------- Notes ----------
//
// The field with your notes. They are the same notes as in the current app.
const notesField = (id) =>
  `<textarea id="notes" aria-labelledby="notesTitle"
    placeholder="Visit impressions, questions for the agent, works to plan…">${esc(rv(id).notes || "")}</textarea>`;

// ---------- The panel ----------
//
// Show what is chosen: the status, the hearts and the next step.
// Why not redraw the whole panel: it would jump to the top, and the keyboard would close.
function refreshHome(o) {
  const sheet = $("sheet");
  const status = rv(o.id).status || "New";
  const hearts = heartsOf(o.id);
  const step = nextStep(o);
  sheet
    .querySelectorAll("[data-st]")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.st === status));
  sheet.querySelectorAll("[data-heart]").forEach((b) => {
    const n = Number(b.dataset.heart);
    b.classList.toggle("full", n <= hearts);
    b.setAttribute("aria-pressed", n === hearts);
  });
  $("nextStep").hidden = !step;
  $("nextStepText").textContent = step || "";

  // Only for a passed home, so it goes away once the home is back in To review
  $("toReview").hidden = !canReviewAgain(o);

  // Compare appears as soon as you shortlist the home, if there is another one
  $("toCompare").hidden = !canCompare(o);
}

// Open the panel of the home with this id
function openHome(id) {
  const o = props.find((x) => x.id === id);
  if (!o) return;
  const figures = homeFigures(o)
    .map(([name, value]) => `<div><dt>${name}</dt><dd>${esc(value ?? "–")}</dd></div>`)
    .join("");
  const statuses = STATUS_CHOICES.map(
    (name) => `<button data-st="${esc(name)}">${esc(name)}</button>`,
  ).join("");

  const mapsLink = googleMapsLink(o);
  openSheet(`<div class="frame">${photoOrTile(o, 260)}${scoreBadge(o, "Score ")}</div>
    <h2>${esc(o.title)}</h2>
    <p class="muted">${esc(o.address || "Address on request")} · ${esc(o.area || o.commune)}</p>
    ${sale(o) ? `<p class="muted">${esc(sale(o))}</p>` : ""}
    <p class="muted">${esc(sourceText(o))}</p>
    <div class="step" id="nextStep"><span>Next step</span><b id="nextStepText"></b></div>
    <dl class="figures">${figures}</dl>
    <h3>Coup de coeur</h3>
    <div class="hearts">${heartButtons()}</div>
    ${needsHtml(o)}
    ${o.why ? `<h3>Why it fits</h3><p>${esc(o.why)}</p>` : ""}
    ${o.watch_out ? `<h3>Watch out</h3><p>${esc(o.watch_out)}</p>` : ""}
    <h3>Status</h3>
    <div class="statuses"><button id="toReview">To review</button>${statuses}</div>
    <h3 id="notesTitle">My notes</h3>
    ${notesField(id)}
    <div class="pair"><button class="btn ghost" id="toFinance">Finance</button>
      <button class="btn ghost" id="toWorks">Works</button></div>
    <div class="pair">${placeOf(o).lat != null ? `<button class="btn ghost" id="seeMap">See on the map</button>` : ""}
      ${mapsLink ? `<a class="btn ghost" id="googleMaps" href="${esc(mapsLink)}" target="_blank" rel="noopener">Google Maps</a>` : ""}</div>
    <div class="pair"><button class="btn ghost" id="toCompare">Compare</button>
      <button class="btn ghost" id="toShare">Share</button></div>
    <a class="btn" href="${esc(o.link)}" target="_blank" rel="noopener">Open on ${esc(site(o))}</a>`);

  // Tap on a status or a heart: save it, then show it as chosen
  $("sheet").querySelector(".statuses").onclick = (e) => {
    const b = e.target.closest("[data-st]");
    if (!b) return;
    chooseStatus(id, b.dataset.st);
    refreshHome(o);
  };
  $("toReview").onclick = () => {
    reviewAgain(id);
    refreshHome(o);
    toast("Back in To review");
  };
  $("sheet").querySelector(".hearts").onclick = (e) => {
    const b = e.target.closest("[data-heart]");
    if (!b) return;
    chooseHearts(id, Number(b.dataset.heart));
    refreshHome(o);
  };

  // Tap on the score: open its bubble
  const badge = $("sheet").querySelector("[data-score]");
  if (badge) badge.onclick = () => openScore(id);

  $("toFinance").onclick = () => openPageFor(id, "finance");
  $("toWorks").onclick = () => openPageFor(id, "works");

  // A home without any known place has no map button
  if ($("seeMap")) $("seeMap").onclick = () => openHomeMap(o);

  $("toCompare").onclick = () => {
    addToCompare(id);
    openCompare();
  };

  $("toShare").onclick = () => openShare(o);

  // Typing a note: save it without the "Saved" message, which would show at every pause
  $("notes").oninput = (e) => setReview(id, { notes: e.target.value }, true);
  refreshHome(o);
}
