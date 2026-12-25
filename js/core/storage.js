/*
  STORAGE: protects your GitHub token with the PIN, then reads and saves your data.

  Your data is in a private GitHub repository, in 3 files:
    properties.json     homes, written by the daily scout
    opportunities.json  companies, written by the daily scout
    reviews.json        your statuses, notes and simulator inputs, written by this app

  "async" and "await" mean: this takes time (internet, encryption), wait for the answer.
  Uses core/helpers.js. After loading, it calls render() in core/listings.js.
*/

// ---------- PIN encryption: everything happens on the phone ----------
//
// Turn text into bytes (enc) and bytes back into text (dec)
const enc = new TextEncoder();
const dec = new TextDecoder();

// Turn bytes into plain letters that can be saved (toB), and back (fromB).
// These letters are called base64. GitHub uses them too, for the content of a file.
const toB = (bytes) =>
  btoa(Array.from(new Uint8Array(bytes), (c) => String.fromCharCode(c)).join(""));
const fromB = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// Make an encryption key from the PIN.
// It repeats the calculation 310,000 times on purpose: guessing PINs becomes slow.
// The salt is a random value, so the same PIN never gives the same key twice.
async function keyFrom(pin, salt) {
  const base = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

// Lock a secret (the GitHub token) with the PIN.
// In: PIN and secret. Out: the 3 pieces needed to open it again with the right PIN.
async function seal(pin, secret) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await keyFrom(pin, salt),
    enc.encode(secret),
  );
  return { salt: toB(salt), iv: toB(iv), data: toB(data) };
}

// Open the locked token with the PIN. A wrong PIN causes an error, so nothing is revealed.
async function unseal(pin, v) {
  const d = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB(v.iv) },
    await keyFrom(pin, fromB(v.salt)),
    fromB(v.data),
  );
  return dec.decode(d);
}

// ---------- Talking to GitHub ----------
//
// Web address of a file in your private repository
const api = (path, owner = vault.owner, repo = vault.repo) =>
  `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;

// Information sent with each request. The token proves you may read the data.
const hdr = (t) => ({
  Authorization: "Bearer " + (t || token),
  Accept: "application/vnd.github+json",
});

// Text -> base64 for GitHub, and back. GitHub cuts its base64 into lines: the \n are removed first.
const b64e = (text) => toB(enc.encode(text));
const b64d = (letters) => dec.decode(fromB(letters.replace(/\n/g, "")));

// Read one file from GitHub.
// In: file path. The token, owner and repository are only given during setup.
// Out: the content and its version code (sha), or null if the file does not exist.
async function getFile(path, t, owner, repo) {
  // The time at the end of the address forces a fresh copy instead of an old saved one
  const url = api(path, owner, repo) + "?t=" + Date.now();
  const r = await fetch(url, { headers: hdr(t) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(r.status === 401 ? "token refused" : "GitHub error " + r.status);
  const j = await r.json();
  return { sha: j.sha, json: JSON.parse(b64d(j.content)) };
}

// Write one file on GitHub, as text that is easy to read there.
// In: file path, its content, the version code it replaces (null = a new file), and what it is about.
// Out: the answer of GitHub. Status 409 or 422 = the file changed in the meantime.
const putFile = (path, data, oldSha, message) =>
  fetch(api(path), {
    method: "PUT",
    headers: { ...hdr(), "Content-Type": "application/json" },
    body: JSON.stringify({
      message: `${message} from ${appName()}`,
      content: b64e(JSON.stringify(data, null, 2)),
      ...(oldSha ? { sha: oldSha } : {}),
    }),
  });

// ---------- Saving your reviews ----------
//
// Change something in your review of a listing, then plan a save.
// Example: setReview(id, { status: "Shortlisted" })
// quiet = true: do not show the "Saved" message.
function setReview(id, patch, quiet) {
  reviews[id] = { ...rv(id), ...patch, at: new Date().toISOString() };
  scheduleSave(quiet);
}

// Combine the reviews from GitHub with those on the phone.
// If both have the same listing, the most recent change wins.
function merge(remote) {
  for (const [id, r] of Object.entries(remote || {})) {
    const l = reviews[id];
    if (!l || (r.at || "") > (l.at || "")) reviews[id] = r;
  }
}

// Show a warning in the blue header. Without a text: remove it, because all is well.
function setSync(t) {
  $("sync").textContent = t ?? "";
}

// Save 1.2 seconds after the last change, so typing a note does not save at every letter
function scheduleSave(quiet) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => pushReviews(quiet), 1200);
}

// Send your reviews to GitHub.
// retry = true means this is already the second attempt.
async function pushReviews(quiet, retry) {
  try {
    const data = { updated: new Date().toISOString(), reviews };
    const res = await putFile("data/reviews.json", data, sha, "Update reviews");

    // 409 or 422: the file changed on GitHub in the meantime (another device).
    // Get that version, combine it with ours, and try once more.
    if ((res.status === 409 || res.status === 422) && !retry) {
      const f = await getFile("data/reviews.json");
      sha = f?.sha || null;
      merge(f?.json?.reviews);
      return pushReviews(quiet, true);
    }
    if (!res.ok) throw new Error(res.status);
    sha = (await res.json()).content.sha;
    setSync();
    if (!quiet) toast("Saved");
  } catch (e) {
    setSync("Not saved yet (" + e.message + "): check your connection");
  }
}

// ---------- Loading ----------
//
// What else to do once the data is loaded. Nothing here; an app can replace it.
let onDataLoaded = () => {};

// Load the 3 files at the same time, then show the list.
// If the homes file cannot be read, the rest of the app still works.
async function loadData() {
  if (!token) return;
  $("sub").textContent = M().label + " · loading…";
  try {
    const [o, r, p] = await Promise.all([
      MODES.biz ? getFile("data/opportunities.json") : null, // only for an app that shows companies
      getFile("data/reviews.json"),
      getFile("data/properties.json").catch(() => null),
    ]);
    opps = o?.json?.opportunities || [];
    updated = o?.json?.updated;
    props = p?.json?.properties || [];
    propsUpdated = p?.json?.updated;
    sha = r?.sha || null;
    merge(r?.json?.reviews);
    setSync();
    render();
    onDataLoaded();
  } catch (e) {
    $("sub").textContent = M().label;
    setSync("Could not load: " + e.message);
    if (/token/.test(e.message))
      toast("Token refused: tap the button at the top right, then Change token");
  }
}
