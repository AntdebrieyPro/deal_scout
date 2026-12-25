/*
  FIND: the page with all your homes: search, tabs, sorting, and the homes as photos (two columns)
  or as listings (one line each). The third way to see them, on a map, is in map.js.

  Uses the shared files of the current app (folder js/ at the top of the project):
    core/helpers.js   the app's memory, scores, statuses and small tools
    core/listings.js  the rules that put each home in one tab (tabOf, inTab, wasShortlisted)
    homes/homes.js    how to write a price

  Short names: o = one home, r = your review of it, s = its score.
*/

// What is typed in the search field
let searchText = "";

// How the homes are shown: "photos", "listings" or "map"
let findView = "photos";

// Photo heights in pixels, used in turn. Why different: the page looks like a gallery, not a table.
const PHOTO_HEIGHTS = [210, 160, 160, 210];

// Make a text easy to compare: small letters, no accents.
// Example: "Châtelain" -> "chatelain". "NFD" splits â into a and ^, then the ^ is removed.
const simpleText = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// Does home o match the search? Every word must be found somewhere, in any order.
// Example: "ixelles exemple" finds "Rue Exemple 12, Ixelles 1050"
function matchesSearch(o, text) {
  const where = simpleText([o.title, o.address, o.area, o.commune].join(" "));
  const words = simpleText(text).split(/\s+/);
  return words.every((word) => where.includes(word));
}

// The homes to show: those of the open tab that match the search, in the chosen order.
// In: the search text. Out: a sorted list of homes.
function homesToShow(text) {
  const list = props.filter((o) => inTab(o) && matchesSearch(o, text));
  const byDate = (a, b) => (b.added_on || "").localeCompare(a.added_on || "");
  list.sort(sort === "score" ? byBestScore : byDate);

  // Gone tab: the homes you had shortlisted first. Inside each group, the order stays.
  if (tab === "gone") list.sort((a, b) => wasShortlisted(b) - wasShortlisted(a));
  return list;
}

// Deal the homes over two columns, like cards: left, right, left, right.
// Why: the best home is then top left, and the second best is next to it.
function intoColumns(list) {
  const left = list.filter((o, i) => i % 2 === 0);
  const right = list.filter((o, i) => i % 2 === 1);
  return [left, right];
}

// The text under the title. Example: "€485k · 165 m²". A missing figure is left out.
function cardFacts(o) {
  const price = o.price_label || eur(o.price);
  const area = o.living_m2 ? o.living_m2 + " m²" : null;
  return [price, area].filter(Boolean).join(" · ") || "No figures published";
}

// A plain tile with the commune, for a home without a photo
function photoTile(place, height) {
  return `<div class="photo tile" style="height:${height}px">${esc(place)}</div>`;
}

// The photo of a home, or the plain tile. height = in pixels.
// data-place keeps the commune, in case the photo does not load (see photoFailed).
function photoOrTile(o, height) {
  const place = o.commune || "No photo";
  if (!o.photo) return photoTile(place, height);
  return `<img class="photo" src="${esc(o.photo)}" alt="" loading="lazy" referrerpolicy="no-referrer"
    style="height:${height}px" data-place="${esc(place)}" onerror="photoFailed(this)" />`;
}

// A photo did not load: put the plain tile in its place, with the same height.
// The tile remembers the photo, to try it again later.
function photoFailed(img) {
  img.insertAdjacentHTML("afterend", photoTile(img.dataset.place, parseInt(img.style.height)));
  img.nextElementSibling.failedPhoto = img;
  img.remove();
}

// Try the photos of a box that failed once more. Setting src again asks for the photo again.
// Example: you opened the app in a tunnel, and the internet is back.
function retryPhotos(box) {
  for (const tile of box.querySelectorAll(".tile")) {
    const photo = tile.failedPhoto;
    if (!photo) continue; // a home without a photo
    tile.replaceWith(photo);
    photo.src = photo.src;
  }
}

// The small label on the photo: "Sold / gone", your status, "New", or nothing
function cardLabel(o) {
  const r = rv(o.id);
  if (isGone(o)) return "Sold / gone";
  if (statusOf(o) !== "New") return statusOf(o);
  return r.seen || r.reviewed ? "" : "New";
}

// The colour of a status, as a class of style.css. Only the steps towards buying have one: the
// others stay black. Example: "Visit planned" -> "visit"
const STATUS_LOOKS = {
  Shortlisted: "shortlisted",
  "Visit planned": "visit",
  "Offer made": "offer",
};
const statusLook = (status) => STATUS_LOOKS[status] || "";

// The score on the photo. A tap on it opens the bubble of score.js. Without a score: only a dash.
// text = what is written in front of it, for example "Score ".
function scoreBadge(o, text = "") {
  if (score(o) == null) return `<span class="score">–</span>`;
  return `<span class="score" data-score="${esc(o.id)}">${text}${score(o)}</span>`;
}

// The website a new home comes from, on its photo. Only in To review: there you decide whether to
// open the listing. Without a link, site() says "web", which tells nothing: no label then.
function sourceLabel(o) {
  if (tab !== "todo" || site(o) === "web") return "";
  return `<span class="source">${esc(site(o))}</span>`;
}

