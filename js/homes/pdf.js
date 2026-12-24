/*
  PDF: builds the one-page A4 report of a simulation, on the phone, with a tool called jsPDF.
  gone-pdf.js also uses loadJsPDF, isStandalone and showPDF from this file.

  A PDF is drawn like on paper: you give the position of each text and each box.
    x goes from left to right, y from TOP to BOTTOM, in points (an A4 page is 595 x 842)
    y is also the "pen": after each block we move it down

  The figures come from simulator-math.js. The report must stay on ONE page.
  The PDF font cannot print every character: no arrows, no ✓.
*/

// Load the jsPDF tool from the internet, only once. If it fails, the next try starts again.
function loadJsPDF() {
  if (window.jspdf) return Promise.resolve(window.jspdf.jsPDF);
  return (
    loadJsPDF.p ||
    (loadJsPDF.p = new Promise((res, rej) => {
      const sc = document.createElement("script");
      sc.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
      sc.onload = () => res(window.jspdf.jsPDF);
      sc.onerror = () => {
        loadJsPDF.p = null;
        sc.remove();
        rej(new Error("PDF tool could not load"));
      };
      document.head.appendChild(sc);
    }))
  );
}

// true when the app was opened from the iPhone home screen (not in a browser tab)
const isStandalone = () =>
  navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;

