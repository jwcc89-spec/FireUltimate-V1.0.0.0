import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CREW_GROUP,
  EMS_SECTIONS,
  HOME_MEDS_GROUP,
  buttonChoices,
  fieldApplies,
  fieldKind,
  fieldOptions,
  isStateRequired,
  migrateFlatRows,
  nemsisElement,
  SYMPTOM_OPTIONS,
  rowGroupFieldKeys,
  type EmsFieldDef,
  type EmsGroup,
  type EmsRowGroup,
} from "./emsForm";
import { ALL_EXAM_REGIONS } from "./emsExam";

/** Every field definition on the chart, including the fields inside repeating cards. */
function allFields(): EmsFieldDef[] {
  const fields: EmsFieldDef[] = [];
  const addRowGroup = (def: EmsRowGroup) => {
    fields.push(...def.fields);
    for (const child of def.children ?? []) addRowGroup(child);
  };
  for (const section of EMS_SECTIONS) {
    for (const group of section.groups) {
      fields.push(...(group.fields ?? []));
      if (group.custom === "assessments") {
        for (const region of ALL_EXAM_REGIONS) {
          fields.push({ key: region.key });
          if (region.locationKey) fields.push({ key: region.locationKey });
        }
        fields.push({ key: "eExam.03" });
      }
      if (group.rowGroup) addRowGroup(group.rowGroup);
    }
  }
  return fields;
}

test("every NEMSIS field on the chart is in the data dictionary (so it has a name, code list and format)", () => {
  const unknown = allFields()
    .map((field) => field.key)
    .filter((key) => !key.startsWith("custom.") && !nemsisElement(key));
  assert.deepEqual(unknown, []);
});

test("a field never shows twice on the chart", () => {
  const seen = new Map<string, number>();
  for (const field of allFields()) seen.set(field.key, (seen.get(field.key) ?? 0) + 1);
  const repeated = [...seen.entries()].filter(([, count]) => count > 1).map(([key]) => key);
  assert.deepEqual(repeated, []);
});

test("repeating elements without a code list become list inputs, file elements become file inputs", () => {
  assert.equal(fieldKind({ key: "ePatient.19" }), "list");
  assert.equal(fieldKind({ key: "eOutcome.10" }), "list");
  assert.equal(fieldKind({ key: "eSituation.17" }), "list");
  assert.equal(fieldKind({ key: "eDevice.05" }), "file");
  assert.equal(fieldKind({ key: "eOther.11" }), "file");
  assert.equal(fieldKind({ key: "eLabs.08" }), "file");
  assert.equal(fieldKind({ key: "eDevice.03" }), "multi");
  assert.equal(fieldKind({ key: "eDisposition.11" }), "number");
  assert.equal(fieldKind({ key: "eTimes.04" }), "time");
});

test("pertinent negatives are only offered where the export can write them (elements that can be empty)", () => {
  const exam = fieldOptions({ key: "eExam.07" }).map((option) => option.value);
  assert.ok(!exam.some((code) => code.startsWith("8801")), "eExam.07 cannot be empty, so it has no pertinent negatives");
  const history = fieldOptions({ key: "eHistory.17" }).map((option) => option.value);
  assert.ok(history.some((code) => code.startsWith("8801")), "eHistory.17 can be empty, so Refused and Unable to Complete stay");
  const symptoms = fieldOptions({ key: "eSituation.10", options: SYMPTOM_OPTIONS }).map((option) => option.value);
  assert.ok(!symptoms.includes("8801031"), "Symptom Not Present needs an ICD-10 code beside it, so it is not a symptom choice");
});

test("hospital results are never starred or listed as missing (they come back after the call)", () => {
  assert.equal(isStateRequired("eOutcome.01"), false);
  assert.equal(isStateRequired("eOutcome.13"), false);
  assert.equal(isStateRequired("eDisposition.27"), true);
});

test("Depart Scene stays editable for No Patient Found; only Cancelled PTA greys it out", () => {
  let timesGroup: EmsGroup | undefined;
  let depart: EmsFieldDef | undefined;
  for (const section of EMS_SECTIONS) {
    for (const group of section.groups) {
      const field = group.fields?.find((entry) => entry.key === "eTimes.09");
      if (field) {
        timesGroup = group;
        depart = field;
      }
    }
  }
  assert.ok(timesGroup && depart);
  assert.equal(fieldApplies(timesGroup, depart, { "eDisposition.27": "4227009" }), true);
  assert.equal(fieldApplies(timesGroup, depart, { "eDisposition.27": "4227003" }), true);
  assert.equal(fieldApplies(timesGroup, depart, { "eDisposition.27": "4227001" }), true);
  assert.equal(fieldApplies(timesGroup, depart, { "eDisposition.27": "4227005" }), false);
});

