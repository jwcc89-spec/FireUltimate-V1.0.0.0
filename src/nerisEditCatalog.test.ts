import assert from "node:assert/strict";
import test from "node:test";
import { emptyNerisFieldLayout, type NerisFieldLayout } from "./api/nerisFieldLayout";
import {
  NERIS_RISK_FIELDS,
  NERIS_UNIT_FIELDS,
  allNerisEditFields,
  canUseNerisButtons,
  findNerisEditField,
  isNerisFieldShown,
  isRiskDetailFilled,
  isUnitFieldRequired,
  nerisAdminRequiredIds,
  nerisButtonLayout,
  nerisEditFieldOptions,
  nerisEditPolicy,
  nerisRelaxedIds,
  riskDetailRequiredIds,
  riskProtectionOpen,
  unitFieldId,
  type NerisUnitFieldKey,
} from "./nerisEditCatalog";
import { validateNerisSection } from "./nerisMetadata";

const layoutWith = (patch: Partial<NerisFieldLayout>): NerisFieldLayout => ({ ...emptyNerisFieldLayout(), ...patch });
const SICK = { primary_incident_type: "MEDICAL||ILLNESS||SICK_CASE" };
const FIRE = { primary_incident_type: "FIRE||STRUCTURE_FIRE||ROOM_AND_CONTENTS_FIRE" };
const unitRequired = (unit: { isCanceledEnroute?: boolean; responseMode?: string }, layout: NerisFieldLayout | null, values = SICK) =>
  NERIS_UNIT_FIELDS.map((field) => field.id.slice("resource_unit.".length) as NerisUnitFieldKey).filter((key) =>
    isUnitFieldRequired(key, unit, values, layout),
  );

test("with no saved rules, a unit needs exactly what it needs today", () => {
  assert.deepEqual(unitRequired({}, null), ["unitId", "dispatchTime", "enrouteTime", "onSceneTime", "clearTime", "personnel"]);
  assert.deepEqual(unitRequired({ isCanceledEnroute: true }, null), ["unitId", "dispatchTime", "canceledTime", "clearTime", "personnel"]);
});

test("an admin can relax, hide and require unit fields, but never the unit ID", () => {
  const layout = layoutWith({
    hiddenFields: [unitFieldId("unitId"), unitFieldId("enrouteTime")],
    relaxedRequiredFields: [unitFieldId("unitId"), unitFieldId("personnel")],
    requiredFields: [unitFieldId("responseMode"), unitFieldId("unitType")],
  });
  assert.deepEqual(unitRequired({}, layout), ["unitId", "responseMode", "dispatchTime", "onSceneTime", "clearTime"]);
  assert.equal(isNerisFieldShown(unitFieldId("unitId"), SICK, layout), true);
  assert.equal(isNerisFieldShown(unitFieldId("enrouteTime"), SICK, layout), false);
});

test("a unit condition is checked on that unit only, and a workflow can require a unit field", () => {
  const layout = layoutWith({
    requiredWhen: { [unitFieldId("unitNarrative")]: { key: unitFieldId("responseMode"), values: ["EMERGENT"] } },
    workflows: [{ id: "w", name: "w", when: { key: "dispatch_automatic_alarm", values: ["YES"] }, fields: [unitFieldId("stagedTime")] }],
  });
  assert.ok(unitRequired({ responseMode: "EMERGENT" }, layout).includes("unitNarrative"));
  assert.ok(!unitRequired({ responseMode: "NON_EMERGENT" }, layout).includes("unitNarrative"));
  const alarm = { ...SICK, dispatch_automatic_alarm: "YES" };
  assert.ok(unitRequired({}, layout, alarm).includes("stagedTime"));
  assert.ok(!unitRequired({ isCanceledEnroute: true }, layout, alarm).includes("stagedTime"));
  assert.ok(!nerisAdminRequiredIds(layout, alarm).has(unitFieldId("stagedTime")));
});

test("a report field can be required by an answer on any unit", () => {
  const layout = layoutWith({ requiredWhen: { narrative_obstacles: { key: unitFieldId("transportMode"), values: ["EMERGENT"] } } });
  const withUnits = (mode: string) => ({ ...SICK, resource_units_json: JSON.stringify([{ transportMode: "" }, { transportMode: mode }]) });
  assert.ok(nerisAdminRequiredIds(layout, withUnits("EMERGENT")).has("narrative_obstacles"));
  assert.ok(!nerisAdminRequiredIds(layout, withUnits("NON_EMERGENT")).has("narrative_obstacles"));
});

