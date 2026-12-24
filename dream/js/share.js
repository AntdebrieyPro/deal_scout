/*
  SHARE: send a home to family or friends, with WhatsApp or any other app of the phone.
  The panel shows exactly the text that leaves the phone. Nothing is sent before you tap Share.

  Private, so never in the message: your finances, works, hearts, needs, notes and status, and the
  score. To be sure, shareText reads only the listing (o), and never your reviews.

  Why no photo: a website must allow others to copy its photos, and the one we tested does not.
  WhatsApp often shows a photo by itself, from the link.

  Short name: o = one home.
*/

// "Why it fits" is written for you by the daily search. With one of these words, it may be about
// your money or your score: it is then left out until you switch it on yourself.
const PRIVATE_WORDS = /budget|afford|loan|mortgage|cash|financ|score/i;

// Can the reason be in the message from the start?
const canShowWhy = (o) => Boolean(o.why) && !PRIVATE_WORDS.test(o.why);

// ---------- The message ----------
//
// The address with its commune, which is not written twice.
// Example: "Rue Exemple 12" and "Ixelles 1050" -> "Rue Exemple 12, Ixelles 1050"
function shareAddress(o) {
  const address = o.address || "";
  if (!o.commune || address.includes(communeName(o.commune))) return address;
  return [address, o.commune].filter(Boolean).join(", ");
}

// The key facts. Example: "€485k · 165 m² · 4 bedrooms". A missing figure is left out.
function shareFacts(o, isOpen) {
  const price = o.price_label || eur(o.price);
  const facts = [
    price && isOpen ? price + " (current bid)" : price,
    o.living_m2 ? o.living_m2 + " m²" : null,
    o.bedrooms ? o.bedrooms + (o.bedrooms === 1 ? " bedroom" : " bedrooms") : null,
  ];
  return facts.filter(Boolean).join(" · ");
}

// The whole message. In: home o, your comment, and withWhy = with the reason or not.
// Out: a text in blocks, with an empty line between them. Empty blocks are left out.
function shareText(o, { comment = "", withWhy = false } = {}) {
  // Not isGone: it also looks at your status, which is private
  const isOpen = o.sale_type === "Online auction" && !o.gone && !auctionEnded(o);
  const listing = [o.title, shareAddress(o), shareFacts(o, isOpen), isOpen ? sale(o) : ""];
  const link = /^https?:\/\//.test(o.link || "") ? o.link : "";
  const blocks = [
    comment.trim(),
    listing.filter(Boolean).join("\n"),
    withWhy ? (o.why || "").trim() : "",
    link,
  ];
  return blocks.filter(Boolean).join("\n\n");
}

// ---------- Sending ----------
//
// Open the share menu of the phone. The phone asks where to send it, and to whom.
async function sendText(text) {
  try {
    await navigator.share({ text });
  } catch (error) {
    // AbortError = you closed the menu yourself: nothing went wrong
    if (error.name !== "AbortError") toast("Sharing did not work. Try Copy text.");
  }
}

// Copy the text, to paste it in any app
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Text copied");
  } catch {
    toast("Copying did not work. Select the text yourself.");
  }
}

// ---------- The panel ----------
//
// What is in the panel, from top to bottom. The buttons come first and stay at the top.
function shareHtml(o) {
  const whySwitch = `<button class="onOff" id="shareWhy" role="switch"><span>Add why it fits</span><i></i></button>
    <p class="help">Written for you by the daily search. Read it below before you share it.</p>`;
  return `<h2>Share</h2>
    <div class="pair shareButtons"><button class="btn" id="shareSend">Share</button>
      <button class="btn ghost" id="shareCopy">Copy text</button></div>
    <p class="muted">Your finances, works, hearts, needs, notes, status and score are never sent.</p>
    <label class="field"><span>Your comment</span>
      <textarea id="shareComment" placeholder="What do you think of this one?"></textarea></label>
    ${o.why ? whySwitch : ""}
    <h3>This is what they will read</h3>
    <p class="message" id="shareMessage"></p>`;
}

// Open the panel for home o. Your comment is not kept: it is only for this message.
function openShare(o) {
  let withWhy = canShowWhy(o);
  openSheet(shareHtml(o));

  // What is on the screen is what is sent: both buttons take the text from the preview
  const refresh = () => {
    $("shareMessage").textContent = shareText(o, { comment: $("shareComment").value, withWhy });
    $("shareWhy")?.setAttribute("aria-checked", withWhy);
  };
  $("shareComment").oninput = refresh;
  if ($("shareWhy"))
    $("shareWhy").onclick = () => {
      withWhy = !withWhy;
      refresh();
    };

  // Some browsers on a computer have no share menu: only Copy text is left
  $("shareSend").hidden = !navigator.share;
  $("shareSend").onclick = () => sendText($("shareMessage").textContent);
  $("shareCopy").onclick = () => copyText($("shareMessage").textContent);
  refresh();
}
