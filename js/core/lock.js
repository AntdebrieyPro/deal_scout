/*
  LOCK: the PIN screen, the first-time setup and the Settings panel.

  First time:  showSetup (paste the token) -> choosePin (type the PIN twice) -> loadData
  After that:  showLock (type the PIN) -> tryUnlock -> loadData

  Uses seal, unseal and loadData from core/storage.js, and openSheet from core/panel.js.
*/

let entry = ""; // the digits typed so far
let firstPin = null; // the PIN typed the first time, when choosing a new one

// HTML of the number pad: 1 to 9, an empty space, 0 and delete
function pad() {
  return `<div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}</button>`).join("")}<span></span><button data-k="0">0</button><button class="ghost" data-k="del">⌫</button></div>`;
}

// Fill the first n of the 4 dots.
// state: "busy" makes them blink, "shake" shakes them (wrong PIN).
function setDots(n, state) {
  const d = $("dots");
  if (!d) return;
  d.querySelectorAll("i").forEach((x, i) => x.classList.toggle("f", i < n));
  d.classList.toggle("busy", state === "busy");
  if (state === "shake") {
    d.classList.remove("shake");

    // This odd line makes the browser restart the animation, even right after another shake
    void d.offsetWidth;
    d.classList.add("shake");
  }
}

// true while the PIN is being checked: extra taps are ignored
let padBusy = false;

// Make the number pad work. onFull = what to run once 4 digits are typed.
function bindPad(onFull) {
  const p = $("lock").querySelector(".pad");
  p.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("[data-k]");
    if (!b || padBusy) return;
    e.preventDefault();
    b.classList.add("down");
    setTimeout(() => b.classList.remove("down"), 120);
    if (navigator.vibrate) navigator.vibrate(8);
    const k = b.dataset.k;
    if (k === "del") entry = entry.slice(0, -1);
    else if (entry.length < 4) entry += k;
    setDots(entry.length);
    if ($("err") && k !== "del") $("err").textContent = "";
    if (entry.length === 4) onFull();
  });
}

// Run a slow task (fn) while the dots blink.
// The very short pause lets the screen show the dots before the work starts.
async function busy(fn) {
  padBusy = true;
  setDots(4, "busy");
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
  try {
    return await fn();
  } finally {
    padBusy = false;
  }
}

// HTML of the 4 dots, with the first n filled
function dots(n) {
  return `<div class="dots" id="dots">${[0, 1, 2, 3].map((i) => `<i class="${i < n ? "f" : ""}"></i>`).join("")}</div>`;
}

// Switch the page to "locked" style (true) or back to normal (false)
function lockUI(on) {
  document.documentElement.classList.toggle("locked", on);
  if (on) scrollTo(0, 0);
}

// Hide the PIN screen, and load your data
async function openApp() {
  $("lock").hidden = true;
  $("lock").innerHTML = "";
  lockUI(false);
  await loadData();
}

// Show the PIN screen
function showLock() {
  entry = "";
  lockUI(true);
  $("lock").hidden = false;
  $("lock").innerHTML =
    `<h1>${appName()}</h1><div class="sub">Enter your PIN</div>${dots(0)}${pad()}<div class="err" id="err"></div><button class="link" id="forget">Forgot PIN? Set up again</button>`;
  bindPad(tryUnlock);
  $("forget").onclick = () => {
    if (
      confirm(
        "This removes the saved token from this phone. You will paste your GitHub token again and choose a new PIN. Your data on GitHub is not affected.",
      )
    ) {
      store.del("ds_vault");
      vault = null;
      showSetup();
    }
  };
}

// Try the typed PIN. If it is right: open the app and load the data.
async function tryUnlock() {
  try {
    token = await busy(() => unseal(entry, vault));
    await openApp();
  } catch (e) {
    entry = "";
    setDots(0, "shake");
    $("err").textContent = "Wrong PIN";
  }
}

// Show the first-time setup screen, where you paste the GitHub token
function showSetup() {
  lockUI(true);
  $("lock").hidden = false;
  $("lock").innerHTML = `<div class="setup"><h1>${appName()}</h1>
  <div class="sub">One-time setup on this phone. Your listings and notes live in your private GitHub repo; the token is stored on this phone, locked with your PIN.</div>
  <label>GitHub username</label><input id="sOwner" value="${DEFAULT.owner}" autocapitalize="off" autocorrect="off">
  <label>Private data repository</label><input id="sRepo" value="${DEFAULT.repo}" autocapitalize="off" autocorrect="off">
  <label>Access token</label><input id="sTok" type="password" placeholder="github_pat_…" autocapitalize="off" autocorrect="off">
  <div class="help">Fine-grained token with “Contents: Read and write” on the data repository.</div>
  <button class="btn" id="sGo">Continue</button><div class="err" id="err"></div></div>`;

  // Continue button: check the token by reading a real file, then ask for a PIN
  $("sGo").onclick = async () => {
    const owner = $("sOwner").value.trim();
    const repo = $("sRepo").value.trim();
    const t = $("sTok").value.trim();
    $("err").textContent = "Checking…";
    try {
      const f = await getFile("data/opportunities.json", t, owner, repo);
      if (!f) throw new Error("data/opportunities.json not found in " + repo);
      pendingSetup = { owner, repo, t };
      choosePin();
    } catch (e) {
      $("err").textContent = "Could not connect: " + e.message;
    }
  };
}

// What was typed on the setup screen, kept until the PIN is chosen
let pendingSetup = null;

// Start choosing a new PIN
function choosePin() {
  entry = "";
  firstPin = null;
  renderChoose("Choose a 4-digit PIN");
}

// Ask for the PIN twice. If both are the same, lock the token with it and open the app.
function renderChoose(msg) {
  $("lock").innerHTML =
    `<h1>${appName()}</h1><div class="sub" id="pmsg">${msg}</div>${dots(0)}${pad()}<div class="err" id="err"></div>`;
  bindPad(async () => {
    if (!firstPin) {
      firstPin = entry;
      entry = "";
      setDots(0);
      $("pmsg").textContent = "Type the PIN again";
    } else if (entry !== firstPin) {
      firstPin = null;
      entry = "";
      setDots(0, "shake");
      $("pmsg").textContent = "PINs didn't match. Choose a PIN";
    } else {
      const sealed = await busy(() => seal(entry, pendingSetup.t));
      vault = { owner: pendingSetup.owner, repo: pendingSetup.repo, ...sealed };
      store.set("ds_vault", vault);
      token = pendingSetup.t;
      pendingSetup = null;
      await openApp();
    }
  });
}

// Lock the app: forget the token and the data in memory, then ask for the PIN.
// What is stored on GitHub does not change.
function lockNow() {
  token = null;
  opps = [];
  props = [];
  reviews = {};
  render();
  closeSheet();
  showLock();
}

// Show the Settings panel and make its 3 buttons work
function settings() {
  openSheet(`<h2>Settings</h2>
  <div class="help">Connected to the private repository <b>${esc(vault?.owner)}/${esc(vault?.repo)}</b>. Your token is stored on this phone only, encrypted with your PIN.</div>
  <button class="btn" id="lk">Lock now</button>
  <button class="btn ghost" id="rs">Reload from GitHub</button>
  <button class="btn ghost" id="rt">Change token or PIN</button>`);
  $("lk").onclick = lockNow;
  $("rs").onclick = reloadData;
  $("rt").onclick = changeToken;
}

// Get the latest data from GitHub
async function reloadData() {
  closeSheet();
  await loadData();
  toast("Up to date");
}

// Remove the token from this phone, and start the setup again
function changeToken() {
  closeSheet();
  store.del("ds_vault");
  vault = null;
  token = null;
  opps = [];
  render();
  showSetup();
}
