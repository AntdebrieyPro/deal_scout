/*
  SIMULATOR PAGE: the Simulator tab. It shows the inputs, and redraws the results as you type.
  The calculations are in simulator-math.js. Reading and saving the fields is in simulator-inputs.js.

  How it works:
    simView()  builds the page once, with all the input fields
    draw()     recalculates and refreshes the results, after every change

  s = your inputs, P = price, c = results, o = the linked listing (null if there is none)
*/

// Open the simulator for one home (button in the detail panel)
function openSim(id) {
  setReview("_sim", { linked: id }, true);
  mode = "sim";
  store.set("ds_mode", mode);
  $("sheet").classList.remove("on");
  $("veil").classList.remove("on");
  render();
  scrollTo({ top: 0 });
}

// Build the simulator page
function simView() {
  // The linked listing (o) and your inputs (s). L = the id of the linked listing.
  const L = rv("_sim").linked;
  const { o, s } = simLinked();
  const id = o ? o.id : null;

  // HTML of one field: box = the field and its unit, f = the same with a title above
  const box = (k, attrs) =>
    `<div class="unit"><input data-k="${k}" ${attrs}><em>${SIM_FIELDS[k][1]}</em></div>`;
  const f = (k) =>
    `<div><label>${SIM_FIELDS[k][0]}</label>${box(k, `inputmode="${SIM_MONEY.includes(k) ? "numeric" : "decimal"}" value="${simText(k, s[k])}"`)}</div>`;

  // The page, from top to bottom. The empty boxes (simhead, roi, simout) are filled by draw().
  const root = $("list");
  simBuilt = L || "";
  root.innerHTML = `<div style="padding-top:12px"><label style="margin-top:0">Linked listing</label>
   <select id="simLink" style="width:100%;font:inherit;border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:var(--card);color:var(--ink);-webkit-appearance:none;appearance:none">
     <option value="">Not linked · manual figures</option>${simChoices(L)
       .map(
         (x) =>
           `<option value="${esc(x.id)}" ${x.id === L ? "selected" : ""}>${esc(x.title)}${x.price ? " · " + eur(x.price) : ""}</option>`,
       )
       .join("")}</select>
</div>
   <div class="simhead" id="simhead"></div>
   <div style="display:flex;gap:8px;margin:-4px 0 12px">${o ? `<button class="btn ghost" id="simOpen" style="margin:0;padding:8px;font-size:13px;flex:1">Open listing</button>` : ""}<button class="btn ghost" id="simPdf" style="margin:0;padding:8px;font-size:13px;flex:1">Open PDF</button></div>
   <div class="sec">${o ? "This property" : "The property"}</div>
   <div class="sg">${f("bid")}${f("works")}${f("coloc")}${f("vac")}${f("wm")}</div>
   <label>Type of sale</label><div class="seg" id="seg"><button data-v="auction">Biddit auction</button><button data-v="private">Private sale</button></div>
   <div class="sg" style="margin-top:10px">${f("reg")}<div id="notaryBox"></div></div>
   <div class="help" id="notaryHelp"></div>
   <div class="toggle" id="abt"><span>First home: registration allowance</span><div class="sw"></div></div>
   <div class="help">€200k with no registration duties if the price is ≤ €600k and it becomes your main residence. Above €600k you lose all of it.</div>
   <div class="sec">Works & running costs</div>
   <div class="sg">${f("cont")}${f("grant")}${f("tax")}${f("ins")}${f("util")}</div>
   <div class="sec">Your finances · shared by all homes</div>
   <div class="sg">${f("own")}<div></div>${f("fam")}${f("famY")}${f("rate")}${f("years")}${f("cap")}${f("deed")}${f("famRate")}${f("grow")}${f("idx")}${f("stock")}</div>
   <div class="grid" id="roi" style="margin-top:12px"></div>
   <h2 style="margin:26px 0 0">Executive summary</h2>
   <div id="simout"></div>
   <div class="src" style="margin-bottom:10px">Estimates only. Fee scale: Biddit Brussels sale conditions; check the abattement, the loan and the works budget with your notary, bank and architect. Your figures are saved in your private data repo.</div>`;

  // Recalculate everything and refresh the results
  const draw = () => {
    const P = s.bid;
    const c = simFull(s, P);
    const mb = maxBid(s);

    // Type of sale, and its notary field (Biddit and private sale each have their own)
    $("seg")
      .querySelectorAll("button")
      .forEach((b) => b.classList.toggle("on", b.dataset.v === s.sale));
    const nk = s.sale === "auction" ? "notaryA" : "notary";
    const nb = $("notaryBox");
    if (nb.dataset.k !== nk) {
      nb.dataset.k = nk;
      nb.innerHTML = `<label>Notary & fees</label>${box(nk, `inputmode="decimal" value="${s[nk] ?? ""}" placeholder="${s.sale === "auction" ? "auto: " + bidditNotary(P) : ""}"`)}`;
      bindInputs(nb);
    } else if (nk === "notaryA") nb.querySelector("input").placeholder = "auto: " + bidditNotary(P);
    $("notaryHelp").textContent =
      s.sale === "auction"
        ? `Biddit: leave notary empty to use the notary's fixed scale (${bidditNotary(P)}% at this price, incl. Biddit and admin costs).`
        : "Private sale: notary fees, deed costs and admin, about 1.5–2% of the price.";
    $("abt").querySelector(".sw").classList.toggle("on", s.abat);

    // sv = one amount in the blue summary, tot = the total under each row title.
    // Orange with a minus: you pay. Green with a plus: rent left over.
    const sv = (v) =>
      v < -0.5
        ? `<span class="v">−${eurF(-v)}</span>`
        : `<span class="v pos">${v > 0.5 ? "+" + eurF(v) : "€0"}</span>`;
    const tot = (v) =>
      `<small class="t ${v > -0.5 ? "pos" : ""}">${v < -0.5 ? "−" + eurF(-v) : v > 0.5 ? "+" + eurF(v) : "€0"}</small>`;

    // The blue "Monthly payments" summary
    $("simhead").innerHTML =
      `<div class="lp"><span class="ttl2">Monthly payments</span><span class="h r">Bank</span><span class="h r">Family</span><span class="h r">Costs</span><div class="sep"></div>
      <span class="l">No rent${tot(-c.y1)}</span>${sv(-c.pay)}${sv(-c.famPay)}${sv(c.ncNo)}<div class="sep"></div>
      <span class="l">With rent${tot(-c.after)}</span>${sv(c.rb)}${sv(c.rf)}${sv(c.rc)}
      <span class="yr">* Yearly ROI on cash</span><span class="v yrv ${(c.r10Tot ?? 0) < 0 ? "" : "pos"}">${c.r10Tot == null ? "–" : c.r10Tot.toFixed(1) + "% /y"}</span></div>`;
    simLast = c;
    const groups = simGroups(s, c, P, mb, eurF, false);

    // The 12 boxes above the executive summary
    $("roi").innerHTML = simBoxes(c)
      .map(
        (x) =>
          `<div class="fig"><span>${x[0]}${SIM_TIPS[x[0]] ? ` <button class="info" data-tip="${x[0]}" aria-label="What is ${x[0]}?">i</button>` : ""}</span><b>${x[1]}</b></div>`,
      )
      .join("");

    // The executive summary: warnings, the four blocks, then the 20-year table
    $("simout").innerHTML = `${simWarnings(s, c)
      .map((w) => `<div class="note w">${w}</div>`)
      .join("")}
      ${groups.map(([t, fs], i) => `<div class="sec">${i + 1}. ${t}</div><div class="grid" style="margin-top:0">${fs.map((x) => `<div class="fig"><span>${x[0]}${SIM_TIPS[x[0]] ? ` <button class="info" data-tip="${x[0]}" aria-label="What is ${x[0]}?">i</button>` : ""}</span><b>${x[1]}</b></div>`).join("")}</div>`).join("")}
      <div class="sec">${groups.length + 1}. 20-year view</div>${simTenYears(s, P, c)}`;
  };

  // Make the fields react when you type
  function bindInputs(el) {
    el.querySelectorAll("input[data-k]").forEach(
      (inp) =>
        (inp.oninput = () => {
          const k = inp.dataset.k;
          s[k] = readSimField(inp);
          draw();
          saveSim(s, k, id);
        }),
    );
  }

  // ---- Make the buttons work
  bindInputs(root);
  $("seg").onclick = (e) => {
    const b = e.target.closest("[data-v]");
    if (b) {
      s.sale = b.dataset.v;
      draw();
      saveSim(s, "sale", id);
    }
  };
  $("abt").onclick = () => {
    s.abat = !s.abat;
    draw();
    saveSim(s, "abat", id);
  };

  // Open the empty tab right at the tap: the browser would block it if we waited for the PDF.
  // The PDF tool is loaded in advance, so the button reacts fast.
  $("simPdf").onclick = () => {
    const win = isStandalone() ? null : window.open("", "_blank");
    simPDF(s, o, win);
  };
  loadJsPDF().catch(() => {});

  // Taps on the ⓘ buttons
  $("roi").onclick = $("simout").onclick = (ev) => {
    const b = ev.target.closest("[data-tip]");
    if (b) simTip(b.dataset.tip);
  };
  $("simLink").onchange = (e) => {
    setReview("_sim", { linked: e.target.value || null }, true);
    simView();
  };

  // "Open listing" button: go back to Homes and open this home
  if (o)
    $("simOpen").onclick = () => {
      mode = "home";
      store.set("ds_mode", mode);
      render();
      detailHome(o.id);
    };
  draw();
}
