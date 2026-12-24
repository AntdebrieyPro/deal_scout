/*
  RATES: the average bank rate, used by every simulation that is on "Average".

  Source: the European Central Bank. It is what Belgian banks really charged on new home loans with
  a rate fixed for more than 10 years. It is published every month, about two months later.
  The phone only asks for this public figure: nothing about you or your homes is sent.
*/

const RATE_ADDRESS =
  "https://data-api.ecb.europa.eu/service/data/MIR/M.BE.B.A2C.P.R.A.2250.EUR.N?lastNObservations=1&format=csvdata";

// The rate to start with, on a phone that never got an answer yet. Checked on 24 December 2026.
// Why: the bank sometimes takes long to answer, and then the page would stay without figures.
const FIRST_RATE = { month: "2026-10", rate: 3.67 };

// The last known rate. It is kept on the phone.
let averageRate = store.get("dream_rate", FIRST_RATE);

// Read the answer of the bank: a line with the names of the columns, then a line with the values.
// Out: { month, rate }, or null if it does not look like a mortgage rate.
function readRate(text) {
  const [names, values] = text.trim().split(/\r?\n/);
  const columns = names.split(",");
  const cells = (values || "").split(",");
  const month = cells[columns.indexOf("TIME_PERIOD")];
  const rate = parseFloat(cells[columns.indexOf("OBS_VALUE")]);
  return month && rate > 0.2 && rate < 15 ? { month, rate } : null;
}

// Ask the rate, and show it. If it fails, the last known one stays, until the next time you open
// the app. One answer per day is enough, because the rate changes once a month.
async function loadRate() {
  if (store.get("dream_rate_day", "") === todayText()) return;
  try {
    const answer = await fetch(RATE_ADDRESS);
    const latest = answer.ok && readRate(await answer.text());
    if (!latest) return;
    store.set("dream_rate_day", todayText());
    if (latest.month === averageRate.month && latest.rate === averageRate.rate) return;
    averageRate = latest;
    store.set("dream_rate", latest);
    render();
  } catch (e) {}
}

// The month of the rate, in words. Example: "2026-10" -> "October 2026"
const rateMonth = () =>
  new Date(averageRate.month + "-15").toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
