/*
  RATES TESTS: check how the average bank rate of the European Central Bank is read and kept.
  Run all the tests of the app with:  node --test

  The bank is simulated: nothing goes on the internet.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Load the rate from a simulated bank. text = its answer, saved = the rate kept on the phone, and
// day = the last day the bank answered. Today is 5 December.
async function rateAfterLoading(text, saved, day) {
  const phone = { dream_rate: saved, dream_rate_day: day };
  const ctx = vm.createContext({
    store: { get: (key, other) => phone[key] ?? other, set() {} },
    todayText: () => "2026-12-05",
    render() {},
    fetch: async () => {
      if (text === null) throw new Error("no internet");
      return { ok: true, text: async () => text };
    },
  });
  vm.runInContext(readFileSync(new URL("./rates.js", import.meta.url), "utf8"), ctx);
  await vm.runInContext("loadRate()", ctx);
  return JSON.parse(vm.runInContext("JSON.stringify(averageRate)", ctx));
}

const answer = (value) => `KEY,FREQ,TIME_PERIOD,OBS_VALUE,TITLE\r\nX,M,2026-10,${value},"a, b"\r\n`;
const old = { month: "2026-08", rate: 3.5 };

test("The month and the rate are read by the name of their column", async () =>
  assert.deepEqual(await rateAfterLoading(answer("3.67")), { month: "2026-10", rate: 3.67 }));

test("No internet: the last known rate stays", async () => {
  assert.deepEqual(await rateAfterLoading(null, old), old);

  // A phone that never got an answer starts with the figure of the app, so it is never empty
  const first = await rateAfterLoading(null);
  assert.ok(first.rate > 1 && first.rate < 10 && /^\d{4}-\d\d$/.test(first.month));
});

test("The bank is asked once a day", async () => {
  assert.deepEqual(await rateAfterLoading(answer("3.67"), old, "2026-12-05"), old);
  assert.equal((await rateAfterLoading(answer("3.67"), old, "2026-12-04")).rate, 3.67);
});

test("A corrected rate for the same month is taken over", async () =>
  assert.equal(
    (await rateAfterLoading(answer("3.67"), { month: "2026-10", rate: 3.6 })).rate,
    3.67,
  ));

// Why: a wrong rate would silently change every simulation
for (const wrong of ["", "0", "43", "abc"])
  test(`A strange rate ("${wrong}") is refused`, async () =>
    assert.deepEqual(await rateAfterLoading(answer(wrong), old), old));
