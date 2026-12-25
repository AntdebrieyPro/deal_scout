/*
  BELL: the news, behind the bell at the top right of Home.
  Four kinds of news:
    an auction of your shortlist that ends within 7 days
    your actions and payments of today, and the late ones
    a shortlisted home that is no longer for sale
    new homes that you have not opened yet
  The number on the bell counts what you have not seen in its panel yet. Opening it clears the number.

  Nothing is copied: the news is read again each time from the homes and the agenda. Only what you
  have seen is saved, in "dream:bell" = { read: [keys] }.
  The bell works inside the app only: a web app like this one cannot send a message to a closed phone.

  Uses endingSoon and toReview (overview.js), agendaItems (agenda.js) and openOver (visits.js).
  Short name: o = one home. Dates are texts such as "2026-03-05".
*/

const NEW_DAYS = 7; // a home is new during this number of days
const GONE_DAYS = 14; // and this long, a home that left the market is news
const NEW_LINES = 3; // more new homes than this become one line

const BELL =
  "M12 4a5.5 5.5 0 0 0-5.5 5.5c0 5-2 6.5-2 6.5h15s-2-1.5-2-6.5A5.5 5.5 0 0 0 12 4zM10 19.5a2.2 2.2 0 0 0 4 0";

// ---------- The news ----------
//
// Each one: { keys, title, text, isUrgent } and what a tap opens: home, todo, place or all.
//   keys = what is remembered once you have seen it

// The day before the end, the key changes: it is news again, because you could have forgotten it
const auctionNews = (today) =>
  endingSoon(today).map((o) => ({
    keys: [`auction:${o.id}:${daysUntil(today, o.auction_end) <= 1 ? "last" : "soon"}`],
    title: o.title,
    text: endsText(o.auction_end, today),
    isUrgent: true,
    home: o.id,
  }));

// Your own actions and the payments. The auctions are already above, and a next step has no date.
function dueNews(today) {
  const isDue = (item) =>
    ["own", "payment"].includes(item.kind) && item.date && item.date <= today && !item.doneOn;
  return agendaItems(today)
    .filter(isDue)
    .map((item) => {
      const day = item.date < today ? `Late, ${dm(item.date)}` : "Today";
      const id = item.kind === "own" ? item.id : item.place.join(" ");
      return {
        keys: [`due:${id}:${item.date}`],
        title: item.title,
        text: [[day, item.time].filter(Boolean).join(" "), item.about].filter(Boolean).join(" · "),
        isUrgent: true,
        todo: item.kind === "own" ? item.id : null,
        place: item.place || null,
      };
    });
}

// The homes of your shortlist that the scout found gone, or whose auction is finished.
// Not the ones you marked "Sold / gone" yourself: you know about them.
function goneNews(today) {
  const dayOf = (o) => (o.gone ? o.gone_on : o.auction_end) || "";
  const isNews = (o) => {
    if (!isGone(o, today) || statusOf(o) === "Sold / gone" || !PROGRESS[decisionOf(o)])
      return false;
    return dayOf(o) !== "" && daysUntil(dayOf(o), today) <= GONE_DAYS;
  };
  return props.filter(isNews).map((o) => ({
    keys: ["gone:" + o.id],
    title: o.title,
    text: `${o.gone ? "No longer for sale" : "The auction is finished"}, ${dm(dayOf(o))}`,
    isUrgent: false,
    home: o.id,
  }));
}

// The new homes: one line each, or one line for all of them together
function newHomeNews(today) {
  const isNew = (o) => o.added_on && !rv(o.id).seen && daysUntil(o.added_on, today) <= NEW_DAYS;
  const list = toReview().filter(isNew);
  const key = (o) => "new:" + o.id;
  if (list.length > NEW_LINES)
    return [
      {
        keys: list.map(key),
        title: `${list.length} new homes`,
        text: "See them all in To review",
        isUrgent: false,
        all: true,
      },
    ];
  return list.map((o) => ({
    keys: [key(o)],
    title: o.title,
    text: "New: " + cardFacts(o),
    isUrgent: false,
    home: o.id,
  }));
}

// All the news: first what cannot wait
const bellItems = (today = todayText()) => [
  ...auctionNews(today),
  ...dueNews(today),
  ...goneNews(today),
  ...newHomeNews(today),
];

// ---------- What you have seen ----------
const readKeys = () => rv("dream:bell").read || [];

// The news you have not seen in the panel yet
function unreadItems(today = todayText()) {
  const read = readKeys();
  return bellItems(today).filter((item) => item.keys.some((key) => !read.includes(key)));
}

// Remember that you have seen everything. Only the keys of today's news are kept, so that the list
// never grows. Nothing new = nothing to save.
function markBellRead(today = todayText()) {
  if (!unreadItems(today).length) return;
  const read = bellItems(today).flatMap((item) => item.keys);
  setReview("dream:bell", { read }, true);
}

// ---------- On the screen ----------
//
// The bell, with the number of news. Orange when something cannot wait, otherwise black.
function drawBell() {
  const unread = isLoaded() ? unreadItems() : [];
  const look = unread.some((item) => item.isUrgent) ? "urgent" : "";
  const count = unread.length ? `<i class="${look}">${Math.min(unread.length, 99)}</i>` : "";
  setHtml("bellButton", profileIcon(BELL) + count);
  $("bellButton").setAttribute(
    "aria-label",
    unread.length ? `Notifications, ${unread.length} new` : "Notifications",
  );
}

// One line: the photo of the home or a drawing, what happened, and a dot when it is new to you
function bellLine(item, i, isUnread) {
  const o = props.find((x) => x.id === item.home);
  const picture = o
    ? photoOrTile({ ...o, commune: " " }, 56)
    : `<span class="bellIcon">${profileIcon(item.all ? "M3 11l9-7 9 7v9h-6v-6H9v6H3z" : "M4 6h16v14H4zM4 10.5h16M8 3.5V7M16 3.5V7")}</span>`;
  return `<button class="line" data-news="${i}"><span class="thumb">${picture}</span>
    <span class="lineText"><span class="title">${esc(item.title)}</span>
      <span class="facts ${item.isUrgent ? "soon" : ""}">${esc(item.text)}</span></span>
    ${isUnread ? '<i class="newDot" aria-label="New"></i>' : ""}</button>`;
}

// Open the panel. The dots show what is new since the last time, then everything counts as seen.
function openBell() {
  if (!isLoaded()) return toast("Your data is still loading");
  const items = bellItems();
  const unread = unreadItems().map((item) => item.keys.join());
  const lines = items.map((item, i) => bellLine(item, i, unread.includes(item.keys.join())));
  openSheet(`<div class="bellPanel" data-panel="bell"><h2>Notifications</h2>
    ${lines.join("") || '<p class="muted">Nothing new. New homes arrive every morning.</p>'}</div>`);
  onTap($("sheet"), "[data-news]", (b) => openNews(items[b.dataset.news]));
  markBellRead();
  drawBell();
}

// A tap on one line. The cross of what it opens brings you back to the notifications.
function openNews({ home, todo, place, all }) {
  if (all) {
    closeSheet();
    tab = "todo";
    return openPage("find");
  }
  if (todo) return openOver(() => openTodo(ownTodos().find((x) => x.id === todo)));
  if (place) {
    const [worksId, lineId, partId] = place;
    return openOver(() => openPart(worksId, lineId, "payments", partId, closeSheet));
  }
  if (!rv(home).seen) setReview(home, { seen: true }, true);
  openOver(() => openHome(home));
}
