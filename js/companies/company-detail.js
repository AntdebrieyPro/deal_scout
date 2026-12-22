/*
  COMPANY DETAIL: the panel with everything about one company.
  It opens when you tap a card in Companies (see detail() in core/listings.js).
  Uses openSheet from core/panel.js and the lists of companies.js.
*/

// Show the details of a company
function detailCompany(id) {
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
   ${COMPANY_SCORES.map(([key, l]) => {
     const v = o.scores?.[key];
     return `<div class="bar"><span>${l}</span><div class="track"><i style="width:${(v || 0) * 20}%;background:${col(v)}"></i></div><b>${v ?? "–"}</b></div>`;
   }).join("")}
   <div class="sec">Status</div>
   <div class="statuses">${COMPANY_STATUSES.map(([n, c]) => `<button data-st="${n}" class="${st === n ? "on" : ""}" style="${st === n ? "background:" + c : ""}">${n}</button>`).join("")}</div>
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
          detailCompany(id);
        }),
    );
  $("rvt").onclick = () => {
    setReview(id, { reviewed: !rv(id).reviewed });
    detailCompany(id);
  };
  $("notes").oninput = (e) => setReview(id, { notes: e.target.value }, true);
}