// Build the PDF and show it.
// In: s = inputs, o = linked listing (or null), win = the empty tab opened in advance (or null).
async function simPDF(s, o, win) {
  let J;
  try {
    J = await loadJsPDF();
  } catch (err) {
    if (win) win.close();
    toast("Check your connection: " + err.message);
    return;
  }

  // Ways to write figures: e = amount, pc = percentage, sg = amount with its + or - sign
  const e = (v) => (v < 0 ? "-" : "") + "€" + Math.round(Math.abs(v)).toLocaleString("en-GB");
  const pc = (v) => (+v).toLocaleString("en-GB", { maximumFractionDigits: 2 }) + "%";
  const sg = (v) => (v < -0.5 ? "-" + e(-v) : v > 0.5 ? "+" + e(v) : "€0");

  // The figures, then the page: W = width, H = height, L and R = left and right edge of the content
  const P = s.bid;
  const c = simFull(s, P);
  const mb = maxBid(s);
  const doc = new J({ unit: "pt", format: "a4" });
  const W = 595;
  const H = 842;
  const L = 36;
  const R = W - 36;
  let y = 0;

  // Colours, as [red, green, blue] from 0 to 255
  const NAVY = [15, 27, 45];
  const NAVY2 = [29, 43, 66];
  const INK = [20, 32, 46];
  const MUTED = [107, 114, 128];
  const LINE = [230, 224, 212];
  const BEIGE = [244, 241, 234];
  const CARD = [255, 253, 248];
  const ACC = [200, 116, 58];
  const AMBER = [199, 154, 43];
  const GREEN = [47, 125, 91];
  const RED = [181, 71, 58];
  const PEACH = [240, 178, 122];
  const MINT = [159, 216, 184];

  // Drawing tools. font: size, bold or not, colour of the next text
  const font = (sz, b, col) => {
    doc.setFont("helvetica", b ? "bold" : "normal");
    doc.setFontSize(sz);
    doc.setTextColor(...(col || INK));
  };
  const col = (v) => (v < -0.5 ? RED : GREEN);

  // page: paint the background
  const page = () => {
    doc.setFillColor(...BEIGE);
    doc.rect(0, 0, W, H, "F");
  };

  // footer: the small print at the bottom
  const footer = (n) => {
    font(7.5, false, MUTED);
    doc.text(
      "Estimates only. Biddit fee scale: Brussels sale conditions, art. 25. First-home allowance: no duties on the first €200,000 if the total price is at most €600,000. Check with your notary, bank and architect.",
      L,
      H - 24,
      { maxWidth: R - L - 110 },
    );
    doc.text(appName() + " · page " + n, R, H - 24, { align: "right" });
  };

  // need: start a new page if a block of height h does not fit (this should not happen)
  let pg = 1;
  const need = (h) => {
    if (y + h > H - 44) {
      footer(pg);
      doc.addPage();
      pg++;
      page();
      y = 36;
    }
  };

  // card: a white box with round corners, of height h
  const card = (h, fill) => {
    doc.setFillColor(...(fill || CARD));
    doc.setDrawColor(...LINE);
    doc.roundedRect(L, y, R - L, h, 10, 10, "FD");
  };
  page();

  // ---- header band: listing name + reference
  const ref = o ? o.ref || o.reference || o.id : null;
  doc.setFillColor(...NAVY);
  doc.roundedRect(L, 28, R - L, 70, 10, 10, "F");
  font(7.5, true, PEACH);
  doc.text(appName().toUpperCase() + "  ·  LOAN SIMULATION", L + 14, 46);
  font(15, true, [244, 241, 234]);
  doc.text(o ? o.address || o.title : "Manual scenario", L + 14, 66, { maxWidth: R - L - 28 });
  font(8.5, false, [180, 186, 196]);
  doc.text(
    [
      ref ? "Ref. " + ref : null,
      `Bid ${e(P)}`,
      s.sale === "auction" ? "Biddit auction" : "Private sale",
      new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
    ]
      .filter(Boolean)
      .join("  ·  "),
    L + 14,
    84,
  );
  y = 108;

  // ---- three key figures
  {
    const kw = (R - L - 16) / 3;
    const pct = (v) => (v == null ? "–" : v.toFixed(1) + "%");
    [
      ["Total project cost", e(c.total), "bid + duties + notary + works + mortgage deed"],
      ["Yearly ROI on cash", pct(c.r10Tot), ""],
      [
        "ROI 10 years",
        c.roi10 == null ? "–" : (c.roi10 > 0 ? "+" : "") + c.roi10.toFixed(0) + "%",
        "",
      ],
    ].forEach(([lab, val, sub], i) => {
      const x = L + i * (kw + 8);
      doc.setFillColor(...CARD);
      doc.setDrawColor(...LINE);
      doc.roundedRect(x, y, kw, 58, 10, 10, "FD");
      font(8, false, MUTED);
      doc.text(lab, x + 12, y + 16, { maxWidth: kw - 24 });
      font(17, true, i ? ACC : INK);
      doc.text(val, x + 12, y + 38);
      font(7.5, false, MUTED);
      doc.text(sub, x + 12, y + 50, { maxWidth: kw - 24 });
    });
    y += 70;
  }

  // ---- where the money goes (stacked bar)
  const parts = [
    ["Bid", P, NAVY],
    ["Registration duties", c.regC, ACC],
    ["Notary & fees", c.notC, AMBER],
    ["Works all-in", c.worksT, GREEN],
    ["Mortgage deed", c.deedC, [120, 130, 145]],
  ];
  const tot = parts.reduce((a, p) => a + Math.max(0, p[1]), 0) || 1;
  card(70);
  font(10, true);
  doc.text("Where the money goes", L + 14, y + 19);
  font(10, true);
  doc.text(e(tot), R - 14, y + 19, { align: "right" });
  let bx = L + 14;
  const bw = R - L - 28;
  parts.forEach(([n, v, cl], i) => {
    const w = (Math.max(0, v) / tot) * bw;
    doc.setFillColor(...cl);
    doc.rect(bx, y + 27, w, 10, "F");
    bx += w;
  });

  // The legend under the bar: a dot, a name, an amount and its share
  const lw = bw / parts.length;
  parts.forEach(([n, v, cl], i) => {
    const x = L + 14 + i * lw;
    doc.setFillColor(...cl);
    doc.circle(x + 4, y + 51, 3.5, "F");
    font(8, false, MUTED);
    doc.text(n, x + 12, y + 48);
    font(9.5, true);
    doc.text(e(v) + "  (" + Math.round((v / tot) * 100) + "%)", x + 12, y + 60);
  });
  y += 80;

  // ---- assumptions (compact, 3 columns)
  const asm = [
    ["Sale", s.sale === "auction" ? "Biddit auction" : "Private sale"],
    ["First-home allowance", s.abat ? "Yes" : "No"],
    ["Registration duties", pc(s.reg ?? 12.5)],
    ["Notary & fees", pc(c.notPct) + (s.sale === "auction" && s.notaryA == null ? " (scale)" : "")],
    ["Property tax", e(s.tax) + "/y"],
    ["Insurance", e(s.ins) + "/y"],
    ["Energy in works", e(s.util) + "/mo"],
    ["Vacancy", pc(s.vac || 0)],
    ["Bank rate", pc(s.rate) + "/y"],
    ["Bank loan", s.years + " years"],
    ["Family loan", s.famY + " years, " + pc(s.famRate || 0)],
    ["Mortgage deed", pc(s.deed) + " of loan"],
    ["Value growth", pc(s.grow || 0) + "/y"],
    ["Rent & cost indexation", pc(s.idx || 0) + "/y"],
    ["Stock market (compare)", pc(s.stock || 0) + "/y"],
  ];
  const ah = 20 + Math.ceil(asm.length / 3) * 12.5;
  doc.setFillColor(236, 231, 221);
  doc.roundedRect(L, y, R - L, ah, 10, 10, "F");
  font(8, true, MUTED);
  doc.text("ASSUMPTIONS", L + 14, y + 16);
  const aw = (R - L - 28) / 3;
  asm.forEach(([k, v], i) => {
    const x = L + 14 + (i % 3) * aw;
    const yy = y + 30 + Math.floor(i / 3) * 12.5;
    font(8.5, false, MUTED);
    doc.text(k, x, yy);
    font(8.5, true);
    doc.text(String(v), x + aw - 12, yy, { align: "right" });
  });
  y += ah + 10;

  // ---- sections
  // The blocks of figures, without the ones already shown elsewhere on the page (drop)
  const gs = simGroups(s, c, P, mb, e, true);
  const drop = [
    "Total project cost",
    "Price + costs",
    "Maximum bid",
    "Works, all-in",
    "Yearly ROI on my cash",
  ];
  drop.push("Tax & insurance / year");
  gs.forEach(
    (g) =>
      (g[1] = g[1].filter(
        (x) =>
          !drop.includes(x[0]) &&
          !x[0].startsWith("You pay") &&
          !/^(Bank|Family) \/ month$/.test(x[0]),
      )),
  );
  const netRentY = c.revY - c.vacY - c.running * 12;

  // Each section: [title, figures, total shown on the right of the title]
  const out = [
    [gs[0][0], gs[0][1], e(P + c.fees)],
    [gs[1][0], gs[1][1], e(c.worksT)],
    [
      "Rent & returns",
      gs[2][1],
      "Yearly ROI on cash " + (c.r10Tot == null ? "–" : c.r10Tot.toFixed(1) + "%"),
    ],
    [
      "Monthly payments",
      [
        ["Bank loan / month", e(-c.pay)],
        ["Family loan / month", e(-c.famPay)],
        ["Property tax / month", e(-s.tax / 12)],
        ["Insurance / month", e(-s.ins / 12)],
        ["Vacancy / month", e(-(c.vacY / 12))],
        ["Energy & water (works only)", e(-s.util)],
        ["Rent / month", e(s.coloc)],
        ["Tax & insurance / year", e(-c.running * 12)],
        ["You pay / year once rented", e(-c.after * 12)],
      ],
      "No rent " + sg(-c.y1) + "   ·   With rent " + sg(-c.after) + "  / month",
    ],
    [gs[3][0], gs[3][1], e(c.total)],
  ];
  out.splice(2, 0, out.pop()); // financing as section 3

  // Draw each section: a numbered circle, the title, the total, then the figures in 2 columns
  out.forEach(([t, fs, tt], i) => {
    const rows = Math.ceil(fs.length / 2);
    const h = 32 + rows * 13.2;
    need(h + 8);
    card(h);
    doc.setFillColor(...ACC);
    doc.circle(L + 22, y + 15, 7.5, "F");
    font(9, true, [255, 255, 255]);
    doc.text(String(i + 1), L + 22, y + 18.3, { align: "center" });
    font(10.5, true);
    doc.text(t, L + 36, y + 19);
    font(10, true, ACC);
    doc.text(tt, R - 14, y + 19, { align: "right" });
    doc.setDrawColor(...LINE);
    doc.line(L + 14, y + 26, R - 14, y + 26);
    const hw = (R - L - 28 - 20) / 2;
    fs.forEach(([k, v], j) => {
      const x = L + 14 + (j % 2) * (hw + 20);
      const yy = y + 39 + Math.floor(j / 2) * 13.2;
      font(8.8, false, MUTED);
      doc.text(k, x, yy);
      const neg = /^-/.test(String(v));
      font(9.5, true, neg ? RED : INK);
      doc.text(String(v), x + hw, yy, { align: "right" });
    });
    y += h + 8;
  });
  footer(pg);

  // Make the file. Its name keeps only letters, numbers and simple signs.
  const name =
    ("Loan simulation " + (o ? o.title : "manual"))
      .replace(/[^\p{L}\p{N} ._-]/gu, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) + ".pdf";
  showPDF(doc, name, win);
}

