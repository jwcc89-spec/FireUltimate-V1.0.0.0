/**
 * Assessments (NEMSIS eExam). One chart holds many assessments; each is a row of eExam.AssessmentGroup with its own time (eExam.03).
 * A body area the crew did not touch is "Not Assessed" and is not sent. Quick Ax fills an area with its NEMSIS "normal" answer.
 * Areas and rows follow the ESO layout crews know (Mental Status, Skin, HEENT, Chest, Abdomen, Back, Pelvis/GU/GI, Extremities, Neurological).
 */
import type { EmsPayload, EmsRow, EmsValue } from "../api/ems";
import { ASSESSMENT_GROUP, asList, asText, fieldOptions, optionLabel, rowsOf } from "./emsForm";
import type { NemsisOption } from "./nemsisElements.generated";

export interface ExamLocationPreset {
  label: string;
  code: string;
}

/** One row on an assessment: either one findings list (Skin) or a repeating group of location + findings (Lungs). */
export interface ExamRegionDef {
  id: string;
  label: string;
  /** The findings element (for example "eExam.04"). */
  key: string;
  /** Located regions: the repeating group and its location element. */
  group?: string;
  locationKey?: string;
  /** Quick location buttons (Left, Right, Bilateral; Left Arm...). The first one is used by "No Abnormalities" unless `normalLocations` says otherwise. */
  presets?: ExamLocationPreset[];
  /** Locations "No Abnormalities" fills with the normal finding (every preset when this is empty). */
  normalLocations?: string[];
}

export interface ExamAreaDef {
  id: string;
  label: string;
  /** Text of the Quick Ax choice: Normal Baseline (Mental Status, Neurological) or No Abnormalities. */
  normalLabel: "Normal Baseline" | "No Abnormalities";
  regions: ExamRegionDef[];
}

export const EXAM_AREAS: ExamAreaDef[] = [
  { id: "mental", label: "Mental Status", normalLabel: "Normal Baseline", regions: [{ id: "mental", label: "Mental Status", key: "eExam.19" }] },
  { id: "skin", label: "Skin", normalLabel: "No Abnormalities", regions: [{ id: "skin", label: "Skin", key: "eExam.04" }] },
  {
    id: "heent",
    label: "HEENT",
    normalLabel: "No Abnormalities",
    regions: [
      { id: "head", label: "Head", key: "eExam.05" },
      { id: "face", label: "Face", key: "eExam.06" },
      {
        id: "eyes",
        label: "Eyes",
        key: "eExam.18",
        group: "eExam.EyeGroup",
        locationKey: "eExam.17",
        presets: [
          { label: "Left", code: "3517003" },
          { label: "Right", code: "3517005" },
          { label: "Bilateral", code: "3517001" },
        ],
        normalLocations: ["3517001"],
      },
      { id: "neck", label: "Neck", key: "eExam.07" },
    ],
  },
  {
    id: "chest",
    label: "Chest",
    normalLabel: "No Abnormalities",
    regions: [
      { id: "chest", label: "Chest", key: "eExam.25", group: "eExam.ChestGroup", locationKey: "eExam.24", normalLocations: ["3524009"] },
      { id: "heart", label: "Heart Sounds", key: "eExam.09" },
      {
        id: "lungs",
        label: "Lung Sounds",
        key: "eExam.23",
        group: "eExam.LungGroup",
        locationKey: "eExam.22",
        presets: [
          { label: "Left", code: "3522001" },
          { label: "Right", code: "3522003" },
          { label: "Bilateral", code: "3522005" },
        ],
        normalLocations: ["3522005"],
      },
    ],
  },
  {
    id: "abdomen",
    label: "Abdomen",
    normalLabel: "No Abnormalities",
    regions: [{ id: "abdomen", label: "Abdomen", key: "eExam.11", group: "eExam.AbdomenGroup", locationKey: "eExam.10", normalLocations: ["3510001"] }],
  },
  {
    id: "back",
    label: "Back",
    normalLabel: "No Abnormalities",
    regions: [{ id: "back", label: "Back", key: "eExam.14", group: "eExam.SpineGroup", locationKey: "eExam.13", normalLocations: ["3513001"] }],
  },
  { id: "pelvis", label: "Pelvis/GU/GI", normalLabel: "No Abnormalities", regions: [{ id: "pelvis", label: "Pelvis/GU/GI", key: "eExam.12" }] },
  {
    id: "extremities",
    label: "Extremities",
    normalLabel: "No Abnormalities",
    regions: [
      {
        id: "extremities",
        label: "Extremities",
        key: "eExam.16",
        group: "eExam.ExtremityGroup",
        locationKey: "eExam.15",
        presets: [
          { label: "Left Arm", code: "3515097" },
          { label: "Right Arm", code: "3515099" },
          { label: "Left Leg", code: "3515105" },
          { label: "Right Leg", code: "3515107" },
        ],
      },
    ],
  },
  { id: "neuro", label: "Neurological", normalLabel: "Normal Baseline", regions: [{ id: "neuro", label: "Neurological", key: "eExam.20" }] },
];

export const ALL_EXAM_REGIONS: ExamRegionDef[] = EXAM_AREAS.flatMap((area) => area.regions);

/** One location (or none) with its findings. */
export interface ExamEntry {
  id: string;
  location: string;
  findings: string[];
}

const newId = () => Math.random().toString(36).slice(2, 10);

/** The code for "Normal" in a findings list (Normal, Normal Baseline for Patient, or PERRL for the eyes). */
export function normalCode(key: string): string {
  const options: NemsisOption[] = fieldOptions({ key });
  return (
    options.find((option) => option.label === "Normal")?.value ??
    options.find((option) => option.label.startsWith("Normal Baseline"))?.value ??
    options.find((option) => option.label === "PERRL")?.value ??
    ""
  );
}

