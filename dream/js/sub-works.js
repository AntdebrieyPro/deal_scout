/*
  SUB-WORKS: the sub-categories of a line of works. Example: Windows = front windows + rear windows.

  The form shows only the ones you chose. "+ Add sub-category" opens the list of names.

  They are saved inside the line, so they stay with it:
    subs: { id, name, amount, isOwn }     isOwn = true when you typed the name yourself

  Which amount counts for the line: the total you typed. Without one, the sum of the sub-categories.
  Why not always the sum: you guess 25,000 for all the windows, then detail only the front ones,
  12,000. With the sum, the budget and Finance would suddenly look 13,000 cheaper.

  Short names: id = the id of the works simulation, sub = one sub-category.
*/

// The names to choose from. Only names, without any price.
// The names on the left are the ones of WORKS_IDEAS in works.js.
const SUB_IDEAS = {
  "Roof and insulation": [
    "Scaffolding",
    "Roof structure",
    "Roof covering",
    "Insulation",
    "Gutters and zinc work",
    "Roof windows",
    "Chimney",
  ],
  Façade: [
    "Scaffolding",
    "Cleaning",
    "Repairs and joints",
    "Insulation",
    "Render or cladding",
    "Painting",
    "Balcony and ironwork",
  ],
  Windows: [
    "Front windows",
    "Rear windows",
    "Front door",
    "Doors to garden or terrace",
    "Shutters and blinds",
    "Removing the old ones",
    "Finishing around the windows",
  ],
  Electricity: [
    "Fuse box",
    "Wiring",
    "Sockets and switches",
    "Lighting",
    "Doorbell and internet",
    "Solar panels",
    "Inspection certificate",
  ],
  "Plumbing and heating": [
    "Water pipes",
    "Drains",
    "Boiler or heat pump",
    "Radiators or floor heating",
    "Hot water",
    "Ventilation",
    "Gas or water inspection",
  ],
  Kitchen: [
    "Cabinets",
    "Worktop",
    "Appliances",
    "Sink and tap",
    "Extractor hood",
    "Wall tiles",
    "Removing the old kitchen",
  ],
  Bathroom: [
    "Shower or bath",
    "Toilet",
    "Washbasin and furniture",
    "Taps",
    "Tiles",
    "Waterproofing",
    "Removing the old bathroom",
  ],
  "Floors and paint": [
    "Removing the old floors",
    "Levelling the floor",
    "Wooden floors",
    "Tiled floors",
    "Stairs",
    "Plastering",
    "Paint",
  ],
  "Splitting into units": [
    "Walls and doors",
    "Sound insulation",
    "Fire safety",
    "Separate meters",
    "Separate entrances",
    "Letterboxes and doorbells",
  ],
  "Architect and permits": [
    "Architect",
    "Structural engineer",
    "Permit costs",
    "Energy (PEB) advisor",
    "Safety coordinator",
    "Surveyor",
  ],
};

// The names to choose from for this line of works. Workforce is always the last one.
// Works that you named yourself get Materials and Workforce.
function subIdeas(lineName) {
  const wanted = simpleText(lineName).trim();
  const known = Object.keys(SUB_IDEAS).find((name) => simpleText(name) === wanted);
  return [...(SUB_IDEAS[known] || ["Materials"]), "Workforce"];
}

// ---------- The amounts ----------
//
// The sub-categories of a line. Left out: "Other" while it is still completely empty.
const subsOf = (line) => (line.subs || []).filter((sub) => sub.amount || sub.name?.trim());

// Their sum. Example: 12,000 + 8,500 = 20,500
const subsTotal = (line) => sumAmounts(subsOf(line));

// The amount that counts for a line, everywhere in the app
const lineAmount = (line) => line.amount || subsTotal(line);

// How much the sub-categories are above the total you typed. 0 = they are not.
const aboveTotal = (line) => (line.amount ? Math.max(0, subsTotal(line) - line.amount) : 0);

// "1 sub-category" or "3 sub-categories"
const subsCount = (count) => `${count} ${count === 1 ? "sub-category" : "sub-categories"}`;

// ---------- The data ----------
//
// Add or change one sub-category
// "...line" (in changeLine) and "...old" keep what this version does not know.
function saveSub(id, lineId, sub) {
  const line = allLines(id).find((x) => x.id === lineId);
  if (!line) return;
  const subs = line.subs || [];
  const isKnown = subs.some((old) => old.id === sub.id);
  const next = isKnown
    ? subs.map((old) => (old.id === sub.id ? { ...old, ...sub } : old))
    : [...subs, sub];
  changeLine(id, lineId, { subs: subsOf({ subs: next }) });
}

function removeSub(id, lineId, subId) {
  const line = allLines(id).find((x) => x.id === lineId);
  if (line) changeLine(id, lineId, { subs: subsOf(line).filter((sub) => sub.id !== subId) });
}

// The names you can still choose for this line
function subChoices(line) {
  const chosen = subsOf(line).map((sub) => sub.name);
  return subIdeas(line.name).filter((name) => !chosen.includes(name));
}