// Show a finished PDF. In: the jsPDF document, the file name, the empty tab opened earlier (or null).
function showPDF(doc, name, win) {
  const file = new File([doc.output("blob")], name, { type: "application/pdf" });
  const url = URL.createObjectURL(file);

  // In a browser: show it in the tab opened earlier. In the home-screen app: use our own viewer.
  if (win && !win.closed) {
    win.location.href = url;
    return;
  }
  pdfViewer(url, file, name);
}

// Show the PDF full screen inside the app, with Close and Share buttons.
// The pages are drawn by pdf-pages.js.
function pdfViewer(url, file, name) {
  const v = document.createElement("div");
  v.className = "pdfv";
  v.innerHTML = `<div class="pdfbar"><button id="pdfX">✕ Close</button><span>${esc(name)}</span><button id="pdfS">Share</button></div><div class="pdfscroll"><p>Loading…</p><div class="pdfpages"></div></div>`;
  document.body.appendChild(v);
  const message = v.querySelector("p");
  const scroller = v.querySelector(".pdfscroll");
  const box = v.querySelector(".pdfpages");
  box.onclick = (e) => zoomPdf(scroller, box, e);
  drawPdfPages(file, box)
    .then(() => (message.textContent = "Tap a page to zoom"))
    .catch(
      () => (message.textContent = "The pages could not be shown. Tap Share to open the PDF."),
    );
  v.querySelector("#pdfX").onclick = () => {
    v.remove();
    URL.revokeObjectURL(url);
  };
  v.querySelector("#pdfS").onclick = async () => {
    try {
      // Use the phone's Share menu if it exists, otherwise download the file
      if (navigator.canShare && navigator.canShare({ files: [file] }))
        await navigator.share({ files: [file], title: name });
      else {
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        a.click();
      }
    } catch (e) {}
  };
}
