/*
  AVERAGE RATES TESTS: check what the robot keeps from the answers of the website.
  Run all the tests of the app with:  node --test

  The website is simulated: nothing goes on the internet.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readRates } from "./average-rates.mjs";

// A simulated website with invented rates: 3% + 1% of the term, and 0.1 more above 80% of the price
const answer = (address) => {
  const settings = new URL(address).searchParams;
  const rate = 3 + settings.get("years") / 100 + (settings.get("q") === "200" ? 0.1 : 0);
  return { JSON_Rentebarometer: { RB_MeestRecent: Number(rate.toFixed(2)) } };
};
const website = (edit) => async (address) => ({ ok: true, json: async () => edit(address) });

test("One rate per loan length: up to 80% of the price, then above", async () => {
  const { rates } = await readRates(website(answer), 0);
  assert.deepEqual(rates, {
    10: [3.1, 3.2],
    15: [3.15, 3.25],
    20: [3.2, 3.3],
    25: [3.25, 3.35],
    30: [3.3, 3.4],
  });
});

// Why: a rate of 0 or 43 would silently change every simulation. No file is better than a wrong one.
for (const wrong of [0, 43, null, "4.1"])
  test(`A strange rate (${wrong}) stops the robot`, async () => {
    const strange = () => ({ JSON_Rentebarometer: { RB_MeestRecent: wrong } });
    await assert.rejects(readRates(website(strange), 0), /Strange rate/);
  });

test("The website does not answer: the robot stops", async () => {
  const refused = async () => ({ ok: false, status: 403 });
  await assert.rejects(readRates(refused, 0), /403/);
});