// One card. i = its position in the list, used to choose the height of the photo.
function homeCard(o, i) {
  const label = cardLabel(o);
  const fit = fitText(o);
  return `<button class="home" data-id="${esc(o.id)}">
    <span class="frame">${photoOrTile(o, PHOTO_HEIGHTS[i % PHOTO_HEIGHTS.length])}
      ${label ? `<span class="label ${statusLook(label)}">${esc(label)}</span>` : ""}
      ${scoreBadge(o)}
      ${sourceLabel(o)}
    </span>
    <span class="title">${esc(o.title)}</span>
    <span class="facts">${esc(cardFacts(o))}</span>
    ${fit ? `<span class="fit ${fitLook(o)}">${fit}</span>` : ""}
  </button>`;
}

// One line of Listings: a small photo, the title, the facts with the commune, and the score.
// Under them, what the photo card shows too: your status, the needs that fit, and the website.
function listingLine(o) {
  const label = cardLabel(o);
  const fit = fitText(o);
  const facts = [cardFacts(o), o.commune ? communeName(o.commune) : ""].filter(Boolean);
  const notes = [
    label ? `<span class="chip ${statusLook(label)}">${esc(label)}</span>` : "",
    fit ? `<span class="fit ${fitLook(o)}">${fit}</span>` : "",
    sourceLabel(o),
  ].join("");
  return `<button class="line listing" data-id="${esc(o.id)}">
    <span class="thumb">${photoOrTile({ ...o, commune: " " }, 64)}</span>
    <span class="lineText"><span class="title">${esc(o.title)}</span>
      <span class="facts">${esc(facts.join(" · "))}</span>
      ${notes ? `<span class="notes">${notes}</span>` : ""}</span>
    ${scoreBadge(o)}
  </button>`;
}

// The number of homes shown. missing = those that cannot be put on the map.
// Example: "5 homes · 1 without a location"
function countText(total, missing) {
  const homes = total + (total === 1 ? " home" : " homes");
  return missing ? `${homes} · ${missing} without a location` : homes;
}

// The text when there is nothing to show
function emptyText() {
  if (searchText.trim()) return "No home matches your search in this tab.";
  if (tab === "todo") return "All caught up. New homes arrive every morning.";
  return "Nothing here yet.";
}

// Two columns of photos. Each home keeps its position i in the list, to choose its photo height.
function galleryHtml(list) {
  const cards = list.map((o, i) => homeCard(o, i));
  const columns = intoColumns(cards).map((column) => `<div>${column.join("")}</div>`);
  return `<div class="gallery">${columns.join("")}</div>`;
}

// All the homes of the open tab, as "photos" or as "listings". In Gone, there are two groups with a title: the homes you were
// interested in, then the ones you passed or never decided on.
function listHtml(list, view = findView) {
  if (!list.length) return `<p class="empty">${emptyText()}</p>`;
  const draw = (homes) =>
    view === "listings" ? homes.map(listingLine).join("") : galleryHtml(homes);
  if (tab !== "gone") return draw(list);
  const liked = list.filter((o) => wasShortlisted(o));
  const passed = list.filter((o) => !wasShortlisted(o));
  return [liked, passed]
    .filter((group) => group.length)
    .map((group) => goneTitle(group, 0) + draw(group))
    .join("");
}

// Draw the Find page from the app's memory. The search field is in index.html and is not
// redrawn, otherwise the keyboard would close at each letter.
function drawFind() {
  // The tabs, each with its number of homes
  const tabs = TABS.map(([id, name]) => {
    const count = props.filter((o) => inTab(o, id)).length;
    return `<button data-t="${id}" aria-pressed="${tab === id}">${name} <i>${count}</i></button>`;
  });
  setHtml("tabs", tabs.join(""));

  // The button of My search is black once you have chosen a need
  $("needsButton").classList.toggle("active", hasNeeds());

  // Photos, Listings or Map. On the map the order means nothing, so the sorting buttons go away.
  const onMap = findView === "map";
  showChosen($("view"), "button", (b) => b.dataset.v === findView);
  showChosen($("sort"), "button", (b) => b.dataset.s === sort);
  $("sort").hidden = onMap;
  $("mapBox").hidden = !onMap;
  $("list").hidden = onMap;

  // Compare: only on the Shortlist, from two homes
  $("compareButton").hidden = tab !== "short" || shortlist().length < 2;

  // The report: only on Gone, when there is a gone home. It always covers all of them.
  $("goneReport").hidden = tab !== "gone" || !props.some((o) => isGone(o));

  // The same homes on all three. On Map, the pins replace the photos.
  const list = homesToShow(searchText);
  if (onMap) {
    const { pins, missing } = pinsOf(list);
    $("count").textContent = countText(list.length, missing);
    return drawMap(pins);
  }

  $("count").textContent = countText(list.length, 0);

  // Nothing changed: the photos stay, only those that failed are asked for again
  if (!setHtml("list", listHtml(list))) retryPhotos($("list"));
}
