/*
  AGENDA: what you have to do or plan, at the top of the Home tab.
  It puts together four kinds of things:
    own       the actions you add with +, such as "Call the agency" on Friday at 10:00
    auction   the end of the auctions on your shortlist
    payment   the payments of the works that are not paid yet
    step      the next step of each shortlisted home, such as "Plan a visit"
  You can also add an action from the page of a home, from a line of works in Quotes, and from Bank
  in Finance. All of them come together here.
  Only your own actions are saved here. The others are read again each time, so they are always right.

  Your own actions: one record each, "dream:todo-<id>" =
    { title, date, time, home, doneOn }   doneOn = the day you finished it, or null

  Short names: o = one home. Dates are texts such as "2026-03-05", and "" when there is none.
*/

const TODO_START = "todo-";

// Quick choices in the form
const TODO_IDEAS = [
  "Visit",
  "Call the agency",
  "Ask for a quote",
  "See the bank",
  "See the notary",
];

// The last thing you deleted, for as long as "Undo" is on the screen: { text, undo }, or null
let agendaUndo = null;
let undoTimer = null;
const UNDO_TIME = 6000; // in thousandths of a second

// What the strip of days shows: how many weeks after this one, and the day you tapped (or null)
let agendaWeek = 0;
let agendaDay = null;

// ---------- Dates ----------
//
// The day a number of days later. Noon avoids landing on the wrong day when the clock changes.
function addDays(date, days) {
  const day = new Date(date + "T12:00");
  day.setDate(day.getDate() + days);
  return day.toLocaleDateString("sv-SE");
}

// One date in words. parts = what to show. Example: { weekday: "short" } -> "Sat"
const dayText = (date, parts) => new Date(date + "T12:00").toLocaleDateString("en-GB", parts);

// ---------- Your own actions ----------
//
// All of them, with their id. Left out: the deleted ones.
function ownTodos() {
  return Object.keys(reviews)
    .filter((key) => key.startsWith("dream:" + TODO_START) && !rv(key).isDeleted)
    .map((key) => ({ ...rv(key), id: key.slice("dream:".length) }));
}

// A new action, not saved yet. home = the id of its home, or null.
const newTodo = (title, home, date = "") => ({ title, date, time: "", home: home || null });

// Is this action a visit? Its title says so, in English or in French.
const isVisit = (todo) => /visit/i.test(todo.title);

// Save an action: a new one, or a change (then it has an id).
// A visit with a date moves its home from Shortlisted to Visit planned: that is what it means.
function saveTodo({ id, title, date, time, home, doneOn }) {
  const values = { title, date, time: date ? time : "", home, doneOn: doneOn || null };
  setReview("dream:" + (id || TODO_START + newId()), values, true);
  if (home && date && !doneOn && isVisit(values) && rv(home).status === "Shortlisted") {
    setReview(home, { status: "Visit planned" }, true);
    return toast("Saved. Status: Visit planned");
  }
  toast("Saved in To do"); // it says where, because you can be on another page
}

// Tap on the circle: done, or not done after all
function tickTodo(id, today = todayText()) {
  setReview("dream:" + id, { doneOn: rv("dream:" + id).doneOn ? null : today }, true);
}

// Why the record stays, empty: without it, another phone would bring the action back
const deleteTodo = (id) =>
  setReview("dream:" + id, { title: "", home: null, isDeleted: true }, true);

// ---------- Delete from the list, and undo ----------
//
// Tap on Delete, after a swipe. In: delete = the id of your own action, or hide = the id of a home.
// A next step is not saved anywhere, so there is nothing to erase: it is hidden for that home,
// until the home gets another step. Example: "Plan a visit" stays away, "Wait for the seller's
// answer" shows again. The black box on the page of the home always keeps its step.
function deleteFromAgenda({ delete: todoId, hide: homeId }) {
  if (todoId) {
    const before = { ...rv("dream:" + todoId) };
    deleteTodo(todoId);
    return offerUndo(before.title, () =>
      setReview("dream:" + todoId, { ...before, isDeleted: false }, true),
    );
  }
  const o = props.find((x) => x.id === homeId);
  const step = homeStep(o, ownTodos());
  if (!step) return;
  const hiddenBefore = rv("dream:" + homeId).hiddenStep || null;
  setReview("dream:" + homeId, { hiddenStep: step.title }, true);
  offerUndo(step.title, () => setReview("dream:" + homeId, { hiddenStep: hiddenBefore }, true));
}

