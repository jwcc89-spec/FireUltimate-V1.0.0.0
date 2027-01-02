/** Clinical helpers for the EHR tabs: GCS, vital flags, timeline, stroke scales, narrative draft, missing fields. */
import type { EmsPayload, EmsRow, EmsValue, EmsWorkflow } from "../api/ems";
import { requiredWhenMet } from "../api/customFields";
import { emsRulesFromSettings, emsValueOf, evaluateFieldRules, type FieldRule } from "../fieldRules/evaluate.mjs";
import { DOSE_CONFIRM_KEY } from "./medDose";
import { missingWorkflowTreatments } from "./workflows";
import { assessmentSummary, assessmentsOf } from "./emsExam";
import {
  ASSESSMENT_GROUP,
  CREW_GROUP,
  EMS_SECTIONS,
  HOME_MEDS_GROUP,
  HOME_MED_NONE_REPORTED,
  SYMPTOMS_NOT_PRESENT_KEY,
  MEDICATIONS_GROUP,
  PROCEDURES_GROUP,
  SIGNATURE_GROUP,
  VITALS_GROUP,
  asList,
  asText,
  fieldApplies,
  fieldLabel,
  fieldOptions,
  isStateRequired,
  isUnableToObtain,
  optionLabel,
  rowsOf,
  type EmsFieldDef,
  type EmsSection,
} from "./emsForm";

export function hasValue(payload: EmsPayload, key: string): boolean {
  const value = payload[key];
  if (Array.isArray(value)) return value.length > 0;
  return asText(value).trim().length > 0;
}

/** Illinois Rule 116: at least one current medication with an RxNorm code, or None Reported. */
export function homeMedsComplete(payload: EmsPayload): boolean {
  const rows = rowsOf(payload, HOME_MEDS_GROUP);
  if (rows.some((row) => asText(row["eHistory.12"]) === HOME_MED_NONE_REPORTED)) return true;
  return rows.some((row) => /^\d{2,}$/.test(asText(row["eHistory.12"])));
}

/** Other Associated Symptoms is filled by a present symptom, a Not Value, or an assessed-absent symptom. */
export function otherSymptomsComplete(payload: EmsPayload): boolean {
  return hasValue(payload, "eSituation.10") || hasValue(payload, SYMPTOMS_NOT_PRESENT_KEY);
}

/** Eye + verbal + motor when all three are scored (the codes are the score, 1-6). */
export function gcsTotal(row: EmsRow): string {
  const parts = ["eVitals.19", "eVitals.20", "eVitals.21"].map((key) => Number(asText(row[key])));
  if (parts.some((part) => !Number.isInteger(part) || part < 1 || part > 6)) return "";
  return String(parts.reduce((sum, part) => sum + part, 0));
}

/** "2026-11-29T14:05:00" to "14:05" (24-hour), or "" when unset. */
export function clockOf(value: EmsValue | undefined): string {
  const match = asText(value).match(/T(\d{2}:\d{2})/);
  return match ? match[1] : "";
}

export function stampOf(value: EmsValue | undefined): string {
  return asText(value).replace("T", " ");
}

export function byTime(key: string) {
  return (a: EmsRow, b: EmsRow) => asText(a[key]).localeCompare(asText(b[key]));
}

type Range = [number, number];
const ADULT_RANGES: Record<string, Range> = {
  "eVitals.06": [90, 180],
  "eVitals.07": [50, 110],
  "eVitals.10": [50, 120],
  "eVitals.14": [10, 24],
  "eVitals.12": [94, 100],
  "eVitals.16": [35, 45],
  "eVitals.18": [60, 300],
  "eVitals.24": [35, 38.5],
  "eVitals.23": [15, 15],
};

/** True when an adult value is outside the usual range (red in the vitals table). */
export function isAbnormal(key: string, value: EmsValue | undefined): boolean {
  const range = ADULT_RANGES[key];
  const text = asText(value);
  if (!range || !text) return false;
  const number = Number(text);
  return Number.isFinite(number) && (number < range[0] || number > range[1]);
}

export interface TimelineEvent {
  time: string;
  kind: "Time" | "Vitals" | "Medication" | "Procedure" | "Assessment";
  text: string;
  /** Row id for vitals, medications and procedures, so the timeline can open the entry. */
  rowId?: string;
  /** Shown instead of the clock, for example "PTA" when another unit took the vitals. */
  clockLabel?: string;
}

/** Only the patient-care milestones show on the Flowchart timeline; the full list stays on Incident > Times. */
const TIME_EVENTS: [string, string][] = [
  ["eTimes.06", "On scene"],
  ["eTimes.07", "At patient"],
  ["eTimes.09", "Depart scene"],
  ["eTimes.11", "At destination"],
];

const STROKE_TYPE_SHORT: Record<string, string> = { "3330001": "CPSS", "3330021": "RACE", "3330029": "BEFAST", "3330013": "FAST" };

