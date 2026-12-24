/*
  AVERAGE RATES: a small robot that writes down the average mortgage rates in Belgium.
  GitHub runs it every morning (see .github/workflows/average-rates.yml). It is not part of the app.

  It asks the public rate barometer of Immotheker Finotheker for 10 rates and prints them as a
  small file, which GitHub keeps in the branch "rates". Dream reads that file.
  Why a robot: the website does not let another app read its rates directly from your phone.

  Try it yourself:  node robots/average-rates.mjs
*/
import { pathToFileURL } from "node:url";

const SOURCE = "https://www.immothekerfinotheker.be/fr/barometre-des-taux/";
const ADDRESS = "https://www.immothekerfinotheker.be/api/rentebarometer/";

// The loan lengths of the website, in years. The rate is fixed during the whole loan.
const TERMS = [10, 15, 20, 25, 30];

// How the website names the part of the price you borrow: up to 80%, then above
const PRICE_SHARES = ["100", "200"];

const pause = (milliseconds) => new Promise((done) => setTimeout(done, milliseconds));

// Ask one rate. In: get = the function that asks an address (simulated in the checks).
async function readRate(get, term, share) {
  const settings = { lng: "fr", days: "91", q: share, fixed: term, amount: "250000", years: term };
  const answer = await get(ADDRESS + "?" + new URLSearchParams(settings));
  if (!answer.ok) throw new Error("The website answered " + answer.status);
  const rate = (await answer.json())?.JSON_Rentebarometer?.RB_MeestRecent;

  // Never keep a figure that cannot be a mortgage rate: it would change all the simulations
  const isPossible = typeof rate === "number" && rate > 0.2 && rate < 15;
  if (!isPossible) throw new Error(`Strange rate for ${term} years: ${rate}`);
  return rate;
}

// Ask all the rates, one by one with a pause, to be polite to the website.
// Out: { checked, source, rates }. Example of rates: { 25: [4.29, 4.39], … }
export async function readRates(get = fetch, wait = 1000) {
  const rates = {};
  for (const term of TERMS) {
    rates[term] = [];
    for (const share of PRICE_SHARES) {
      rates[term].push(await readRate(get, term, share));
      await pause(wait);
    }
  }
  return { checked: new Date().toISOString().slice(0, 10), source: SOURCE, rates };
}

// Started from the command line, and not from the checks: print the file.
// "::error::" makes GitHub show the reason on the page of the run.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  try {
    console.log(JSON.stringify(await readRates(), null, 2));
  } catch (error) {
    console.error("::error::" + error.message);
    process.exitCode = 1;
  }