// Show "Undo" for a few seconds
function offerUndo(text, undo) {
  agendaUndo = { text, undo };
  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => {
    agendaUndo = null;
    render();
  }, UNDO_TIME);
}

// Tap on "Undo"
function undoDelete() {
  clearTimeout(undoTimer);
  agendaUndo?.undo();
  agendaUndo = null;
}

// ---------- Everything there is to do ----------
//
// The next step of a shortlisted home, or null when a visit is already in the agenda, or when you
// deleted this step from the list.
// plans = true when a tap opens the form of a visit.
function homeStep(o, todos) {
  const step = stepOf(o, todos);
  return step?.title === rv("dream:" + o.id).hiddenStep ? null : step;
}
function stepOf(o, todos) {
  const visits = todos.filter((todo) => todo.home === o.id && isVisit(todo));
  if (visits.some((visit) => !visit.doneOn)) return null;
  if (statusOf(o) === "Offer made") return { title: nextStep(o) };
  if (visits.length)
    return { title: heartsOf(o.id) ? "Decide: make an offer or pass" : "Give your coup de coeur" };
  const hasStatus = statusOf(o) === "Visit planned";
  return { title: hasStatus ? "Set the date of the visit" : nextStep(o), plans: true };
}

// The payments that are not paid yet. A copy of works has the same payments: they count once.
function paymentsToMake() {
  const found = new Map();
  for (const works of allSims("works"))
    for (const line of worksLines(works.id))
      for (const payment of partsOf(line, "payments"))
        if (!payment.paid && !found.has(payment.id))
          found.set(payment.id, { works, line, payment });
  return [...found.values()];
}

// The list of all the things to do, sorted by date and time. Without a date: at the end.
// Each one: { kind, title, about, date, time } and what a tap needs.
function agendaItems(today = todayText()) {
  const homeTitle = (id) => props.find((o) => o.id === id)?.title || "";
  const todos = ownTodos();
  const own = todos
    .filter((todo) => !todo.doneOn || todo.doneOn === today)
    .map((todo) => ({ ...todo, kind: "own", about: homeTitle(todo.home) }));

  const mine = shortlist();
  const auctions = mine
    .filter((o) => o.sale_type === "Online auction" && o.auction_end >= today)
    .map((o) => ({
      kind: "auction",
      title: "Auction ends",
      about: o.title,
      date: o.auction_end.slice(0, 10),
      home: o.id,
    }));

  const payments = paymentsToMake().map(({ works, line, payment }) => ({
    kind: "payment",
    title: `Pay: ${nameOf(payment)}${payment.amount ? ", " + eurF(payment.amount) : ""}`,
    about: [nameOf(line), homeTitle(works.home)].filter(Boolean).join(" · "),
    date: payment.date || "",
    place: [works.id, line.id, payment.id],
  }));

  const steps = mine
    .map((o) => ({ step: homeStep(o, todos), o }))
    .filter(({ step }) => step)
    .map(({ step, o }) => ({ kind: "step", ...step, about: o.title, date: "", home: o.id }));

  const order = (item) => (item.date || "9999") + (item.time || "");
  return [...own, ...auctions, ...payments, ...steps].sort((a, b) =>
    order(a).localeCompare(order(b)),
  );
}

