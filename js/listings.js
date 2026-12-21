/*
  LISTINGS: the list of cards, the tabs above it, and the detail panel of a listing.
  Used by both Homes and Companies.

  render() is the main function: it redraws the screen from the app's memory.
  The app calls it after almost every change.

  Text between ` ` is HTML (what the page shows). Inside it, ${...} inserts a value.
  A common pattern: list.map(...).join("") makes one piece of HTML per item, then joins them.
*/

// Does listing o belong in tab t? (t = the open tab if not given)
function inTab(o, t = tab) {
  const s = statusOf(o);
  const r = rv(o.id).reviewed;
  if (t === "todo") return !r && !CLOSED.includes(s);
  if (t === "short") return M().short.includes(s);
  if (t === "closed") return CLOSED.includes(s);
  return true;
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

          // The small figures on the card. Empty ones are removed by the filter below.
          const chips = (
            h
              ? [
                  ["", o.price_label || eur(o.price)],
                  ["", o.living_m2 ? o.living_m2 + " m²" : null],
                  ["", ppm(o)],
                  ["", o.units > 1 ? o.units + " units" : o.bedrooms ? o.bedrooms + " bed" : null],
                  ["Yield", yld(o)],
                  ["", sale(o)],
                ]
              : [
                  ["Price", o.price_label || k(o.price_k)],
                  ["Revenue", o.revenue_label || k(o.revenue_k)],
                  ["EBITDA", o.ebitda_label || k(o.ebitda_k)],
                ]
          )
            .filter((c) => c[1])
            .map((c) => `<span class="chip">${c[0] ? c[0] + " " : ""}<b>${c[1]}</b></span>`)
            .join("");
          return `<button class="card ${r.reviewed && tab === "closed" ? "done" : ""}" data-id="${esc(o.id)}">
      <div class="ring" style="background:conic-gradient(${col(s)} ${((s || 0) / 5) * 360}deg,#ece6da 0)"><b>${s ?? "–"}</b></div>
      <div class="body"><div class="src-tag">${!r.seen && !r.reviewed ? '<span class="new">New</span>' : ""}${esc(site(o))}</div><div class="t">${esc(o.title)}</div><div class="meta">${h ? esc(o.type) + " · " + esc(o.area || o.commune) : esc(o.sector) + " · " + esc(o.location)}</div>
      <div class="chips">${st !== "New" ? `<span class="pill" style="background:${stColor(st)}">${st}</span>` : ""}${chips || '<span class="chip">No figures published</span>'}</div></div>
      ${!r.reviewed && st === "New" ? `<span class="dot" style="background:${ageColor(ageDays(o))}" title="${ageDays(o) == null ? "" : "added " + ageDays(o) + " days ago"}"></span>` : ""}</button>`;
        })
        .join("")
    : `<div class="empty">${token ? (tab === "todo" ? (all.length ? "All caught up ✨<br>" : "") + "New finds land here every morning." : "Nothing here yet.") : ""}</div>`;
}

// ---------- Detail panel ----------
//
// Open the panel that slides up from the bottom, with this HTML inside
function openSheet(html) {
  $("sheet").innerHTML =
    '<div class="sheettop" id="stop"><div class="grab"></div><button class="x" id="sx" aria-label="Close"><svg width="14" height="14" viewBox="0 0 14 14" stroke="#14202e" stroke-width="2.2" stroke-linecap="round"><path d="M2 2l10 10M12 2L2 12"/></svg></button></div>' +
    html;
  $("sx").onclick = closeSheet;
  swipeToClose();
  $("sheet").scrollTop = 0;
  $("sheet").classList.add("on");
  $("veil").classList.add("on");
}

