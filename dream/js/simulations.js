/*
  SIMULATIONS: what is saved in Finance and in Works, and the rules between them.
  What you see of it (the list, the names, linking a home) is in sim-panels.js.

  There are two kinds, each with its own list:
    finance   { name, home, sim, isAverage, worksId, area }   sim = the inputs, null = still empty
    works     { name, home, works }                     works = the lines of works.js
  area = the living area you typed, in m². null = the one of the listing.
  home = the id of the linked home, or null. isDraft = true until you give it a name.

  The rules:
    - A new simulation is empty, except the average bank rate. It is only recorded once you type.
    - Linked to a home, it takes the price and the type of sale of the listing, if still empty.
    - Works linked to the same home replace the amount of works typed in Finance.

  Each one has its own record: "dream:" + its id. Ids start with "sim-" or "works-".
  The figures filled in before simulations had a name are shown too (see oldSims).

  Short names: kind = "finance" or "works", one = one simulation, s = its inputs.
*/

const simKey = (id) => "dream:" + id;
const ID_STARTS = { finance: "sim-", works: "works-" };

// The simulation that is open on each page. null = a new one, which has no record yet.
const openSims = { finance: null, works: null };

// The home of a new simulation, when you started it from the page of a home
const newHomes = { finance: null, works: null };

// ---------- The lists ----------
//
// The figures of before, also used by the current app. They stay where they are: once you change
// them in Dream, a record of their own is made, and that one is shown instead.
// They keep the bank rate you typed (isAverage = false).
function oldSims() {
  const list = Object.keys(reviews)
    .filter((id) => rv(id).sim && !id.startsWith("_") && !id.startsWith("dream:"))
    .map((id) => ({
      id: "sim-" + id,
      name: "First simulation",
      home: id,
      isAverage: false,
      sim: simState({ id }),
    }));
  if (rv("_sim").sim) {
    const sim = { ...SIM0, ...rv("_finance").sim, ...rv("_sim").sim };
    list.push({ id: "sim-manual", name: "Manual figures", home: null, isAverage: false, sim });
  }
  return list.filter((one) => !reviews[simKey(one.id)]);
}

function financeSims() {
  const saved = Object.keys(reviews)
    .filter((key) => key.startsWith("dream:sim-") && !reviews[key].isDeleted)
    .map((key) => ({ ...reviews[key], id: key.slice("dream:".length) }));
  return [...oldSims(), ...saved];
}

// The works of before are in the record of their home, next to the hearts: their id is the home
function worksSims() {
  return Object.keys(reviews)
    .filter((key) => key.startsWith("dream:") && reviews[key].works && !reviews[key].isDeleted)
    .map((key) => ({ ...reviews[key], id: key.slice("dream:".length) }))
    .filter((one) => one.id.startsWith(ID_STARTS.works) || one.name || worksLines(one.id).length)
    .map((one) =>
      one.id.startsWith(ID_STARTS.works)
        ? one
        : {
            ...one,
            name: one.name || "First works",
            home: one.home === undefined ? one.id : one.home,
          },
    );
}

// All the simulations of one kind, the oldest first
function allSims(kind) {
  const list = kind === "finance" ? financeSims() : worksSims();
  const age = (one) => (one.created || "") + one.id;
  return list.sort((a, b) => (age(a) < age(b) ? -1 : 1));
}

const savedSims = (kind) => allSims(kind).filter((one) => !one.isDraft);
const simsOfHome = (kind, homeId) => allSims(kind).filter((one) => one.home === homeId);
const homeOf = (one) => props.find((o) => o.id === one.home) || null;

// ---------- The open one ----------
//
// What the listing of home o says about the price. Out: { bid, sale }
const fromListing = (o) => ({ bid: o.price || null, sale: saleOf(o) });

// Start a new simulation, for a home or without one. Nothing is recorded yet.
function startNew(kind, homeId = null) {
  openSims[kind] = null;
  newHomes[kind] = homeId;
}

// The simulation on the page, or an empty one
function currentSim(kind) {
  const open = allSims(kind).find((one) => one.id === openSims[kind]);
  if (open) return open;
  const one = { id: null, name: "", home: newHomes[kind], isDraft: true };
  if (kind === "works") return { ...one, works: [] };
  const empty = Object.fromEntries(Object.keys(SIM0).map((k) => [k, null]));
  const o = homeOf(one);
  return { ...one, isAverage: true, sim: { ...empty, ...(o ? fromListing(o) : {}) } };
}

// Change the open simulation, and save it. A new one gets its record here. Out: its id.
function updateCurrent(kind, change) {
  const { id, at, ...one } = currentSim(kind);
  const isNew = !id;
  const simId = id || ID_STARTS[kind] + newId();
  const created = isNew ? { created: new Date().toISOString() } : {};
  openSims[kind] = simId;
  setReview(simKey(simId), { ...one, ...created, ...change }, true);
  return simId;
}

