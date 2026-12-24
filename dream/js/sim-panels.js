/*
  SIM PANELS: what you see of the saved simulations, on Finance and on Works.
    simBar           the name at the top of the page, and its buttons
    openSimList      "My simulations": a tap on one opens it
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

// ---------- The top of the page ----------
//
// The name with the linked home under it, then the buttons. A tap on the name opens the list.
function simBar(kind) {
  const one = currentSim(kind);
  const o = homeOf(one);
  const count = allSims(kind).length;
  const saved = count ? `Tap to open a saved one (${count})` : "Nothing saved yet";
  const noHome = one.home ? "Home no longer in the list" : one.id ? "No home linked" : saved;
  const about = o ? o.title : noHome;

  // Something to save: you typed something, or you started from a home
  const canSave = one.isDraft && (one.id || o);
  const button = (name, text, look = "ghost") =>
    `<button class="btn small ${look}" data-sim="${name}">${text}</button>`;
  const buttons = one.isDraft
    ? [canSave ? button("name", "Save", "") : "", button("home", o ? "Change home" : "Link a home")]
    : [button("name", "Edit")];
  if (canSave || !one.isDraft) buttons.push(button("new", "New"));
  return `<button class="simName" data-sim="list">
      <span><b>${esc(one.name || SIM_WORDS[kind].fresh)}</b>${canSave ? `<i class="signed">Not saved</i>` : ""}
      <small>${esc(about)}</small></span>
      <svg width="14" height="8" viewBox="0 0 14 8" aria-hidden="true"><path d="M1 1l6 6 6-6" /></svg></button>
    <div class="simButtons">${buttons.join("")}</div>`;
}

// Connect the top of the page
function connectSimBar(kind) {
  const actions = {
    list: () => openSimList(kind),
    name: () => openSimName(kind),
    home: () => openHomeChoice(kind, closeSheet),
    new: () => {
      startNew(kind);
      openPage(kind);
    },
  };
  onTap($(kind), "[data-sim]", (b) => actions[b.dataset.sim]());
}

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

// One simulation. "Main" = the one Compare uses, only said when its home has several.
function simRow(kind, one, list) {
  const hasSeveral = list.filter((x) => x.home === one.home && !x.isDraft).length > 1;
  const isMain = kind === "finance" && one.home && hasSeveral && mainSim(one.home)?.id === one.id;
  const label = one.isDraft ? "Not saved" : isMain ? "Main" : "";
  return `<button class="partLine" data-open-sim="${esc(one.id)}">
    <span>${esc(one.name || SIM_WORDS[kind].fresh)}<small>${simFacts(kind, one)}</small></span>
    ${label ? `<i class="signed">${label}</i>` : ""}${ARROW}</button>`;
}

// The list, grouped by home. homeId = show only the ones of this home.
function simListHtml(kind, homeId) {
  const list = homeId ? simsOfHome(kind, homeId) : allSims(kind);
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
  return `<div id="simList"><h2>${SIM_WORDS[kind].list}</h2>
    <button class="btn" data-new>${fresh}</button>
    ${groups.join("")}${group("No home linked", others)}
    ${list.length ? "" : `<p class="empty">Nothing saved yet.</p>`}</div>`;
}

function openSimList(kind, homeId = null) {
  openSheet(simListHtml(kind, homeId));
  $("simList").onclick = (e) => {
    const row = e.target.closest("[data-open-sim]");
    if (row) openSims[kind] = row.dataset.openSim;
    else if (e.target.closest("[data-new]")) startNew(kind, homeId);
    else return;
    closeSheet();
    scrollTo({ top: 0 });
  };
}

// The buttons Finance and Works of a home: a new simulation if it has none, otherwise the first,
// with the list on top when there are several
function openHomeSims(homeId, kind) {
  const list = simsOfHome(kind, homeId);
  const first = (kind === "finance" && mainSim(homeId)) || list[0];
  if (first) openSims[kind] = first.id;
  else startNew(kind, homeId);
  page = kind;
  closeSheet();
  scrollTo({ top: 0 });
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
  return `<div class="lineForm"><h2>${isNew ? "Save" : "Edit"}</h2>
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
      const isUsed = kind === "works" && usedIn(currentSim(kind)).length;
      const effect = isUsed
        ? " Finance uses these works: it will go back to the amount typed there."
        : "";
      if (!confirm(`Delete this simulation?${effect} This cannot be undone.`)) return;
      deleteCurrent(kind);
      closeSheet();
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
  const { home } = currentSim(kind);
  openSheet(`<div id="homeChoice"><h2>Link a home</h2>
    ${textField("Search", `id="homeSearch" placeholder="Street or commune"`, "")}
    ${home ? `<button class="btn ghost" data-none>No home</button>` : ""}
    <div id="homesToLink">${homesToLinkHtml("")}</div></div>`);
  $("homeSearch").oninput = (e) => ($("homesToLink").innerHTML = homesToLinkHtml(e.target.value));
  $("homeChoice").onclick = (e) => {
    const row = e.target.closest("[data-id]");
    if (!row && !e.target.closest("[data-none]")) return;
    linkHome(kind, row ? row.dataset.id : null);
    back();
  };
}
