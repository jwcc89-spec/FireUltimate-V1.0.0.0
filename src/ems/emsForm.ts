/**
 * EHR form layout. Sections follow the ESO tab order Kankakee crews know; every field is keyed by its
 * NEMSIS 3.5.1 element ID so the later NEMSIS export can read the payload as-is.
 */
import type { EmsPayload, EmsValue } from "../api/ems";
import { NEMSIS_ELEMENTS, type NemsisElement, type NemsisOption } from "./nemsisElements.generated";

export type EmsFieldKind =
  | "text"
  | "textarea"
  | "number"
  | "date"
  | "time"
  | "select"
  | "multi"
  | "unit"
  | "destination"
  | "readonly"
  | "weight";

export interface EmsFieldDef {
  key: string;
  label?: string;
  kind?: EmsFieldKind;
  /** Replaces the NEMSIS code list, for elements NEMSIS only gives a code pattern for. */
  options?: NemsisOption[];
  /** Codes shown as buttons, with the rest of the list behind "Other" (ESO style). */
  quick?: string[];
  /** Half the row, for City/State, ZIP/County and similar pairs. */
  half?: boolean;
  placeholder?: string;
  hint?: string;
  /** When this returns false the field still shows, struck through as Not Applicable. */
  applies?: (payload: EmsPayload) => boolean;
}

export type EmsGroupIcon =
  | "response"
  | "scene"
  | "crew"
  | "disposition"
  | "destination"
  | "times"
  | "mileage"
  | "fire"
  | "patient"
  | "contact"
  | "history"
  | "allergies"
  | "medications"
  | "dispatch"
  | "delays";

export interface EmsGroup {
  id: string;
  label: string;
  icon: EmsGroupIcon;
  fields?: EmsFieldDef[];
  table?: "crew" | "homeMeds";
  /** A summary card above the fields. */
  summary?: "times" | "mileage" | "fireIncident" | "patientLookup" | "copySceneAddress";
  /** When this returns false every field in the group is Not Applicable and the message shows. */
  applies?: (payload: EmsPayload) => boolean;
  notApplicableMessage?: string;
}

export interface EmsSection {
  id: string;
  label: string;
  helper: string;
  groups: EmsGroup[];
  /** Sections not built yet: the plan step that builds them and what they will hold. */
  buildStep?: string;
  upcoming?: string[];
}

export const CREW_GROUP = "eCrew.CrewGroup";
export const HOME_MEDS_GROUP = "eHistory.CurrentMedsGroup";

const YES = "9923003";
const has = (payload: EmsPayload, key: string, code: string) => {
  const value = payload[key];
  return Array.isArray(value) ? value.some((entry) => entry === code) : value === code;
};
const isFemale = (payload: EmsPayload) => has(payload, "ePatient.25", "9919001");
const patientContact = (payload: EmsPayload) => has(payload, "eDisposition.27", "4227001");
const transportedByUnit = (payload: EmsPayload) =>
  ["4230001", "4230003"].some((code) => has(payload, "eDisposition.30", code));

export const STATE_OPTIONS: NemsisOption[] = [
  { value: "17", label: "Illinois" },
  { value: "18", label: "Indiana" },
  { value: "19", label: "Iowa" },
  { value: "26", label: "Michigan" },
  { value: "29", label: "Missouri" },
  { value: "55", label: "Wisconsin" },
];

export const COUNTY_OPTIONS: NemsisOption[] = [
  { value: "17091", label: "Kankakee County, IL" },
  { value: "17075", label: "Iroquois County, IL" },
  { value: "17197", label: "Will County, IL" },
  { value: "17063", label: "Grundy County, IL" },
  { value: "17053", label: "Ford County, IL" },
  { value: "17105", label: "Livingston County, IL" },
  { value: "17031", label: "Cook County, IL" },
  { value: "18089", label: "Lake County, IN" },
  { value: "18111", label: "Newton County, IN" },
];