test("a hidden field is never also required", () => {
  const layout = layoutWith({ hiddenFields: ["location_use_primary"] });
  const admin = nerisAdminRequiredIds(layout, SICK, ["location_use_primary"]);
  assert.equal(admin.has("location_use_primary"), false);
  assert.equal(validateNerisSection("location", SICK, admin, nerisRelaxedIds(layout)).errors.location_use_primary, undefined);
});

test("a hidden alarm question comes back, required, on a structure fire", () => {
  const id = "risk_reduction_smoke_alarm_present";
  const layout = layoutWith({ hiddenFields: [id], relaxedRequiredFields: [id] });
  assert.equal(isNerisFieldShown(id, SICK, layout), false);
  assert.equal(isNerisFieldShown(id, FIRE, layout), true);
  const errors = (values: Record<string, string>) =>
    validateNerisSection("riskReduction", values, nerisAdminRequiredIds(layout, values), nerisRelaxedIds(layout)).errors;
  assert.ok(errors(FIRE)[id]);
  assert.equal(errors(SICK)[id], undefined);
});

test("Risk Reduction follow-up answers are required only while they are on screen", () => {
  const layout = layoutWith({ requiredFields: ["risk_reduction_smoke_alarm_types", "risk_reduction_contact_full_name"] });
  const ids = (values: Record<string, string>) => riskDetailRequiredIds(values, layout, nerisAdminRequiredIds(layout, values));
  assert.deepEqual(ids({ ...FIRE, risk_reduction_smoke_alarm_present: "NO" }), []);
  assert.deepEqual(ids({ ...FIRE, risk_reduction_smoke_alarm_present: "YES" }), ["risk_reduction_smoke_alarm_types"]);
  assert.deepEqual(ids({ ...SICK, risk_reduction_smoke_alarm_present: "YES" }), []);
  assert.deepEqual(ids({ ...SICK, risk_reduction_contacts_made: "YES" }), ["risk_reduction_contact_full_name"]);
  assert.equal(riskProtectionOpen(SICK, null, new Set()), false);
  assert.equal(riskProtectionOpen(FIRE, null, new Set()), true);
  assert.equal(isRiskDetailFilled("risk_reduction_fire_suppression_systems_json", { risk_reduction_fire_suppression_systems_json: "[]" }), false);
});

test("the Edit Fields lists hold only real, unique, savable fields", () => {
  const fields = allNerisEditFields();
  const ids = fields.map((field) => field.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-zA-Z0-9_.-]{1,80}$/);
  for (const gone of ["risk_reduction_referrals", "riskReduction_notes", "resources_notes", "resource_primary_unit_type"]) assert.ok(!ids.includes(gone));
  assert.ok(allNerisEditFields(["resource_primary_unit_type"]).some((field) => field.id === "resource_primary_unit_type"));
  assert.equal(nerisEditPolicy(findNerisEditField(unitFieldId("unitId"))!).locked, true);
  assert.equal(nerisEditPolicy(findNerisEditField(unitFieldId("unitType"))!).canRequire, false);
  assert.equal(nerisEditPolicy(findNerisEditField(unitFieldId("personnel"))!).tag, "Required by default");
  assert.equal(nerisEditPolicy(NERIS_RISK_FIELDS.find((field) => field.id === "risk_reduction_fire_alarm_present")!).conditional, true);
});

test("buttons: Standard, Dropdown only, and up to 4 buttons plus Other", () => {
  const field = findNerisEditField("location_use_primary")!;
  const options = nerisEditFieldOptions(field);
  const codes = options.slice(0, 5).map((option) => option.value);
  assert.equal(nerisButtonLayout(field, layoutWith({})), null);
  assert.deepEqual(nerisButtonLayout(field, layoutWith({ fieldButtons: { [field.id]: { mode: "dropdown", codes: [] } } })), { mode: "dropdown" });
  const result = nerisButtonLayout(field, layoutWith({ fieldButtons: { [field.id]: { mode: "buttons", codes: ["GONE", ...codes.slice(0, 3)] } } }));
  assert.ok(result?.mode === "buttons");
  assert.deepEqual(result.buttons.map((option) => option.value), codes.slice(0, 3));
  assert.equal(result.rest.length, options.length - 3);
  assert.equal(canUseNerisButtons(findNerisEditField("incident_aid_type")!), false);
  assert.equal(canUseNerisButtons(findNerisEditField(unitFieldId("responseMode"))!), true);
});