function nestedRows(value: EmsValue | undefined): EmsPayload[] {
  return Array.isArray(value) ? (value.filter((entry) => typeof entry === "object" && entry !== null) as unknown as EmsPayload[]) : [];
}

/** What one assessment holds for a region, as location + findings entries (empty when Not Assessed). */
export function regionEntries(row: EmsPayload, region: ExamRegionDef): ExamEntry[] {
  if (!region.group || !region.locationKey) {
    const findings = asList(row[region.key]);
    return findings.length ? [{ id: region.id, location: "", findings }] : [];
  }
  // Keep empty draft rows (Add Location) so the crew can pick a location and findings.
  return nestedRows(row[region.group]).map((entry, index) => ({
    id: asText(entry.id as EmsValue) || `${region.id}${index}`,
    location: asText(entry[region.locationKey as string]),
    findings: asList(entry[region.key]),
  }));
}

/** True when the entry has a location or findings (not a blank Add Location draft). */
export function entryIsFilled(entry: ExamEntry): boolean {
  return Boolean(entry.location) || entry.findings.length > 0;
}

/** The row changes that store `entries` for a region. Empty entries remove the region (Not Assessed). */
export function setRegionEntries(region: ExamRegionDef, entries: ExamEntry[]): EmsPayload {
  if (!region.group || !region.locationKey) return { [region.key]: entries.flatMap((entry) => entry.findings) };
  const rows = entries.map((entry) => {
    const stored: Record<string, EmsValue> = { id: entry.id };
    if (entry.location) stored[region.locationKey as string] = entry.location;
    if (entry.findings.length) stored[region.key] = entry.findings;
    return stored as unknown as EmsRow;
  });
  return { [region.group]: rows };
}

export function regionIsNormal(row: EmsPayload, region: ExamRegionDef): boolean {
  const normal = normalCode(region.key);
  const entries = regionEntries(row, region).filter(entryIsFilled);
  return Boolean(normal) && entries.length > 0 && entries.every((entry) => entry.findings.length === 1 && entry.findings[0] === normal);
}

export type AreaState = "notAssessed" | "normal" | "findings";

/** Normal when every row of the area is the normal answer, Not Assessed when none was touched, otherwise findings. */
export function areaState(row: EmsPayload, area: ExamAreaDef): AreaState {
  const touched = area.regions.filter((region) => regionEntries(row, region).some(entryIsFilled));
  if (touched.length === 0) return "notAssessed";
  return touched.length === area.regions.length && touched.every((region) => regionIsNormal(row, region)) ? "normal" : "findings";
}

/** The row changes for one Quick Ax choice on an area. */
export function quickAxPatch(area: ExamAreaDef, choice: "normal" | "notAssessed"): EmsPayload {
  const patch: EmsPayload = {};
  for (const region of area.regions) {
    const normal = normalCode(region.key);
    if (choice === "notAssessed" || !normal) {
      Object.assign(patch, setRegionEntries(region, []));
      continue;
    }
    if (!region.group) {
      patch[region.key] = [normal];
      continue;
    }
    const locations = region.normalLocations?.length ? region.normalLocations : (region.presets ?? []).map((preset) => preset.code);
    Object.assign(patch, setRegionEntries(region, locations.map((location) => ({ id: newId(), location, findings: [normal] }))));
  }
  return patch;
}

/** The element keys an assessment row can hold (used to copy or clear findings, never the time). */
const FINDING_KEYS = ALL_EXAM_REGIONS.flatMap((region) => (region.group ? [region.group] : [region.key]));

export function newAssessment(time: string): EmsRow {
  return { id: newId(), "eExam.03": time } as EmsRow;
}

/** Add Ongoing Assessment: a new assessment that starts from the last one's findings. */
export function ongoingAssessment(last: EmsPayload, time: string): EmsRow {
  const next = newAssessment(time);
  for (const key of FINDING_KEYS) {
    const value = last[key];
    if (value === undefined) continue;
    next[key] = JSON.parse(JSON.stringify(value)) as EmsValue as never;
  }
  return next;
}

/** Findings text for one region: "Not Assessed", "Normal", or "Left: Wheezing; Right: Normal". */
export function regionText(row: EmsPayload, region: ExamRegionDef): string {
  const entries = regionEntries(row, region).filter(entryIsFilled);
  if (entries.length === 0) return "Not Assessed";
  return entries
    .map((entry) => {
      const findings = entry.findings.map((code) => optionLabel(region.key, code)).join(", ") || "No findings picked";
      const location = entry.location && region.locationKey ? optionLabel(region.locationKey, entry.location) : "";
      return location ? `${location}: ${findings}` : findings;
    })
    .join("; ");
}

/** Assessed regions of one assessment, for the timeline, narrative and printout: "Skin: Normal; Lung Sounds: Bilateral: Wheezing". */
export function assessmentSummary(row: EmsPayload): string {
  return ALL_EXAM_REGIONS.filter((region) => regionEntries(row, region).some(entryIsFilled))
    .map((region) => `${region.label}: ${regionText(row, region)}`)
    .join("; ");
}

/** Assessments in time order (rows without a time last). */
export function assessmentsOf(payload: EmsPayload): EmsRow[] {
  return rowsOf(payload, ASSESSMENT_GROUP)
    .map((row, index) => ({ row, index }))
    .sort((a, b) => (asText(a.row["eExam.03"]) || "9").localeCompare(asText(b.row["eExam.03"]) || "9") || a.index - b.index)
    .map((entry) => entry.row);
}
