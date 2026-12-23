import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_EMS_LIST_ITEMS, DOSE_UNITS, cleanDose } from "./emsDefaults.mjs";
import { cleanListItem } from "./ems.mjs";

describe("medication default doses", () => {
  it("cleans amounts, units, range order and notes", () => {
    assert.deepEqual(cleanDose({ amount: "2.5", unit: DOSE_UNITS.mg, min: "5", max: "2.5", note: "  Adult   dose " }), {
      amount: "2.5",
      unit: DOSE_UNITS.mg,
      min: "2.5",
      max: "5",
      note: "Adult dose",
    });
    assert.deepEqual(cleanDose({ amount: "abc", unit: "999", min: -1 }), {});
    assert.deepEqual(cleanDose(null), {});
  });

  it("gives every Region VII medication a dose object, and albuterol 2.5 mg", () => {
    const meds = DEFAULT_EMS_LIST_ITEMS.filter((item) => item.listKey === "medications");
    assert.ok(meds.every((item) => item.details.dose && typeof item.details.dose === "object"));
    const albuterol = meds.find((item) => item.label.startsWith("Albuterol"));
    assert.deepEqual(albuterol.details.dose, {
      amount: "2.5",
      unit: DOSE_UNITS.mg,
      min: "2.5",
      max: "5",
      note: albuterol.details.dose.note,
    });
  });

  it("keeps a saved dose (including a cleared one) on the list item", () => {
    const item = cleanListItem({ details: { routes: { ALS: "NEB" }, dose: { amount: "4", unit: DOSE_UNITS.mg } } }, true);
    assert.deepEqual(item.detailsJson.dose, { amount: "4", unit: DOSE_UNITS.mg });
    assert.deepEqual(cleanListItem({ details: { dose: {} } }, true).detailsJson.dose, {});
    assert.equal("dose" in cleanListItem({ details: { group: "Airway" } }, true).detailsJson, false);
  });
});