// The same list in groups: [name, items]. Empty groups are left out.
function agendaGroups(items, today = todayText()) {
  const tomorrow = addDays(today, 1);
  const lastDay = addDays(today, 6);
  const groupOf = ({ date }) => {
    if (!date) return "To plan";
    if (date < today) return "Late";
    if (date === today) return "Today";
    if (date === tomorrow) return "Tomorrow";
    return date <= lastDay ? "Next 7 days" : "Later";
  };
  return ["Late", "Today", "Tomorrow", "Next 7 days", "Later", "To plan"]
    .map((name) => [name, items.filter((item) => groupOf(item) === name)])
    .filter(([, list]) => list.length);
}

// ---------- On the screen ----------
//
// The colour of a thing to do, as a class of style.css: blue for a visit, like its status, and
// orange for the end of an auction. The others stay black, so that these two stand out.
function todoLook(item) {
  if (item.kind === "auction") return "auction";
  return item.kind === "own" && isVisit(item) ? "visit" : "";
}

// The dot and the soft colour of a day: "" = nothing to do. With several things, the auction wins: it is the only
// one you cannot move.
function dayLook(items, day) {
  const looks = items.filter((item) => item.date === day && !item.doneOn).map(todoLook);
  if (!looks.length) return "";
  if (looks.includes("auction")) return "busy auction";
  return looks.includes("visit") ? "busy visit" : "busy";
}

// The strip of 7 days, starting today, with arrows to the next weeks
function weekHtml(items, today = todayText()) {
  const first = addDays(today, agendaWeek * 7);
  const days = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(first, n));
  const last = days[6];
  const isSameMonth = first.slice(0, 7) === last.slice(0, 7);
  const from = dayText(
    first,
    isSameMonth ? { day: "numeric" } : { day: "numeric", month: "short" },
  );
  const buttons = days.map((day) => {
    const look = dayLook(items, day);
    const name = dayText(day, { weekday: "long", day: "numeric", month: "long" });
    return `<button data-day="${day}" ${look ? `data-look="${look}"` : ""} aria-pressed="${day === agendaDay}" aria-label="${name}${look ? ", something to do" : ""}"
      ${day === today ? 'aria-current="date"' : ""}><small>${dayText(day, { weekday: "short" })}</small>
      <b>${dayText(day, { day: "numeric" })}</b><i ${look ? `class="${look}"` : ""}></i></button>`;
  });
  const arrow = (step, label, path) =>
    `<button data-week="${step}" aria-label="${label}" ${agendaWeek + step < 0 ? "disabled" : ""}>
      <svg width="8" height="14" viewBox="0 0 8 14" aria-hidden="true"><path d="${path}" /></svg></button>`;
  return `<div class="week"><div class="weekTop">${arrow(-1, "Earlier", "M7 1L1 7l6 6")}
      <span>${from} – ${dayText(last, { day: "numeric", month: "short" })}</span>${arrow(1, "Later", "M1 1l6 6-6 6")}</div>
    <div class="weekDays">${buttons.join("")}</div></div>`;
}

// What a tap on a line opens: your action, the payment, the home, or a new visit
function todoTarget(item) {
  if (item.kind === "own") return `data-todo="${esc(item.id)}"`;
  if (item.kind === "payment") return `data-pay="${esc(item.place.join(" "))}"`;
  return `${item.plans ? "data-plan" : "data-id"}="${esc(item.home)}"`;
}

// One line that you can swipe, with its buttons Update and Delete.
// A payment has no Delete: that would change the budget of the works, so it is done in its form.
// The end of an auction has no buttons: there is nothing to change.
function swipeLine(item, today) {
  if (item.kind === "auction") return todoLine(item, today);
  const update = `<button class="update" ${todoTarget(item)}>Update</button>`;
  const target = { own: `data-delete="${esc(item.id)}"`, step: `data-hide="${esc(item.home)}"` };
  const remove = target[item.kind]
    ? `<button class="delete" ${target[item.kind]}>Delete</button>`
    : "";
  return `<div class="swipeRow"><div class="rowActions">${update}${remove}</div>${todoLine(item, today)}</div>`;
}

