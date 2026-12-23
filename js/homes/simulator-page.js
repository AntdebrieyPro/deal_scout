/*
  SIMULATOR PAGE: the Simulator tab. It shows the inputs, and redraws the results as you type.
  The calculations are in simulator-math.js.

  How it works:
    simView()  builds the page once, with all the input fields
    draw()     recalculates and refreshes the results, after every change
    save()     saves the input you changed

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
  // The linked listing: L = its id, o = the listing itself
  const L = rv("_sim").linked;
  const o = L ? props.find((x) => x.id === L) : null;
  const id = o ? o.id : null;

  // Your inputs: those of the linked home, or your manual figures
  let s = o ? simState(o) : { ...SIM0, ...(rv("_finance").sim || {}), ...(rv("_sim").sim || {}) };

  // Inputs in euros. They are shown with commas, such as 800,000.
  const MONEY = ["own", "fam", "cap", "bid", "works", "grant", "tax", "ins", "util", "coloc"];

  // How to write a value inside its field
  const fmtIn = (k, v) =>
    v == null ? "" : MONEY.includes(k) ? Math.round(v).toLocaleString("en-GB") : v;

  // The unit shown at the right of each field
  const UNIT = {
    bid: "€",
    works: "€",
    grant: "€",
    own: "€",
    fam: "€",
    coloc: "€/mo",
    rent: "€/mo",
    util: "€/mo",
    cap: "€/mo",
    tax: "€/y",
    ins: "€/y",
    reg: "%",
    vac: "%",
    notary: "%",
    notaryA: "%",
    cont: "%",
    deed: "%",
    famRate: "%/y",
    grow: "%/y",
    idx: "%/y",
    stock: "%/y",
    rate: "%/y",
    wm: "months",
    famY: "years",
    years: "years",
  };

  // HTML of one field: box = the field and its unit, f = the same with a title above
  const box = (k, attrs) =>
    `<div class="unit"><input data-k="${k}" ${attrs}><em>${UNIT[k] || ""}</em></div>`;
  const f = (k, l) =>
    `<div><label>${l}</label>${box(k, `inputmode="${MONEY.includes(k) ? "numeric" : "decimal"}" value="${fmtIn(k, s[k])}"`)}</div>`;

  // Homes you can link, best score first. Left out by status: Passed, Sold / gone and Unverified,
  // except the linked one. A gone home that you shortlisted stays, for example after an auction.
  const opts = props
    .filter((x) => !CLOSED.includes(statusOf(x)) || x.id === L)
    .sort((a, b) => (score(b) ?? 0) - (score(a) ?? 0));

  // The page, from top to bottom. The empty boxes (simhead, roi, simout) are filled by draw().
  const root = $("list");
  simBuilt = L || "";
  root.innerHTML = `<div style="padding-top:12px"><label style="margin-top:0">Linked listing</label>
   <select id="simLink" style="width:100%;font:inherit;border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:var(--card);color:var(--ink);-webkit-appearance:none;appearance:none">
     <option value="">Not linked · manual figures</option>${opts.map((x) => `<option value="${esc(x.id)}" ${x.id === L ? "selected" : ""}>${esc(x.title)}${x.price ? " · " + eur(x.price) : ""}</option>`).join("")}</select>
</div>
   <div class="simhead" id="simhead"></div>
   <div style="display:flex;gap:8px;margin:-4px 0 12px">${o ? `<button class="btn ghost" id="simOpen" style="margin:0;padding:8px;font-size:13px;flex:1">Open listing</button>` : ""}<button class="btn ghost" id="simPdf" style="margin:0;padding:8px;font-size:13px;flex:1">Open PDF</button></div>
   <div class="sec">${o ? "This property" : "The property"}</div>
   <div class="sg">${f("bid", "Bid / price")}${f("works", "Works incl. architect & VAT")}${f("coloc", "Expected rent once rented")}${f("vac", "Vacancy (vide locatif)")}${f("wm", "Works duration")}</div>
   <label>Type of sale</label><div class="seg" id="seg"><button data-v="auction">Biddit auction</button><button data-v="private">Private sale</button></div>
   <div class="sg" style="margin-top:10px">${f("reg", "Registration duties")}<div id="notaryBox"></div></div>
   <div class="help" id="notaryHelp"></div>
   <div class="toggle" id="abt"><span>First home: registration allowance</span><div class="sw"></div></div>
   <div class="help">€200k with no registration duties if the price is ≤ €600k and it becomes your main residence. Above €600k you lose all of it.</div>
   <div class="sec">Works & running costs</div>
   <div class="sg">${f("cont", "Contingency (of works)")}${f("grant", "Renovation grants expected")}${f("tax", "Property tax")}${f("ins", "Insurance")}${f("util", "Energy & water during works")}</div>
   <div class="sec">Your finances · shared by all homes</div>
   <div class="sg">${f("own", "Own cash")}<div></div>${f("fam", "Family loan")}${f("famY", "Family loan length")}${f("rate", "Bank rate")}${f("years", "Bank loan length")}${f("cap", "Max bank payment")}${f("deed", "Mortgage deed costs (of loan)")}${f("famRate", "Family loan rate")}${f("grow", "Property value growth")}${f("idx", "Rent & cost indexation")}${f("stock", "Stock market return (to compare)")}</div>
   <div class="grid" id="roi" style="margin-top:12px"></div>
   <h2 style="margin:26px 0 0">Executive summary</h2>
   <div id="simout"></div>
   <div class="src" style="margin-bottom:10px">Estimates only. Fee scale: Biddit Brussels sale conditions; check the abattement, the loan and the works budget with your notary, bank and architect. Your figures are saved in your private data repo.</div>`;

  // Recalculate everything and refresh the results
  const draw = () => {
    const P = s.bid;
    const c = simFull(s, P);
    const mb = maxBid(s);

    // cliff = true just above €600,000: bidding exactly €600,000 would cost less in total,
    // because of the allowance you lose
    const cliff =
      s.abat && P > ABAT_CAP && P <= ABAT_CAP + (ABAT_BASE * ((s.reg ?? 12.5) / 100)) / 0.865;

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

    // How to write a return: pct = with one decimal, roiTxt = with a + sign and no decimal
    const pct = (v) => (v == null ? "–" : v.toFixed(1) + "%");
    const roiTxt = (v) => (v == null ? "–" : (v > 0 ? "+" : "") + v.toFixed(0) + "%");

    // The 12 boxes above the executive summary
    $("roi").innerHTML = [
      ["Net rent / year", eurF(c.netRent)],
      ["Value growth / year", eurF(c.growth)],
      ["Net rental yield", c.netYield.toFixed(1) + "%"],
      ["Cash in, 10 years", eurF(c.p10.totCash)],
      ["Cash after 10 years", eurF(c.p10.ourEnd)],
      ["Gain, 10 years", eurF(c.p10.totGain)],
      ["ROI 10 years", roiTxt(c.roi10)],
      ["Yearly ROI on cash", pct(c.r10Tot) + " /y"],
      [
        "Stocks at " + +c.stock + "%, 10 years",
        roiTxt((Math.pow(1 + c.stock / 100, 10) - 1) * 100),
      ],
      ["My cash in, 10 years", eurF(c.p10.myCash)],
      ["My gain, 10 years", eurF(c.p10.gain)],
      ["Yearly ROI on my cash", pct(c.r10My) + " /y"],
    ]
      .map((x) =>
        !x
          ? "<div></div>"
          : `<div class="fig"><span>${x[0]}${SIM_TIPS[x[0]] ? ` <button class="info" data-tip="${x[0]}" aria-label="What is ${x[0]}?">i</button>` : ""}</span><b>${x[1]}</b></div>`,
      )
      .join("");

    // Warnings. ltv = bank loan as a % of price + works, upfront = costs due at the purchase.
    const ltv = P + c.worksT > 0 ? (c.bank / (P + c.worksT)) * 100 : 0;
    const upfront = c.fees + c.deedC;
    const warn = [
      ltv > 90
        ? `<b>Bank loan is ${ltv.toFixed(0)}% of price + works.</b> Belgian banks usually lend at most about 90% of the property's value, so they may refuse this as entered.`
        : "",
      s.own < upfront
        ? `<b>Your own cash (${eurF(s.own)}) doesn't cover the duties, notary and mortgage deed (${eurF(upfront)}).</b> Banks usually require these to be paid from your own funds.`
        : "",
    ].filter(Boolean);

    // The executive summary: warnings, the four blocks, then the 20-year table
    $("simout").innerHTML =
      `${warn.map((w) => `<div class="note w">${w}</div>`).join("")}${cliff ? `<div class="note w"><b>Allowance cliff:</b> at ${eurF(P)} you lose the €${((ABAT_BASE * (s.reg ?? 12.5)) / 100000).toFixed(0)}k allowance. Bidding exactly ${eurF(ABAT_CAP)} is cheaper overall.</div>` : ""}
      ${groups.map(([t, fs], i) => `<div class="sec">${i + 1}. ${t}</div><div class="grid" style="margin-top:0">${fs.map((x) => `<div class="fig"><span>${x[0]}${SIM_TIPS[x[0]] ? ` <button class="info" data-tip="${x[0]}" aria-label="What is ${x[0]}?">i</button>` : ""}</span><b>${x[1]}</b></div>`).join("")}</div>`).join("")}
      <div class="sec">${groups.length + 1}. 20-year view</div>${simTenYears(s, P, c)}`;
  };

  // Save after a change to input k: in your shared finances, or with this home only
  const save = (k) => {
    if (FIN_KEYS.includes(k)) {
      const fin = {};
      FIN_KEYS.forEach((x) => (fin[x] = s[x]));
      setReview("_finance", { sim: fin }, true);
    } else {
      const own = {};
      Object.keys(SIM0)
        .filter((x) => !FIN_KEYS.includes(x))
        .forEach((x) => (own[x] = s[x]));
      setReview(id || "_sim", { sim: own }, true);
    }
  };

  // Make the fields react when you type
  function bindInputs(el) {
    el.querySelectorAll("input[data-k]").forEach(
      (inp) =>
        (inp.oninput = () => {
          const k = inp.dataset.k;
          let v;
          if (MONEY.includes(k)) {
            // keep digits only, then show 8,000 / 800,000 and put the cursor back after the same digit
            const pos = inp.selectionStart ?? inp.value.length;
            const before = inp.value.slice(0, pos).replace(/\D/g, "").length;
            const d = inp.value.replace(/\D/g, "");
            v = d ? parseInt(d, 10) : NaN;
            const out = d ? v.toLocaleString("en-GB") : "";
            if (out !== inp.value) {
              inp.value = out;
              let i = 0;
              let n = 0;
              while (i < out.length && n < before) {
                if (/\d/.test(out[i])) n++;
                i++;
              }
              try {
                inp.setSelectionRange(i, i);
              } catch (e) {}
            }
          } else {
            // Other numbers: accept "3,5" and "3.5", and read "1.200" as 1200
            let t = inp.value.replace(/[\s€%]/g, "");
            t = /^\d{1,3}([.,]\d{3})+$/.test(t) ? t.replace(/[.,]/g, "") : t.replace(",", ".");
            v = parseFloat(t);
          }

          // Not a number: use 0 (or null = automatic, for the Biddit notary field)
          s[k] = isFinite(v) ? v : k === "notaryA" ? null : 0;
          draw();
          save(k);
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
      save("sale");
    }
  };
  $("abt").onclick = () => {
    s.abat = !s.abat;
    draw();
    save("abat");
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
