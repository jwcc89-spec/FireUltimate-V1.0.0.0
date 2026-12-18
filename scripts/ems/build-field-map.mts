/**
 * Writes docs/ems/illinois-351-field-map.md: every element Illinois collects, its usage, and where the EHR form has it.
 * Run: npx tsx scripts/ems/build-field-map.mts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { ALL_EXAM_REGIONS } from "../../src/ems/emsExam";
import { CREW_GROUP, EMS_SECTIONS, HOME_MEDS_GROUP, nemsisElement, type EmsRowGroup } from "../../src/ems/emsForm";

interface IllinoisElement {
  id: string;
  name: string;
  usage: string | null;
  source: string;
}

const illinois = JSON.parse(readFileSync("docs/ems/illinois-351-elements.json", "utf8")) as { elements: IllinoisElement[] };

const tableFields: Record<string, string[]> = {
  crew: ["eCrew.01", "eCrew.02", "eCrew.03"],
  homeMeds: ["eHistory.12", "eHistory.13", "eHistory.14", "eHistory.15"],
};
const where = new Map<string, string>();
/** Every element key a repeating-row group edits (its own fields and its nested groups'). */
function rowGroupKeys(def: EmsRowGroup): string[] {
  return [...def.fields.map((field) => field.key), ...(def.children ?? []).flatMap(rowGroupKeys)];
}
for (const section of EMS_SECTIONS) {
  for (const group of section.groups) {
    const place = `${section.label} > ${group.label}`;
    for (const field of group.fields ?? []) where.set(field.key, place);
    for (const key of group.table ? tableFields[group.table] : []) where.set(key, place);
    // Assessments tab: the regions are listed in emsExam.ts.
    if (group.custom === "assessments") {
      where.set("eExam.03", place);
      for (const region of ALL_EXAM_REGIONS) {
        where.set(region.key, place);
        if (region.locationKey) where.set(region.locationKey, place);
      }
    }
    if (group.rowGroup) for (const key of rowGroupKeys(group.rowGroup)) where.set(key, place);
  }
}
where.set("eRecord.01", "Set by the server (report number)");
where.set("eResponse.01", "Planned: filled from EMS Settings (E7)");
where.set("eResponse.02", "Planned: filled from EMS Settings (E7)");
where.set("eResponse.05", "Incident > Response (defaults to 911 Response when started from an incident)");

/**
 * Elements captured by row editors and special screens (vitals, medications, procedures, signatures, settings) are not
 * in EMS_SECTIONS field lists, so scan the source files for quoted element ids ("eVitals.06"). First match wins.
 * EmsReview / EmsSummaries only display values and add no ids that are not already here.
 */
const SCREEN_FILES: { file: string; place: string }[] = [
  { file: "src/pages/ems/EmsVitalsEditor.tsx", place: "Vitals editor" },
  { file: "src/pages/ems/EmsFlowchart.tsx", place: "Flowchart (medications / procedures / events)" },
  { file: "src/pages/ems/EmsSignatures.tsx", place: "Signatures" },
  { file: "src/pages/ems/EmsSettingsPage.tsx", place: "EMS Settings" },
  { file: "src/pages/ems/EmsForms.tsx", place: "Forms (EmsForms)" },
  { file: "src/pages/ems/EmsPanels.tsx", place: "Clinical panels (EmsPanels)" },
  { file: "src/pages/ems/EmsFields.tsx", place: "Field widgets (EmsFields)" },
  { file: "src/ems/emsClinical.ts", place: "Calculated or defaulted in the chart (emsClinical)" },
];
const screenPlace = new Map<string, string>([
  ["dAgency.01", "EMS Settings (IDPH Agency ID)"],
  ["dAgency.02", "EMS Settings (Agency Number)"],
]);
for (const screen of SCREEN_FILES) {
  for (const match of readFileSync(screen.file, "utf8").matchAll(/"([de][A-Za-z]*\.\d+)"/g)) {
    if (!screenPlace.has(match[1])) screenPlace.set(match[1], screen.place);
  }
}