// One line. A tap opens what it is about.
function todoLine(item, today) {
  const { kind, date, time } = item;
  const day =
    date && date !== today
      ? dayText(date, { weekday: "short", day: "numeric", month: "short" })
      : "";
  const about = [[day, time].filter(Boolean).join(" "), item.about].filter(Boolean).join(" · ");
  const isDone = Boolean(item.doneOn);
  const tick = ["tick", todoLook(item)].filter(Boolean).join(" ");
  const circle =
    kind === "own"
      ? `<button class="${tick}" data-tick="${esc(item.id)}" aria-pressed="${isDone}" aria-label="Done: ${esc(item.title)}"><svg width="12" height="10" viewBox="0 0 12 10" aria-hidden="true"><path d="M1 5l3.5 3.5L11 1" /></svg></button>`
      : `<span class="${tick} none"></span>`;
  return `<div class="todo ${isDone ? "done" : ""}">${circle}<button class="todoText" ${todoTarget(item)}>
    <span>${esc(item.title)}</span>${about ? `<small>${esc(about)}</small>` : ""}</button></div>`;
}

// The whole part "To do" of the Home tab
function agendaHtml(today = todayText()) {
  const items = agendaItems(today);
  const group = (name, list) =>
    `<h3 class="${name === "Late" ? "late" : ""}">${name}</h3>${list.map((item) => swipeLine(item, today)).join("")}`;
  let list;
  if (agendaDay) {
    const ofDay = items.filter((item) => item.date === agendaDay);
    const name = dayText(agendaDay, { weekday: "long", day: "numeric", month: "long" });
    list = ofDay.length
      ? group(name, ofDay)
      : `<h3>${name}</h3><p class="muted">Nothing planned.</p>`;
  } else {
    list = agendaGroups(items, today)
      .map(([name, some]) => group(name, some))
      .join("");
    list ||= `<p class="muted">Nothing to do. Tap + Add for a visit, a call or an appointment.</p>`;
  }
  const undo = agendaUndo
    ? `<button class="undo" data-undo><span>Deleted: ${esc(agendaUndo.text)}</span><b>Undo</b></button>`
    : "";
  return `<section class="agenda"><div class="titleRow"><h2>To do</h2>
    <button class="btn small" data-add>+ Add</button></div>${weekHtml(items, today)}${list}${undo}</section>`;
}

// ---------- On the page of one home ----------
//
// Your own actions for the home with this id, in the order of the agenda.
// Why not its next step too: it is in the black box, just above.
const homeTodos = (id, today = todayText()) =>
  agendaItems(today).filter((item) => item.kind === "own" && item.home === id);

// What the black box "Next step" of home o opens: the visit already planned, or a new one.
// null = nothing to plan: the visit is done, an offer is made, or the home is not on your shortlist.
function visitToPlan(o) {
  if (isGone(o) || !["Shortlisted", "Visit planned"].includes(statusOf(o))) return null;
  const visits = ownTodos().filter((todo) => todo.home === o.id && isVisit(todo));
  const planned = visits.find((visit) => !visit.doneOn);
  if (planned) return planned;
  return visits.length ? null : newTodo("Visit", o.id);
}

// The part "To do" of home o. A gone home keeps its actions, but there is nothing more to add.
function homeTodosHtml(o, today = todayText()) {
  // Without the title of the home: you are on its page
  const lines = homeTodos(o.id, today).map((item) => todoLine({ ...item, about: "" }, today));
  if (isGone(o) && !lines.length) return "";
  const add = isGone(o) ? "" : `<button class="btn small" data-add>+ Add action</button>`;
  return `<div class="titleRow"><h3>To do</h3>${add}</div>${lines.join("")}`;
}

// Draw that part in the panel of the home, and connect its buttons.
// The form opens over the panel: Save and the cross both bring you back to the home.
function drawHomeTodos(o) {
  const box = $("homeTodos");
  const open = (todo) => openOver(() => openTodo(todo));
  box.innerHTML = homeTodosHtml(o);
  onTap(box, "[data-add]", () => open(newTodo("", o.id)));
  onTap(box, "[data-todo]", (b) => open(ownTodos().find((x) => x.id === b.dataset.todo)));
  onTap(box, "[data-tick]", (b) => {
    tickTodo(b.dataset.tick);
    refreshHome(o);
  });

  // The black box is a button only when there is a visit to plan or to change
  const visit = visitToPlan(o);
  $("nextStep").disabled = !visit;
  $("nextStep").onclick = () => open(visit);
}