/** ICD-10-CM place-of-occurrence codes (Y92) crews pick most. The full list comes with the NEMSIS export work. */
export const LOCATION_TYPE_OPTIONS: NemsisOption[] = [
  { value: "Y92.019", label: "Single-family house" },
  { value: "Y92.039", label: "Apartment" },
  { value: "Y92.009", label: "Private residence, other" },
  { value: "Y92.129", label: "Nursing home" },
  { value: "Y92.239", label: "Hospital" },
  { value: "Y92.531", label: "Doctor's office or clinic" },
  { value: "Y92.414", label: "Local street" },
  { value: "Y92.411", label: "Interstate highway" },
  { value: "Y92.410", label: "Street or highway, other" },
  { value: "Y92.481", label: "Parking lot" },
  { value: "Y92.511", label: "Restaurant" },
  { value: "Y92.512", label: "Store or supermarket" },
  { value: "Y92.219", label: "School" },
  { value: "Y92.210", label: "Daycare" },
  { value: "Y92.149", label: "Jail or prison" },
  { value: "Y92.830", label: "Public park" },
  { value: "Y92.69", label: "Industrial or construction site" },
  { value: "Y92.89", label: "Other place" },
  { value: "Y92.9", label: "Unknown place" },
];

export const MEDICAL_HISTORY_OPTIONS: NemsisOption[] = [
  { value: "I10", label: "Hypertension" },
  { value: "E11.9", label: "Diabetes, type 2" },
  { value: "E10.9", label: "Diabetes, type 1" },
  { value: "I25.10", label: "Coronary artery disease" },
  { value: "I25.2", label: "Prior heart attack" },
  { value: "I50.9", label: "Heart failure (CHF)" },
  { value: "I48.91", label: "Atrial fibrillation" },
  { value: "Z95.0", label: "Pacemaker" },
  { value: "Z86.73", label: "Prior stroke or TIA" },
  { value: "J44.9", label: "COPD" },
  { value: "J45.909", label: "Asthma" },
  { value: "G40.909", label: "Seizure disorder" },
  { value: "N18.9", label: "Chronic kidney disease" },
  { value: "Z99.2", label: "Dialysis" },
  { value: "E78.5", label: "High cholesterol" },
  { value: "E03.9", label: "Hypothyroidism" },
  { value: "F03.90", label: "Dementia" },
  { value: "F32.A", label: "Depression" },
  { value: "F41.9", label: "Anxiety" },
  { value: "F31.9", label: "Bipolar disorder" },
  { value: "F20.9", label: "Schizophrenia" },
  { value: "Z85.9", label: "History of cancer" },
  { value: "F10.10", label: "Alcohol use disorder" },
  { value: "F19.10", label: "Drug use disorder" },
];

export const ALLERGY_OPTIONS: NemsisOption[] = [
  { value: "Z88.0", label: "Penicillin" },
  { value: "Z88.2", label: "Sulfa drugs" },
  { value: "Z88.1", label: "Other antibiotic" },
  { value: "723", label: "Amoxicillin" },
  { value: "2231", label: "Cephalexin (Keflex)" },
  { value: "2551", label: "Ciprofloxacin" },
  { value: "2670", label: "Codeine" },
  { value: "7052", label: "Morphine" },
  { value: "5489", label: "Hydrocodone" },
  { value: "1191", label: "Aspirin" },
  { value: "5640", label: "Ibuprofen" },
  { value: "5933", label: "Iodine / contrast" },
];

const AGE_UNIT_YEARS = "2516009";

