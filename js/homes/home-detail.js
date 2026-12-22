/*
  HOME DETAIL: the panel with everything about one home.
  It opens when you tap a card in Homes (see detail() in core/listings.js).
  Uses openSheet from core/panel.js and the small tools of homes.js.
*/

// Show the details of a home. Same idea as detailCompany(), plus a photo, a map and the simulator.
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