test("lung and chest findings use the NEMSIS exam elements", () => {
  const byId = Object.fromEntries(ALL_EXAM_REGIONS.map((region) => [region.id, region]));
  assert.deepEqual([byId.lungs.key, byId.lungs.locationKey], ["eExam.23", "eExam.22"]);
  assert.deepEqual([byId.chest.key, byId.chest.locationKey], ["eExam.25", "eExam.24"]);
});

test("old flat charts move into rows: one protocol row per protocol, crew safety and other agencies in one row", () => {
  const moved = migrateFlatRows({
    "eProtocols.01": ["3601001", "3601003"],
    "eProtocols.02": "3602003",
    "eOther.03": ["4503001", "4503003"],
    "eOther.05": "9923003",
    "eScene.25": "2725005",
    "ePatient.02": "Doe",
  });
  const protocols = moved["eProtocols.ProtocolGroup"] as Record<string, unknown>[];
  assert.equal(protocols.length, 2);
  assert.equal(protocols[0]["eProtocols.01"], "3601001");
  assert.equal(protocols[1]["eProtocols.01"], "3601003");
  assert.equal(protocols[1]["eProtocols.02"], "3602003");
  const crew = moved["eOther.EMSCrewMemberGroup"] as Record<string, unknown>[];
  assert.equal(crew.length, 1);
  assert.deepEqual(crew[0]["eOther.03"], ["4503001", "4503003"]);
  const agencies = moved["eScene.ResponderGroup"] as Record<string, unknown>[];
  assert.equal(agencies[0]["eScene.25"], "2725005");
  assert.equal(moved["eProtocols.01"], undefined);
  assert.equal(moved["eOther.03"], undefined);
  assert.equal(moved["ePatient.02"], "Doe");
  const again = migrateFlatRows(moved);
  assert.equal(again, moved, "a chart that already has rows is left as it is");
  const untouched = { "ePatient.02": "Doe" };
  assert.equal(migrateFlatRows(untouched), untouched);
});

test("every element the five pre-test charts use has a place on the chart (Stage 5)", () => {
  const places = new Set<string>(allFields().map((field) => field.key));
  for (const section of EMS_SECTIONS) for (const group of section.groups) if (group.rowGroup) for (const key of rowGroupFieldKeys(group.rowGroup)) places.add(key);
  // Row editors and special screens (vitals, flowchart, signatures, crew and home medication tables, settings).
  const screens = [
    "src/pages/ems/EmsVitalsEditor.tsx",
    "src/pages/ems/EmsFlowchart.tsx",
    "src/pages/ems/EmsSignatures.tsx",
    "src/pages/ems/EmsSettingsPage.tsx",
    "src/pages/ems/EmsForms.tsx",
    "src/pages/ems/EmsPanels.tsx",
    "src/ems/emsExam.ts",
    "src/pages/ems/EmsFields.tsx",
    "src/ems/emsClinical.ts",
  ];
  for (const file of screens) for (const match of readFileSync(file, "utf8").matchAll(/"([de][A-Za-z]*\.\d+)"/g)) places.add(match[1]);
  // Written by the server, not typed: report number, software, agency, state, and the custom elements of the export.
  const server = /^(eRecord|dAgency|eCustomConfiguration|eCustomResults)\.|^eResponse\.0[12]$/;
  const cases = [
    "2026-EMS-1-RespiratoryTransfer_v351.xml",
    "2026-EMS-2-Drowning_v351.xml",
    "2026-EMS-3-Fire_v351.xml",
    "2026-EMS-4-CanceledStandby_v351.xml",
    "2026-EMS-5-Evacuation_v351.xml",
  ];
  const missing = new Set<string>();
  for (const name of cases) {
    const xml = readFileSync(`docs/ems/nemsis-pretesting/xml/full/${name}`, "utf8");
    for (const match of xml.matchAll(/<([A-Za-z]+\.\d+)[\s>/]/g)) {
      const id = match[1];
      if (!id.startsWith("e") && !id.startsWith("d")) continue;
      if (!server.test(id) && !places.has(id) && ![CREW_GROUP, HOME_MEDS_GROUP].includes(id)) missing.add(id);
    }
  }
  assert.deepEqual([...missing].sort(), []);
});

test("Edit Fields quick codes keep all buttons even when the labels are long", () => {
  const field: EmsFieldDef = {
    key: "eDispatch.02",
    label: "EMD Performed",
    quick: ["2302001", "2302003", "2302005", "2302007"],
  };
  const choices = buttonChoices(field, fieldOptions(field));
  assert.ok(choices);
  assert.equal(choices!.buttons.length, 4, "all four Edit Fields picks must show (do not trim for row width)");
  assert.deepEqual(
    choices!.buttons.map((option) => option.value),
    ["2302001", "2302003", "2302005", "2302007"],
  );
});

test("dropdown mode from Edit Fields hides the buttons", () => {
  const field: EmsFieldDef = { key: "eDispatch.02", label: "EMD Performed", dropdown: true, quick: ["2302001"] };
  assert.equal(buttonChoices(field, fieldOptions(field)), null);
});