// Close the panel when you drag its top down by more than 90 pixels
function swipeToClose() {
  const sh = $("sheet");
  const top = $("stop");
  let y0 = null; // where the finger started
  let dy = 0; // how far it moved down
  top.addEventListener(
    "touchstart",
    (e) => {
      y0 = e.touches[0].clientY;
      dy = 0;
      sh.style.transition = "none";
    },
    { passive: true },
  );
  top.addEventListener(
    "touchmove",
    (e) => {
      if (y0 == null) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      sh.style.transform = `translateY(${dy}px)`;
    },
    { passive: true },
  );
  top.addEventListener("touchend", () => {
    sh.style.transition = "";
    sh.style.transform = "";
    if (dy > 90) closeSheet();
    y0 = null;
  });
}

// Close the panel and redraw the list
function closeSheet() {
  $("sheet").classList.remove("on");
  $("veil").classList.remove("on");
  render();
}

// Show the details of a company. For a home, detailHome does the work.
function detail(id) {
  if (mode === "home") return detailHome(id);
  const o = opps.find((x) => x.id === id);
  if (!o) return;
  const s = score(o);
  const r = rv(id);
  const st = statusOf(o);

  // The boxes of figures: [title, value]. A missing value shows as "–".
  const figs = [
    ["Asking price", o.price_label || k(o.price_k)],
    ["Revenue", o.revenue_label || k(o.revenue_k)],
    ["EBITDA", o.ebitda_label || k(o.ebitda_k)],
    ["Min. equity", k(o.min_equity_k)],
    ["Staff", o.staff],
    ["EBITDA × 5.6", o.ebitda_k ? k(Math.round(o.ebitda_k * 5.6)) : null],
  ];

  // The content of the panel, from top to bottom
  openSheet(`<div style="display:flex;gap:14px;align-items:center">
     <div class="ring" style="background:conic-gradient(${col(s)} ${((s || 0) / 5) * 360}deg,#e6dfd1 0)"><b>${s ?? "–"}</b></div>
     <div><h2>${esc(o.title)}</h2><div class="meta">${esc(o.sector)} · ${esc(o.location)}</div></div></div>
   <div class="grid">${figs.map((f) => `<div class="fig"><span>${f[0]}</span><b>${f[1] ?? "–"}</b></div>`).join("")}</div>
   ${o.why ? `<div class="note g">${esc(o.why)}</div>` : ""}${o.watch_out ? `<div class="note w"><b>Watch out:</b> ${esc(o.watch_out)}</div>` : ""}
   <div class="sec">Score breakdown</div>
   ${SUB.map(([key, l]) => {
     const v = o.scores?.[key];
     return `<div class="bar"><span>${l}</span><div class="track"><i style="width:${(v || 0) * 20}%;background:${col(v)}"></i></div><b>${v ?? "–"}</b></div>`;
   }).join("")}
   <div class="sec">Status</div>
   <div class="statuses">${STATUSES.map(([n, c]) => `<button data-st="${n}" class="${st === n ? "on" : ""}" style="${st === n ? "background:" + c : ""}">${n}</button>`).join("")}</div>
   <div class="toggle" id="rvt"><span>Reviewed</span><div class="sw ${r.reviewed ? "on" : ""}"></div></div>
   <div class="sec">My notes</div>
   <textarea id="notes" placeholder="Questions for the seller, gut feeling, next step…">${esc(r.notes || "")}</textarea>
   <a class="btn" href="${esc(o.link)}" target="_blank" rel="noopener">Open on ${esc(site(o))} ↗</a>
   <div class="src">${esc(o.source)} · listed ${fmtDate(o.listing_date)} · added ${fmtDate(o.added_on)}</div>`);

  // Make the panel work: status buttons, "Reviewed" switch and notes.
  // Choosing a status also marks the listing as reviewed.
  $("sheet")
    .querySelectorAll("[data-st]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          setReview(id, { status: b.dataset.st, reviewed: true });
          detail(id);
        }),
    );
  $("rvt").onclick = () => {
    setReview(id, { reviewed: !rv(id).reviewed });
    detail(id);
  };
  $("notes").oninput = (e) => setReview(id, { notes: e.target.value }, true);
}