const planned: Record<string, string> = {
  dAgency: "E7 (EMS Settings page)",
  dConfiguration: "E7 (EMS Settings page)",
  dContact: "E7 (EMS Settings page)",
  dLocation: "E7 (EMS Settings page)",
  dPersonnel: "E7 (EMS Settings page)",
  dVehicle: "E7 (EMS Settings page)",
  dRecord: "NEMSIS export (software info)",
  eRecord: "NEMSIS export (software info)",
  eState: "NEMSIS export",
  eVitals: "E3 Vitals",
  eExam: "E3 Assessments",
  eSituation: "E3 Assessments",
  eInjury: "E5 Forms (trauma)",
  eArrest: "E5 Forms (cardiac arrest)",
  eMedications: "E4 Flowchart",
  eProcedures: "E4 Flowchart",
  eAirway: "E4 Flowchart",
  eProtocols: "E4 Flowchart",
  eNarrative: "E5 Narrative",
  ePayment: "E6 Billing",
  eOther: "E6 Signatures",
  eOutcome: "Later (hospital outcome data)",
};

const rows = illinois.elements.map((element) => {
  const prefix = element.id.split(".")[0];
  const placed = where.get(element.id) ?? screenPlace.get(element.id);
  const national = nemsisElement(element.id)?.usage ?? "";
  const usage = element.usage || "Added by IDPH memo 2026-06-03";
  return `| ${element.id} | ${element.name.replace(/\|/g, "/")} | ${usage} | ${national} | ${placed ?? `Planned: ${planned[prefix] ?? "Later"}`} |`;
});
const built = illinois.elements.filter((element) => where.has(element.id) || screenPlace.has(element.id)).length;

const extras = [...where.keys()]
  .filter((key) => !illinois.elements.some((element) => element.id === key) && !key.startsWith("custom."))
  .sort();

const markdown = `# Illinois NEMSIS 3.5.1 field map

Generated by \`npx tsx scripts/ems/build-field-map.mts\` from \`docs/ems/illinois-351-elements.json\`, the NEMSIS dictionary
(\`src/ems/nemsisElements.generated.ts\`) and the form layout (\`src/ems/emsForm.ts\`). Do not edit by hand; rerun the script.

- Illinois elements: ${illinois.elements.length}. On the EHR form now: ${built}.
- "Illinois" is the IDPH usage (Mandatory = must have a real value; Required = a value or a Not Value).
- Group keys in the payload: \`${CREW_GROUP}\` (crew rows) and \`${HOME_MEDS_GROUP}\` (home medication rows).
- Home medication names are free text in \`custom.medicationName\` until RxNorm lookup fills eHistory.12.
- City fields (eScene.17, ePatient.06, eDisposition.04) hold the city name; the export must turn them into GNIS codes.

| Element | Name | Illinois | National | Where in FireUltimate |
| --- | --- | --- | --- | --- |
${rows.join("\n")}

## Also on the form (not on the Illinois list)

${extras.map((key) => `- ${key} ${nemsisElement(key)?.name ?? ""} — ${where.get(key)}`).join("\n")}
`;

writeFileSync("docs/ems/illinois-351-field-map.md", markdown);
console.log(`Wrote docs/ems/illinois-351-field-map.md (${built} of ${illinois.elements.length} on the form).`);

