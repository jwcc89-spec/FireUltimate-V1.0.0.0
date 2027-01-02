import assert from "node:assert/strict";
import test from "node:test";
import type { EmsAgencySettings } from "../api/ems";
import { emptyNerisFieldLayout, type NerisFieldLayout } from "../api/nerisFieldLayout";
import { buildEmsLayout } from "../ems/emsLayout";
import { nerisAdminRequiredIds, isNerisFieldShown } from "../nerisEditCatalog";
import {
  cleanFieldRules,
  emsDepartmentLockMissing,
  emsRulesFromSettings,
  evaluateFieldRules,
  nerisRulesFromLayout,
} from "./evaluate.mjs";

const chestPainRule = {
  id: "chest-pain-12-lead",
  name: "Chest Pain needs 12-lead",
  enabled: true,
  when: [{ field: "eSituation.11", anyOf: ["R07.9"] }],
  then: { requireProcedures: ["12 Lead ECG"] },
};

test("a two-condition rule requires the field only when both match", () => {
  const rules = cleanFieldRules([
    {
      id: "two",
      name: "Two",
      enabled: true,
      when: [
        { field: "primary_incident_type", anyOf: ["FIRE||STRUCTURE_FIRE||ROOM_AND_CONTENTS_FIRE"] },
        { field: "dispatch_automatic_alarm", anyOf: ["YES"] },
      ],
      then: { require: ["narrative_obstacles"] },
    },
  ]);
  const both = evaluateFieldRules(rules, (id) =>
    id === "primary_incident_type"
      ? ["FIRE||STRUCTURE_FIRE||ROOM_AND_CONTENTS_FIRE"]
      : id === "dispatch_automatic_alarm"
        ? ["YES"]
        : [],
  );
  const one = evaluateFieldRules(rules, (id) => (id === "dispatch_automatic_alarm" ? ["YES"] : []));
  assert.equal(both.require.has("narrative_obstacles"), true);
  assert.equal(one.require.has("narrative_obstacles"), false);
});

test("hide wins over require, and show brings a hidden field back", () => {
  const hidden = evaluateFieldRules(
    cleanFieldRules([
      { id: "h", name: "h", enabled: true, when: [], then: { hide: ["eHistory.06"], require: ["eHistory.06"] } },
    ]),
    () => [],
  );
  assert.equal(hidden.hide.has("eHistory.06"), true);
  assert.equal(hidden.require.has("eHistory.06"), false);
  const shown = evaluateFieldRules(
    cleanFieldRules([
      { id: "h", name: "h", enabled: true, when: [], then: { hide: ["eHistory.06"] } },
      { id: "s", name: "s", enabled: true, when: [{ field: "eSituation.11", anyOf: ["R07.9"] }], then: { show: ["eHistory.06"] } },
    ]),
    (id) => (id === "eSituation.11" ? ["R07.9"] : []),
  );
  assert.equal(shown.hide.has("eHistory.06"), false);
});

test("old ePCR requiredWhen settings still require the same field", () => {
  const settings = {
    hiddenFields: [],
    requiredFields: ["eResponse.15"],
    requiredWhen: { "eScene.07": { key: "eResponse.05", values: ["2205001"] } },
  } as unknown as EmsAgencySettings;
  const layout = buildEmsLayout(settings, []);
  assert.equal(layout.isAgencyRequired("eResponse.15", {}), true);
  assert.equal(layout.isAgencyRequired("eScene.07", {}), false);
  assert.equal(layout.isAgencyRequired("eScene.07", { "eResponse.05": "2205001" }), true);
  const viaRules = evaluateFieldRules(emsRulesFromSettings(settings), (key) =>
    key === "eResponse.05" ? ["2205001"] : [],
  );
  assert.equal(viaRules.require.has("eScene.07"), true);
});

test("a Chest Pain field rule asks Lock for the 12-lead, and changing the impression clears it", () => {
  const settings = { hiddenFields: [], fieldRules: [chestPainRule] };
  assert.deepEqual(
    emsDepartmentLockMissing({ "eSituation.11": "R07.9" }, settings).map((item) => item.label),
    ["12 Lead ECG"],
  );
  assert.deepEqual(
    emsDepartmentLockMissing(
      { "eSituation.11": "R07.9", "eProcedures.ProcedureGroup": [{ id: "p1", "custom.procedureName": "12 lead ecg" }] },
      settings,
    ),
    [],
  );
  assert.deepEqual(emsDepartmentLockMissing({ "eSituation.11": "I21.9" }, settings), []);
});

test("old NERIS requiredWhen and hidden lists still match the catalogue", () => {
  const layout: NerisFieldLayout = {
    ...emptyNerisFieldLayout(),
    requiredWhen: { narrative_obstacles: { key: "dispatch_automatic_alarm", values: ["YES"] } },
    hiddenFields: ["location_use_primary"],
  };
  const values = { dispatch_automatic_alarm: "YES" };
  assert.equal(nerisAdminRequiredIds(layout, values).has("narrative_obstacles"), true);
  assert.equal(nerisAdminRequiredIds(layout, {}).has("narrative_obstacles"), false);
  assert.equal(isNerisFieldShown("location_use_primary", values, layout), false);
  const rules = evaluateFieldRules(nerisRulesFromLayout(layout), (id) => (id === "dispatch_automatic_alarm" ? ["YES"] : []));
  assert.equal(rules.require.has("narrative_obstacles"), true);
});

test("a hidden NERIS alarm question shows again when NERIS requires it", () => {
  const id = "risk_reduction_smoke_alarm_present";
  const layout: NerisFieldLayout = { ...emptyNerisFieldLayout(), hiddenFields: [id] };
  assert.equal(isNerisFieldShown(id, { primary_incident_type: "MEDICAL||ILLNESS||SICK_CASE" }, layout), false);
  assert.equal(isNerisFieldShown(id, { primary_incident_type: "FIRE||STRUCTURE_FIRE||ROOM_AND_CONTENTS_FIRE" }, layout), true);
});

test("cleanFieldRules drops a turned-off empty then, and keeps enabled false", () => {
  const cleaned = cleanFieldRules([
    { id: "off", name: "Off", enabled: false, when: [{ field: "eSituation.11", anyOf: ["R07.9"] }], then: { require: ["eHistory.06"] } },
    { id: "bad", name: "Bad", enabled: true, when: [], then: {} },
  ]);
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0]?.enabled, false);
  assert.equal(evaluateFieldRules(cleaned, () => ["R07.9"]).require.has("eHistory.06"), false);
});