/** "RACE 2 Negative", "CPSS Positive", or "" when the vital set has no stroke result. */
export function strokeText(row: EmsRow): string {
  const result = asText(row["eVitals.29"]);
  if (!result) return "";
  const type = asText(row["eVitals.30"]);
  const score = asText(row["eVitals.34"]);
  const typeLabel = STROKE_TYPE_SHORT[type] ?? (type ? optionLabel("eVitals.30", type) : "Stroke");
  return [typeLabel, score, optionLabel("eVitals.29", result)].filter(Boolean).join(" ");
}

export function vitalSummary(row: EmsRow): string {
  const parts: string[] = [];
  const sbp = asText(row["eVitals.06"]);
  const dbp = asText(row["eVitals.07"]);
  if (sbp) parts.push(`BP ${sbp}${dbp ? `/${dbp}` : ""}`);
  const add = (label: string, key: string, suffix = "") => {
    const value = asText(row[key]);
    if (value) parts.push(`${label} ${value}${suffix}`);
  };
  add("HR", "eVitals.10");
  add("RR", "eVitals.14");
  add("SpO2", "eVitals.12", "%");
  add("EtCO2", "eVitals.16");
  add("BGL", "eVitals.18");
  add("GCS", "eVitals.23");
  add("Pain", "eVitals.27", "/10");
  if (strokeText(row)) parts.push(strokeText(row));
  return parts.join(", ");
}

function medicationSummary(row: EmsRow): string {
  const dose = asText(row["eMedications.05"]);
  const units = asText(row["eMedications.06"]) ? optionLabel("eMedications.06", asText(row["eMedications.06"])) : "";
  const route = asText(row["eMedications.04"]) ? optionLabel("eMedications.04", asText(row["eMedications.04"])) : "";
  return [asText(row["custom.medicationName"]), dose && `${dose} ${units}`.trim(), route].filter(Boolean).join(" ");
}

function procedureSummary(row: EmsRow): string {
  const success = asText(row["eProcedures.06"]);
  const outcome = success === "9923003" ? "successful" : success === "9923001" ? "unsuccessful" : "";
  const attempts = asText(row["eProcedures.05"]);
  return [asText(row["custom.procedureName"]), attempts && `${attempts} attempt(s)`, outcome].filter(Boolean).join(", ");
}

function shiftStamp(stamp: string, deltaSeconds: number): string {
  const match = stamp.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  if (!match) return stamp;
  const date = match[1];
  let total = Number(match[2]) * 3600 + Number(match[3]) * 60 + Number(match[4]) + deltaSeconds;
  if (total < 0) total = 0;
  if (total > 86399) total = 86399;
  const hour = Math.floor(total / 3600);
  const minute = Math.floor((total % 3600) / 60);
  const second = total % 60;
  return `${date}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}`;
}

/** Times, vitals, medications, procedures and assessments in time order. PTA vitals sit just before At Patient. */
export function timelineOf(payload: EmsPayload): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  for (const [key, text] of TIME_EVENTS) {
    if (asText(payload[key])) events.push({ time: asText(payload[key]), kind: "Time", text });
  }
  const atPatient = asText(payload["eTimes.07"]);
  const onScene = asText(payload["eTimes.06"]);
  for (const row of rowsOf(payload, VITALS_GROUP)) {
    const pta = asText(row["eVitals.02"]) === "9923003";
    const summary = vitalSummary(row) || "Vital signs";
    if (pta) {
      const sortTime = atPatient ? shiftStamp(atPatient, -1) : onScene ? shiftStamp(onScene, 1) : "0000-01-01T00:00:01";
      events.push({ time: sortTime, kind: "Vitals", text: `PTA · ${summary}`, rowId: row.id, clockLabel: "PTA" });
    } else {
      events.push({ time: asText(row["eVitals.01"]), kind: "Vitals", text: summary, rowId: row.id });
    }
  }
  for (const row of rowsOf(payload, MEDICATIONS_GROUP)) {
    events.push({ time: asText(row["eMedications.01"]), kind: "Medication", text: medicationSummary(row), rowId: row.id });
  }
  for (const row of rowsOf(payload, PROCEDURES_GROUP)) {
    events.push({ time: asText(row["eProcedures.01"]), kind: "Procedure", text: procedureSummary(row), rowId: row.id });
  }
  rowsOf(payload, ASSESSMENT_GROUP).forEach((row, index) => {
    const summary = assessmentSummary(row);
    events.push({ time: asText(row["eExam.03"]), kind: "Assessment", text: `Assessment ${index + 1}${summary ? `: ${summary}` : ""}`, rowId: row.id });
  });
  return events.sort((a, b) => (a.time || "9").localeCompare(b.time || "9"));
}

export const CPSS_ITEMS = [
  { key: "custom.cpssFace", label: "Facial Droop", normal: "Both sides of face move equally", abnormal: "One side doesn't move as well" },
  { key: "custom.cpssArm", label: "Arm Drift", normal: "Both arms move the same, or don't move at all", abnormal: "One arm drifts down" },
  { key: "custom.cpssSpeech", label: "Speech", normal: "Says correct words, no slurring", abnormal: "Slurred, wrong words, or can't speak" },
];