// Show the details of a home. Same idea as detail(), plus a photo, a map and the simulator.
function detailHome(id) {
  const o = props.find((x) => x.id === id);
  if (!o) return;
  const s = score(o);
  const r = rv(id);
  const st = statusOf(o);

  // The boxes of figures: [title, value]
  const figs = [
    ["Asking price", o.price_label || eur(o.price)],
    ["Living area", o.living_m2 ? o.living_m2 + " m²" : null],
    ["Price / m²", ppm(o)],
    ["Bedrooms", o.bedrooms],
    ["Units", o.units],
    ["PEB", o.peb],
    ["Rent / month", o.rent_month ? "€" + o.rent_month.toLocaleString("en-GB") : null],
    ["Gross yield", yld(o)],
    ["Land", o.land_m2 ? o.land_m2 + " m²" : null],
  ];
  if (o.sale_type) figs.push(["Sale", sale(o)]);

  // The content of the panel, from top to bottom
  openSheet(`${o.photo ? `<a class="hero" href="${esc(o.photo)}" target="_blank" rel="noopener"><img src="${esc(o.photo)}" alt="Façade" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"><span>${esc(o.photo_label || "Façade · " + site(o))}</span></a>` : ""}<div style="display:flex;gap:14px;align-items:center">
     <div class="ring" style="background:conic-gradient(${col(s)} ${((s || 0) / 5) * 360}deg,#e6dfd1 0)"><b>${s ?? "–"}</b></div>
     <div><h2>${esc(o.title)}</h2><div class="meta">${esc(o.address || "Address on request")} · ${esc(o.area || o.commune)}</div></div></div>
   <div class="grid">${figs.map((f) => `<div class="fig"><span>${f[0]}</span><b>${f[1] ?? "–"}</b></div>`).join("")}</div>
   <button class="btn acc" id="simb" style="margin:0 0 12px">Financial simulator · how high can I bid?</button>
   ${o.why ? `<div class="note g">${esc(o.why)}</div>` : ""}${o.watch_out ? `<div class="note w"><b>Watch out:</b> ${esc(o.watch_out)}</div>` : ""}
   <div class="sec">Score breakdown</div>
   ${M()
     .subs.map(([key, l]) => {
       const v = o.scores?.[key];
       return `<div class="bar"><span>${l}</span><div class="track"><i style="width:${(v || 0) * 20}%;background:${col(v)}"></i></div><b>${v ?? "–"}</b></div>`;
     })
     .join("")}
   <div class="sec">Status</div>
   <div class="statuses">${M()
     .statuses.map(
       ([n, c]) =>
         `<button data-st="${n}" class="${st === n ? "on" : ""}" style="${st === n ? "background:" + c : ""}">${n}</button>`,
     )
     .join("")}</div>
   <div class="toggle" id="rvt"><span>Reviewed</span><div class="sw ${r.reviewed ? "on" : ""}"></div></div>
   <div class="sec">My notes</div>
   <textarea id="notes" placeholder="Visit impressions, questions for the agent, works to budget…">${esc(r.notes || "")}</textarea>
   <a class="btn" href="${esc(o.link)}" target="_blank" rel="noopener">Open on ${esc(site(o))} ↗</a>
   ${o.address ? `<a class="btn ghost" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address)}" target="_blank" rel="noopener">See the street on Google Maps ↗</a>` : ""}
   <div class="src">${esc(o.agency || o.source)} · added ${fmtDate(o.added_on)}${o.verified_on ? " · checked online " + fmtDate(o.verified_on) : ""}</div>`);

  // Make the panel work: simulator button, status buttons, "Reviewed" switch and notes
  $("simb").onclick = () => openSim(id);
  $("sheet")
    .querySelectorAll("[data-st]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          setReview(id, { status: b.dataset.st, reviewed: true });
          detailHome(id);
        }),
    );
  $("rvt").onclick = () => {
    setReview(id, { reviewed: !rv(id).reviewed });
    detailHome(id);
  };
  $("notes").oninput = (e) => setReview(id, { notes: e.target.value }, true);
}
