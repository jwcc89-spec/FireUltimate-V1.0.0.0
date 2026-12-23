import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CMS_LEVELS, countsTowardAls2, isAlsOnly } from "./cmsServiceLevels";
import { fieldOptions } from "./emsForm";

describe("cmsServiceLevels", () => {
  it("uses real ePayment.50 codes", () => {
    const codes = new Set(fieldOptions({ key: "ePayment.50" }).map((option) => option.value));
    for (const level of CMS_LEVELS) assert.ok(codes.has(level.code), level.name);
  });

  it("treats items not allowed at BLS as ALS interventions", () => {
    assert.equal(isAlsOnly({ levels: ["ILS", "ALS"] }), true);
    assert.equal(isAlsOnly({ levels: ["BLS", "ILS", "ALS"] }), false);
    assert.equal(isAlsOnly({ levels: [] }), false);
  });

  it("counts IV/IO medications toward ALS2 but not saline or dextrose", () => {
    assert.equal(countsTowardAls2({ code: "4337", details: { routes: { ALS: "IV/IO/IM/IN" } } }), true);
    assert.equal(countsTowardAls2({ code: "7806", details: { routes: { ALS: "INH" } } }), false);
    assert.equal(countsTowardAls2({ code: "9863", details: { routes: { ALS: "IV/IO" } } }), false);
    assert.equal(countsTowardAls2({ code: "4850", details: { routes: { ALS: "IV/IO" } } }), false);
  });
});