export const EMS_SECTIONS: EmsSection[] = [
  {
    id: "incident",
    label: "Incident",
    helper: "Unit, dispatch, times, scene, crew and what happened with the patient.",
    groups: [
      {
        id: "response",
        label: "Response",
        icon: "response",
        fields: [
          { key: "eResponse.03", label: "Incident Number" },
          { key: "eResponse.04", label: "CAD / Run Number" },
          { key: "eResponse.05", label: "Run Type", quick: ["2205001", "2205003", "2205013"] },
          { key: "eResponse.23", label: "Response Mode to Scene" },
          { key: "eResponse.24", label: "Additional Response Mode", kind: "multi" },
          { key: "eResponse.13", label: "Unit", kind: "unit", half: true },
          { key: "eResponse.14", label: "Call Sign", half: true },
          { key: "eResponse.07", label: "Unit Level of Care" },
        ],
      },
      {
        id: "dispatch",
        label: "Dispatch",
        icon: "dispatch",
        fields: [
          { key: "custom.cadCallType", label: "CAD Call Type", kind: "readonly", half: true },
          { key: "custom.cadAssignedUnits", label: "CAD Units", kind: "readonly", half: true },
          { key: "eDispatch.01", label: "EMD Complaint", quick: ["2301013", "2301061", "2301069", "2301021", "2301033"] },
          { key: "eDispatch.02", label: "EMD Performed" },
          { key: "eScene.01", label: "First EMS Unit on Scene" },
        ],
      },
      {
        id: "scene",
        label: "Scene",
        icon: "scene",
        fields: [
          { key: "eScene.09", label: "Location Type", options: LOCATION_TYPE_OPTIONS, quick: ["Y92.019", "Y92.414", "Y92.239", "Y92.129"] },
          { key: "eScene.15", label: "Address" },
          { key: "eScene.16", label: "Apt / Suite / Room" },
          { key: "eScene.17", label: "City", kind: "text", half: true },
          { key: "eScene.18", label: "State", options: STATE_OPTIONS, half: true },
          { key: "eScene.19", label: "ZIP", half: true },
          { key: "eScene.21", label: "County", options: COUNTY_OPTIONS, half: true },
          { key: "eScene.20", label: "Cross Street / Directions" },
          { key: "eScene.06", label: "Number of Patients at Scene" },
          { key: "eScene.07", label: "Mass Casualty" },
          { key: "eScene.08", label: "MCI Triage Classification", applies: (payload) => has(payload, "eScene.07", YES) },
          { key: "eScene.25", label: "Transferred To/From Another Agency" },
        ],
      },
      { id: "crew", label: "Personnel", icon: "crew", table: "crew" },
      {
        id: "disposition",
        label: "Disposition",
        icon: "disposition",
        fields: [
          { key: "eDisposition.27", label: "Unit Disposition", quick: ["4227001", "4227005", "4227003", "4227009"] },
          { key: "eDisposition.28", label: "Patient Evaluation and/or Care Disposition", applies: patientContact },
          { key: "eDisposition.29", label: "Crew Disposition", quick: ["4229001", "4229003", "4229005"], applies: patientContact },
          { key: "eDisposition.30", label: "Transport Disposition", quick: ["4230001", "4230009", "4230013"], applies: patientContact },
          { key: "eDisposition.32", label: "Level of Care Provided", applies: patientContact },
          { key: "eDisposition.19", label: "Acuity at Release", applies: patientContact },
          { key: "eDisposition.16", label: "Transport Method", applies: transportedByUnit },
          { key: "eDisposition.17", label: "Transport Mode from Scene", applies: transportedByUnit },
          { key: "eDisposition.18", label: "Additional Transport Mode", kind: "multi", applies: transportedByUnit },
        ],
      },
      {
        id: "destination",
        label: "Destination",
        icon: "destination",
        applies: transportedByUnit,
        notApplicableMessage: "No destination required for this disposition. To enter one, choose a transport disposition.",
        fields: [
          { key: "eDisposition.01", label: "Destination", kind: "destination" },
          { key: "eDisposition.03", label: "Street Address" },
          { key: "eDisposition.04", label: "City", kind: "text", half: true },
          { key: "eDisposition.05", label: "State", options: STATE_OPTIONS, half: true },
          { key: "eDisposition.07", label: "ZIP", half: true },
          { key: "eDisposition.06", label: "County", options: COUNTY_OPTIONS, half: true },
          { key: "eDisposition.21", label: "Type of Destination" },
          { key: "eDisposition.20", label: "Reason for Choosing Destination", kind: "multi" },
          { key: "eDisposition.22", label: "Hospital In-Patient Destination" },
          { key: "eDisposition.23", label: "Hospital Capability", kind: "multi" },
          { key: "eDisposition.24", label: "Pre-Arrival Alert or Activation" },
          {
            key: "eDisposition.25",
            label: "Pre-Arrival Alert Time",
            applies: (payload) => {
              const alert = payload["eDisposition.24"];
              return typeof alert === "string" && alert !== "" && alert !== "4224001";
            },
          },
        ],
      },
      {
        id: "times",
        label: "Times",
        icon: "times",
        summary: "times",
        fields: [
          { key: "eTimes.01", label: "Call Received (PSAP)" },
          { key: "eTimes.02", label: "Dispatch Notified" },
          { key: "eTimes.03", label: "Dispatched" },
          { key: "eTimes.05", label: "En Route" },
          { key: "eTimes.06", label: "On Scene" },
          { key: "eTimes.07", label: "At Patient" },
          { key: "eTimes.08", label: "Transfer of Care (to other EMS)" },
          { key: "eTimes.09", label: "Depart Scene", applies: transportedByUnit },
          { key: "eTimes.11", label: "At Destination", applies: transportedByUnit },
          { key: "eTimes.12", label: "Transfer of Care at Destination", applies: transportedByUnit },
          { key: "eTimes.13", label: "Back in Service (Call Closed)" },
        ],
      },
      {
        id: "delays",
        label: "Delays",
        icon: "delays",
        fields: [
          { key: "eResponse.08", label: "Dispatch Delays" },
          { key: "eResponse.09", label: "Response Delays" },
          { key: "eResponse.10", label: "Scene Delays" },
          { key: "eResponse.11", label: "Transport Delays", applies: transportedByUnit },
          { key: "eResponse.12", label: "Turn-Around Delays" },
        ],
      },
      {
        id: "mileage",
        label: "Mileage",
        icon: "mileage",
        summary: "mileage",
        applies: transportedByUnit,
        notApplicableMessage: "Mileage is only needed when this unit transports.",
        fields: [
          { key: "eResponse.20", label: "Odometer at Scene", kind: "number", half: true },
          { key: "eResponse.21", label: "Odometer at Destination", kind: "number", half: true },
          { key: "eResponse.22", label: "Odometer at Finish", kind: "number", half: true },
        ],
      },
      { id: "fireIncident", label: "Fire Incident", icon: "fire", summary: "fireIncident" },
    ],
  },
  {
    id: "patient",
    label: "Patient",
    helper: "Who the patient is, where they live and their history. Demo: made-up patients only.",
    groups: [
      {
        id: "demographics",
        label: "Demographics",
        icon: "patient",
        summary: "patientLookup",
        fields: [
          { key: "ePatient.03", label: "First Name" },
          { key: "ePatient.04", label: "Middle Name" },
          { key: "ePatient.02", label: "Last Name" },
          { key: "ePatient.23", label: "Suffix", half: true },
          { key: "ePatient.17", label: "Date of Birth", kind: "date", half: true },
          { key: "ePatient.15", label: "Age", kind: "number", half: true },
          { key: "ePatient.16", label: "Age Units", half: true },
          { key: "ePatient.25", label: "Sex" },
          { key: "ePatient.13", label: "Gender" },
          { key: "eExam.01", label: "Weight", kind: "weight" },
          { key: "ePatient.14", label: "Race", kind: "multi" },
          { key: "ePatient.24", label: "Preferred Language", kind: "multi" },
        ],
      },
      {
        id: "contact",
        label: "Contact",
        icon: "contact",
        summary: "copySceneAddress",
        fields: [
          { key: "ePatient.10", label: "Country", kind: "text" },
          { key: "ePatient.05", label: "Address" },
          { key: "ePatient.06", label: "City", kind: "text", half: true },
          { key: "ePatient.08", label: "State", options: STATE_OPTIONS, half: true },
          { key: "ePatient.09", label: "ZIP", half: true },
          { key: "ePatient.07", label: "County", options: COUNTY_OPTIONS, half: true },
          { key: "ePatient.18", label: "Phone Number", kind: "text", placeholder: "815-555-0100" },
        ],
      },
      {
        id: "history",
        label: "History",
        icon: "history",
        fields: [
          { key: "eHistory.08", label: "Medical / Surgical History", kind: "multi", options: MEDICAL_HISTORY_OPTIONS },
          { key: "eHistory.05", label: "Advance Directives", kind: "multi" },
          { key: "eHistory.17", label: "Alcohol / Drug Use", kind: "multi" },
          { key: "eHistory.01", label: "Barriers to Patient Care", kind: "multi" },
          { key: "eHistory.18", label: "Pregnancy", applies: isFemale },
        ],
      },
      {
        id: "allergies",
        label: "Allergies",
        icon: "allergies",
        fields: [{ key: "eHistory.06", label: "Medication Allergies", kind: "multi", options: ALLERGY_OPTIONS }],
      },
      { id: "homeMeds", label: "Medications", icon: "medications", table: "homeMeds" },
    ],
  },
  {
    id: "vitals",
    label: "Vitals",
    helper: "Timed sets of vital signs with a trend view.",
    groups: [],
    buildStep: "E3",
    upcoming: ["Vital sets with time, BP, pulse, respirations, SpO2, EtCO2, glucose, GCS, pain", "Trend table"],
  },
  {
    id: "flowchart",
    label: "Flowchart",
    helper: "Medications, procedures and events in time order.",
    groups: [],
    buildStep: "E4",
    upcoming: ["Region VII medication tiles with dose, route and response", "Procedure tiles (IV, airway, 12-lead, CPR)", "Timeline"],
  },
  {
    id: "assessments",
    label: "Assessments",
    helper: "Body-region exam and impressions.",
    groups: [],
    buildStep: "E3",
    upcoming: ["Head to toe body regions", "Primary and secondary impression", "Chief complaint and symptoms"],
  },
  {
    id: "narrative",
    label: "Narrative",
    helper: "The written account of the call.",
    groups: [],
    buildStep: "E5",
    upcoming: ["Narrative with templates", "Chief complaint, history, assessment, treatment, transport sections"],
  },
  {
    id: "forms",
    label: "Forms",
    helper: "Specialty forms.",
    groups: [],
    buildStep: "E5",
    upcoming: ["Cardiac arrest (CPR)", "Cincinnati stroke scale", "RACE stroke scale", "Refusal", "Trauma"],
  },
  {
    id: "billing",
    label: "Billing",
    helper: "Insurance, responsible party and billing details.",
    groups: [],
    buildStep: "E6",
    upcoming: ["Insurance and responsible party", "Medical necessity", "Mileage"],
  },
  {
    id: "signatures",
    label: "Signatures",
    helper: "Patient, provider and facility signatures.",
    groups: [],
    buildStep: "E6",
    upcoming: ["Patient billing authorization", "Receiving facility", "Primary provider", "Refusal"],
  },
  {
    id: "review",
    label: "Review",
    helper: "What is still missing before the report can go to review.",
    groups: [],
    buildStep: "E7",
    upcoming: ["Completeness check against Illinois required fields", "Submit for review, lock, print"],
  },
];

