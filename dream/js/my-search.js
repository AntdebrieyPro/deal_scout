/*
  MY SEARCH: the panel where you choose your needs. It opens from the top of Find.
  How a home is compared with them is in needs.js.

  Every change is saved at once, like the notes: there is no Save button to forget.
*/

// Change your needs. Example: changeNeeds({ minArea: 120 })
const changeNeeds = (change) => setReview(NEEDS_KEY, change, true);

// Add a choice to a list of your needs, or remove it if it was already chosen.
// Example: toggleNeed("types", "House")
function toggleNeed(list, name) {
  const chosen = myNeeds()[list];
  const isChosen = chosen.includes(name);
  changeNeeds({ [list]: isChosen ? chosen.filter((n) => n !== name) : [...chosen, name] });
}

// The number fields: [name of the need, title, text when empty, how to read what you type]
const NUMBER_FIELDS = [
  ["maxPrice", "Highest price, in €", "No limit", readPrice],
  ["minArea", "Smallest living area, in m²", "Any", readNumber],
  ["minBedrooms", "Fewest bedrooms", "Any", readNumber],
];

// A number as shown in a field. Example: 700000 -> "700,000". Empty if there is none.
const fieldText = (number) => (number ? number.toLocaleString("en-GB") : "");

// One number field with its title. inputmode opens the number keyboard on the phone.
const numberField = ([need, title, empty]) => `<label for="${need}">${title}</label>
  <input id="${need}" data-need="${need}" inputmode="numeric" autocomplete="off"
    placeholder="${empty}" value="${fieldText(myNeeds()[need])}" />`;

// A row of buttons. list = the need they belong to, names = the choices.
const choiceButtons = (list, names) =>
  `<div class="statuses" role="group">${names
    .map((name) => `<button data-list="${list}" data-name="${esc(name)}">${esc(name)}</button>`)
    .join("")}</div>`;

// Show which buttons are chosen, without redrawing the panel (it would jump to the top)
function refreshSearch() {
  const needs = myNeeds();
  $("mySearch")
    .querySelectorAll("[data-list]")
    .forEach((b) => b.setAttribute("aria-pressed", needs[b.dataset.list].includes(b.dataset.name)));
  $("twoUnits").setAttribute("aria-pressed", Boolean(needs.twoUnits));
}

// Open the panel
function openMySearch() {
  if (!isLoaded()) return toast("Still loading, try again in a moment");
  const communes = communeChoices();
  openSheet(`<div id="mySearch"><h2>My search</h2>
    <p class="muted">Each home shows how many of your needs it meets. No home is hidden, and an empty need is not counted. This does not change what the scout looks for every morning.</p>
    ${NUMBER_FIELDS.map(numberField).join("")}
    <h3>Type</h3>${choiceButtons("types", TYPE_CHOICES)}
    <h3>Units</h3>
    <div class="statuses"><button id="twoUnits">At least 2 units</button></div>
    ${communes.length ? `<h3>Communes</h3>${choiceButtons("communes", communes)}` : ""}
    <h3>Neighbourhoods</h3>
    <p class="muted">Named in the listing, or up to ${AREA_METRES} m from the centre. One of your places is enough.</p>
    ${choiceButtons("areas", AREA_CHOICES)}
    <button class="btn" id="searchDone">Show the homes</button></div>`);

  // Tap on a button: choose it, or remove it
  $("mySearch").onclick = (e) => {
    const b = e.target.closest("[data-list]");
    if (b) toggleNeed(b.dataset.list, b.dataset.name);
    if (e.target.closest("#twoUnits")) changeNeeds({ twoUnits: !myNeeds().twoUnits });
    refreshSearch();
  };

  // Typing a number: save at each letter, and write it neatly once you leave the field
  for (const [need, , , read] of NUMBER_FIELDS) {
    $(need).oninput = (e) => changeNeeds({ [need]: read(e.target.value) });
    $(need).onchange = (e) => (e.target.value = fieldText(myNeeds()[need]));
  }
  $("searchDone").onclick = closeSheet;
  refreshSearch();
}