/** Positive when any item is abnormal; "" until every item is scored. */
export function cincinnatiResult(payload: EmsPayload): "" | "Positive" | "Negative" {
  const values = CPSS_ITEMS.map((item) => asText(payload[item.key]));
  if (values.some((value) => value === "abnormal")) return "Positive";
  return values.every((value) => value === "normal") ? "Negative" : "";
}

export const RACE_ITEMS: { key: string; label: string; options: { score: number; label: string }[] }[] = [
  { key: "custom.raceFace", label: "Facial Palsy", options: [{ score: 0, label: "Absent" }, { score: 1, label: "Mild" }, { score: 2, label: "Moderate to Severe" }] },
  { key: "custom.raceArm", label: "Arm Motor", options: [{ score: 0, label: "Normal to Mild" }, { score: 1, label: "Moderate" }, { score: 2, label: "Severe" }] },
  { key: "custom.raceLeg", label: "Leg Motor", options: [{ score: 0, label: "Normal to Mild" }, { score: 1, label: "Moderate" }, { score: 2, label: "Severe" }] },
  { key: "custom.raceGaze", label: "Head and Gaze Deviation", options: [{ score: 0, label: "Absent" }, { score: 1, label: "Present" }] },
  {
    key: "custom.raceCortical",
    label: "Aphasia (right-sided weakness) or Agnosia (left-sided weakness)",
    options: [{ score: 0, label: "Normal" }, { score: 1, label: "Mild" }, { score: 2, label: "Severe" }],
  },
];

/** Total 0-9; 5 or more suggests a large vessel occlusion. null until every item is scored. */
export function raceScore(payload: EmsPayload): number | null {
  const scores = RACE_ITEMS.map((item) => asText(payload[item.key]));
  if (scores.some((score) => score === "")) return null;
  return scores.reduce((sum, score) => sum + Number(score), 0);
}

export interface MissingItem {
  sectionId: string;
  sectionLabel: string;
  groupId: string;
  groupLabel: string;
  label: string;
}

const ROW_REQUIREMENTS: Record<string, string> = {
  [CREW_GROUP]: "At least one crew member",
  [VITALS_GROUP]: "At least one set of vitals",
  "eProtocols.ProtocolGroup": "At least one protocol",
};

export type VitalCategory = "bp" | "pulse" | "resp" | "spo2" | "temp" | "scoring" | "ecg" | "pain" | "stroke";

export const VITAL_CATEGORY_LABELS: Record<VitalCategory, string> = {
  bp: "Blood Pressure",
  pulse: "Pulse",
  resp: "Respiration",
  spo2: "SpO2 / EtCO2 / CO",
  temp: "Temp / Glucose",
  scoring: "Scoring (GCS)",
  ecg: "ECG",
  pain: "Pain Scale",
  stroke: "Stroke Scale",
};

/** Required vital boxes when the department has not chosen its own (Edit Fields on Vitals). */
export const DEFAULT_REQUIRED_VITALS: VitalCategory[] = ["bp", "pulse", "resp", "scoring", "pain"];

/** Always-required vitals plus any boxes whose required-when rule matches the chart answers. */
export function effectiveRequiredVitals(
  always: string[] | undefined,
  when: Record<string, { key?: string; values?: string[] }> | undefined,
  valueOf: (key: string) => string[],
): VitalCategory[] {
  const required = new Set<VitalCategory>(
    (always ?? DEFAULT_REQUIRED_VITALS).filter((entry): entry is VitalCategory => entry in VITAL_CATEGORY_KEYS),
  );
  for (const [category, rule] of Object.entries(when ?? {})) {
    if (category in VITAL_CATEGORY_KEYS && requiredWhenMet(rule, valueOf)) required.add(category as VitalCategory);
  }
  return [...required];
}

/** Fallback keys when a category has no conditional rules (used only as a category membership check). */
export const VITAL_CATEGORY_KEYS: Record<VitalCategory, string[]> = {
  bp: ["eVitals.06", "eVitals.07", "eVitals.08"],
  pulse: ["eVitals.10", "eVitals.13", "custom.pulseStrength", "eVitals.11"],
  resp: ["eVitals.14", "eVitals.15", "custom.respRhythm"],
  spo2: ["eVitals.12", "custom.spo2Source"],
  temp: ["eVitals.18", "custom.glucoseFlag", "custom.tempF", "eVitals.24", "eVitals.25"],
  scoring: ["eVitals.19", "eVitals.20", "eVitals.21", "eVitals.23", "custom.ptsTotal", "eVitals.32"],
  ecg: ["eVitals.03"],
  pain: ["eVitals.27", "eVitals.28"],
  stroke: ["eVitals.29"],
};

