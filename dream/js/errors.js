/*
  ERRORS: says it on the screen when something in the app does not work.
  This file loads before all the others, so it also sees that another file is missing.

  Why: a page can look perfect while its buttons are dead, for example when one file did not arrive
  on the phone just after a new version. Closing and opening the app, or the button, solves that.
*/

// The text for one problem, or nothing if it is not a problem of the app.
// In: the event of the browser. Out, for example: "quotes.js did not load."
function problemText(event) {
  const nameOf = (address) => address.split("/").pop().split("?")[0];

  // A file did not load. Photos and the map have their own message, or need none.
  const element = event.target;
  if (element?.tagName) {
    const address = element.src || element.href || "";
    const isOurs = address.startsWith(location.origin);
    const isCode = element.tagName === "SCRIPT" || element.tagName === "LINK";
    return isOurs && isCode ? `${nameOf(address)} did not load.` : "";
  }

  // A mistake in the code: which one, and where. Without a file, it does not come from the app.
  if (!event.filename?.startsWith(location.origin)) return "";
  return `${event.message} (${nameOf(event.filename)}, line ${event.lineno})`;
}

// Show the first problem at the top of the page. The next ones are usually caused by it.
function showProblem(event) {
  const text = problemText(event);
  const box = document.getElementById("problem");
  if (!text || !box || !box.hidden) return;
  box.hidden = false;
  document.getElementById("problemText").textContent = text;
  document.getElementById("problemReload").onclick = () => location.reload();
}

// true: also hear about files that did not load, which the browser only tells their own element
window.addEventListener("error", showProblem, true);