export function nemsisElement(key: string): NemsisElement | undefined {
  return NEMSIS_ELEMENTS[key];
}

export function fieldLabel(field: EmsFieldDef): string {
  return field.label ?? nemsisElement(field.key)?.name.replace(/ \(DEPRECATED\)$/, "") ?? field.key;
}

/** Illinois collects the element (Mandatory or Required), so the form marks it with a star. */
export function isStateRequired(key: string): boolean {
  const element = nemsisElement(key);
  if (!element) return false;
  const usage = element.illinoisUsage ?? element.usage;
  return usage === "Mandatory" || usage === "Required";
}

/** Code list for a field: its own list, else the NEMSIS one, with pertinent negatives (Refused, Unable to Complete...) after. */
export function fieldOptions(field: EmsFieldDef): NemsisOption[] {
  const element = nemsisElement(field.key);
  const base = field.options ?? element?.options ?? [];
  if (base.length === 0) return [];
  return [...base.map((option) => ({ ...option, label: option.label.replace(/ \(DEPRECATED\)$/, "") })), ...(element?.pertinentNegatives ?? [])];
}

export function fieldKind(field: EmsFieldDef): EmsFieldKind {
  if (field.kind) return field.kind;
  const element = nemsisElement(field.key);
  if (element?.dataType === "DateTimeType") return "time";
  if (fieldOptions(field).length > 0) return element?.repeats ? "multi" : "select";
  if (element?.minInclusive !== undefined && !/Date/.test(element.dataType)) return "number";
  return "text";
}