const BP_PALPATED = "3308009";
const AGE_YEARS = "2516009";
const AGE_MONTHS = "2516007";
const AGE_DAYS = "2516001";
const AGE_HOURS = "2516003";
const AGE_MINUTES = "2516005";

/** Patient age in years from ePatient.15 / ePatient.16, or null when unknown. */
export function patientAgeYears(payload: EmsPayload): number | null {
  const age = Number(asText(payload["ePatient.15"]));
  const units = asText(payload["ePatient.16"]);
  if (!Number.isFinite(age) || age < 0 || !units) return null;
  if (units === AGE_YEARS) return age;
  if (units === AGE_MONTHS) return age / 12;
  if (units === AGE_DAYS) return age / 365;
  if (units === AGE_HOURS) return age / (365 * 24);
  if (units === AGE_MINUTES) return age / (365 * 24 * 60);
  return null;
}

export const isInfantPatient = (payload: EmsPayload) => {
  const years = patientAgeYears(payload);
  return years !== null && years < 1;
};
/** Under 15 years (includes infants). Used for Pediatric Trauma Score. */
export const isPediatricPatient = (payload: EmsPayload) => {
  const years = patientAgeYears(payload);
  return years !== null && years < 15;
};

export interface RequiredVitalField {
  key: string;
  label: string;
}

/**
 * Fields this vital box must have (or mark UTO) before the chart can be locked, when the category is in the agency's
 * required list. BP skips Diastolic when Method is Palpated. Temp only requires Method when a temperature is entered.
 * Scoring always needs GCS; Pediatric Trauma when the patient is under 15; APGAR when under 1 year.
 */
export function requiredVitalFields(category: VitalCategory, row: EmsRow, root: EmsPayload = {}): RequiredVitalField[] {
  switch (category) {
    case "bp": {
      const fields: RequiredVitalField[] = [
        { key: "eVitals.06", label: "Systolic" },
        { key: "eVitals.08", label: "Method" },
      ];
      if (asText(row["eVitals.08"]) !== BP_PALPATED) fields.splice(1, 0, { key: "eVitals.07", label: "Diastolic" });
      return fields;
    }
    case "pulse":
      return [
        { key: "eVitals.10", label: "Rate" },
        { key: "eVitals.13", label: "Rhythm" },
        { key: "custom.pulseStrength", label: "Strength" },
        { key: "eVitals.11", label: "Method" },
      ];
    case "resp":
      return [
        { key: "eVitals.14", label: "Rate" },
        { key: "eVitals.15", label: "Quality" },
        { key: "custom.respRhythm", label: "Rhythm" },
      ];
    case "spo2":
      return [
        { key: "eVitals.12", label: "SpO2" },
        { key: "custom.spo2Source", label: "On" },
      ];
    case "temp": {
      const fields: RequiredVitalField[] = [{ key: "eVitals.18", label: "Glucose" }];
      if (hasValue(row, "custom.tempF") || hasValue(row, "eVitals.24")) fields.push({ key: "eVitals.25", label: "Temperature Method" });
      return fields;
    }
    case "scoring": {
      const fields: RequiredVitalField[] = [
        { key: "eVitals.19", label: "GCS Eyes" },
        { key: "eVitals.20", label: "GCS Verbal" },
        { key: "eVitals.21", label: "GCS Motor" },
      ];
      if (isPediatricPatient(root)) fields.push({ key: "custom.ptsTotal", label: "Pediatric Trauma" });
      if (isInfantPatient(root)) fields.push({ key: "eVitals.32", label: "APGAR" });
      return fields;
    }
    case "ecg":
      return [{ key: "eVitals.03", label: "Rhythm" }];
    case "pain":
      return [
        { key: "eVitals.28", label: "Type" },
        { key: "eVitals.27", label: "Pain Score" },
      ];
    case "stroke":
      return [{ key: "eVitals.29", label: "Result" }];
  }
}

function vitalFieldFilled(row: EmsRow, field: RequiredVitalField): boolean {
  if (field.key === "eVitals.18") return hasValue(row, "eVitals.18") || hasValue(row, "custom.glucoseFlag");
  if (field.key === "custom.ptsTotal") {
    return (
      hasValue(row, "custom.ptsTotal") ||
      ["custom.ptsWeight", "custom.ptsAirway", "custom.ptsSystolic", "custom.ptsCns", "custom.ptsWound", "custom.ptsSkeletal"].every((key) => hasValue(row, key))
    );
  }
  if (field.key === "eVitals.32") {
    return (
      hasValue(row, "eVitals.32") ||
      ["custom.apgarAppearance", "custom.apgarPulse", "custom.apgarGrimace", "custom.apgarActivity", "custom.apgarRespiration"].every((key) => hasValue(row, key))
    );
  }
  return hasValue(row, field.key);
}