// ---------------------------------------------------------------------------
// Stage 0.4: docs/ems/pretest-coverage.md
// Every numbered element used by the NEMSIS pre-test cases (xml/full), and whether the chart has a place for it.
// ---------------------------------------------------------------------------
const CASES: { label: string; file: string }[] = [
  { label: "EMS-1", file: "2026-EMS-1-RespiratoryTransfer_v351.xml" },
  { label: "EMS-2", file: "2026-EMS-2-Drowning_v351.xml" },
  { label: "EMS-3", file: "2026-EMS-3-Fire_v351.xml" },
  { label: "EMS-4", file: "2026-EMS-4-CanceledStandby_v351.xml" },
  { label: "EMS-5", file: "2026-EMS-5-Evacuation_v351.xml" },
  { label: "DEM-1", file: "2026-DEM-1_v351.xml" },
];
const idPattern = /<([A-Za-z]+\.\d+)[\s>/]/g;
const usedBy = new Map<string, string[]>();
for (const testCase of CASES) {
  const xml = readFileSync(`docs/ems/nemsis-pretesting/xml/full/${testCase.file}`, "utf8");
  const ids = new Set<string>();
  for (const match of xml.matchAll(idPattern)) ids.add(match[1]);
  for (const id of ids) usedBy.set(id, [...(usedBy.get(id) ?? []), testCase.label]);
}

/** Elements the software writes itself (the test file says "must be auto-generated"). */
const AUTO: Record<string, string> = {
  "eRecord.01": "Server: report number",
  "eRecord.02": "Server: software creator (Stage 2.1)",
  "eRecord.03": "Server: software name (Stage 2.1)",
  "eRecord.04": "Server: software version (Stage 2.1)",
  "eResponse.01": "Server: from EMS Settings agency number (Stage 2.1)",
  "eResponse.02": "Server: from EMS Settings agency name (Stage 2.1)",
  "dAgency.04": "Server: from the department state",
};
for (const prefix of ["dRecord"]) for (const id of usedBy.keys()) if (id.startsWith(`${prefix}.`)) AUTO[id] = "Server: software info (Stage 4.2)";
// Custom elements: the Illinois export writes the "Illinois EMS System Number" element itself (Step 3.3). The pre-test cases carry
// their own demonstration custom elements; those are test-file content, not something a crew types (Stage 6 comparison ignores them).
for (const id of usedBy.keys()) {
  if (id.startsWith("eCustomConfiguration.") || id.startsWith("eCustomResults.")) AUTO[id] = "Server: custom elements are written by the export (Step 3.3); the pre-test's own are test-file content";
}

/** Which plan stage fills a MISSING element. */
function stageFor(id: string): string {
  const prefix = id.split(".")[0];
  if (prefix.startsWith("d")) return "Stage 4 (DEM screens)";
  if (prefix === "eCustomResults" || prefix === "eCustomConfiguration") return "Stage 3 (state custom elements)";
  return "Stage 5 (chart gaps)";
}

type Status = "ON FORM" | "AUTO" | "MISSING";
const illinoisUsage = new Map(illinois.elements.map((element) => [element.id, element.usage ?? "IDPH memo"]));
const coverage = [...usedBy.entries()]
  .map(([id, cases]) => {
    const placed = where.get(id) && !where.get(id)!.startsWith("Planned") ? where.get(id) : screenPlace.get(id);
    const auto = AUTO[id];
    const status: Status = auto ? "AUTO" : placed ? "ON FORM" : "MISSING";
    const note = status === "ON FORM" ? placed! : status === "AUTO" ? auto : `${stageFor(id)}; older plan: ${planned[id.split(".")[0]] ?? "none"}`;
    return { id, cases, status, note, name: nemsisElement(id)?.name ?? "(not in dictionary)", illinois: illinoisUsage.get(id) ?? "" };
  })
  .sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));

const isEms = (cases: string[]) => cases.some((label) => label.startsWith("EMS"));
const emsRows = coverage.filter((row) => isEms(row.cases));
const demRows = coverage.filter((row) => !isEms(row.cases));
const count = (rows: typeof coverage, status: Status) => rows.filter((row) => row.status === status).length;

