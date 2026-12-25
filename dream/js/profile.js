/*
  PROFILE: your photo and name, and the settings of the app.
  Your picture is at the top right of Home. A tap on it opens the panel.

  Name and photo are in their own file in your private repository: data/profile.json
    { name, photo }   photo = a small square picture, written as text, or null
  Why not in reviews.json: the daily scout reads that file, and a photo is a lot of text.

  Uses putFile and getFile (js/core/storage.js), reloadData, changeToken and lockNow (js/core/lock.js).
*/

// ---------- What we know ----------
let profile = { name: "", photo: null };
let profileSha = null; // the version code GitHub needs to replace the file
let isProfileLoaded = false; // before that, nothing may be saved: it would erase the real profile
let isProfileChanged = false; // true while a change is not on GitHub yet
let profileTimer = null;

const PROFILE_FILE = "data/profile.json";
const PHOTO_SIDE = 320; // pixels: sharp in the panel, about 25 KB
const PHOTO_START = "data:image/jpeg;base64,"; // how every photo made by the app starts

// ---------- Loading and saving ----------
//
// Get the profile from GitHub. No file yet is fine: then it is empty.
async function loadProfile() {
  if (!token || isProfileChanged) return; // your last change is newer than what GitHub has
  try {
    const file = await getFile(PROFILE_FILE);
    if (!token || isProfileChanged) return; // locked or changed while we were waiting
    profileSha = file?.sha || null;
    profile = { name: file?.json?.name || "", photo: file?.json?.photo || null };
    const isFirstTime = !isProfileLoaded;
    isProfileLoaded = true;
    drawProfileButton();
    if (isFirstTime && isProfileOpen()) openProfile(); // it was opened before the answer came
  } catch (error) {
    // Without a connection, the header already says that loading failed
  }
}

// Change the name or the photo. Example: changeProfile({ name: "Zoé" })
// It is saved 1.2 seconds after the last change, so not at every letter.
function changeProfile(change) {
  if (!isProfileLoaded) return;
  profile = { ...profile, ...change };
  isProfileChanged = true;
  drawProfileButton();
  clearTimeout(profileTimer);
  profileTimer = setTimeout(saveProfile, 1200);
}

// Send the profile to GitHub. isRetry = this is already the second attempt.
async function saveProfile(isRetry = false) {
  if (!isProfileLoaded || !token) return;
  const sending = profile;
  try {
    const answer = await putFile(PROFILE_FILE, sending, profileSha, "Update profile");

    // 409 or 422: changed on another phone in the meantime. Get the new version code, try once more.
    if ((answer.status === 409 || answer.status === 422) && !isRetry) {
      profileSha = (await getFile(PROFILE_FILE))?.sha || null;
      return saveProfile(true);
    }
    if (!answer.ok) throw new Error(answer.status);
    profileSha = (await answer.json()).content.sha;
    if (profile === sending) isProfileChanged = false; // otherwise you typed on: that save follows
    toast("Saved");
  } catch (error) {
    toast("Profile not saved: check your connection");
  }
}

// ---------- The photo ----------
//
// The largest square in the middle of a photo. In: its width and height.
// Example: 400 x 300 -> { x: 50, y: 0, side: 300 }
function middleSquare(width, height) {
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, side };
}