/** Vital boxes marked Unable to Obtain on one set. The older whole-set UTO counts as every box. */
export const VITALS_UTO_KEY = "custom.utoVitals";
export function utoVitals(row: EmsRow): VitalCategory[] {
  if (asText(row["custom.vitalsUto"]) === "yes") return Object.keys(VITAL_CATEGORY_KEYS) as VitalCategory[];
  return asList(row[VITALS_UTO_KEY]).filter((entry): entry is VitalCategory => entry in VITAL_CATEGORY_KEYS);
}

export function vitalCategoryFilled(row: EmsRow, category: VitalCategory, root: EmsPayload = {}): boolean {
  return requiredVitalFields(category, row, root).every((field) => vitalFieldFilled(row, field));
}

export function missingVitalFields(row: EmsRow, category: VitalCategory, root: EmsPayload = {}): string[] {
  return requiredVitalFields(category, row, root)
    .filter((field) => !vitalFieldFilled(row, field))
    .map((field) => field.label);
}

/** NEMSIS crew roles used to fill provider signature names. */
const PRIMARY_CAREGIVER_ROLES = ["2403011", "2403013"];
const PILOT_ROLES = ["2403001", "2403003"];

/** Split a crew display name into signature first / last name. */
export function splitCrewName(fullName: string): { first: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: "", last: "" };
  if (parts.length === 1) return { first: parts[0], last: "" };
  return { first: parts[0], last: parts.slice(1).join(" ") };
}

function crewWithRole(payload: EmsPayload, roles: string[]): string {
  const crew = rowsOf(payload, CREW_GROUP);
  const match = crew.find((row) => asList(row["eCrew.03"]).some((role) => roles.includes(role)));
  return match ? asText(match["eCrew.01"]).trim() : "";
}

/** First and last name to seed when a signature button is clicked. */
export function signatureNameSeed(payload: EmsPayload, preset: string): { first: string; last: string } {
  if (preset === "Patient" || preset === "Refusal (Patient)") {
    return { first: asText(payload["ePatient.03"]).trim(), last: asText(payload["ePatient.02"]).trim() };
  }
  if (preset === "Primary Provider") return splitCrewName(crewWithRole(payload, PRIMARY_CAREGIVER_ROLES));
  if (preset === "Secondary Provider") return splitCrewName(crewWithRole(payload, PILOT_ROLES));
  return { first: "", last: "" };
}

/** Signature buttons on the Signatures tab. `custom.signaturePreset` on each row names which one it is. */
export const SIGNATURE_PRESETS: { label: string; type: string; reasons: string[] }[] = [
  { label: "Primary Provider", type: "4512003", reasons: ["4513007"] },
  { label: "Secondary Provider", type: "4512001", reasons: ["4513007"] },
  { label: "Patient", type: "4512015", reasons: ["4513003", "4513005", "4513001"] },
  { label: "Patient Representative", type: "4512017", reasons: ["4513003", "4513005", "4513001"] },
  { label: "Refusal (Patient)", type: "4512015", reasons: ["4513009", "4513021"] },
  { label: "Witness", type: "4512019", reasons: ["4513009"] },
  { label: "Receiving Facility Staff", type: "4512005", reasons: ["4513007"] },
];
export const SIGNATURE_PRESET_KEY = "custom.signaturePreset";
/** Labels saved on older charts before the button was renamed. */
const OLD_PRESET_LABELS: Record<string, string> = { "Primary Provider (Crew)": "Primary Provider" };
const SIGNED_STATUSES = ["4515031", "4515033"];

export function signaturePresetOf(row: EmsRow): string {
  const saved = asText(row[SIGNATURE_PRESET_KEY]);
  if (saved) return OLD_PRESET_LABELS[saved] ?? saved;
  return SIGNATURE_PRESETS.find((preset) => preset.type === asText(row["eOther.12"]))?.label ?? "";
}

/** Signed with a name and an accepted signature, or marked with the reason it wasn't signed. */
export function isSignatureComplete(row: EmsRow): boolean {
  const status = asText(row["eOther.15"]);
  if (!status) return false;
  if (!SIGNED_STATUSES.includes(status)) return true;
  return Boolean(asText(row["eOther.21"]) && asText(row["eOther.20"]) && asText(row["eOther.18"]));
}

const PATIENT_CONTACT = "4227001";
const REFUSED = "4230009";
const TRANSPORTED = ["4230001", "4230003"];

/**
 * Signatures this chart needs (agency policy, 11.7): Primary and Secondary Provider always; a Witness can stand in for the
 * Secondary Provider on a refusal. Patient contact needs the Patient, a Representative, or a Refusal. Transport needs
 * Receiving Facility Staff. Returns the requirements that are not met yet.
 */