export function fieldMaxLength(key: string): number | undefined {
  const max = Number(nemsisElement(key)?.maxLength);
  return Number.isFinite(max) && max > 0 ? max : undefined;
}

export function optionLabel(key: string, code: string, options?: NemsisOption[]): string {
  const list = options ?? fieldOptions({ key });
  return list.find((option) => option.value === code)?.label ?? code;
}

export function asText(value: EmsValue | undefined): string {
  if (value === undefined || value === null) return "";
  if (Array.isArray(value)) return "";
  return String(value);
}

export function asList(value: EmsValue | undefined): string[] {
  if (Array.isArray(value)) return value.filter((entry) => typeof entry !== "object").map(String);
  if (typeof value === "string" && value) return [value];
  return [];
}

/** Whole years between a DOB and today, for the Age field. */
export function ageFromBirthDate(birthDate: string, today = new Date()): { age: string; units: string } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  let age = today.getFullYear() - year;
  if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) age -= 1;
  if (age < 0 || age > 120) return null;
  if (age >= 1) return { age: String(age), units: AGE_UNIT_YEARS };
  const birth = new Date(year, month - 1, day);
  const days = Math.floor((today.getTime() - birth.getTime()) / 86_400_000);
  if (days < 0) return null;
  if (days >= 30) return { age: String(Math.floor(days / 30.4)), units: "2516007" };
  return { age: String(Math.max(days, 1)), units: "2516001" };
}

