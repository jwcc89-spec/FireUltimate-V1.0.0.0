import assert from "node:assert/strict";
import test from "node:test";
import { normalizeNerisFieldLayout } from "./nerisFieldLayout.mjs";

test("an old saved layout still loads, with no buttons", () => {
  const old = { hiddenFields: ["location_county"], requiredFields: ["location_place_type"], requiredWhen: {}, workflows: [], relaxedRequiredFields: [] };
  assert.deepEqual(normalizeNerisFieldLayout(old), { ...old, fieldButtons: {}, fieldRules: [] });
  assert.deepEqual(normalizeNerisFieldLayout(null).fieldButtons, {});
  assert.deepEqual(normalizeNerisFieldLayout(null).fieldRules, []);
});

test("fields NERIS always needs cannot be hidden or made optional", () => {
  const ids = ["resource_unit.unitId", "resource_primary_unit_id", "primary_incident_type"];
  const saved = normalizeNerisFieldLayout({ hiddenFields: ids, relaxedRequiredFields: ids });
  assert.deepEqual(saved.hiddenFields, []);
  assert.deepEqual(saved.relaxedRequiredFields, []);
});

test("an alarm question can be hidden for other incident types but never made optional", () => {
  const ids = ["risk_reduction_smoke_alarm_present"];
  const saved = normalizeNerisFieldLayout({ hiddenFields: ids, relaxedRequiredFields: ids });
  assert.deepEqual(saved.hiddenFields, ids);
  assert.deepEqual(saved.relaxedRequiredFields, []);
});

test("hiding a default-required field keeps it optional", () => {
  const ids = ["resource_unit.personnel"];
  assert.deepEqual(normalizeNerisFieldLayout({ hiddenFields: ids, relaxedRequiredFields: ids }).relaxedRequiredFields, ids);
});

test("buttons keep long codes whole, stop at 4, and drop bad entries", () => {
  const long = "HAZARDOUS_SITUATION_MITIGATION||ATMOSPHERIC_MONITORING_EXTERIOR_FENCELINE";
  const saved = normalizeNerisFieldLayout({
    fieldButtons: {
      incident_actions_taken: { mode: "buttons", codes: [long, long, "B", "C", "D", "E", 5] },
      location_use_primary: { mode: "dropdown", codes: ["X"] },
      empty: { mode: "buttons", codes: [] },
      "bad key": { mode: "dropdown" },
    },
  });
  assert.deepEqual(saved.fieldButtons, {
    incident_actions_taken: { mode: "buttons", codes: [long, "B", "C", "D"] },
    location_use_primary: { mode: "dropdown", codes: [] },
  });
});
