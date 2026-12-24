import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CMS_LEVELS, countsTowardAls2, isAlsOnly, suggestCmsLevel } from "./cmsServiceLevels";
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

  const item = (label: string, levels: string[]) => ({ id: label, listKey: "x", code: "", label, levels, details: {}, enabled: true, isSystem: true, sortOrder: 0 });
  const lists = { procedures: [item("12 Lead ECG", ["BLS", "ILS", "ALS"]), item("IV Access", ["ILS", "ALS"])], medications: [] };
  const transport = { "eDisposition.30": "4230001" };

  it("suggests nothing without a transport", () => {
    assert.equal(suggestCmsLevel({ "eDisposition.30": "4230007" }, lists).code, "");
  });

  it("suggests BLS or BLS Emergency from response mode", () => {
    assert.equal(suggestCmsLevel(transport, lists).code, "2650007");
    assert.equal(suggestCmsLevel({ ...transport, "eResponse.23": "2223001" }, lists).code, "2650009");
  });

  it("suggests ALS1 for an ALS crew member (assessment) or an ALS intervention", () => {
    const crew = { "eCrew.CrewGroup": [{ id: "c1", "eCrew.01": "Pat Medic", "eCrew.02": "9925007" }] };
    const assessed = suggestCmsLevel({ ...transport, ...crew, "eResponse.23": "2223001" }, lists);
    assert.equal(assessed.code, "2650003");
    assert.match(assessed.reasons.join(" "), /ALS assessment: Pat Medic/);
    const iv = { "eProcedures.ProcedureGroup": [{ id: "p1", "custom.procedureName": "IV Access", "eProcedures.03": "392231009" }] };
    assert.equal(suggestCmsLevel({ ...transport, ...iv }, lists).code, "2650001");
  });

  it("suggests ALS2 for intubation or three IV medications, but only notes defibrillation", () => {
    const tube = { "eProcedures.ProcedureGroup": [{ id: "p1", "custom.procedureName": "Endotracheal Intubation", "eProcedures.03": "112798008" }] };
    const als2 = suggestCmsLevel({ ...transport, ...tube }, lists);
    assert.equal(als2.code, "2650005");
    assert.match(als2.reasons[0], /Endotracheal Intubation/);
    const med = (id: string, code: string) => ({ id, "custom.medicationName": id, "eMedications.03": code, "eMedications.04": "9927023" });
    const three = { "eMedications.MedicationGroup": [med("Epi", "3992"), med("Amio", "703"), med("Epi 2", "3992")] };
    assert.equal(suggestCmsLevel({ ...transport, ...three }, lists).code, "2650005");
    const withSaline = { "eMedications.MedicationGroup": [med("Epi", "3992"), med("Amio", "703"), med("NS", "9863")] };
    assert.notEqual(suggestCmsLevel({ ...transport, ...withSaline }, lists).code, "2650005");
    const shock = { "eProcedures.ProcedureGroup": [{ id: "p1", "custom.procedureName": "Defibrillation", "eProcedures.03": "426220008" }] };
    const defib = suggestCmsLevel({ ...transport, ...shock }, lists);
    assert.notEqual(defib.code, "2650005");
    assert.equal(defib.notes.length, 1);
  });

  it("leaves out treatments given before this unit's care", () => {
    const prior = { "eProcedures.ProcedureGroup": [{ id: "p1", "custom.procedureName": "Endotracheal Intubation", "eProcedures.03": "112798008", "eProcedures.02": "9923003" }] };
    assert.equal(suggestCmsLevel({ ...transport, ...prior }, lists).code, "2650007");
  });
});
