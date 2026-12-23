/*
  LISTINGS: the list of cards and the tabs above it, for both Homes and Companies.
  The figures on a card come from homes/homes.js or companies/companies.js.

  render() is the main function: it redraws the screen from the app's memory.
  The app calls it after almost every change.

  Text between ` ` is HTML (what the page shows). Inside it, ${...} inserts a value.
  A common pattern: list.map(...).join("") makes one piece of HTML per item, then joins them.
*/

// Find the one tab where a listing belongs.
// In: listing o. Out: "todo", "short", "closed" (Archive) or "gone".
// Why only one: the numbers on the four tabs then add up to the "tracked" counter.
// Example: 10 to review + 3 shortlisted + 5 archived + 2 gone = 20 tracked
function tabOf(o) {
  const s = statusOf(o);
  if (s === "Sold / gone") return "gone";
  if (M().short.includes(s)) return "short";
  if (CLOSED.includes(s)) return "closed";

  // Still "New": once you switched on "Reviewed", it leaves To review.
  // It goes to Archive, because otherwise no tab would show it.
  return rv(o.id).reviewed ? "closed" : "todo";
}

// Does listing o belong in tab t? (t = the open tab if not given)
function inTab(o, t = tab) {
  return tabOf(o) === t;
}

// Redraw the whole screen for the current section
function render() {
  // The Simulator has its own page: hide the counters and tabs, then stop here
  const sim = mode === "sim";
  $("stats").style.display = sim ? "none" : "";
  $("controls").style.display = sim ? "none" : "";
  if (sim) {
    $("mode")
      .querySelectorAll("button")
      .forEach((b) => b.classList.toggle("on", b.dataset.m === mode));
    $("sub").textContent = M().label;
    if (!token) {
      $("list").innerHTML = "";
      simBuilt = null;
      return;
    }

    // Rebuild the simulator page only if the linked listing changed.
    // Otherwise you would lose your place while typing.
    const L = rv("_sim").linked || "";
    if (simBuilt !== L || !$("simhead")) simView();
    return;
  }

  // ---- Homes or Companies
  simBuilt = null;
  const open = (o) => !CLOSED.includes(statusOf(o));
  const all = items();
  const upd = mode === "home" ? propsUpdated : updated;
  $("mode")
    .querySelectorAll("button")
    .forEach((b) => b.classList.toggle("on", b.dataset.m === mode));

  // The three counters at the top
  $("sTotal").textContent = all.length;
  $("sTodo").textContent = all.filter((o) => inTab(o, "todo")).length;
  $("sHot").textContent = all.filter((o) => score(o) >= 3.5 && open(o)).length;
  $("sub").textContent = M().label + (upd ? " · updated " + fmtDate(upd) : "");

  // The tabs, each with its number of listings
  $("tabs").innerHTML = TABS.map(
    ([id, l]) =>
      `<button data-t="${id}" class="${tab === id ? "on" : ""}">${l}<i>${all.filter((o) => inTab(o, id)).length}</i></button>`,
  ).join("");

  // The status filter: only in the Shortlist tab
  const showF = mode !== "sim" && tab === "short" && M().short.length > 1;
  $("stf").hidden = !showF;
  if (showF) {
    $("stf").innerHTML = M()
      .short.map(
        (st) =>
          `<button data-st="${st}" class="${stFilter === st ? "on" : ""}"><i style="background:${stColor(st)}"></i>${st}</button>`,
      )
      .join("");
  } else stFilter = null;

  // The PDF button: only for homes, in the Gone tab, when there is something to analyse.
  // Its number can be higher than the tab's: a home you passed stays in Archive when it is sold.
  const goneCount = mode === "home" && tab === "gone" ? goneReport().gone.length : 0;
  $("gonePdf").hidden = !goneCount;
  $("gonePdf").textContent = `Open PDF: analysis of all ${goneCount} gone homes`;

  // The listings to show, in the chosen order: best score first, or newest first
  let list = all.filter((o) => inTab(o) && (!showF || !stFilter || statusOf(o) === stFilter));
  list.sort(
    sort === "score"
      ? (a, b) => (score(b) ?? 0) - (score(a) ?? 0)
      : (a, b) =>
          (b.added_on || "").localeCompare(a.added_on || "") ||
          (b.listing_date || "").localeCompare(a.listing_date || ""),
  );
  $("count").textContent = list.length + " " + M().noun[list.length === 1 ? 0 : 1];

  // One card per listing, or a message if there are none
  $("list").innerHTML = list.length
    ? list
        .map((o) => {
          // s = score, r = your review, st = status, h = true for a home
          const s = score(o);
          const r = rv(o.id);
          const st = statusOf(o);
          const h = mode === "home";

          // The small figures on the card (see homes.js and companies.js).
          // Empty ones are removed by the filter below.
          const chips = (h ? homeChips(o) : companyChips(o))
            .filter((c) => c[1])
            .map((c) => `<span class="chip">${c[0] ? c[0] + " " : ""}<b>${c[1]}</b></span>`)
            .join("");
          return `<button class="card ${r.reviewed && tab === "closed" ? "done" : ""}" data-id="${esc(o.id)}">
      <div class="ring" style="background:conic-gradient(${col(s)} ${((s || 0) / 5) * 360}deg,#ece6da 0)"><b>${s ?? "–"}</b></div>
      <div class="body"><div class="src-tag">${!r.seen && !r.reviewed ? '<span class="new">New</span>' : ""}${esc(site(o))}</div><div class="t">${esc(o.title)}</div><div class="meta">${h ? homeSubtitle(o) : companySubtitle(o)}</div>
      <div class="chips">${st !== "New" ? `<span class="pill" style="background:${stColor(st)}">${st}</span>` : ""}${chips || '<span class="chip">No figures published</span>'}</div></div>
      ${!r.reviewed && st === "New" ? `<span class="dot" style="background:${ageColor(ageDays(o))}" title="${ageDays(o) == null ? "" : "added " + ageDays(o) + " days ago"}"></span>` : ""}</button>`;
        })
        .join("")
    : `<div class="empty">${token ? (tab === "todo" ? (all.length ? "All caught up ✨<br>" : "") + "New finds land here every morning." : "Nothing here yet.") : ""}</div>`;
}

// Open the details of a listing, with the panel of the current section
function detail(id) {
  if (mode === "home") detailHome(id);
  else detailCompany(id);
}
