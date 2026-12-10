/** Clinical helpers for the EHR tabs: GCS, vital flags, timeline, stroke scales, narrative draft, missing fields. */
import type { EmsPayload, EmsRow, EmsValue } from "../api/ems";
import {
  CREW_GROUP,
  EMS_SECTIONS,
  HOME_MEDS_GROUP,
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
} from "./emsForm";

export function hasValue(payload: EmsPayload, key: string): boolean {
  const value = payload[key];
  if (Array.isArray(value)) return value.length > 0;
  return asText(value).trim().length > 0;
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
  kind: "Time" | "Vitals" | "Medication" | "Procedure";
  text: string;
  /** Row id for vitals, medications and procedures, so the timeline can open the entry. */
  rowId?: string;
}

const TIME_EVENTS: [string, string][] = [
  ["eTimes.01", "Call received"],
  ["eTimes.03", "Dispatched"],
  ["eTimes.05", "En route"],
  ["eTimes.06", "On scene"],
  ["eTimes.07", "At patient"],
  ["eTimes.09", "Depart scene"],
  ["eTimes.11", "At destination"],
  ["eTimes.12", "Transfer of care"],
  ["eTimes.13", "Back in service"],
];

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

/** Times, vitals, medications and procedures in time order. */
export function timelineOf(payload: EmsPayload): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  for (const [key, text] of TIME_EVENTS) {
    if (asText(payload[key])) events.push({ time: asText(payload[key]), kind: "Time", text });
  }
  for (const row of rowsOf(payload, VITALS_GROUP)) {
    events.push({ time: asText(row["eVitals.01"]), kind: "Vitals", text: vitalSummary(row) || "Vital signs", rowId: row.id });
  }
  for (const row of rowsOf(payload, MEDICATIONS_GROUP)) {
    events.push({ time: asText(row["eMedications.01"]), kind: "Medication", text: medicationSummary(row), rowId: row.id });
  }
  for (const row of rowsOf(payload, PROCEDURES_GROUP)) {
    events.push({ time: asText(row["eProcedures.01"]), kind: "Procedure", text: procedureSummary(row), rowId: row.id });
  }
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
  [SIGNATURE_GROUP]: "At least one signature or a reason it wasn't obtained",
  "eProtocols.ProtocolGroup": "At least one protocol",
};

/** Illinois-required fields that apply and are still empty, in tab order. */
export function missingRequired(payload: EmsPayload): MissingItem[] {
  const missing: MissingItem[] = [];
  for (const section of EMS_SECTIONS) {
    for (const group of section.groups) {
      if ((group.applies && !group.applies(payload)) || isUnableToObtain(payload, group)) continue;
      const base = { sectionId: section.id, sectionLabel: section.label, groupId: group.id, groupLabel: group.label };
      const rowsKey = group.table === "crew" ? CREW_GROUP : group.requiredRowsKey;
      if (rowsKey && rowsOf(payload, rowsKey).length === 0) missing.push({ ...base, label: ROW_REQUIREMENTS[rowsKey] ?? group.label });
      for (const field of group.fields ?? []) {
        if (!isStateRequired(field.key) || !fieldApplies(group, field, payload) || hasValue(payload, field.key)) continue;
        missing.push({ ...base, label: fieldLabel(field) });
      }
    }
  }
  return missing;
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
  if (options.length) return optionLabel(field.key, text, options);
  return /^\d{4}-\d{2}-\d{2}T/.test(text) ? stampOf(text) : text;
}

/** The form's own definition of a field, so its local option list (ICD-10 shortlists, history) is used for labels. */
function fieldDefFor(key: string): EmsFieldDef {
  for (const section of EMS_SECTIONS) {
    for (const group of section.groups) {
      const field = group.fields?.find((entry) => entry.key === key);
      if (field) return field;
      if (group.exam?.key === key) return { key, options: group.exam.options };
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
  const exam = EMS_SECTIONS.find((section) => section.id === "assessments")
    ?.groups.filter((group) => group.exam)
    .map((group) => {
      const key = group.exam?.key ?? "";
      const findings = labelsOf(key, payload);
      return findings ? `${group.label}: ${findings}` : "";
    })
    .filter(Boolean)
    .join("; ");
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