const sectionSummary = (rows: typeof coverage) => {
  const bySection = new Map<string, { total: number; form: number; auto: number; missing: number }>();
  for (const row of rows) {
    const section = row.id.split(".")[0];
    const entry = bySection.get(section) ?? { total: 0, form: 0, auto: 0, missing: 0 };
    entry.total += 1;
    if (row.status === "ON FORM") entry.form += 1;
    else if (row.status === "AUTO") entry.auto += 1;
    else entry.missing += 1;
    bySection.set(section, entry);
  }
  return [...bySection.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([section, e]) => `| ${section} | ${e.total} | ${e.form} | ${e.auto} | ${e.missing} |`)
    .join("\n");
};

const detailRows = (rows: typeof coverage) =>
  rows
    .map((row) => `| ${row.id} | ${row.name.replace(/\|/g, "/")} | ${row.illinois} | ${row.cases.join(", ")} | ${row.status} | ${row.note} |`)
    .join("\n");

const coverageMarkdown = `# Pre-test coverage: test-case elements vs the chart

Generated by \`npx tsx scripts/ems/build-field-map.mts\` (Stage 0.4). Do not edit by hand; rerun the script.

Source: the full-version pre-test XML in \`docs/ems/nemsis-pretesting/xml/full/\` (EMS-1 to EMS-5, DEM-1). Every numbered element
(for example \`ePatient.13\`) used by any case is listed once. "Status":

- **ON FORM**: a field exists in \`src/ems/emsForm.ts\`, or a row editor / settings screen reads or writes it (vitals, flowchart, signatures, EMS Settings, panels). Found by scanning the source for the element id.
- **AUTO**: the software writes it itself (the test file says "must be auto-generated"). Built in Stage 2.1 or 4.2.
- **MISSING**: no place to enter it. The note names the plan stage that adds it.

"On form" means a field exists, not that the export already writes it correctly (Stage 2) or that every code list matches (Stage 5).

## Totals

| | Elements used | On form | Auto | Missing |
| --- | --- | --- | --- | --- |
| EMS cases (EMS-1 to EMS-5) | ${emsRows.length} | ${count(emsRows, "ON FORM")} | ${count(emsRows, "AUTO")} | ${count(emsRows, "MISSING")} |
| DEM case (DEM-1 only elements) | ${demRows.length} | ${count(demRows, "ON FORM")} | ${count(demRows, "AUTO")} | ${count(demRows, "MISSING")} |

Missing elements that Illinois collects (any usage, from \`illinois-351-elements.json\`): EMS ${emsRows.filter((row) => row.status === "MISSING" && row.illinois).length}, DEM ${demRows.filter((row) => row.status === "MISSING" && row.illinois).length}. Filter the tables below on the Illinois column to see which.

Note: \`dAgency.01\`, \`dAgency.02\` and \`dAgency.04\` also appear in every EMS file (Header) and are counted with the EMS cases.

## EMS cases by section

| Section | Used | On form | Auto | Missing |
| --- | --- | --- | --- | --- |
${sectionSummary(emsRows)}

## DEM case by section

| Section | Used | On form | Auto | Missing |
| --- | --- | --- | --- | --- |
${sectionSummary(demRows)}

## EMS elements

| Element | Name | Illinois | Cases | Status | Where / plan |
| --- | --- | --- | --- | --- | --- |
${detailRows(emsRows)}

## DEM elements

| Element | Name | Illinois | Cases | Status | Where / plan |
| --- | --- | --- | --- | --- | --- |
${detailRows(demRows)}
`;
writeFileSync("docs/ems/pretest-coverage.md", coverageMarkdown);
console.log(
  `Wrote docs/ems/pretest-coverage.md. EMS: ${emsRows.length} used, ${count(emsRows, "ON FORM")} on form, ${count(emsRows, "AUTO")} auto, ${count(emsRows, "MISSING")} missing. ` +
    `DEM: ${demRows.length} used, ${count(demRows, "ON FORM")} on form, ${count(demRows, "MISSING")} missing.`,
);