/** List-column labels the server can't build from codes. */
export function summaryFromPayload(payload: EmsPayload): { dispositionLabel: string; chiefComplaint: string } {
  const transport = asText(payload["eDisposition.30"]);
  const unit = asText(payload["eDisposition.27"]);
  const code = transport || unit;
  const key = transport ? "eDisposition.30" : "eDisposition.27";
  return {
    dispositionLabel: code ? optionLabel(key, code) : "",
    chiefComplaint: asText(payload["eSituation.04"]) || asText(payload["custom.cadCallType"]),
  };
}

/** Level of care a unit runs, from its type: ambulances transport, engines and squads don't. */
export function capabilityForUnitType(unitType: string): string {
  const type = unitType.toLowerCase();
  if (/ambulance|medic|rescue|als|bls/.test(type) && !/engine|truck|ladder|squad/.test(type)) return "2207015";
  if (/engine|truck|ladder|squad|quint|tower/.test(type)) return "2207021";
  return "";
}

/** False when the field is struck through as Not Applicable (its group or its own rule says so). */
export function fieldApplies(group: EmsGroup, field: EmsFieldDef, payload: EmsPayload): boolean {
  if (group.applies && !group.applies(payload)) return false;
  return !field.applies || field.applies(payload);
}

function stampSeconds(value: EmsValue | undefined): number | null {
  const match = asText(value).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  const [, year, month, day, hours, minutes, seconds] = match.map(Number);
  return Date.UTC(year, month - 1, day, hours, minutes, seconds || 0) / 1000;
}

export const TIME_INTERVALS: { label: string; from: string; to: string }[] = [
  { label: "Chute", from: "eTimes.03", to: "eTimes.05" },
  { label: "Response", from: "eTimes.03", to: "eTimes.06" },
  { label: "On Scene", from: "eTimes.06", to: "eTimes.09" },
  { label: "Transport", from: "eTimes.09", to: "eTimes.11" },
  { label: "At Hospital", from: "eTimes.11", to: "eTimes.13" },
  { label: "Total Call", from: "eTimes.03", to: "eTimes.13" },
];

/** "12:05" (minutes:seconds), "1:02:05" past an hour, or "" when either time is missing or out of order. */
export function intervalText(payload: EmsPayload, from: string, to: string): string {
  const start = stampSeconds(payload[from]);
  const end = stampSeconds(payload[to]);
  if (start === null || end === null || end < start) return "";
  const total = end - start;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const two = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`;
}

/** Loaded miles (scene to destination odometer), one decimal; "" when it can't be worked out. */
export function loadedMiles(payload: EmsPayload): string {
  const scene = Number(asText(payload["eResponse.20"]));
  const destination = Number(asText(payload["eResponse.21"]));
  if (!asText(payload["eResponse.20"]) || !asText(payload["eResponse.21"]) || destination < scene) return "";
  return (Math.round((destination - scene) * 10) / 10).toFixed(1);
}

/** Demographic keys a prior EHR can fill in (Patient Lookup). */
export const isPatientLookupKey = (key: string) => key.startsWith("ePatient.") || key.startsWith("eHistory.") || key === "eExam.01";
