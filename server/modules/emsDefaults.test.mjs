import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_EMS_LIST_ITEMS, DOSE_UNITS, cleanDose, cleanRestock } from "./emsDefaults.mjs";
import { cleanListItem, cleanWorkflows } from "./ems.mjs";
import { restockLines, restockList } from "./emsRestock.mjs";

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

describe("restock items (15.5)", () => {
  it("cleans names and quantities and merges duplicates", () => {
    assert.deepEqual(cleanRestock([{ name: " IV  Catheter ", qty: "2" }, { name: "iv catheter", qty: 1 }, { name: "", qty: 1 }, { name: "Flush", qty: 0 }, "x"]), [
      { name: "IV Catheter", qty: 3 },
    ]);
    assert.deepEqual(cleanRestock(null), []);
  });

  it("drafts restock items for procedures that exist and one of each medication", () => {
    const procedures = DEFAULT_EMS_LIST_ITEMS.filter((item) => item.listKey === "procedures");
    const iv = procedures.find((item) => item.label === "IV Access");
    assert.deepEqual(iv.details.restock.map((entry) => entry.name), ["IV Catheter", "IV Start Kit", "Saline Lock / Extension Set", "Saline Flush"]);
    assert.ok(procedures.filter((item) => item.details.restock.length > 0).length >= 25);
    const meds = DEFAULT_EMS_LIST_ITEMS.filter((item) => item.listKey === "medications");
    assert.ok(meds.every((item) => item.details.restock.length === 1 && item.details.restock[0].name === item.label));
  });

  it("adds up what this crew charted, skipping prior care and other units", () => {
    const items = [
      { listKey: "procedures", label: "IV Access", details: { restock: [{ name: "IV Catheter", qty: 1 }, { name: "Saline Flush", qty: 1 }] } },
      { listKey: "medications", label: "Naloxone", details: { restock: [{ name: "Naloxone", qty: 1 }, { name: "Saline Flush", qty: 1 }] } },
    ];
    const payload = {
      "eProcedures.ProcedureGroup": [
        { "custom.procedureName": "IV Access" },
        { "custom.procedureName": "iv access" },
        { "custom.procedureName": "IV Access", "eProcedures.02": "9923003" },
      ],
      "eMedications.MedicationGroup": [{ "custom.medicationName": "Naloxone" }, { "custom.medicationName": "Naloxone", "eMedications.13": "9923003" }],
    };
    const list = restockList(payload, items);
    assert.deepEqual(list, [
      { name: "Naloxone", qty: 1 },
      { name: "Saline Flush", qty: 3 },
      { name: "IV Catheter", qty: 2 },
    ]);
    assert.equal(restockLines(list), "1 Naloxone, 3 Saline Flush, 2 IV Catheter");
  });

  it("keeps a cleared restock list on the item", () => {
    assert.deepEqual(cleanListItem({ details: { group: "Vascular", restock: [] } }, true).detailsJson.restock, []);
  });
});

describe("workflows (15.6)", () => {
  it("keeps valid workflows and drops broken ones", () => {
    const cleaned = cleanWorkflows([
      {
        id: "wf-1",
        name: " Chest Pain ",
        when: { key: "eSituation.11", values: ["I20.9", "I20.9"] },
        fields: ["eVitals.03", "bad key", "eSituation.11"],
        procedures: ["12 Lead ECG", ""],
        medications: ["Aspirin"],
      },
      { name: "No condition", when: { key: "eSituation.11", values: [] } },
      { name: "", when: { key: "eSituation.11", values: ["x"] } },
      { id: "wf-1", name: "Dup id", when: { key: "eResponse.05", values: ["2205001"] } },
    ]);
    assert.equal(cleaned.length, 2);
    assert.deepEqual(cleaned[0], {
      id: "wf-1",
      name: "Chest Pain",
      when: { key: "eSituation.11", values: ["I20.9"] },
      fields: ["eVitals.03"],
      procedures: ["12 Lead ECG"],
      medications: ["Aspirin"],
    });
    assert.notEqual(cleaned[1].id, "wf-1");
    assert.deepEqual(cleanWorkflows("nope"), []);
  });
});

describe("destination pick list", () => {
  it("keeps address details when edited", () => {
    const item = cleanListItem(
      { details: { address: "350 N Wall St", city: "Kankakee", state: "17", zip: "60901", county: "17091", type: "4221003", junk: "x" } },
      true,
    );
    assert.deepEqual(item.detailsJson, { address: "350 N Wall St", city: "Kankakee", state: "17", zip: "60901", county: "17091", type: "4221003" });
    assert.deepEqual(cleanListItem({ details: { state: "Illinois", zip: "6090", county: "Kankakee" } }, true).detailsJson, {});
  });
});