// Link the open simulation to a home, or to none (null). What you typed stays.
function linkHome(kind, homeId) {
  const one = currentSim(kind);
  const change = { home: homeId };
  const o = homeOf(change);
  if (kind === "finance") {
    const listing = o ? fromListing(o) : {};
    change.worksId = null; // the works you chose belong to the earlier home
    if (one.home && one.home !== homeId) change.area = null; // and so does the area you typed
    change.sim = { ...one.sim };
    for (const k in listing) change.sim[k] ??= listing[k];
  }
  updateCurrent(kind, change);
}

// Put the open simulation back to how a new one starts. Its name, its home and its place stay.
function resetCurrent(kind) {
  if (kind === "works") return updateCurrent(kind, { works: [] });
  const { home } = currentSim(kind);
  const empty = Object.fromEntries(Object.keys(SIM0).map((k) => [k, null]));
  const o = homeOf({ home });
  const sim = { ...empty, ...(o ? fromListing(o) : {}) };
  return updateCurrent(kind, { sim, isAverage: true, worksId: null, area: null });
}

// Make a copy of the open simulation, and open it
function copyCurrent(kind) {
  const { id, at, name, ...one } = currentSim(kind);
  startNew(kind, one.home);
  const created = new Date().toISOString();
  updateCurrent(kind, { ...one, created, name: name + " (copy)", isDraft: false });
}

// Delete one simulation. If it was the open one, the page is empty again.
// Why its record stays, empty: without it, another phone that still has the simulation would bring
// it back. The works of before share a record with the hearts.
function deleteSim(kind, id) {
  const isOldWorks = kind === "works" && !id.startsWith(ID_STARTS.works);
  const empty = kind === "works" ? { works: [] } : { sim: null };
  setReview(simKey(id), { ...empty, name: "", ...(isOldWorks ? {} : { isDeleted: true }) }, true);
  if (openSims[kind] === id) startNew(kind);
}

// ---------- The living area ----------
//
// The living area in m²: the one you typed, otherwise the one of the listing. null = unknown.
const areaOf = (one) => one.area || homeOf(one)?.living_m2 || null;

// Save the area you typed, in the open simulation only: the listing itself never changes.
// Empty, 0 or the same as the listing = nothing of your own, so it follows the listing again.
function saveArea(typed) {
  const listed = homeOf(currentSim("finance"))?.living_m2;
  const area = typed && typed !== listed ? typed : null;
  updateCurrent("finance", { area });
}

// ---------- The main one ----------
//
// The finance simulation of a home that Compare uses: the one you chose, or the first. Or null.
function mainSim(homeId) {
  const list = savedSims("finance").filter((one) => one.home === homeId);
  return list.find((one) => one.id === rv(simKey(homeId)).mainSim) || list[0] || null;
}

const setMain = (homeId, id) => setReview(simKey(homeId), { mainSim: id }, true);

// ---------- The figures ----------
//
// The works simulations that a finance simulation can use: saved, with an amount, and linked to
// the same home. Without a home: those without a home.
// Works without a name yet count only when they were planned from this simulation (useOpenWorks).
const isSameHome = (one, works) => (works.home || null) === (one.home || null);
const worksChoices = (one) =>
  allSims("works").filter(
    (works) =>
      isSameHome(one, works) &&
      worksTotal(works.id) > 0 &&
      (!works.isDraft || works.id === one.worksId),
  );

// The one it uses: the one you chose, otherwise the first of the home. Or null: your own amount.
function worksOf(one) {
  const choices = worksChoices(one);
  const chosen = choices.find((works) => works.id === one.worksId);
  return chosen || (one.home && choices[0]) || null;
}

// You planned the works from Finance, and you are back: use their total in this simulation
function useOpenWorks() {
  const one = currentSim("finance");
  const works = currentSim("works");
  if (!works.id || !(worksTotal(works.id) > 0)) return;
  if (!isSameHome(one, works))
    return toast("To use these works, link this simulation to the same home");
  if (worksOf(one)?.id !== works.id) updateCurrent("finance", { worksId: works.id });
  toast(`Works used here: ${eurF(worksTotal(works.id))}`);
}

// The inputs of a finance simulation, with the average rate and the linked works. null = empty.
function inputsOf(one) {
  const s = { ...one.sim };
  const works = worksOf(one);
  if (works) s.works = worksTotal(works.id);
  if (one.isAverage) s.rate = averageRate.rate;
  return s;
}

// The same inputs, ready to calculate: what is empty counts as 0.
// Two may stay empty, because the simulator then uses the legal duties and the scale of Biddit.
function forMath(s) {
  const ready = { ...s };
  for (const k in SIM0) if (k !== "reg" && k !== "notaryA") ready[k] ??= 0;
  return ready;
}
