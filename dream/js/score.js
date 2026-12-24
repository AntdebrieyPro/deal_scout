/*
  SCORE: the bubble that explains the score of a home. It opens when you tap the score on a photo.
  Why a bubble: the page of a home stays short, and the four scores are one tap away.

  Short name: o = one home. Its scores, from 1 to 5, come from the daily search.
*/

// The text of the bubble: the average, then one bar per score. A missing score is a dash.
function scoreHtml(o) {
  const lines = MODES.home.subs.map(([key, name]) => {
    const value = o.scores?.[key];
    return `<li><span>${esc(name)}</span>
      <i><u style="width:${(value || 0) * 20}%"></u></i><b>${value ?? "–"}</b></li>`;
  });
  return `<b>Score ${score(o) ?? "–"} of 5</b>
    <ul class="scoreLines">${lines.join("")}</ul>
    <p>The average of the scores given by the daily search. Your hearts do not change it.</p>
    <button class="tx" aria-label="Close">✕</button>`;
}

// Open the bubble. It looks like the ⓘ texts of Finance.
function openScore(id) {
  const o = props.find((x) => x.id === id);
  if (!o) return;
  $("scoreBox").innerHTML = scoreHtml(o);
  $("scoreBox").classList.add("on");
  $("scoreBox").querySelector(".tx").onclick = closeScore;
}

const closeScore = () => $("scoreBox").classList.remove("on");
