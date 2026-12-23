import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EmsAgencySettings, EmsListItem, EmsWorkflow } from "../api/ems";
import { restockList as serverRestockList } from "../../server/modules/emsRestock.mjs";
import { missingRequired } from "./emsClinical";
import { buildEmsLayout } from "./emsLayout";
import { restockList } from "./restock";
import { activeWorkflows, missingWorkflowTreatments } from "./workflows";

const chestPain: EmsWorkflow = {
  id: "wf-1",
  name: "Chest Pain",
  when: { key: "eSituation.11", values: ["I20.9"] },
  fields: ["eHistory.06"],
  procedures: ["12 Lead ECG"],
  medications: ["Aspirin"],
};

describe("workflows (15.6)", () => {
  it("starts only when the field has one of the answers", () => {
    assert.equal(activeWorkflows([chestPain], { "eSituation.11": "I20.9" }).length, 1);
    assert.equal(activeWorkflows([chestPain], { "eSituation.11": "R07.9" }).length, 0);
    assert.equal(activeWorkflows(undefined, {}).length, 0);
  });

  it("lists procedures and medications that are not charted yet", () => {
    const payload = {
      "eSituation.11": "I20.9",
      "eProcedures.ProcedureGroup": [{ id: "p1", "custom.procedureName": "12 lead ecg" }],
    };
    assert.deepEqual(
      missingWorkflowTreatments([chestPain], payload).map((item) => [item.groupId, item.label]),
      [["medications", "Aspirin (Chest Pain workflow)"]],
    );
  });

  it("makes its fields required on the chart and adds its treatments to the missing list", () => {
    const settings = { hiddenFields: [], workflows: [chestPain] } as unknown as EmsAgencySettings;
    const layout = buildEmsLayout(settings, []);
    assert.equal(layout.isAgencyRequired("eHistory.06", { "eSituation.11": "I20.9" }), true);
    assert.equal(layout.isAgencyRequired("eHistory.06", {}), false);
    const labels = missingRequired({ "eSituation.11": "I20.9" }, { sections: layout.sections, isAgencyRequired: layout.isAgencyRequired, workflows: [chestPain] }).map(
      (item) => item.label,
    );
    assert.ok(labels.includes("12 Lead ECG (Chest Pain workflow)"));
    assert.ok(labels.includes("Aspirin (Chest Pain workflow)"));
  });
});

describe("confirm dose (15.3)", () => {
  it("blocks Lock until a filled-in default dose is confirmed", () => {
    const row = { id: "m1", "custom.medicationName": "Albuterol", "eMedications.01": "2026-12-23T14:02:00", "custom.doseConfirm": "pending" };
    const pending = missingRequired({ "eMedications.MedicationGroup": [row] }).map((item) => item.label);
    assert.ok(pending.includes("Confirm dose: Albuterol 14:02"));
    const confirmed = missingRequired({ "eMedications.MedicationGroup": [{ ...row, "custom.doseConfirm": "yes" }] }).map((item) => item.label);
    assert.equal(confirmed.some((label) => label.startsWith("Confirm dose")), false);
  });
});

describe("restock list (15.5)", () => {
  it("matches the server's list", () => {
    const item = (listKey: string, label: string, restock: { name: string; qty: number }[]): EmsListItem => ({
      id: label,
      listKey,
      code: "",
      label,
      levels: [],
      details: { restock },
      enabled: true,
      isSystem: true,
      sortOrder: 0,
    });
    const lists = {
      procedures: [item("procedures", "IV Access", [{ name: "IV Catheter", qty: 1 }, { name: "Saline Flush", qty: 1 }])],
      medications: [item("medications", "Naloxone", [{ name: "Naloxone", qty: 1 }])],
    };
    const payload = {
      "eProcedures.ProcedureGroup": [{ id: "p1", "custom.procedureName": "IV Access" }, { id: "p2", "custom.procedureName": "IV Access", "eProcedures.15": "9923003" }],
      "eMedications.MedicationGroup": [{ id: "m1", "custom.medicationName": "Naloxone" }],
    };
    const client = restockList(payload, lists);
    assert.deepEqual(client, [
      { name: "Naloxone", qty: 1 },
      { name: "IV Catheter", qty: 1 },
      { name: "Saline Flush", qty: 1 },
    ]);
    assert.deepEqual(serverRestockList(payload, [...lists.procedures, ...lists.medications]), client);
  });
});
