/*
  TOOLS: small building blocks that several pages of Dream use: buttons, fields and switches.
  The tools that both apps share are in js/core/helpers.js.
*/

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

// ---------- Parts of a form ----------
//
// One field of a form: its title, and what you type. settings = the attributes of the field,
// such as its id. unit = shown at the right, for example "€".
const textField = (title, settings, value, unit = "") => `<label class="field"><span>${title}</span>
  <span class="unit"><input ${settings} autocomplete="off" value="${esc(value)}" />${unit && `<em>${unit}</em>`}</span></label>`;

// An on/off switch with its text
const onOffSwitch = (id, title, isOn) =>
  `<button class="onOff" id="${id}" role="switch" aria-checked="${Boolean(isOn)}"><span>${title}</span><i></i></button>`;
