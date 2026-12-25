/*
  OVERVIEW: the Home tab. It answers: "where am I, and what should I do next?"
  From top to bottom: the auctions that end soon, what you have to do, your shortlist, the new homes to review.

  Uses the cards of find.js, nextStep of home-page.js, and inTab of js/core/listings.js.
  Why this file is not called home.js: "home" already means a house in the code.

  Short name: o = one home. Dates are texts such as "2026-03-05".
*/

// An auction is "ending soon" when it ends within this number of days
const SOON_DAYS = 7;

// How many new homes the page shows. The others are in Find.
const NEW_HOMES_SHOWN = 3;

// ---------- Your shortlist ----------
//
// How far you are with a home: a higher number is closer to buying, and comes first
const PROGRESS = { Shortlisted: 1, "Visit planned": 2, "Offer made": 3 };

// Your shortlisted homes: the most advanced first, then the best score
function shortlist() {
  const list = props.filter((o) => inTab(o, "short"));
  const progress = (o) => PROGRESS[statusOf(o)] || 0;
  return list.sort((a, b) => progress(b) - progress(a) || byBestScore(a, b));
}

// ---------- Auctions ending soon ----------
//
// Your shortlisted auctions that end from today up to SOON_DAYS days, the first to end on top.
// The last day itself still counts, because you can still bid.
function endingSoon(today = todayText()) {
  const isSoon = (o) => {
    if (o.sale_type !== "Online auction" || !o.auction_end) return false;
    const left = daysUntil(today, o.auction_end);
    return left >= 0 && left <= SOON_DAYS;
  };
  return shortlist()
    .filter(isSoon)
    .sort((a, b) => a.auction_end.localeCompare(b.auction_end));
}

// When an auction ends, in words. Example: "Ends in 3 days, 8 Mar"
function endsText(end, today = todayText()) {
  const left = daysUntil(today, end);
  if (left === 0) return "Ends today";
  if (left === 1) return "Ends tomorrow";
  return `Ends in ${left} days, ${dm(end)}`;
}

// ---------- New homes ----------
//
// The homes you have not decided on yet, best score first
const toReview = () => props.filter((o) => inTab(o, "todo")).sort(byBestScore);

// ---------- The page ----------
//
// One shortlisted home: photo, status, title and next step. height = of the photo, in pixels.
function stepCard(o, height) {
  return `<button class="home" data-id="${esc(o.id)}">
    <span class="frame">${photoOrTile(o, height)}
      <span class="label ${statusLook(statusOf(o))}">${esc(statusOf(o))}</span>
    </span>
    <span class="title">${esc(o.title)}</span>
    <span class="facts">${esc(nextStep(o) || cardFacts(o))}</span>
  </button>`;
}

// One line with a small photo. text = the gray line under the title, end = shown at the right.
// look = "soon" writes the text in orange.
function homeLine(o, text, end, look = "") {
  return `<button class="line" data-id="${esc(o.id)}">
    <span class="thumb">${photoOrTile({ ...o, commune: " " }, 56)}</span>
    <span class="lineText"><span class="title">${esc(o.title)}</span>
      <span class="facts ${look}">${esc(text)}</span></span>
    <b>${esc(end)}</b>
  </button>`;
}

// The shortlist: the first home large, the others in two columns. From two homes: Compare.
function shortlistHtml() {
  const list = shortlist();
  if (!list.length)
    return `<section><h2>My shortlist</h2>
      <p class="muted">Your shortlist is empty. Open a home you like and tap "Shortlisted".</p></section>`;
  const [first, ...others] = list;
  const cards = others.map((o) => stepCard(o, 150)).join("");
  const compare = cards ? `<button class="btn small" data-compare>Compare</button>` : "";
  return `<section><div class="titleRow"><h2>My shortlist</h2>${compare}</div>${stepCard(first, 240)}
    ${cards ? `<div class="gallery even">${cards}</div>` : ""}
</section>`;
}

// The auctions that end soon, or nothing if there are none
function endingSoonHtml() {
  const lines = endingSoon().map((o) => homeLine(o, endsText(o.auction_end), "", "soon"));
  return lines.length ? `<section><h2>Ending soon</h2>${lines.join("")}</section>` : "";
}

// The number of new homes, the best ones, and a button to see them all in Find
function newHomesHtml() {
  const list = toReview();
  if (!list.length)
    return `<section><h2>New to review</h2>
      <p class="muted">All caught up. New homes arrive every morning.</p></section>`;
  const best = list.slice(0, NEW_HOMES_SHOWN);
  const lines = best.map((o) => homeLine(o, cardFacts(o), score(o) ?? "–")).join("");
  const all = list.length === 1 ? "See it in Properties" : `See all ${list.length} in Properties`;
  return `<section><h2>New to review</h2>${lines}
    <button class="btn ghost" data-all>${all}</button></section>`;
}

// The whole Home tab. The auctions come first: below a long shortlist, you could miss one
// that ends today. Most days there are none, and the page starts with the agenda (agenda.js).
const overviewHtml = () => endingSoonHtml() + agendaHtml() + shortlistHtml() + newHomesHtml();

// Draw the Home tab
function drawOverview() {
  if (!setHtml("overview", overviewHtml())) retryPhotos($("overview"));
}