// ---------- Taps ----------
//
// A tap somewhere in the Home tab. Out: true if it was for the agenda.
function tapAgenda(e) {
  const b = e.target.closest(".agenda button");
  if (!b) return false;
  const { day, week, tick, todo, pay, plan } = b.dataset;
  if (day) {
    agendaDay = agendaDay === day ? null : day; // a second tap shows everything again
    render();
  } else if (week) {
    agendaWeek += Number(week);
    agendaDay = null;
    render();
  } else if (tick) {
    tickTodo(tick);
    render();
  } else if (b.dataset.delete || b.dataset.hide) {
    deleteFromAgenda(b.dataset);
    render();
  } else if ("undo" in b.dataset) {
    undoDelete();
    render();
  } else if (todo) openTodo(ownTodos().find((x) => x.id === todo));
  else if (pay) {
    const [worksId, lineId, partId] = pay.split(" ");
    openPart(worksId, lineId, "payments", partId, closeSheet);
  } else if (plan) openTodo(newTodo("Visit", plan));
  else if ("add" in b.dataset) openTodo(newTodo("", null, agendaDay || ""));
  else return false; // a home: main.js opens it
  return true;
}

// ---------- The form ----------
//
// The form of one action. todo = its values, with an id if it exists already.
// Nothing is saved before the button Save: the cross leaves everything as it was.
function openTodo(todo) {
  if (!isLoaded()) return toast("Your data is still loading");
  const values = { ...todo };
  const o = props.find((x) => x.id === values.home);
  // Opened from the page of a home: the cross already goes back to it
  const isOverHome = places.at(-1)?.closes === "panel";
  const ideas = TODO_IDEAS.map((idea) => `<button data-idea="${idea}">${idea}</button>`);
  openSheet(`<div class="lineForm" id="todoForm"><h2>${todo.id ? "Action" : "New action"}</h2>
    ${textField("What", `id="todoTitle" placeholder="For example: second visit"`, values.title)}
    <div class="choices">${ideas.join("")}</div>
    <div class="fields">${dateField("Date", "todoDate")}
      ${dateField("Time", "todoTime", "time")}</div>
    <h3>Home</h3>
    <button class="partLine" id="todoHome"><span>${esc(o ? o.title : "No home linked")}</span><b>Change</b></button>
    <button class="btn" id="todoSave">Save</button>
    ${o && !isOverHome ? `<button class="btn ghost" id="todoOpen">Open this home</button>` : ""}
    ${todo.id ? `<button class="btn ghost" id="todoRemove">Remove this action</button>` : ""}</div>`);

  $("todoTitle").oninput = (e) => (values.title = e.target.value);
  const setTime = (time) => (values.time = time);
  connectDate("todoTime", values.time, setTime);
  connectDate("todoDate", values.date, (date) => {
    values.date = date;
    if (date) return;
    // A time without a day means nothing, and Save would refuse it
    setTime("");
    $("todoTime").value = "";
  });
  onTap($("todoForm"), "[data-idea]", (b) => {
    values.title = b.dataset.idea;
    $("todoTitle").value = b.dataset.idea;
  });
  $("todoHome").onclick = () => chooseHome(values.home, (home) => openTodo({ ...values, home }));
  $("todoSave").onclick = () => {
    values.title = values.title.trim();
    if (!values.title) return toast("First say what there is to do");
    if (values.time && !values.date) return toast("Choose a date too");
    saveTodo(values);
    closeSheet();
  };
  if ($("todoOpen")) $("todoOpen").onclick = () => openHome(values.home);
  if ($("todoRemove"))
    $("todoRemove").onclick = () => {
      if (!confirm("Remove this action? This cannot be undone.")) return;
      deleteTodo(todo.id);
      closeSheet();
    };
}
