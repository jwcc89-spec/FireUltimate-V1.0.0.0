import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { doseOf, formatDose, unitShort } from "./medDose";

describe("medDose", () => {
  it("reads only string parts of details.dose", () => {
    assert.deepEqual(doseOf({ details: { dose: { amount: "2.5", unit: "3706021", min: 1, note: "" } } }), { amount: "2.5", unit: "3706021" });
    assert.deepEqual(doseOf({ details: {} }), {});
  });

  it("formats the dose and range with the short unit", () => {
    assert.equal(unitShort("3706021"), "mg");
    assert.equal(formatDose({ amount: "2.5", unit: "3706021", min: "2.5", max: "5" }), "2.5 mg (range 2.5–5 mg)");
    assert.equal(formatDose({ unit: "3706021", min: "1", max: "300" }), "No default (range 1–300 mg)");
    assert.equal(formatDose({}), "—");
  });
});