// Make the small square copy of the photo you chose. In: the file. Out: the picture as text.
// Drawing it again also removes what a phone hides in a photo, such as the place where it was taken.
async function smallPhoto(file) {
  const address = URL.createObjectURL(file);
  try {
    const photo = new Image();
    photo.src = address;
    await photo.decode();
    const { x, y, side } = middleSquare(photo.naturalWidth, photo.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = PHOTO_SIDE;
    canvas.height = PHOTO_SIDE;
    const pen = canvas.getContext("2d");
    pen.fillStyle = "#ffffff"; // behind a picture with transparent parts, otherwise it turns black
    pen.fillRect(0, 0, PHOTO_SIDE, PHOTO_SIDE);
    pen.drawImage(photo, x, y, side, side, 0, 0, PHOTO_SIDE, PHOTO_SIDE);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(address);
  }
}

// You chose a photo: show it at once, then save it
async function choosePhoto(field) {
  const file = field.files[0];
  field.value = ""; // so that the same photo can be chosen again
  if (!file) return;
  try {
    changeProfile({ photo: await smallPhoto(file) });
    if (isProfileOpen()) openProfile();
  } catch (error) {
    toast("This photo could not be read. Try another one.");
  }
}

// ---------- Your picture ----------
//
// An icon, drawn with lines. drawing = the path of the lines.
const profileIcon = (drawing) =>
  `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="${drawing}" /></svg>`;

const PERSON = "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.8-4 3.7-6 7.5-6s6.7 2 7.5 6";

// Your photo, otherwise the first letter of your name, otherwise a drawing of a person
function avatar({ name, photo }) {
  if (photo?.startsWith(PHOTO_START)) return `<img src="${esc(photo)}" alt="" />`;
  const [initial] = name.trim();
  return initial ? `<b>${esc(initial.toUpperCase())}</b>` : profileIcon(PERSON);
}

// The round button at the top right of Home. Black with a letter, like in the panel.
function drawProfileButton() {
  setHtml("profileButton", avatar(profile));
  $("profileButton").classList.toggle("hasName", Boolean(profile.name.trim()));
}

// ---------- The panel ----------
//
// One line: an icon, a title, a small text and what is on the right
const settingText = (drawing, title, note = "") =>
  `${profileIcon(drawing)}<span>${title}${note && `<small>${note}</small>`}</span>`;

// A line that does something
const settingButton = (id, drawing, title) =>
  `<div class="setting"><button id="${id}">${settingText(drawing, title)}${profileIcon("M9 6l6 6-6 6")}</button></div>`;

// A line for something that is not built yet. Not a button, because nothing would happen.
const settingLater = (drawing, title, note) =>
  `<div class="setting later">${settingText(drawing, title, note)}<em>Coming later</em></div>`;

const GLOBE =
  "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.5 9h17M3.5 15h17M12 3c-5 5.5-5 12.5 0 18M12 3c5 5.5 5 12.5 0 18";
const CALCULATOR = "M6 3h12v18H6zM9.5 7h5M9.5 12h.01M14.5 12h.01M9.5 16.5h.01M14.5 16.5h.01";
const RELOAD = "M20 4v5h-5M19.4 9a8 8 0 1 0 .6 4";
const KEY = "M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 12l8-8M16 7l3 3";
const PADLOCK = "M6 11h12v9H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11";
const CAMERA = "M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6z";

// The whole panel as text. The photo and the name wait until the profile is loaded.
function profileHtml() {
  const wait = isProfileLoaded ? "" : "disabled";
  return `<div class="profile">
  <label class="photoChoice">
    <span class="avatar${profile.name.trim() ? " hasName" : ""}">${avatar(profile)}</span>
    <i>${profileIcon(CAMERA)}</i>
    <input type="file" id="photoField" accept="image/*" aria-label="Choose a photo" ${wait} />
  </label>
  <input id="nameField" aria-label="Your name" placeholder="Your name" maxlength="40"
    autocomplete="off" value="${esc(profile.name)}" ${wait} />
  ${profile.photo ? '<button class="removePhoto" id="removePhoto">Remove photo</button>' : ""}
  </div>
  <h3>Preferences</h3>
  ${settingLater(GLOBE, "Language", "English")}
  ${settingLater(CALCULATOR, "Bank limit calculator", "How much can I borrow?")}
  <h3>App and security</h3>
  ${settingButton("reloadButton", RELOAD, "Reload my data")}
  ${settingButton("tokenButton", KEY, "Change token or PIN")}
  ${settingButton("lockButton", PADLOCK, "Lock now")}
  <p class="muted connected">Connected to your private repository ${esc(vault?.owner)}/${esc(vault?.repo)}. Your token stays on this phone, encrypted with your PIN.</p>`;
}

// Is the panel of the profile on the screen?
const isProfileOpen = () =>
  $("sheet").classList.contains("on") && Boolean($("sheet").querySelector(".profile"));

// Open the panel and connect its buttons
function openProfile() {
  openSheet(profileHtml());
  $("photoField").onchange = (e) => choosePhoto(e.target);
  $("nameField").oninput = (e) => changeProfile({ name: e.target.value });
  if ($("removePhoto"))
    $("removePhoto").onclick = () => {
      changeProfile({ photo: null });
      openProfile();
    };
  $("reloadButton").onclick = reloadData;
  $("tokenButton").onclick = askNewToken;
  $("lockButton").onclick = lockNow;
}

// It removes the token from this phone at once, so ask first: a line is easily tapped by mistake
function askNewToken() {
  const question =
    "Change token or PIN? You will need to paste your GitHub token again. Your data stays safe on GitHub.";
  if (confirm(question)) changeToken();
}

// Each time your data is loaded, the profile is too
onDataLoaded = loadProfile;
