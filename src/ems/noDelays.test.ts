import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DELAY_KEYS, noDelayCode, noDelaysChanges, noDelaysChecked } from "./noDelays";

const SHOWN = DELAY_KEYS.filter((key) => key !== "eResponse.11");

describe("noDelays", () => {
  it("finds the None/No Delay code for every delay element", () => {
    assert.equal(noDelayCode("eResponse.08"), "2208013");
    for (const key of DELAY_KEYS) assert.match(noDelayCode(key), /^22\d{5}$/);
  });

  it("fills only the given fields and leaves Transport Delays alone when it is not passed", () => {
    const changes = noDelaysChanges({ "eResponse.09": ["2209001"] }, SHOWN, true);
    assert.deepEqual(Object.keys(changes).sort(), [...SHOWN].sort());
    assert.equal("eResponse.11" in changes, false);
    assert.deepEqual(changes["eResponse.08"], ["2208013"]);
  });

  it("is checked only while every given field holds just None/No Delay", () => {
    const filled = noDelaysChanges({}, SHOWN, true);
    assert.equal(noDelaysChecked(filled, SHOWN), true);
    assert.equal(noDelaysChecked({ ...filled, "eResponse.10": [noDelayCode("eResponse.10"), "2210001"] }, SHOWN), false);
    assert.equal(noDelaysChecked({}, SHOWN), false);
    assert.equal(noDelaysChecked(filled, []), false);
  });

  it("unchecking clears only None/No Delay values", () => {
    const payload = { ...noDelaysChanges({}, SHOWN, true), "eResponse.12": ["2212001"] };
    const changes = noDelaysChanges(payload, SHOWN, false);
    assert.deepEqual(changes["eResponse.08"], []);
    assert.equal("eResponse.12" in changes, false);
  });
});
