/* ---------- PIN encryption (PBKDF2 + AES-GCM, all on the phone) ---------- */
const enc = new TextEncoder();
const dec = new TextDecoder();
const toB = (a) => btoa(String.fromCharCode(...new Uint8Array(a)));
const fromB = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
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
async function unseal(pin, v) {
  const d = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB(v.iv) },
    await keyFrom(pin, fromB(v.salt)),
    fromB(v.data),
  );
  return dec.decode(d);
}

/* ---------- GitHub (private data repo) ---------- */
const api = (p) => `https://api.github.com/repos/${vault.owner}/${vault.repo}/contents/${p}`;
const hdr = (t) => ({
  Authorization: "Bearer " + (t || token),
  Accept: "application/vnd.github+json",
});
const b64d = (s) => dec.decode(Uint8Array.from(atob(s.replace(/\n/g, "")), (c) => c.charCodeAt(0)));
const b64e = (s) => {
  const b = enc.encode(s);
  let x = "";
  b.forEach((c) => (x += String.fromCharCode(c)));
  return btoa(x);
};
async function getFile(path, t, owner, repo) {
  const url = `https://api.github.com/repos/${owner || vault.owner}/${repo || vault.repo}/contents/${path}?t=${Date.now()}`;
  const r = await fetch(url, { headers: hdr(t) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(r.status === 401 ? "token refused" : "GitHub error " + r.status);
  const j = await r.json();
  return { sha: j.sha, json: JSON.parse(b64d(j.content)) };
}

/* ---------- reviews sync ---------- */
function setReview(id, patch, quiet) {
  reviews[id] = { ...rv(id), ...patch, at: new Date().toISOString() };
  scheduleSave(quiet);
}
function merge(remote) {
  for (const [id, r] of Object.entries(remote || {})) {
    const l = reviews[id];
    if (!l || (r.at || "") > (l.at || "")) reviews[id] = r;
  }
}
function setSync(t) {
  $("sync").textContent = t ?? "Synced with your private GitHub repo";
}
function scheduleSave(quiet) {
  clearTimeout(saveTimer);
  setSync("Saving…");
  saveTimer = setTimeout(() => pushReviews(quiet), 1200);
}
async function pushReviews(quiet, retry) {
  try {
    const body = {
      message: "Update reviews from Deal Scout",
      content: b64e(JSON.stringify({ updated: new Date().toISOString(), reviews }, null, 2)),
      ...(sha ? { sha } : {}),
    };
    const res = await fetch(api("data/reviews.json"), {
      method: "PUT",
      headers: { ...hdr(), "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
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

/* ---------- load ---------- */
async function loadData() {
  if (!token) return;
  setSync("Loading…");
  try {
    const [o, r, p] = await Promise.all([
      getFile("data/opportunities.json"),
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
  } catch (e) {
    setSync("Could not load: " + e.message);
    if (/token/.test(e.message)) toast("Token refused: open ⚙ → Change token");
  }
}
