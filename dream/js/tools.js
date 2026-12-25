/*
  TOOLS: small building blocks that several pages of Dream use: buttons, fields and switches.
  The tools that both apps share are in js/core/helpers.js.
*/

// ---------- Drawing a page ----------
//
// What each box shows now: its id, and the HTML we put in it
const shownHtml = {};

// Put HTML in a box, but only when it changed. Out: true if it was replaced.
// Why: when you come back to the app, your data loads again and the page is redrawn. If nothing
// changed, replacing it would make all the photos again, and could lose the tap of your finger.
function setHtml(id, html) {
  if (shownHtml[id] === html) return false;
  shownHtml[id] = html;
  $(id).innerHTML = html;
  return true;
}

// ---------- Buttons ----------
//
// Connect the buttons inside a box. action gets the button that was tapped.
// Example: onTap($("finance"), "[data-works]", () => openPage("works"))
function onTap(box, selector, action) {
  box.querySelectorAll(selector).forEach((button) => {
    button.onclick = () => action(button);
  });
}

// Show which buttons of a box are chosen. isChosen = the test for one button.
// Example: showChosen($("sort"), "button", (b) => b.dataset.s === sort)
function showChosen(box, selector, isChosen) {
  box.querySelectorAll(selector).forEach((b) => b.setAttribute("aria-pressed", isChosen(b)));
}

// ---------- Ids ----------
//
// A new id, made from the time and a random number, so it is never used twice
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- Parts of a form ----------
//
// One field of a form: its title, and what you type. settings = the attributes of the field,
// such as its id. unit = shown at the right, for example "€".
const textField = (title, settings, value, unit = "") => `<label class="field"><span>${title}</span>
  <span class="unit"><input ${settings} autocomplete="off" value="${esc(value)}" />${unit && `<em>${unit}</em>`}</span></label>`;

// A field for a date or a time. type = "date" or "time". Always fill it with connectDate.
const dateField = (title, id, type = "date") => textField(title, `id="${id}" type="${type}"`, "");

// Put the value in that field, and say what to do when it changes. An emptied field gives "".
// Why the value is not written in the HTML: "Reset" in the calendar of an iPhone goes back to the
// value of the HTML. With the date in there, it came back each time and could never be emptied.
function connectDate(id, value, onChange) {
  $(id).value = value || "";
  $(id).oninput = (e) => onChange(e.target.value);
}

// An on/off switch with its text
const onOffSwitch = (id, title, isOn) =>
  `<button class="onOff" id="${id}" role="switch" aria-checked="${Boolean(isOn)}"><span>${title}</span><i></i></button>`;
