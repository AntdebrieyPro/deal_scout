/*
  AGENDA TESTS: check what is to do, on which day, and what happens when you plan or finish it.
  Run all the tests of the app with:  node --test

  They load the real files of the app, with invented homes and amounts. "Today" is 5 March 2099,
  a Thursday: far away, because an auction whose real date has passed moves to Gone.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({ console });
for (const file of [
  "../../js/core/helpers.js",
  "../../js/core/panel.js",
  "../../js/core/listings.js",
  "../../js/homes/homes.js",
  "../../js/homes/simulator-math.js",
  "../../js/homes/simulator-inputs.js",
  "../../js/homes/finance-parts.js",
  "./tools.js",
  "./find.js",
  "./home-page.js",
  "./agenda.js",
  "./overview.js",
  "./simulations.js",
  "./sim-panels.js",
  "./finance.js",
  "./quotes.js",
  "./sub-works.js",
  "./works.js",
])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), "utf8"), ctx);
vm.runInContext(
  `function setReview(id, patch) { reviews[id] = { ...rv(id), ...patch }; }
   globalThis.toast = () => {}; globalThis.render = () => {};
   globalThis.setTimeout = () => 0; globalThis.clearTimeout = () => {};`,
  ctx,
);

const today = "2099-03-05";
const homes = [
  { id: "h1", title: "House <b>one</b>", scores: { a: 5 } },
  { id: "h2", title: "House two", scores: { a: 3 } },
];
function run(code, reviews = {}, list = homes) {
  ctx.example = structuredClone({ homes: list, reviews });
  vm.runInContext(
    `mode = "home"; props = example.homes; reviews = example.reviews; agendaDay = null; agendaWeek = 0;`,
    ctx,
  );
  return JSON.parse(vm.runInContext(`JSON.stringify(${code} ?? null)`, ctx));
}
const todo = (title, date, more = {}) => ({ title, date, time: "", home: null, ...more });
const titles = (reviews, list) => run(`agendaItems("${today}")`, reviews, list).map((x) => x.title);

test("Your own actions are in the group of their day, in the order of the clock", () => {
  const reviews = {
    "dream:todo-a": todo("Later one", "2099-03-20"),
    "dream:todo-b": todo("Afternoon", today, { time: "14:00" }),
    "dream:todo-c": todo("Morning", today, { time: "09:30" }),
    "dream:todo-d": todo("Late one", "2099-03-01"),
    "dream:todo-e": todo("Tomorrow one", "2099-03-06"),
    "dream:todo-f": todo("Last day of the 7", "2099-03-11"),
    "dream:todo-g": todo("Just after", "2099-03-12"),
    "dream:todo-h": todo("Some day", ""),
    "dream:todo-i": todo("Deleted", today, { isDeleted: true }),
  };
  const groups = run(
    `agendaGroups(agendaItems("${today}"), "${today}").map(([name, items]) => [name, items.map((x) => x.title)])`,
    reviews,
  );
  assert.deepEqual(groups, [
    ["Late", ["Late one"]],
    ["Today", ["Morning", "Afternoon"]],
    ["Tomorrow", ["Tomorrow one"]],
    ["Next 7 days", ["Last day of the 7"]],
    ["Later", ["Just after", "Later one"]],
    ["To plan", ["Some day"]],
  ]);
});

test("A finished action stays until the end of the day, so that you can undo it", () => {
  const done = (doneOn) => ({ "dream:todo-a": todo("Call", today, { doneOn }) });
  assert.deepEqual(titles(done(today)), ["Call"]);
  assert.deepEqual(titles(done("2099-03-04")), []);
  const [first, second] = run(
    `(tickTodo("todo-a", "${today}"), [rv("dream:todo-a").doneOn, (tickTodo("todo-a", "${today}"), rv("dream:todo-a").doneOn)])`,
    { "dream:todo-a": todo("Call", today) },
  );
  assert.deepEqual([first, second], [today, null]);
});

test("Each shortlisted home has its next step, until a visit is planned", () => {
  const short = { h1: { status: "Shortlisted" } };
  assert.deepEqual(titles(short), ["Plan a visit"]);
  const visit = (more) => ({
    "dream:todo-a": todo("Visit", "2099-03-07", { home: "h1", ...more }),
  });
  assert.deepEqual(titles({ ...short, ...visit() }), ["Visit"]);
  assert.deepEqual(titles({ ...short, ...visit({ home: "h2" }) }).sort(), [
    "Plan a visit",
    "Visit",
  ]);

  const planned = { h1: { status: "Visit planned" } };
  assert.deepEqual(titles(planned), ["Set the date of the visit"]);
  const visited = { ...planned, ...visit({ doneOn: "2099-03-04" }) };
  assert.deepEqual(titles(visited), ["Give your coup de coeur"]);
  assert.deepEqual(titles({ ...visited, "dream:h1": { hearts: 4 } }), [
    "Decide: make an offer or pass",
  ]);
  assert.deepEqual(titles({ h1: { status: "Passed" } }), []);
});

test("The end of a shortlisted auction is in the agenda", () => {
  const auction = { ...homes[1], sale_type: "Online auction", auction_end: "2099-03-09" };
  const items = run(`agendaItems("${today}")`, { h2: { status: "Offer made" } }, [auction]);
  assert.deepEqual([items[0].title, items[0].date], ["Auction ends", "2099-03-09"]);
  assert.ok(!titles({}, [auction]).includes("Auction ends")); // not on your shortlist
});

test("Payments still to make are in the agenda, once, also after a copy of the works", () => {
  const payments = [
    { id: "p1", name: "Deposit", amount: 5000, date: "2099-03-10", paid: false },
    { id: "p2", name: "Paid one", amount: 900, date: "2099-03-01", paid: true },
    { id: "p3", name: "Balance", amount: null, date: "", paid: false },
  ];
  const works = { name: "Works", home: "h2", works: [{ id: "l1", name: "Kitchen", payments }] };
  const items = run(`agendaItems("${today}")`, { "dream:works-a": works, "dream:works-b": works });
  assert.deepEqual(
    items.map((x) => [x.title, x.date]),
    [
      ["Pay: Deposit, €5,000", "2099-03-10"],
      ["Pay: Balance", ""],
    ],
  );
});

test("A visit with a date changes the status from Shortlisted to Visit planned, nothing else does", () => {
  const status = (values, start = "Shortlisted") =>
    run(`(saveTodo(${JSON.stringify(values)}), rv("h1").status)`, { h1: { status: start } });
  assert.equal(status(todo("Visit", today, { home: "h1" })), "Visit planned");
  assert.equal(status(todo("Visit", "", { home: "h1" })), "Shortlisted");
  assert.equal(status(todo("Call the agency", today, { home: "h1" })), "Shortlisted");
  assert.equal(status(todo("Second visit", today, { home: "h1" }), "Offer made"), "Offer made");
});

test("The strip shows 7 days from today, with a dot on the days with something", () => {
  const html = run(`weekHtml(agendaItems("${today}"), "${today}")`, {
    "dream:todo-a": todo("Call", "2099-03-07"),
  });
  const days = [...html.matchAll(/data-day="([\d-]+)"/g)].map((m) => m[1]);
  assert.deepEqual([days[0], days[6], days.length], [today, "2099-03-11", 7]);
  assert.equal(html.match(/class="busy"/g).length, 1);
  assert.match(html, /5 – 11 Mar/);
});

test("Adding days: over the end of a month, a year, and a change of the clock", () => {
  assert.equal(run(`addDays("2026-12-30", 3)`), "2027-01-02");
  assert.equal(run(`addDays("2026-03-27", 3)`), "2026-03-30");
});

test("One chosen day: only that day, or a message", () => {
  const reviews = { "dream:todo-a": todo("Call", "2099-03-07"), h1: { status: "Shortlisted" } };
  const day = (text) => run(`(agendaDay = "${text}", agendaHtml("${today}"))`, reviews);
  assert.ok(day("2099-03-07").includes("Call") && !day("2099-03-07").includes("Plan a visit"));
  assert.match(day("2099-03-08"), /Nothing planned/);
});

test("Titles with < are shown as text, never run as code", () => {
  const html = run(`agendaHtml("${today}")`, {
    h1: { status: "Shortlisted" },
    "dream:todo-a": todo("<script>bad</script>", today, { home: "h1" }),
  });
  assert.ok(!html.includes("<script>") && !html.includes("<b>one"));
  assert.ok(!/undefined|null|NaN/.test(html));
});

// ---------- The actions on the page of one home ----------

test("The page of a home shows its own actions only, by date, and not the finished ones", () => {
  const reviews = {
    h1: { status: "Shortlisted" }, // its next step is in the black box: not repeated in the list
    "dream:todo-a": todo("See the notary", "", { home: "h1" }),
    "dream:todo-b": todo("Call the agency", "2099-03-09", { home: "h1" }),
    "dream:todo-c": todo("Of another home", today, { home: "h2" }),
    "dream:todo-d": todo("Without a home", today),
    "dream:todo-e": todo("Finished before", today, { home: "h1", doneOn: "2099-03-04" }),
    "dream:todo-f": todo("Finished today", today, { home: "h1", doneOn: today }),
  };
  assert.deepEqual(run(`homeTodos("h1", "${today}").map((x) => x.title)`, reviews), [
    "Finished today",
    "Call the agency",
    "See the notary",
  ]);
});

test("A gone home keeps its actions, but has no button to add one", () => {
  const reviews = { "dream:todo-a": todo("Call the agency", today, { home: "h1" }) };
  const html = `homeTodosHtml(props[0], "${today}")`;
  assert.match(run(html, reviews), /data-add/);
  const gone = run(html, { ...reviews, h1: { status: "Sold / gone" } });
  assert.match(gone, /Call the agency/);
  assert.doesNotMatch(gone, /data-add/);
  assert.equal(run(html, { h1: { status: "Sold / gone" } }), ""); // nothing to show at all
});

test("The black box opens a new visit, or the visit that is already planned", () => {
  const plan = (reviews) => run(`visitToPlan(props[0])`, reviews);
  const shortlisted = { h1: { status: "Shortlisted" } };
  assert.deepEqual(plan(shortlisted), { title: "Visit", date: "", time: "", home: "h1" });

  const visit = todo("Visit", "2099-03-09", { home: "h1", doneOn: null });
  const planned = { h1: { status: "Visit planned" }, "dream:todo-a": visit };
  assert.equal(plan(planned).id, "todo-a");

  // Nothing to plan: the visit is done, an offer is made, the home is passed or not decided yet
  const isDone = { ...planned, "dream:todo-a": { ...visit, doneOn: "2099-03-09" } };
  assert.equal(plan(isDone), null);
  assert.equal(plan({ h1: { status: "Offer made" } }), null);
  assert.equal(plan({ h1: { status: "Passed" } }), null);
  assert.equal(plan({}), null);
});

test("In Quotes, each line of works has a button that starts an action about it", () => {
  const roof = { id: "l1", name: "Roof", amount: 40000 };
  assert.match(run(`quotesHtml([${JSON.stringify(roof)}])`), /data-ask="l1"/);
  assert.equal(run(`quoteAction(${JSON.stringify(roof)})`), "Ask for a quote: Roof");

  // Once a quote is signed, asking for one makes no sense any more
  const signed = { ...roof, quotes: [{ id: "q1", name: "A", amount: 38000, signed: true }] };
  assert.equal(run(`quoteAction(${JSON.stringify(signed)})`), "Works: Roof");
});

test("In Finance, only the part Bank has the button to add an action", () => {
  const part = (name) =>
    run(
      `(financePart = "${name}", ((s) => partHtml(s, simFull(s, 1), null))({ ...SIM0, bid: 1 }))`,
    );
  assert.match(part("bank"), /data-ask/);
  for (const name of ["costs", "cash", "rent", "index", "return"])
    assert.doesNotMatch(part(name), /data-ask/, name);
});

// ---------- Swiping a line: Update and Delete ----------

test("Swiping gives Update and Delete, but a payment can only be updated, and an auction neither", () => {
  const line = (item) => run(`swipeLine(${JSON.stringify(item)}, "${today}")`);
  const own = line({ kind: "own", id: "todo-a", title: "Call", date: "", about: "" });
  assert.match(own, /data-todo="todo-a">Update/);
  assert.match(own, /data-delete="todo-a">Delete/);
  const step = line({ kind: "step", title: "Plan a visit", plans: true, date: "", home: "h1" });
  assert.match(step, /data-plan="h1">Update/);
  assert.match(step, /data-hide="h1">Delete/);
  const payment = line({ kind: "payment", title: "Pay", date: "", place: ["w", "l", "p"] });
  assert.match(payment, /data-pay="w l p">Update/);
  assert.doesNotMatch(payment, /Delete/);
  const auction = line({ kind: "auction", title: "Auction ends", date: today, home: "h1" });
  assert.doesNotMatch(auction, /Update|Delete/);
});

test("Deleting your own action can be undone, with everything it had", () => {
  const reviews = { "dream:todo-a": todo("Call", "2099-03-09", { time: "10:00", home: "h1" }) };
  const [gone, message, back] = run(
    `(deleteFromAgenda({ delete: "todo-a" }), [ownTodos().length, agendaUndo.text, (undoDelete(), ownTodos())])`,
    reviews,
  );
  assert.equal(gone, 0);
  assert.equal(message, "Call");
  assert.equal(back.length, 1);
  assert.deepEqual(
    [back[0].title, back[0].date, back[0].time, back[0].home],
    ["Call", "2099-03-09", "10:00", "h1"],
  );
});

test("Deleting a next step hides only that step of that home, and keeps the hearts", () => {
  const reviews = {
    h1: { status: "Shortlisted" },
    h2: { status: "Shortlisted" },
    "dream:h1": { hearts: 4 },
  };
  const steps = `agendaItems("${today}").map((x) => [x.home, x.title])`;
  const [after, hearts, status, next] = run(
    `(deleteFromAgenda({ hide: "h1" }), [${steps}, heartsOf("h1"), rv("h1").status,
      (setReview("h1", { status: "Visit planned" }), ${steps})])`,
    reviews,
  );
  assert.deepEqual(after, [["h2", "Plan a visit"]]);
  assert.deepEqual([hearts, status], [4, "Shortlisted"]);
  // Another step for the same home: it shows again
  assert.ok(next.some(([home, title]) => home === "h1" && title === "Set the date of the visit"));
  assert.equal(
    run(`(deleteFromAgenda({ hide: "h1" }), undoDelete(), ${steps}.length)`, reviews),
    2,
  );
});

// ---------- Emptying the date ----------

// Open a form without a screen: "html" is what it draws, "fields" are its elements by id
const formTools = `
  const fields = {};
  let html = "";
  const field = () => ({ value: "", querySelectorAll: () => [], classList: { add() {}, remove() {} } });
  globalThis.document = { getElementById: (id) => (fields[id] ??= field()) };
  globalThis.isLoaded = () => true;
  globalThis.openSheet = (text) => (html = text);
  globalThis.closeSheet = () => {};
  globalThis.places = [];
  const type = (id, value) => ((fields[id].value = value), fields[id].oninput({ target: fields[id] }));`;

// Why: "Reset" in the calendar of an iPhone goes back to the value written in the HTML.
// With the date in there, it could never be emptied.
test("The date and time are not written in the HTML, so Reset on an iPhone empties them", () => {
  const reviews = { "dream:todo-a": todo("Visit", "2099-03-09", { time: "11:00", home: "h1" }) };
  const [html, date, time] = run(
    `(() => { ${formTools} openTodo(ownTodos()[0]); return [html, fields.todoDate.value, fields.todoTime.value]; })()`,
    reviews,
  );
  assert.doesNotMatch(html, /2099-03-09|11:00/);
  assert.deepEqual([date, time], ["2099-03-09", "11:00"]);
});

test("Emptying the date also empties the time, and the action can be saved", () => {
  const reviews = { "dream:todo-a": todo("Visit", "2099-03-09", { time: "11:00", home: "h1" }) };
  const [time, saved] = run(
    `(() => { ${formTools} openTodo(ownTodos()[0]); type("todoDate", ""); fields.todoSave.onclick();
      return [fields.todoTime.value, ownTodos()[0]]; })()`,
    reviews,
  );
  assert.equal(time, "");
  assert.deepEqual([saved.date, saved.time, saved.home], ["", "", "h1"]);
});

test("The date of a payment can be emptied too", () => {
  const payment = { id: "p1", name: "Deposit", amount: 3000, date: "2099-03-09", paid: false };
  const works = [{ id: "l1", name: "Roof", amount: 40000, payments: [payment] }];
  const [html, before, after] = run(
    `(() => { ${formTools} openPart("works-w", "l1", "payments", "p1", () => {});
      const before = fields.partDate.value; type("partDate", "");
      return [html, before, allLines("works-w")[0].payments[0].date]; })()`,
    { "dream:works-w": { name: "W", home: "h1", works } },
  );
  assert.doesNotMatch(html, /2099-03-09/);
  assert.deepEqual([before, after], ["2099-03-09", ""]);
});

// Antoine's choice: a colour always means something. Blue = a visit, orange = an auction that ends.
test("A visit and the end of an auction have their own colour, the rest stays black", () => {
  const look = (item) => run(`todoLook(${JSON.stringify(item)})`);
  assert.equal(look({ kind: "own", title: "Second visit" }), "visit");
  assert.equal(look({ kind: "auction", title: "Auction ends" }), "auction");
  assert.equal(look({ kind: "own", title: "Call the agency" }), "");
  assert.equal(look({ kind: "payment", title: "Pay: Deposit" }), "");
  // Only an idea for now: there is no visit yet
  assert.equal(look({ kind: "step", title: "Plan a visit" }), "");
});

test("The dot of a day: the auction first, because you cannot move it, then the visit", () => {
  const visit = { kind: "own", title: "Visit", date: today };
  const call = { kind: "own", title: "Call", date: today };
  const auction = { kind: "auction", title: "Auction ends", date: today };
  const dot = (...items) => run(`dayLook(${JSON.stringify(items)}, "${today}")`);
  assert.equal(dot(call, visit, auction), "busy auction");
  assert.equal(dot(call, visit), "busy visit");
  assert.equal(dot(call), "busy");
  assert.equal(dot(), "");
  // Finished, or on another day: no dot
  assert.equal(dot({ ...visit, doneOn: today }), "");
  assert.equal(dot({ ...visit, date: "2099-03-06" }), "");
});

test("The colours are on the lines and in the strip of days", () => {
  const html = run(`agendaHtml("${today}")`, { "dream:todo-a": todo("Visit", today) });
  assert.ok(html.includes('class="tick visit"'));
  assert.ok(html.includes('class="busy visit"'));
});

test("The whole day has the colour of what happens, and a free day has none", () => {
  const visit = [{ kind: "own", title: "Visit", date: today }];
  const html = run(`weekHtml(${JSON.stringify(visit)}, "${today}")`);
  assert.equal(html.match(/data-look="busy visit"/g).length, 1);
  assert.equal(html.match(/data-look=/g).length, 1); // the six other days are free
});
