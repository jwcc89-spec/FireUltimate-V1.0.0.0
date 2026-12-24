import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DOSE_CONFIRM_KEY, defaultDoseValues, doseOf, doseOutOfRange, formatDose, unitShort } from "./medDose";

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

  it("fills the default dose as pending, or only the unit when there is no default", () => {
    const albuterol = { details: { dose: { amount: "2.5", unit: "3706021", min: "2.5", max: "5" } } };
    assert.deepEqual(defaultDoseValues(albuterol), { "eMedications.05": "2.5", "eMedications.06": "3706021", [DOSE_CONFIRM_KEY]: "pending" });
    assert.deepEqual(defaultDoseValues({ details: { dose: { unit: "3706021", min: "1", max: "300" } } }), { "eMedications.06": "3706021" });
    assert.deepEqual(defaultDoseValues(null), {});
  });

  it("flags a dose outside the range in the same unit", () => {
    const dose = { amount: "2.5", unit: "3706021", min: "2.5", max: "5" };
    assert.equal(doseOutOfRange("25", "3706021", dose), true);
    assert.equal(doseOutOfRange("1", "3706021", dose), true);
    assert.equal(doseOutOfRange("5", "3706021", dose), false);
    assert.equal(doseOutOfRange("25", "3706015", dose), false);
    assert.equal(doseOutOfRange("", "3706021", dose), false);
  });
});