export function missingSignatures(payload: EmsPayload): string[] {
  const done = new Set(rowsOf(payload, SIGNATURE_GROUP).filter(isSignatureComplete).map(signaturePresetOf));
  const transport = asText(payload["eDisposition.30"]);
  const refusal = transport === REFUSED || done.has("Refusal (Patient)");
  const missing: string[] = [];
  if (!done.has("Primary Provider")) missing.push("Primary Provider signature");
  if (!done.has("Secondary Provider") && !(refusal && done.has("Witness"))) {
    missing.push(refusal ? "Secondary Provider or Witness signature" : "Secondary Provider signature");
  }
  if (asText(payload["eDisposition.27"]) === PATIENT_CONTACT && !["Patient", "Patient Representative", "Refusal (Patient)"].some((label) => done.has(label))) {
    missing.push(refusal ? "Refusal signature (or Patient / Representative)" : "Patient, Patient Representative or Refusal signature");
  }
  if (TRANSPORTED.includes(transport) && !done.has("Receiving Facility Staff")) missing.push("Receiving Facility Staff signature");
  return missing;
}

/** Sections and groups for items that are not plain fields. */
const SIGNATURE_PLACE = { sectionId: "signatures", sectionLabel: "Signatures", groupId: "signatureList", groupLabel: "Signatures" };
const VITALS_PLACE = { sectionId: "vitals", sectionLabel: "Vitals", groupId: "vitalSets", groupLabel: "Vital Signs" };

/** Illinois-required fields that apply and are still empty, plus required vitals and signatures, in tab order. */
/** `skip`: field keys that never count as missing here (admin-only fields, and fields filled when the chart is locked). */
export function missingRequired(
  payload: EmsPayload,
  options: {
    requiredVitals?: string[];
    /** Vital boxes required only when another field has certain answers (12.4). */
    requiredVitalsWhen?: Record<string, { key?: string; values?: string[] }>;
    skip?: ReadonlySet<string>;
    /** The department's layout (custom fields placed into groups); defaults to the built-in form. */
    sections?: EmsSection[];
    /** Fields the department made required, on top of Illinois. */
    isAgencyRequired?: (key: string, payload: EmsPayload) => boolean;
    /** Call-type workflows: their procedures and medications must be charted (15.6). */
    workflows?: EmsWorkflow[];
    /** Shared field rules (7.1): procedures and medications a matching rule requires. */
    fieldRules?: FieldRule[];
  } = {},
): MissingItem[] {
  const missing: MissingItem[] = [];
  const skip = options.skip ?? new Set<string>();
  const valueOf = (key: string) => {
    const value = payload[key];
    if (Array.isArray(value)) return value.map(String);
    const text = asText(value).trim();
    return text ? [text] : [];
  };
  const requiredVitals = effectiveRequiredVitals(options.requiredVitals, options.requiredVitalsWhen, valueOf);
  const isRequired = (key: string) => isStateRequired(key) || Boolean(options.isAgencyRequired?.(key, payload));
  for (const section of options.sections ?? EMS_SECTIONS) {
    for (const group of section.groups) {
      if ((group.applies && !group.applies(payload)) || isUnableToObtain(payload, group)) continue;
      const base = { sectionId: section.id, sectionLabel: section.label, groupId: group.id, groupLabel: group.label };
      const rowsKey = group.table === "crew" ? CREW_GROUP : group.requiredRowsKey;
      if (rowsKey && ROW_REQUIREMENTS[rowsKey] && rowsOf(payload, rowsKey).length === 0) missing.push({ ...base, label: ROW_REQUIREMENTS[rowsKey] });
      if (group.id === "homeMeds" && !homeMedsComplete(payload)) {
        missing.push({ ...base, label: "Current Medications (list a medication with RxNorm, or None Reported)" });
      }
      for (const field of group.fields ?? []) {
        if (skip.has(field.key) || !isRequired(field.key) || !fieldApplies(group, field, payload)) continue;
        if (field.key === "eSituation.10" ? otherSymptomsComplete(payload) : hasValue(payload, field.key)) continue;
        missing.push({ ...base, label: fieldLabel(field) });
      }
      if (group.id === "vitalSets") {
        for (const row of rowsOf(payload, VITALS_GROUP).sort(byTime("eVitals.01"))) {
          if (asText(row["eVitals.02"]) === "9923003") continue;
          const uto = utoVitals(row);
          const parts: string[] = [];
          for (const category of requiredVitals) {
            if (uto.includes(category)) continue;
            const empty = missingVitalFields(row, category, payload);
            if (empty.length) parts.push(`${VITAL_CATEGORY_LABELS[category]} (${empty.join(", ")})`);
          }
          if (parts.length) {
            missing.push({ ...VITALS_PLACE, label: `Vitals ${clockOf(row["eVitals.01"]) || "(no time)"}: ${parts.join("; ")}` });
          }
        }
      }
      if (group.id === "signatureList") {
        for (const label of missingSignatures(payload)) missing.push({ ...SIGNATURE_PLACE, label });
      }
      if (group.custom === "medications") {
        for (const row of rowsOf(payload, MEDICATIONS_GROUP).sort(byTime("eMedications.01"))) {
          if (asText(row[DOSE_CONFIRM_KEY]) !== "pending") continue;
          missing.push({ ...base, label: `Confirm dose: ${asText(row["custom.medicationName"]) || "Medication"} ${clockOf(row["eMedications.01"]) || ""}`.trim() });
        }
      }
      if (group.custom === "medications" || group.custom === "procedures") {
        missing.push(...missingWorkflowTreatments(options.workflows, payload).filter((item) => item.groupId === group.id));
        missing.push(...missingFieldRuleTreatments(options.fieldRules, payload).filter((item) => item.groupId === group.id));
      }
    }
  }
  return missing;
}