// ---------- In the form of a line ----------
//
// One row: its name, or a field if it is one of your own, then the amount and a bin
function subRowHtml(sub) {
  const name = esc(sub.name);
  const title = sub.isOwn
    ? `<span class="unit"><input data-sub-name autocomplete="off"
        aria-label="Name of the sub-category" placeholder="Other" value="${name}" /></span>`
    : `<span>${name}</span>`;
  return `<div class="subRow" data-sub="${esc(sub.id)}">${title}
    <span class="unit"><input data-sub-amount inputmode="numeric" autocomplete="off"
      aria-label="Amount: ${name || "other"}" placeholder="–" value="${sub.amount ? sub.amount.toLocaleString("en-GB") : ""}" /><em>€</em></span>
    <button class="simDelete" data-sub-remove aria-label="Remove ${name || "this sub-category"}">${BIN}</button></div>`;
}

// The names to choose from, as buttons. "Other" is always the last one: you type its name yourself.
const subChoicesHtml = (line) =>
  [...subChoices(line), ""]
    .map((name) => `<button data-choose="${esc(name)}">+ ${esc(name || "Other")}</button>`)
    .join("");

// Under the rows: the sum, and what it means next to the total you typed
function subsSummary(line) {
  const missing = subsOf(line).filter((sub) => !sub.amount).length;
  const verb = missing === 1 ? "is" : "are";
  const warning = missing
    ? `<p class="warning">${subsCount(missing)} without an amount ${verb} not counted.</p>`
    : "";
  const sum = subsTotal(line);
  if (!sum) return warning;

  const row = (title, amount, look = "") =>
    `<div><dt>${title}</dt><dd class="${look}">${eurF(amount)}</dd></div>`;
  const above = aboveTotal(line);
  const left = line.amount ? Math.max(0, line.amount - sum) : 0;
  const useSum =
    above || left
      ? `<button class="addPart" data-use-sum>Use the sum instead of your total</button>`
      : "";
  const rule = line.amount
    ? "The total you typed counts, not the sum."
    : "You typed no total, so this sum counts.";
  return `<dl class="totals">${row("Sum of the sub-categories", sum)}
    ${left ? row("Not detailed yet", left) : ""}${above ? row("Above your total", above, "over") : ""}</dl>
    <p class="help">${rule}</p>${useSum}${warning}`;
}

// The whole part "Sub-categories". The list of names stays closed until you ask for it.
const subsHtml = (line) => `<h3>Sub-categories</h3>
  <div id="subRows">${subsOf(line).map(subRowHtml).join("")}</div>
  <button class="addPart" id="subAdd" aria-expanded="false">+ Add sub-category</button>
  <div class="statuses" id="subChoices" hidden></div>
  <div id="subsSummary">${subsSummary(line)}</div>`;

// The pale text in the field of the total when it is empty
const totalHint = (line) =>
  subsTotal(line) ? `${subsTotal(line).toLocaleString("en-GB")} (sum)` : "Not known yet";

// Show the sum again. Only that: with new rows, the keyboard would close while you type.
function refreshSubs(id, lineId) {
  const line = allLines(id).find((x) => x.id === lineId);
  $("lineAmount").placeholder = totalHint(line);
  $("subsSummary").innerHTML = subsSummary(line);
}

// Connect the fields and buttons of this part. Every change is saved at once.
function connectSubs(id, lineId) {
  const box = $("lineSubs");
  const lineNow = () => allLines(id).find((x) => x.id === lineId);

  box.oninput = (e) => {
    const row = e.target.closest("[data-sub]");
    const name = row.querySelector("[data-sub-name]"); // only for one of your own
    const amount = row.querySelector("[data-sub-amount]");
    if (e.target === amount) writeCommas(amount);
    saveSub(id, lineId, {
      id: row.dataset.sub,
      amount: readNumber(amount.value),
      ...(name ? { name: name.value, isOwn: true } : {}),
    });
    refreshSubs(id, lineId);
  };

  // Open or close the list of names
  function showChoices(isOpen) {
    $("subChoices").innerHTML = isOpen ? subChoicesHtml(lineNow()) : "";
    $("subChoices").hidden = !isOpen;
    $("subAdd").setAttribute("aria-expanded", isOpen);
    $("subAdd").textContent = isOpen ? "Close the list" : "+ Add sub-category";
  }

  // A name was chosen: it gets its row. The list stays open, so that you can choose several.
  // Other is different: the list closes, because you type its name first.
  function choose(name) {
    const sub = { id: newId(), name, amount: null, ...(name ? {} : { isOwn: true }) };
    if (name) saveSub(id, lineId, sub);
    $("subRows").insertAdjacentHTML("beforeend", subRowHtml(sub));
    showChoices(Boolean(name));
    if (!name) $("subRows").lastElementChild.querySelector("[data-sub-name]").focus();
    refreshSubs(id, lineId);
  }

  function remove(row) {
    const hasAmount = readNumber(row.querySelector("[data-sub-amount]").value);
    if (hasAmount && !confirm("Remove this sub-category? This cannot be undone.")) return;
    removeSub(id, lineId, row.dataset.sub);
    row.remove();
    if (!$("subChoices").hidden) showChoices(true); // its name can be chosen again
    refreshSubs(id, lineId);
  }

  box.onclick = (e) => {
    const chosen = e.target.closest("[data-choose]");
    if (chosen) choose(chosen.dataset.choose);
    else if (e.target.closest("#subAdd")) showChoices($("subChoices").hidden);
    else if (e.target.closest("[data-sub-remove]")) remove(e.target.closest("[data-sub]"));
    else if (e.target.closest("[data-use-sum]")) {
      changeLine(id, lineId, { amount: null });
      $("lineAmount").value = "";
      refreshSubs(id, lineId);
    }
  };
}
