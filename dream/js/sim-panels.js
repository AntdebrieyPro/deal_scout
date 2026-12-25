/*
  SIM PANELS: what you see of the saved simulations, on Finance and on Works.
    simBar           the box "My simulations" at the top of the page
    openSimList      the list: create a new one, open one, or delete one. In Finance, its button
                     Compare shows them side by side (compare-sims.js)
    openSimName      give a name, link a home, copy, delete
    openHomeChoice   the list of homes you can link

  What is saved, and the rules, are in simulations.js.
  Short names: kind = "finance" or "works", one = one simulation, o = one home.
*/

// The words of each kind
const SIM_WORDS = {
  finance: { list: "My simulations", fresh: "New simulation", number: "Simulation " },
  works: { list: "My works simulations", fresh: "New works simulation", number: "Works " },
};

// ---------- The save icon ----------
//
// Is there a simulation on the page? Yes once you typed something, or started from a home.
const isSimOpen = (one) => Boolean(one.id || homeOf(one));

// A tap on the icon opens the panel with the name and the home. A new simulation is saved there.
// Once it is saved, changes save themselves, and the same panel renames, links or copies it.
function tapSave(kind) {
  isSimOpen(currentSim(kind)) ? openSimName(kind) : toast("Nothing to save yet");
}

// ---------- The reset button ----------
//
// Ask first, then empty the open simulation. Before you typed something, there is nothing to reset.
function tapReset(kind) {
  const one = currentSim(kind);
  if (!one.id) return toast("Nothing to reset yet");
  const lost =
    kind === "works"
      ? "All its lines, quotes and payments are removed."
      : one.home
        ? "Only the price and the type of sale of the listing stay."
        : "All its figures are removed.";
  const name = one.name || SIM_WORDS[kind].fresh;
  if (!confirm(`Reset "${name}"? ${lost} This cannot be undone.`)) return;
  resetCurrent(kind);
  render();
  toast("Simulation reset");
}

// ---------- The top of the page ----------
//
// The box "My simulations". A tap opens the list. Once a simulation is open, the box also shows
// its name and its home.
function simBar(kind) {
  const one = currentSim(kind);
  const o = homeOf(one);
  const count = allSims(kind).length;
  const title = SIM_WORDS[kind].list;
  const isOpen = one.id || one.home; // otherwise the page is still empty
  const about = o ? o.title : one.home ? "Home no longer in the list" : "No home linked";
  const choice = count ? `Open one (${count}) or create a new one` : "Nothing saved yet";

  const notSaved = one.isDraft && isSimOpen(one) ? `<i class="signed">Not saved</i>` : "";
  const text = isOpen
    ? `<small>${title}</small><b>${esc(one.name || SIM_WORDS[kind].fresh)}</b>${notSaved}
      <small>${esc(about)}</small>`
    : `<b>${title}</b><small>${choice}</small>`;
  return `<button class="simName" data-sim="list">
      <span>${text}</span>
      <svg width="14" height="8" viewBox="0 0 14 8" aria-hidden="true"><path d="M1 1l6 6 6-6" /></svg></button>`;
}

// Start an empty simulation, and ask its name and its home at once.
// Why: an empty page looks like the one you came from, as if the button did nothing.
function createSim(kind, homeId = null) {
  startNew(kind, homeId);
  openPage(kind);
  openSimName(kind);
}

// Connect the box at the top of the page
const connectSimBar = (kind) => onTap($(kind), "[data-sim]", () => openSimList(kind));

// ---------- The list ----------
//
// The figures under a name. Example: "€625,903 · €1,366 per month" or "€50,000 · 3 lines"
function simFacts(kind, one) {
  if (kind === "works") {
    const count = worksLines(one.id).length;
    return `${eurF(worksTotal(one.id))} · ${count} ${count === 1 ? "line" : "lines"}`;
  }
  const s = inputsOf(one);
  if (!s.bid) return "No price yet";
  const c = simCalc(forMath(s), s.bid);
  const payment = isFigureReady("Bank / month", s, c) ? ` · ${eurF(c.pay)} per month` : "";
  return eurF(c.total) + payment;
}