/** Procedures and medications a matching field rule needs that are not charted yet. */
function missingFieldRuleTreatments(fieldRules: FieldRule[] | undefined, payload: EmsPayload): MissingItem[] {
  const result = evaluateFieldRules(emsRulesFromSettings({ fieldRules }), emsValueOf(payload));
  const charted = {
    procedures: new Set(rowsOf(payload, PROCEDURES_GROUP).map((row) => asText(row["custom.procedureName"]).trim().toLowerCase())),
    medications: new Set(rowsOf(payload, MEDICATIONS_GROUP).map((row) => asText(row["custom.medicationName"]).trim().toLowerCase())),
  };
  const missing: MissingItem[] = [];
  const places = {
    procedures: { sectionId: "flowchart", sectionLabel: "Flowchart", groupId: "procedures", groupLabel: "Procedures" },
    medications: { sectionId: "flowchart", sectionLabel: "Flowchart", groupId: "medications", groupLabel: "Medications" },
  };
  for (const label of result.requireProcedures) {
    if (!charted.procedures.has(label.trim().toLowerCase())) missing.push({ ...places.procedures, label: `${label} (field rule)` });
  }
  for (const label of result.requireMedications) {
    if (!charted.medications.has(label.trim().toLowerCase())) missing.push({ ...places.medications, label: `${label} (field rule)` });
  }
  return missing;
}

/** Times that must not come before the time listed ahead of them (nearest earlier one that is filled in). */
const TIME_SEQUENCE: [string, string][] = [
  ["eTimes.01", "Call Received (PSAP)"],
  ["eTimes.02", "Dispatch Notified"],
  ["eTimes.03", "Dispatched"],
  ["eTimes.04", "Dispatch Acknowledged"],
  ["eTimes.05", "En Route"],
  ["eTimes.06", "On Scene"],
  ["eTimes.07", "At Patient"],
  ["eTimes.09", "Depart Scene"],
  ["eTimes.11", "At Destination"],
  ["eTimes.12", "Transfer of Care at Destination"],
  ["eTimes.13", "Back in Service"],
  ["eTimes.15", "Back at Home Location"],
];
/** Side times checked against one earlier time: [time, label, must be at or after, its label]. */
const TIME_AFTER: [string, string, string, string][] = [
  ["eTimes.08", "Transfer of Care (to other EMS)", "eTimes.06", "On Scene"],
  ["eTimes.17", "Arrived at Staging Area", "eTimes.03", "Dispatched"],
  ["eTimes.14", "Unit Canceled", "eTimes.03", "Dispatched"],
  ["eTimes.16", "EMS Call Completed", "eTimes.03", "Dispatched"],
];

export interface TimeWarning {
  key: string;
  sectionId: string;
  groupId: string;
  message: string;
}

const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const stampKey = (value: EmsValue | undefined) => {
  const text = asText(value);
  return STAMP.test(text) ? text.slice(0, 19).padEnd(19, ":00").slice(0, 19) : "";
};
const shortStamp = (key: string) => `${key.slice(11, 16)} on ${key.slice(5, 7)}/${key.slice(8, 10)}`;

/** Times entered out of order (warnings, not errors), in the order they show on the chart. */
export function timeWarnings(payload: EmsPayload): TimeWarning[] {
  const warnings: TimeWarning[] = [];
  let previous: { key: string; label: string; stamp: string } | null = null;
  for (const [key, label] of TIME_SEQUENCE) {
    const stamp = stampKey(payload[key]);
    if (!stamp) continue;
    if (previous && stamp < previous.stamp) {
      warnings.push({ key, sectionId: "incident", groupId: "times", message: `${label} (${shortStamp(stamp)}) is before ${previous.label} (${shortStamp(previous.stamp)}).` });
    }
    previous = { key, label, stamp };
  }
  for (const [key, label, afterKey, afterLabel] of TIME_AFTER) {
    const stamp = stampKey(payload[key]);
    const after = stampKey(payload[afterKey]);
    if (stamp && after && stamp < after) {
      warnings.push({ key, sectionId: "incident", groupId: "times", message: `${label} (${shortStamp(stamp)}) is before ${afterLabel} (${shortStamp(after)}).` });
    }
  }
  const onset = stampKey(payload["eSituation.01"]);
  const lastWell = stampKey(payload["eSituation.18"]);
  if (onset && lastWell && lastWell > onset) {
    warnings.push({ key: "eSituation.18", sectionId: "narrative", groupId: "complaint", message: `Last Known Well (${shortStamp(lastWell)}) is after Symptom Onset (${shortStamp(onset)}).` });
  }
  return warnings;
}