// The drawing of the delete button: a small bin
const BIN = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></svg>`;

// One simulation, with its delete button at the right. "Main" = the one Compare uses, only said when its home has several.
function simRow(kind, one, list) {
  const hasSeveral = list.filter((x) => x.home === one.home && !x.isDraft).length > 1;
  const isMain = kind === "finance" && one.home && hasSeveral && mainSim(one.home)?.id === one.id;
  const label = one.isDraft ? "Not saved" : isMain ? "Main" : "";
  const name = esc(one.name || SIM_WORDS[kind].fresh);
  return `<div class="simRow"><button class="partLine" data-open-sim="${esc(one.id)}">
    <span>${name}<small>${simFacts(kind, one)}</small></span>
    ${label ? `<i class="signed">${label}</i>` : ""}</button>
    <button class="simDelete" data-delete-sim="${esc(one.id)}" aria-label="Delete ${name}">${BIN}</button></div>`;
}

// The simulations of the panel. homeId = only the ones of this home.
const simsToShow = (kind, homeId) => (homeId ? simsOfHome(kind, homeId) : allSims(kind));

// The panel: the list, grouped by home, or the comparison. view = "list" or "compare".
function simListHtml(kind, homeId, view = "list") {
  const list = simsToShow(kind, homeId);
  const canCompareSims = kind === "finance" && list.length >= 2;
  const title = `<h2>${SIM_WORDS[kind].list}</h2>`;
  if (canCompareSims && view === "compare")
    return `<div id="simList">${title}<div class="pair">
        <button class="btn ghost" data-sim-view="list">Back to list</button>
        <button class="btn pdf" data-sim-pdf>Open PDF</button></div>
      ${simCompareHtml(list)}</div>`;

  const group = (title, sims) =>
    sims.length
      ? `<h3>${esc(title)}</h3>${sims.map((one) => simRow(kind, one, list)).join("")}`
      : "";
  const homeIds = [...new Set(list.map((one) => one.home).filter(Boolean))];
  const groups = homeIds.map((id) => {
    const o = props.find((x) => x.id === id);
    const sims = list.filter((one) => one.home === id);
    return group(o ? o.title : "Home no longer in the list", sims);
  });
  const others = list.filter((one) => !one.home);
  const fresh = homeId ? "New one for this home" : SIM_WORDS[kind].fresh;
  const compare = canCompareSims
    ? `<button class="btn ghost" data-sim-view="compare">Compare</button>`
    : "";
  return `<div id="simList">${title}
    <div class="pair"><button class="btn" data-new>${fresh}</button>${compare}</div>
    ${groups.join("")}${group("No home linked", others)}
    ${list.length ? "" : `<p class="empty">Nothing saved yet.</p>`}</div>`;
}

function openSimList(kind, homeId = null, view = "list") {
  openSheet(simListHtml(kind, homeId, view));

  // Load the PDF tool in advance, so that the button reacts fast
  if (view === "compare") loadJsPDF().catch(() => {});
  $("simList").onclick = (e) => {
    if (e.target.closest("[data-sim-pdf]"))
      return openComparePdf(comparedSims(simsToShow(kind, homeId)));
    const other = e.target.closest("[data-sim-view]");
    if (other) return openSimList(kind, homeId, other.dataset.simView);
    const choice = e.target.closest("[data-choose-sim]");
    if (choice) return chooseSim(simsToShow(kind, homeId), choice.dataset.chooseSim);
    if (e.target.closest("[data-new]")) return createSim(kind, homeId);

    // After deleting one, the list stays open: you may want to delete another one
    const bin = e.target.closest("[data-delete-sim]");
    if (bin) {
      const one = allSims(kind).find((x) => x.id === bin.dataset.deleteSim);
      if (one && askDelete(kind, one)) {
        render(); // the page behind the list
        openSimList(kind, homeId);
      }
      return;
    }

    const row = e.target.closest("[data-open-sim]");
    if (!row) return;
    openSims[kind] = row.dataset.openSim;
    closeSheet();
    scrollTo({ top: 0 });
  };
}

// Ask if you are sure, then delete this simulation. Out: true if it was deleted.
function askDelete(kind, one) {
  const isUsed = kind === "works" && usedIn(one).length;
  const effect = isUsed ? " Finance uses these works, so its figures will change." : "";
  const name = one.name || SIM_WORDS[kind].fresh;
  if (!confirm(`Delete "${name}"?${effect} This cannot be undone.`)) return false;
  deleteSim(kind, one.id);
  return true;
}

// The buttons Finance and Works of a home: a new simulation if it has none, otherwise the first,
// with the list on top when there are several
function openHomeSims(homeId, kind) {
  const list = simsOfHome(kind, homeId);
  const first = (kind === "finance" && mainSim(homeId)) || list[0];
  visitPage(kind); // before the lines below: it writes down which simulation was open
  if (first) openSims[kind] = first.id;
  else startNew(kind, homeId);
  render();
  if (list.length > 1) openSimList(kind, homeId);
}

// ---------- Name, home, copy and delete ----------
//
// A name to start with, so that it is never empty. Example: "Simulation 2"
function nextName(kind, one) {
  const others = savedSims(kind).filter((x) => (x.home || null) === (one.home || null));
  return SIM_WORDS[kind].number + (others.length + 1);
}

function simNameHtml(kind) {
  const one = currentSim(kind);
  const o = homeOf(one);
  const isNew = one.isDraft;
  const sameHome = savedSims("finance").filter((x) => x.home && x.home === one.home);
  const canBeMain = kind === "finance" && !isNew && sameHome.length > 1;
  const isMain = canBeMain && mainSim(one.home).id === one.id;
  return `<div class="lineForm"><h2>${isNew ? SIM_WORDS[kind].fresh : "Edit"}</h2>
    ${textField("Name", `id="simNameField" maxlength="40" placeholder="For example: with family loan"`, one.name || nextName(kind, one))}
    <h3>Linked home</h3>
    <button class="partLine" id="simHome"><span>${o ? esc(o.title) : "None"}</span><b>${o ? "Change" : "Link a home"}</b>${ARROW}</button>
    ${canBeMain ? onOffSwitch("simMain", "Main one, used in Compare", isMain) : ""}
    <button class="btn" id="simSave">${isNew ? "Save" : "Done"}</button>
    ${isNew ? "" : `<button class="btn ghost" id="simCopy">Make a copy</button>`}
    ${one.id ? `<button class="btn ghost" id="simDelete">Delete</button>` : ""}</div>`;
}

// Open the panel. A new simulation is saved with the button, a saved one while you type.
function openSimName(kind) {
  openSheet(simNameHtml(kind));
  const isNew = currentSim(kind).isDraft;
  const typedName = () => $("simNameField").value.trim() || nextName(kind, currentSim(kind));
  if (!isNew) $("simNameField").oninput = () => updateCurrent(kind, { name: typedName() });

  $("simHome").onclick = () => {
    // Keep the name you typed. The simulation itself is only saved with the button Save.
    const name = typedName();
    openHomeChoice(kind, () => {
      openSimName(kind);
      $("simNameField").value = name;
    });
  };
  $("simSave").onclick = () => {
    if (isNew) {
      updateCurrent(kind, { name: typedName(), isDraft: false });
      toast("Simulation saved");
    }
    closeSheet();
  };
  if ($("simMain"))
    $("simMain").onclick = () => {
      const one = currentSim(kind);
      setMain(one.home, one.id);
      $("simMain").setAttribute("aria-checked", true);
    };
  if ($("simCopy"))
    $("simCopy").onclick = () => {
      copyCurrent(kind);
      openSimName(kind);
    };
  if ($("simDelete"))
    $("simDelete").onclick = () => {
      if (askDelete(kind, currentSim(kind))) closeSheet();
    };
}

// ---------- Link a home ----------
//
// How many homes the list shows. The others are found by typing.
const HOMES_SHOWN = 20;

// The homes you can link: your shortlist first, then the others by score. Not the gone ones.
function homesToLink(text) {
  const first = shortlist();
  const others = props.filter((o) => !isGone(o) && !first.includes(o)).sort(byBestScore);
  return [...first.filter((o) => !isGone(o)), ...others]
    .filter((o) => matchesSearch(o, text))
    .slice(0, HOMES_SHOWN);
}

const homesToLinkHtml = (text) =>
  homesToLink(text)
    .map((o) => homeLine(o, cardFacts(o), ""))
    .join("") || `<p class="empty">No home matches your search.</p>`;

// back = what to do once a home is chosen
function openHomeChoice(kind, back) {
  chooseHome(currentSim(kind).home, (homeId) => {
    linkHome(kind, homeId);
    back();
  });
}

// The panel to choose a home, also used by the agenda. home = the one linked now, or null.
// choose = what to do with the id of the home you tap, or with null for "No home".
function chooseHome(home, choose) {
  openSheet(`<div id="homeChoice"><h2>Link a home</h2>
    ${textField("Search", `id="homeSearch" placeholder="Street or commune"`, "")}
    ${home ? `<button class="btn ghost" data-none>No home</button>` : ""}
    <div id="homesToLink">${homesToLinkHtml("")}</div></div>`);
  $("homeSearch").oninput = (e) => ($("homesToLink").innerHTML = homesToLinkHtml(e.target.value));
  $("homeChoice").onclick = (e) => {
    const row = e.target.closest("[data-id]");
    if (row || e.target.closest("[data-none]")) choose(row ? row.dataset.id : null);
  };
}