/** Printable text for a field value: option labels instead of codes, times as "YYYY-MM-DD HH:MM:SS". */
export function displayValue(field: EmsFieldDef, value: EmsValue | undefined): string {
  const options = fieldOptions(field);
  if (Array.isArray(value)) {
    return asList(value)
      .map((code) => (options.length ? optionLabel(field.key, code, options) : code))
      .join(", ");
  }
  const text = asText(value);
  if (!text) return "";
  if (field.kind === "height" && Number.isFinite(Number(text))) return `${Math.floor(Number(text) / 12)} ft ${Math.round(Number(text) % 12)} in`;
  if (options.length) return optionLabel(field.key, text, options);
  return /^\d{4}-\d{2}-\d{2}T/.test(text) ? stampOf(text) : text;
}

/** The form's own definition of a field, so its local option list (ICD-10 shortlists, history) is used for labels. */
function fieldDefFor(key: string): EmsFieldDef {
  for (const section of EMS_SECTIONS) {
    for (const group of section.groups) {
      const field = group.fields?.find((entry) => entry.key === key);
      if (field) return field;
    }
  }
  return { key };
}

function labelOf(key: string, code: string): string {
  return code ? optionLabel(key, code, fieldOptions(fieldDefFor(key))) : "";
}

function labelsOf(key: string, payload: EmsPayload): string {
  return asList(payload[key])
    .map((code) => labelOf(key, code))
    .join(", ");
}

/** A starting narrative from what is charted. The crew edits it; it is never written without them asking. */
export function draftNarrative(payload: EmsPayload): string {
  const text = (key: string) => asText(payload[key]);
  const label = (key: string) => labelOf(key, text(key));
  const lines: string[] = [];
  const unit = text("eResponse.13") || "Unit";
  const complaint = label("eDispatch.01");
  const mode = label("eResponse.23");
  lines.push(
    `DISPATCH: ${unit} dispatched${mode ? ` (${mode.toLowerCase()})` : ""}${complaint ? ` for ${complaint.toLowerCase()}` : ""}${
      text("eScene.15") ? ` at ${text("eScene.15")}` : ""
    }.`,
  );
  const age = text("ePatient.15");
  const sex = label("ePatient.25");
  const chief = text("eSituation.04");
  lines.push(
    `CHIEF COMPLAINT: ${[age && `${age} y/o`, sex.toLowerCase()].filter(Boolean).join(" ") || "Patient"} ${
      chief ? `complaining of ${chief}` : "found by crew"
    }${text("eSituation.05") ? ` for ${text("eSituation.05")} ${label("eSituation.06").toLowerCase()}` : ""}.`,
  );
  const history = labelsOf("eHistory.08", payload);
  const allergies = labelsOf("eHistory.06", payload);
  const homeMeds = rowsOf(payload, HOME_MEDS_GROUP)
    .map((row) => asText(row["custom.medicationName"]))
    .filter(Boolean)
    .join(", ");
  lines.push(`HISTORY: PMH ${history || "none reported"}. Allergies ${allergies || "none reported"}. Medications ${homeMeds || "none reported"}.`);
  const assessments = assessmentsOf(payload);
  const exam = assessments
    .map((row) => {
      const summary = assessmentSummary(row);
      return summary ? `${assessments.length > 1 ? `${clockOf(row["eExam.03"]) || "Assessment"} ` : ""}${summary}` : "";
    })
    .filter(Boolean)
    .join(" | ");
  const firstVitals = rowsOf(payload, VITALS_GROUP).sort(byTime("eVitals.01"))[0];
  lines.push(
    `ASSESSMENT: ${exam || "See assessment tab"}.${firstVitals ? ` Initial vitals ${vitalSummary(firstVitals)}.` : ""}${
      text("eSituation.11") ? ` Primary impression ${label("eSituation.11")}.` : ""
    }`,
  );
  const treatments = [
    ...rowsOf(payload, MEDICATIONS_GROUP).map((row) => ({ time: asText(row["eMedications.01"]), text: medicationSummary(row) })),
    ...rowsOf(payload, PROCEDURES_GROUP).map((row) => ({ time: asText(row["eProcedures.01"]), text: procedureSummary(row) })),
  ]
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((entry) => `${clockOf(entry.time) ? `${clockOf(entry.time)} ` : ""}${entry.text}`);
  lines.push(`TREATMENT: ${treatments.length ? treatments.join("; ") : "None"}.`);
  const transport = label("eDisposition.30");
  const destination = text("eDisposition.01");
  lines.push(
    `DISPOSITION: ${label("eDisposition.27") || "Not recorded"}${transport ? `. ${transport}` : ""}${destination ? ` to ${destination}` : ""}${
      text("eDisposition.17") ? ` (${label("eDisposition.17").toLowerCase()})` : ""
    }. Care transferred with verbal report.`,
  );
  return lines.join("\n\n");
}
