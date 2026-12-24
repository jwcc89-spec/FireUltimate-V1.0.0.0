/**
 * EHR form layout. Sections follow the ESO tab order Kankakee crews know; every field is keyed by its
 * NEMSIS 3.5.1 element ID so the later NEMSIS export can read the payload as-is.
 */
import type { EmsPayload, EmsRow, EmsValue } from "../api/ems";
import { NEMSIS_ELEMENTS, type NemsisElement, type NemsisOption } from "./nemsisElements.generated";
import { XSD_ELEMENTS } from "./nemsisElementsXsd.generated";
import { ALL_COUNTY_OPTIONS } from "./counties.generated";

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
  /** Other agency at scene: pick one the admin set up (fills ID and service type) or type a new name. */
  | "agency"
  | "readonly"
  | "weight"
  /** Feet and inches, stored as total inches (custom field, not in the NEMSIS file). */
  | "height"
  | "crew"
  /** A repeating element with no code list (email addresses, ICD-10 codes): type one, press Add. */
  | "list"
  /** A picture or document stored in the chart (device waveform, attachment). */
  | "file";

export interface EmsFieldDef {
  key: string;
  label?: string;
  kind?: EmsFieldKind;
  /** Replaces the NEMSIS code list, for elements NEMSIS only gives a code pattern for. */
  options?: NemsisOption[];
  /** Codes moved to the top of the list, in this order; the rest keep the NEMSIS order. */
  first?: string[];
  /** Codes shown as buttons, with the rest of the list behind "Other" (ESO style). */
  quick?: string[];
  /** Shorter button text for some codes ("Cancelled PTA"); the dropdown keeps the full NEMSIS label. */
  quickLabels?: Record<string, string>;
  /** Always a dropdown, never buttons. */
  dropdown?: boolean;
  /** Shown (and saved with the next change) when the field is empty, for example Age Units = Years. */
  defaultValue?: string;
  /** Half the row, for City/State, ZIP/County and similar pairs. */
  half?: boolean;
  placeholder?: string;
  hint?: string;
  /** When this returns false the field still shows, struck through as Not Applicable. */
  applies?: (payload: EmsPayload) => boolean;
  /** Shows a format message under a typed value that does not match the NEMSIS pattern (GPS, census tract, ICD-10). */
  check?: boolean;
  /** When this returns true the red required mark is hidden (the answer cannot be known, so blank is sent as Not Recorded). */
  notRequiredWhen?: (row: EmsPayload) => boolean;
}

/**
 * A repeating NEMSIS group edited as cards (devices, labs, other agencies at the scene...). The rows live in the payload
 * under `key` (for example "eDevice.DeviceGroup"); `children` are groups inside a row, stored under their own key in that row.
 * In a row, `applies` receives the row.
 */
export interface EmsRowGroup {
  key: string;
  /** Singular name for the card title and the Add button ("Device"). */
  itemLabel: string;
  fields: EmsFieldDef[];
  children?: EmsRowGroup[];
  /** The field whose value names the card ("Protocol"). */
  titleKey?: string;
  /**
   * The group used to be single-valued: its fields were stored flat on the chart. When a chart is opened the flat values move into
   * the first row (see migrateFlatRows).
   */
  legacyFlat?: boolean;
  /** With legacyFlat: a flat list in this field becomes one row per entry (Protocols Used), instead of staying in one row. */
  splitKey?: string;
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
  | "delays"
  | "vitals"
  | "trend"
  | "medication"
  | "procedure"
  | "airway"
  | "timeline"
  | "exam"
  | "complaint"
  | "impression"
  | "symptoms"
  | "injury"
  | "protocol"
  | "narrative"
  | "arrest"
  | "stroke"
  | "safety"
  | "payment"
  | "insurance"
  | "family"
  | "employer"
  | "checklist"
  | "signature"
  | "status"
  | "comments"
  | "print"
  | "vehicle"
  | "ob"
  | "outbreak"
  | "sepsis"
  | "supplies";

export type EmsCustomPanel =
  | "sepsis"
  | "supplies"
  | "vitals"
  | "vitalsTrend"
  | "medications"
  | "procedures"
  | "timeline"
  | "assessments"
  | "narrative"
  | "cincinnati"
  | "race"
  | "signatures"
  | "missing"
  | "nemsis"
  | "status"
  | "comments"
  | "restock";

export interface EmsGroup {
  id: string;
  label: string;
  icon: EmsGroupIcon;
  fields?: EmsFieldDef[];
  table?: "crew" | "homeMeds";
  /** A built-in panel (vitals sets, flowchart tiles, exam region, signatures, review...). */
  custom?: EmsCustomPanel;
  /** A repeating NEMSIS group shown as cards with Add / Remove. */
  rowGroup?: EmsRowGroup;
  /** The group counts as one required item until this row group has a row. */
  requiredRowsKey?: string;
  /** A summary card above the fields. */
  summary?: "times" | "mileage" | "fireIncident" | "patientLookup" | "copySceneAddress" | "noDelays" | "cmsLevel";
  /** When this returns false every field in the group is Not Applicable and the message shows. */
  applies?: (payload: EmsPayload) => boolean;
  notApplicableMessage?: string;
  /** Starts folded; the header opens it. */
  collapsed?: boolean;
  /** Offers an Unable to Obtain toggle; when on, the group's fields are not required. */
  uto?: boolean;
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
/** ICD-10 codes for other symptoms the crew checked and did not find. Export writes eSituation.10 with PN Symptom Not Present. */
export const SYMPTOMS_NOT_PRESENT_KEY = "custom.symptomsNotPresent";
export const HOME_MED_NONE_REPORTED = "8801015";
export const VITALS_GROUP = "eVitals.VitalGroup";
export const MEDICATIONS_GROUP = "eMedications.MedicationGroup";
export const PROCEDURES_GROUP = "eProcedures.ProcedureGroup";
export const SIGNATURE_GROUP = "eOther.SignatureGroup";
/** One row per assessment (time + findings). Regions the crew did not touch are Not Assessed and are not sent. */
export const ASSESSMENT_GROUP = "eExam.AssessmentGroup";
/**
 * Exam groups inside an assessment. Before 2026-12-14 the chart kept one flat assessment (eExam.03 to eExam.25 at the top level);
 * migrateFlatExam moves those values into the first row of ASSESSMENT_GROUP.
 */
const FLAT_EXAM_KEYS = ["eExam.03", "eExam.04", "eExam.05", "eExam.06", "eExam.07", "eExam.09", "eExam.12", "eExam.19", "eExam.20"];
const FLAT_EXAM_SUBGROUPS: Record<string, [string, string]> = {
  "eExam.AbdomenGroup": ["eExam.10", "eExam.11"],
  "eExam.SpineGroup": ["eExam.13", "eExam.14"],
  "eExam.ExtremityGroup": ["eExam.15", "eExam.16"],
  "eExam.EyeGroup": ["eExam.17", "eExam.18"],
  "eExam.LungGroup": ["eExam.22", "eExam.23"],
  "eExam.ChestGroup": ["eExam.24", "eExam.25"],
};

const YES = "9923003";
const has = (payload: EmsPayload, key: string, code: string) => {
  const value = payload[key];
  return Array.isArray(value) ? value.some((entry) => entry === code) : value === code;
};
const isFemale = (payload: EmsPayload) => has(payload, "ePatient.25", "9919001");
export const patientContact = (payload: EmsPayload) => has(payload, "eDisposition.27", "4227001");
/** Hospital or facility transfers and other routine medical transport (run types 2205005, 2205007, 2205015, 2205017, 2205019). */
const isTransferRun = (payload: EmsPayload) => ["2205005", "2205007", "2205015", "2205017", "2205019"].some((code) => has(payload, "eResponse.05", code));
const transportedByUnit = (payload: EmsPayload) =>
  ["4230001", "4230003"].some((code) => has(payload, "eDisposition.30", code));
/** Illinois/national: Unit Left Scene is required unless Cancelled Prior to Arrival (4227005), including No Patient Found. */
const unitLeftSceneApplies = (payload: EmsPayload) => !has(payload, "eDisposition.27", "4227005");
const possibleInjury = (payload: EmsPayload) => has(payload, "eSituation.02", "9922005");
const inArrest = (payload: EmsPayload) => ["3001003", "3001005"].some((code) => has(payload, "eArrest.01", code));
/** Endotracheal tube or supraglottic airway on the procedure list. */
export const ADVANCED_AIRWAY_CODES = ["112798008", "424979004"];
export const VASCULAR_ACCESS_CODES = ["392231009", "430824005"];
export function rowsOf(payload: EmsPayload, key: string): EmsRow[] {
  const value = payload[key];
  return Array.isArray(value) ? value.filter((entry): entry is EmsRow => typeof entry === "object" && entry !== null) : [];
}
/** The element keys one repeating group edits, including its nested groups. */
export function rowGroupFieldKeys(def: EmsRowGroup): string[] {
  return [...def.fields.map((field) => field.key), ...(def.children ?? []).flatMap(rowGroupFieldKeys)];
}

/** File fields and the elements that describe the file; choosing a file fills these (type = extension, name = file name). */
export const FILE_COMPANIONS: Record<string, { type?: string; name?: string }> = {
  "eDevice.05": { type: "eDevice.04" },
  "eLabs.08": { type: "eLabs.07" },
  "eOther.11": { type: "eOther.10", name: "eOther.22" },
};
/** Largest file kept in a chart. The payload is limited to about 1.5 MB in total. */
export const MAX_FILE_BYTES = 250_000;

/** Moves the old flat exam (one assessment at the top level of the chart) into the first assessment row. Same object when nothing moves. */
export function migrateFlatExam(payload: EmsPayload): EmsPayload {
  if (Array.isArray(payload[ASSESSMENT_GROUP])) return payload;
  const filled = (key: string) => asList(payload[key]).length > 0 || asText(payload[key]).trim() !== "";
  const flatKeys = [...FLAT_EXAM_KEYS, ...Object.values(FLAT_EXAM_SUBGROUPS).flat()];
  if (!flatKeys.some(filled)) return payload;
  const row: EmsRow = { id: "legacy1" } as EmsRow;
  for (const key of FLAT_EXAM_KEYS) if (filled(key)) row[key] = payload[key] as EmsValue;
  for (const [group, [locationKey, findingsKey]] of Object.entries(FLAT_EXAM_SUBGROUPS)) {
    if (!filled(locationKey) && !filled(findingsKey)) continue;
    const entry: EmsPayload = {};
    if (filled(locationKey)) entry[locationKey] = payload[locationKey];
    if (filled(findingsKey)) entry[findingsKey] = payload[findingsKey];
    row[group] = [entry] as unknown as EmsValue;
  }
  const next = { ...payload, [ASSESSMENT_GROUP]: [row] } as EmsPayload;
  for (const key of flatKeys) delete next[key];
  delete next["custom.examNotAssessed"];
  return next;
}

/**
 * Groups that used to be single-valued keep their old fields flat on the chart. Moves those values into the first row (one row per
 * entry for the split field) so the chart shows them on the cards. Returns the same object when nothing needs to move.
 */
export function migrateFlatRows(payload: EmsPayload): EmsPayload {
  let next = migrateFlatExam(payload);
  for (const section of EMS_SECTIONS) {
    for (const group of section.groups) {
      const def = group.rowGroup;
      if (!def?.legacyFlat || Array.isArray(next[def.key])) continue;
      const keys = def.fields.map((field) => field.key);
      const filled = keys.filter((key) => asList(next[key]).length > 0 || asText(next[key]).trim() !== "");
      if (filled.length === 0) continue;
      const splitValues = def.splitKey ? asList(next[def.splitKey]) : [];
      const rowCount = Math.max(1, splitValues.length);
      const rows: EmsRow[] = Array.from({ length: rowCount }, (_, index) => {
        const row: EmsRow = { id: `legacy${index + 1}` } as EmsRow;
        for (const key of filled) {
          if (key === def.splitKey) row[key] = splitValues[index] ?? "";
          else row[key] = next[key] as EmsValue;
        }
        return row;
      });
      next = { ...next, [def.key]: rows };
      for (const key of keys) delete next[key];
    }
  }
  return next;
}

const YES_NO: NemsisOption[] = [
  { value: "9923003", label: "Yes" },
  { value: "9923001", label: "No" },
];
const choices = (labels: string[]): NemsisOption[] => labels.map((label) => ({ value: label, label }));
const yesTo = (key: string) => (payload: EmsPayload) => asText(payload[key]) === "9923003";
const notMale = (payload: EmsPayload) => asText(payload["ePatient.25"]) !== "9919003";
/** Work-Related Illness/Injury uses the Yes/No/Unknown list, where Yes is 9922005. */
const WORK_RELATED_YES = "9922005";
export const HEIGHT_KEY = "custom.heightInches";
/** Students and ride-alongs: on the chart and the printout only, never in the NEMSIS file. */
export const NON_CREW_GROUP = "custom.nonCrewGroup";
export const LOADED_MILES_KEY = "custom.loadedMiles";

/** Groups the crew marked Unable to Obtain (patient unconscious, refused, etc.). */
export const UTO_KEY = "custom.unableToObtain";
export const isUnableToObtain = (payload: EmsPayload, group: EmsGroup) => Boolean(group.uto) && asList(payload[UTO_KEY]).includes(group.id);

/** Billing supplies used on the call: ePayment.55 name, ePayment.56 count. */
export const SUPPLY_GROUP = "ePayment.SupplyItemGroup";

/** CMS ambulance medical conditions, short list for the demo. The billing vendor confirms the final list. */
const CONDITION_CODE_OPTIONS = choices([
  "Abdominal pain with other signs or symptoms",
  "Allergic reaction, potentially life-threatening",
  "Altered level of consciousness (non-traumatic)",
  "Bed confined (non-emergency transport)",
  "Cardiac symptoms other than chest pain",
  "Cardiac monitoring required en route",
  "Chest pain (non-traumatic)",
  "Choking episode",
  "Cold exposure, potentially life-threatening",
  "Convulsions or seizures",
  "Difficulty breathing",
  "Eye symptoms, non-traumatic",
  "Heat exposure, potentially life-threatening",
  "Hemorrhage, severe",
  "Hypotension",
  "Hypertension with symptoms",
  "IV fluids or medications required en route",
  "Major trauma",
  "Oxygen required en route",
  "Restraints required for safety",
  "Stroke symptoms",
  "Unconscious, fainting or syncope",
]);

const hasAdvancedAirway = (payload: EmsPayload) =>
  rowsOf(payload, PROCEDURES_GROUP).some((row) => ADVANCED_AIRWAY_CODES.includes(String(row["eProcedures.03"] ?? "")));

export const STATE_OPTIONS: NemsisOption[] = [
  { value: "17", label: "Illinois" },
  { value: "18", label: "Indiana" },
  { value: "19", label: "Iowa" },
  { value: "26", label: "Michigan" },
  { value: "29", label: "Missouri" },
  { value: "55", label: "Wisconsin" },
];

/** Nearby counties first, then every county in the six states (so an address lookup can always show its county). */
const NEARBY_COUNTIES = ["17091", "17075", "17197", "17063", "17053", "17105", "17031", "18089", "18111"];
export const COUNTY_OPTIONS: NemsisOption[] = [
  ...NEARBY_COUNTIES.flatMap((code) => ALL_COUNTY_OPTIONS.filter((option) => option.value === code)),
  ...ALL_COUNTY_OPTIONS.filter((option) => !NEARBY_COUNTIES.includes(option.value)),
];

/** State element -> the Country element beside it; picking a state fills the country (US) when it is blank. */
export const COUNTRY_FOR_STATE: Record<string, string> = {
  "eScene.18": "eScene.22",
  "ePatient.08": "ePatient.10",
  "eDisposition.05": "eDisposition.08",
  "ePayment.14": "ePayment.16",
  "ePayment.28": "ePayment.30",
  "ePayment.36": "ePayment.38",
};

/** Address groups the County search button can fill from street + ZIP: street, ZIP, city, state, county, country keys. */
export const ADDRESS_LOOKUP: Record<string, { street: string; zip: string; city: string; state: string; country: string }> = {
  "eScene.21": { street: "eScene.15", zip: "eScene.19", city: "eScene.17", state: "eScene.18", country: "eScene.22" },
  "ePatient.07": { street: "ePatient.05", zip: "ePatient.09", city: "ePatient.06", state: "ePatient.08", country: "ePatient.10" },
  "eDisposition.06": { street: "eDisposition.03", zip: "eDisposition.07", city: "eDisposition.04", state: "eDisposition.05", country: "eDisposition.08" },
};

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

const icd = (entries: [string, string][]): NemsisOption[] => entries.map(([value, label]) => ({ value, label: `${label} (${value})` }));

/** Common EMS impressions. ICD-10-CM codes checked against the NLM ICD-10 service on 2026-11-29. */
export const IMPRESSION_OPTIONS: NemsisOption[] = icd([
  ["R07.9", "Chest Pain"],
  ["I21.9", "STEMI / Acute MI"],
  ["I46.9", "Cardiac Arrest"],
  ["I48.91", "Atrial Fibrillation"],
  ["I50.9", "CHF / Heart Failure"],
  ["R00.0", "Tachycardia"],
  ["R00.1", "Bradycardia"],
  ["I10", "Hypertension"],
  ["I63.9", "Stroke / CVA"],
  ["G45.9", "TIA"],
  ["R56.9", "Seizure"],
  ["G40.909", "Epilepsy"],
  ["R41.82", "Altered Mental Status"],
  ["R55", "Syncope"],
  ["R42", "Dizziness"],
  ["E16.2", "Hypoglycemia"],
  ["R73.9", "Hyperglycemia"],
  ["R06.02", "Shortness of Breath"],
  ["J44.1", "COPD Exacerbation"],
  ["J45.901", "Asthma Exacerbation"],
  ["J96.00", "Respiratory Failure"],
  ["J18.9", "Pneumonia"],
  ["A41.9", "Sepsis"],
  ["R50.9", "Fever"],
  ["T78.40XA", "Allergic Reaction"],
  ["T78.2XXA", "Anaphylaxis"],
  ["T40.2X1A", "Opioid Overdose"],
  ["T40.601A", "Narcotic Overdose, Unspecified"],
  ["F10.129", "Alcohol Intoxication"],
  ["R10.9", "Abdominal Pain"],
  ["R11.2", "Nausea / Vomiting"],
  ["K92.2", "GI Bleed"],
  ["E86.0", "Dehydration"],
  ["R51.9", "Headache"],
  ["M54.50", "Low Back Pain"],
  ["F41.9", "Anxiety"],
  ["R45.851", "Suicidal Ideation"],
  ["F29", "Psychosis"],
  ["S06.9X0A", "Head Injury / TBI"],
  ["S72.009A", "Hip Fracture"],
  ["T07.XXXA", "Multiple Trauma"],
  ["T14.90XA", "Injury, Unspecified"],
  ["T68.XXXA", "Hypothermia"],
  ["O80", "Childbirth"],
  ["R69", "Illness, Unspecified"],
  ["Z53.9", "No Treatment Needed / Not Carried Out"],
]);

export const SYMPTOM_OPTIONS: NemsisOption[] = icd([
  ["R07.9", "Chest Pain"],
  ["R06.02", "Shortness of Breath"],
  ["R00.2", "Palpitations"],
  ["R10.9", "Abdominal Pain"],
  ["R11.2", "Nausea / Vomiting"],
  ["R51.9", "Headache"],
  ["R42", "Dizziness"],
  ["R55", "Syncope"],
  ["R53.1", "Weakness"],
  ["R41.82", "Altered Mental Status"],
  ["R50.9", "Fever"],
  ["R56.9", "Seizure"],
  ["R20.2", "Numbness / Tingling"],
  ["R47.01", "Aphasia / Trouble Speaking"],
  ["R29.810", "Facial Droop / Weakness"],
  ["M79.609", "Limb Pain"],
  ["R52", "Pain, Unspecified"],
  ["R45.1", "Agitation"],
  ["R58", "Bleeding"],
  ["R04.0", "Nosebleed"],
  ["R05.9", "Cough"],
  ["R68.89", "Other General Symptoms"],
]);

export const INJURY_CAUSE_OPTIONS: NemsisOption[] = icd([
  ["W19.XXXA", "Fall, Unspecified"],
  ["W18.30XA", "Fall on Same Level"],
  ["W01.0XXA", "Slip / Trip / Stumble"],
  ["W10.9XXA", "Fall on Stairs"],
  ["V49.9XXA", "Motor Vehicle Crash (Car Occupant)"],
  ["V03.10XA", "Pedestrian Struck by Vehicle"],
  ["V19.9XXA", "Bicycle Crash"],
  ["Y04.0XXA", "Assault, Unarmed"],
  ["X99.9XXA", "Assault, Sharp Object"],
  ["X95.9XXA", "Assault, Firearm"],
  ["Y09", "Assault, Unspecified"],
  ["T14.91XA", "Suicide Attempt"],
  ["W22.8XXA", "Struck By / Against Object"],
  ["W25.XXXA", "Cut by Glass"],
  ["W54.0XXA", "Dog Bite"],
  ["W57.XXXA", "Insect Bite / Sting"],
  ["W74.XXXA", "Drowning / Submersion"],
  ["X00.0XXA", "Structure Fire (Flames)"],
  ["X30.XXXA", "Excessive Heat"],
  ["X31.XXXA", "Excessive Cold"],
  ["X58.XXXA", "Other Specified Cause"],
]);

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
          { key: "eResponse.05", label: "Run Type", quick: ["2205001", "2205003", "2205013"], quickLabels: { "2205001": "911 Response", "2205003": "Intercept", "2205013": "Standby" } },
          { key: "eResponse.23", label: "Response Mode to Scene", quickLabels: { "2223001": "Emergent", "2223003": "Emergent → Non", "2223005": "Non-Emergent", "2223007": "Non → Emergent" } },
          { key: "eResponse.24", label: "Additional Response Mode", kind: "multi" },
          { key: "eResponse.13", label: "Unit", kind: "unit", half: true },
          { key: "eResponse.14", label: "Call Sign", half: true },
          { key: "eResponse.07", label: "Unit Level of Care", quick: ["2207015", "2207017", "2207021"], quickLabels: { "2207015": "ALS Ambulance", "2207017": "BLS Ambulance", "2207021": "ALS Engine (Non-Transport)" } },
          { key: "eResponse.06", label: "Standby Purpose", applies: (payload) => has(payload, "eResponse.05", "2205013") },
          { key: "eResponse.16", label: "Vehicle Dispatch Location", hint: "Where the unit was when it was dispatched (station, post, hospital)." },
          { key: "eResponse.17", label: "Vehicle Dispatch GPS Location", half: true, placeholder: "41.1200,-87.8600", check: true },
          { key: "eResponse.18", label: "Vehicle Dispatch US National Grid", half: true, placeholder: "16TDM1234567890", check: true },
        ],
      },
      {
        id: "dispatch",
        label: "Dispatch",
        icon: "dispatch",
        fields: [
          { key: "custom.cadCallType", label: "CAD Call Type", kind: "readonly", half: true },
          { key: "custom.cadAssignedUnits", label: "CAD Units", kind: "readonly", half: true },
          { key: "eDispatch.01", label: "EMD Complaint", quick: ["2301013", "2301061", "2301069", "2301021"], quickLabels: { "2301013": "Breathing", "2301061": "Sick Person", "2301069": "Traffic", "2301021": "Chest Pain" } },
          { key: "eDispatch.02", label: "EMD Performed" },
          { key: "eDispatch.03", label: "EMD Determinant Code", half: true, placeholder: "10-D-1" },
          { key: "eDispatch.05", label: "Dispatch Priority (Patient Acuity)", half: true },
          { key: "eDispatch.04", label: "Dispatch Center Name or ID", half: true },
          { key: "eDispatch.06", label: "Unit Dispatched CAD Record ID", half: true },
          { key: "eScene.01", label: "First EMS Unit on Scene" },
        ],
      },
      {
        id: "scene",
        label: "Scene",
        icon: "scene",
        fields: [
          { key: "eScene.09", label: "Location Type", options: LOCATION_TYPE_OPTIONS, quick: ["Y92.019", "Y92.414", "Y92.239", "Y92.129"], quickLabels: { "Y92.019": "Home", "Y92.414": "Street", "Y92.239": "Hospital", "Y92.129": "Nursing Home" } },
          { key: "eScene.15", label: "Address" },
          { key: "eScene.16", label: "Apt / Suite / Room" },
          { key: "eScene.17", label: "City", kind: "text", half: true },
          { key: "eScene.18", label: "State", options: STATE_OPTIONS, half: true },
          { key: "eScene.19", label: "ZIP", half: true },
          { key: "eScene.21", label: "County", options: COUNTY_OPTIONS, half: true },
          { key: "eScene.20", label: "Cross Street / Directions" },
          { key: "eScene.22", label: "Country", kind: "text", half: true, placeholder: "US" },
          { key: "eScene.23", label: "Census Tract", half: true, placeholder: "17091010100", check: true },
          { key: "eScene.11", label: "Scene GPS Location", half: true, placeholder: "41.1200,-87.8600", check: true },
          { key: "eScene.12", label: "Scene US National Grid", half: true, placeholder: "16TDM1234567890", check: true },
          { key: "eScene.10", label: "Incident Facility Code", half: true },
          { key: "eScene.13", label: "Incident Facility or Location Name", half: true },
          { key: "eScene.05", label: "Initial Responder Arrived on Scene" },
          { key: "eScene.06", label: "Number of Patients at Scene", quick: ["2707005", "2707001", "2707003"] },
          { key: "eScene.07", label: "Mass Casualty" },
          { key: "eScene.08", label: "MCI Triage Classification", applies: (payload) => has(payload, "eScene.07", YES) },
        ],
      },
      {
        id: "otherAgencies",
        label: "Other Agencies at Scene",
        icon: "scene",
        collapsed: true,
        rowGroup: {
          key: "eScene.ResponderGroup",
          itemLabel: "Agency",
          titleKey: "eScene.02",
          legacyFlat: true,
          fields: [
            { key: "eScene.02", label: "Agency Name", kind: "agency" },
            { key: "eScene.03", label: "Agency ID Number", half: true },
            { key: "eScene.04", label: "Type of Service at Scene", half: true },
            { key: "eScene.24", label: "First Other Agency to Provide Patient Care" },
            { key: "eScene.25", label: "Transferred Patient or Care To/From This Agency" },
          ],
        },
      },
      { id: "crew", label: "Personnel", icon: "crew", table: "crew" },
      {
        id: "disposition",
        label: "Disposition",
        icon: "disposition",
        fields: [
          { key: "eDisposition.27", label: "Unit Disposition", quick: ["4227001", "4227005", "4227003", "4227009"], quickLabels: { "4227001": "Patient Contact", "4227005": "Cancelled PTA", "4227003": "Cancelled on Scene", "4227009": "No Patient" } },
          { key: "eDisposition.28", label: "Patient Evaluation and/or Care Disposition", applies: patientContact },
          { key: "eDisposition.29", label: "Crew Disposition", quick: ["4229001", "4229003", "4229005"], quickLabels: { "4229001": "Primary Care", "4229003": "Transferred Care", "4229005": "Supported Care" }, applies: patientContact },
          { key: "eDisposition.30", label: "Transport Disposition", quick: ["4230001", "4230009", "4230013"], quickLabels: { "4230001": "Transported", "4230009": "Refused", "4230013": "No Transport" }, applies: patientContact },
          { key: "eDisposition.32", label: "Level of Care Provided", applies: patientContact },
          { key: "eDisposition.19", label: "Acuity at Release", applies: patientContact },
          { key: "eDisposition.16", label: "Transport Method", first: ["4216005"], applies: transportedByUnit },
          { key: "eDisposition.17", label: "Transport Mode from Scene", applies: transportedByUnit },
          { key: "eDisposition.18", label: "Additional Transport Mode", kind: "multi", first: ["4218011", "4218015", "4218013"], applies: transportedByUnit },
          { key: "eDisposition.11", label: "Number of Patients Transported in This Unit", kind: "number", applies: transportedByUnit },
          { key: "eDisposition.13", label: "How Patient Was Moved to the Ambulance", kind: "multi", applies: transportedByUnit },
          { key: "eDisposition.14", label: "Position of Patient During Transport", kind: "multi", applies: transportedByUnit },
          { key: "eDisposition.15", label: "How Patient Was Moved From the Ambulance", kind: "multi", applies: transportedByUnit },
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
          {
            key: "eDisposition.02",
            label: "Destination Code (IDPH)",
            kind: "text",
            half: true,
            hint: "Filled from ePCR Settings → Pick Lists → Destinations when you pick a hospital. Illinois needs this when Type of Destination is a hospital.",
          },
          { key: "eDisposition.03", label: "Street Address" },
          { key: "eDisposition.04", label: "City", kind: "text", half: true },
          { key: "eDisposition.05", label: "State", options: STATE_OPTIONS, half: true },
          { key: "eDisposition.07", label: "ZIP", half: true },
          { key: "eDisposition.06", label: "County", options: COUNTY_OPTIONS, half: true },
          { key: "eDisposition.08", label: "Country", kind: "text", half: true, placeholder: "US" },
          { key: "eDisposition.09", label: "Destination GPS Location", half: true, placeholder: "41.1200,-87.8600", check: true },
          { key: "eDisposition.10", label: "Destination US National Grid", placeholder: "16TDM1234567890", check: true },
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
          { key: "eTimes.04", label: "Dispatch Acknowledged" },
          { key: "eTimes.05", label: "En Route" },
          { key: "eTimes.06", label: "On Scene" },
          { key: "eTimes.07", label: "At Patient" },
          { key: "eTimes.08", label: "Transfer of Care (to other EMS)" },
          { key: "eTimes.09", label: "Depart Scene", applies: unitLeftSceneApplies },
          { key: "eTimes.11", label: "At Destination", applies: transportedByUnit },
          { key: "eTimes.12", label: "Transfer of Care at Destination", applies: transportedByUnit },
          { key: "eTimes.17", label: "Arrived at Staging Area" },
          { key: "eTimes.14", label: "Unit Canceled" },
          { key: "eTimes.13", label: "Back in Service (Call Closed)" },
          { key: "eTimes.15", label: "Back at Home Location" },
          { key: "eTimes.16", label: "EMS Call Completed" },
        ],
      },
      {
        id: "delays",
        label: "Delays",
        icon: "delays",
        summary: "noDelays",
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
          {
            key: LOADED_MILES_KEY,
            label: "Loaded Miles",
            kind: "number",
            hint: "Driving distance from the scene to the destination, filled in from the map when both addresses are known. Change it if the route was different.",
          },
          { key: "eResponse.19", label: "Odometer at Start (Beginning)", kind: "number", half: true },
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
        uto: true,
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
          { key: "ePatient.16", label: "Age Units", half: true, dropdown: true, defaultValue: "2516009" },
          { key: "ePatient.25", label: "Sex" },
          {
            key: "ePatient.13",
            label: "Gender",
            quick: ["9906001", "9906003", "9906005", "9906011"],
            quickLabels: { "9906001": "Female", "9906003": "Male", "9906005": "Unknown", "9906011": "Other" },
            hint: "Illinois still requires Gender when patient contact is made.",
          },
          { key: "eExam.01", label: "Weight", kind: "weight", half: true },
          { key: HEIGHT_KEY, label: "Height", kind: "height", half: true },
          { key: "ePatient.14", label: "Race", kind: "multi" },
          { key: "ePatient.24", label: "Preferred Language", kind: "multi" },
          { key: "ePatient.01", label: "EMS Patient ID", hint: "Your agency's own patient or MRN number, if you use one." },
          { key: "ePatient.12", label: "Social Security Number", kind: "text", half: true, placeholder: "9 digits, no dashes", check: true },
          { key: "ePatient.21", label: "Driver's License Number", kind: "text", half: true },
          { key: "ePatient.20", label: "State Issuing Driver's License", options: STATE_OPTIONS },
        ],
      },
      {
        id: "contact",
        uto: true,
        label: "Contact",
        icon: "contact",
        summary: "copySceneAddress",
        fields: [
          { key: "ePatient.05", label: "Address" },
          { key: "ePatient.06", label: "City", kind: "text", half: true },
          { key: "ePatient.08", label: "State", options: STATE_OPTIONS, half: true },
          { key: "ePatient.09", label: "ZIP", half: true },
          { key: "ePatient.07", label: "County", options: COUNTY_OPTIONS, half: true },
          { key: "ePatient.10", label: "Country", kind: "text", half: true, placeholder: "US" },
          { key: "ePatient.11", label: "Home Census Tract", placeholder: "17091010100", check: true },
          { key: "ePatient.18", label: "Phone Number", kind: "text", placeholder: "815-555-0100" },
          { key: "ePatient.19", label: "Email Addresses", placeholder: "name@example.com", check: true },
        ],
      },
      {
        id: "history",
        uto: true,
        label: "History",
        icon: "history",
        fields: [
          { key: "eHistory.08", label: "Medical / Surgical History", kind: "multi", options: MEDICAL_HISTORY_OPTIONS },
          { key: "eHistory.05", label: "Advance Directives", kind: "multi" },
          { key: "eHistory.17", label: "Alcohol / Drug Use", kind: "multi" },
          { key: "eHistory.01", label: "Barriers to Patient Care", kind: "multi" },
          { key: "eHistory.18", label: "Pregnancy", applies: isFemale },
          { key: "eHistory.09", label: "Medical History Obtained From", kind: "multi" },
          { key: "eHistory.16", label: "Emergency Information Form Present" },
          { key: "eHistory.19", label: "Last Oral Intake" },
        ],
      },
      {
        id: "practitioner",
        uto: true,
        label: "Practitioners",
        icon: "history",
        collapsed: true,
        rowGroup: {
          key: "eHistory.PractitionerGroup",
          itemLabel: "Practitioner",
          fields: [
            { key: "eHistory.03", label: "First Name", half: true },
            { key: "eHistory.02", label: "Last Name", half: true },
            { key: "eHistory.04", label: "Middle Name or Initial" },
          ],
        },
      },
      {
        id: "immunizations",
        uto: true,
        label: "Immunizations",
        icon: "history",
        collapsed: true,
        rowGroup: {
          key: "eHistory.ImmunizationsGroup",
          itemLabel: "Immunization",
          titleKey: "eHistory.10",
          fields: [
            { key: "eHistory.10", label: "Type of Immunization" },
            { key: "eHistory.11", label: "Year", kind: "number" },
          ],
        },
      },
      {
        id: "allergies",
        uto: true,
        label: "Allergies",
        icon: "allergies",
        fields: [
          { key: "eHistory.06", label: "Medication Allergies", kind: "multi", options: ALLERGY_OPTIONS },
          { key: "eHistory.07", label: "Environmental / Food Allergies (SNOMED codes)", placeholder: "SNOMED code, 6 or more digits" },
        ],
      },
      {
        id: "homeMeds",
        label: "Medications",
        icon: "medications",
        table: "homeMeds",
        uto: true,
        applies: patientContact,
        notApplicableMessage: "Not applicable — no patient contact.",
      },
    ],
  },
  {
    id: "vitals",
    label: "Vitals",
    helper: "Timed sets of vital signs. Add a set each time you take vitals; the trend shows changes over time.",
    groups: [
      { id: "vitalSets", label: "Vital Signs", icon: "vitals", custom: "vitals", requiredRowsKey: VITALS_GROUP },
      { id: "vitalTrend", label: "Trend", icon: "trend", custom: "vitalsTrend" },
    ],
  },
  {
    id: "flowchart",
    label: "Flowchart",
    helper: "Use the buttons along the bottom to add treatments. Every treatment, vital set and time shows in the timeline; tap one to edit it.",
    groups: [
      { id: "timeline", label: "Timeline", icon: "timeline", custom: "timeline" },
      { id: "medications", label: "Medications", icon: "medication", custom: "medications", collapsed: true },
      { id: "procedures", label: "Procedures", icon: "procedure", custom: "procedures", collapsed: true },
      {
        id: "airway",
        label: "Airway Confirmation",
        icon: "airway",
        collapsed: true,
        applies: hasAdvancedAirway,
        notApplicableMessage: "Only needed after an endotracheal tube or supraglottic airway is placed.",
        fields: [
          { key: "eAirway.01", label: "Indications for Invasive Airway", kind: "multi" },
          { key: "eAirway.03", label: "Airway Device Being Confirmed" },
          { key: "eAirway.02", label: "Confirmation Time" },
          { key: "eAirway.04", label: "Placement Confirmed By", kind: "multi" },
          { key: "eAirway.05", label: "Tube Depth (cm)", kind: "number", half: true },
          { key: "eAirway.06", label: "Confirmed By (Type)", half: true },
          { key: "eAirway.07", label: "Confirmed By (Crew Member)", kind: "crew" },
          { key: "eAirway.08", label: "Airway Complications", kind: "multi" },
          { key: "eAirway.10", label: "Decision to Manage With an Invasive Airway" },
        ],
      },
      {
        id: "devices",
        label: "Medical Devices",
        icon: "supplies",
        collapsed: true,
        rowGroup: {
          key: "eDevice.DeviceGroup",
          itemLabel: "Device",
          titleKey: "eDevice.01",
          fields: [
            { key: "eDevice.01", label: "Serial Number", half: true },
            { key: "eDevice.02", label: "Date / Time of Event", half: true },
            { key: "eDevice.03", label: "Event Types", kind: "multi" },
            { key: "eDevice.06", label: "Device Mode" },
            { key: "eDevice.07", label: "ECG Leads", kind: "multi" },
            { key: "eDevice.05", label: "Waveform File" },
            { key: "eDevice.04", label: "Waveform File Type", kind: "readonly" },
          ],
        },
      },
      {
        id: "labs",
        label: "Labs & Imaging",
        icon: "supplies",
        collapsed: true,
        rowGroup: {
          key: "eLabs.LabGroup",
          itemLabel: "Lab or Imaging Result",
          fields: [
            { key: "eLabs.01", label: "Date / Time of Result" },
            { key: "eLabs.02", label: "Result Was Available Before This Unit's Care" },
          ],
          children: [
            {
              key: "eLabs.LabResultGroup",
              itemLabel: "Lab Result",
              titleKey: "eLabs.03",
              fields: [
                { key: "eLabs.03", label: "Laboratory Result Type" },
                { key: "eLabs.04", label: "Laboratory Result" },
              ],
            },
            {
              key: "eLabs.LabImageGroup",
              itemLabel: "Imaging Study",
              titleKey: "eLabs.05",
              fields: [
                { key: "eLabs.05", label: "Imaging Study Type" },
                { key: "eLabs.06", label: "Imaging Study Result" },
              ],
              children: [
                {
                  key: "eLabs.WaveformGraphicGroup",
                  itemLabel: "Imaging File",
                  fields: [
                    { key: "eLabs.08", label: "Imaging File or Waveform" },
                    { key: "eLabs.07", label: "File Type", kind: "readonly" },
                  ],
                },
              ],
            },
          ],
        },
      },
    ],
  },
  {
    id: "assessments",
    label: "Assessments",
    helper: "Add an assessment for each exam. Quick Ax fills a normal exam in a few taps; open any row to pick findings.",
    groups: [
      { id: "assessmentList", label: "Assessments", icon: "exam", custom: "assessments" },
      { id: "examTape", label: "Length-Based Tape (Pediatric)", icon: "exam", fields: [{ key: "eExam.02", label: "Length-Based Tape (Pediatric)", hint: "Once per chart (NEMSIS eExam.02). Not repeated on each assessment." }] },
    ],
  },
  {
    id: "narrative",
    label: "Narrative",
    helper: "Complaint, impressions and the written account. Write Draft builds a starting narrative from the chart.",
    groups: [
      {
        id: "complaint",
        label: "Chief Complaint",
        icon: "complaint",
        fields: [
          { key: "eSituation.04", label: "Chief Complaint (Patient's Words)" },
          { key: "eSituation.03", label: "Complaint Type", defaultValue: "2803001" },
          { key: "eSituation.05", label: "Duration", kind: "number", half: true },
          { key: "eSituation.06", label: "Duration Units", half: true },
          { key: "eSituation.07", label: "Anatomic Location" },
          { key: "eSituation.08", label: "Organ System" },
          { key: "eSituation.01", label: "Symptom Onset" },
          { key: "eSituation.18", label: "Last Known Well" },
          { key: "eSituation.17", label: "Patient Activity (ICD-10 Y93 codes)", placeholder: "Y93.01", check: true },
          { key: "eSituation.20", label: "Reason for Interfacility Transfer / Medical Transport", applies: isTransferRun },
          { key: "eSituation.19", label: "Justification for Transfer or Encounter", kind: "textarea", applies: isTransferRun },
        ],
      },
      {
        id: "impressions",
        label: "Impressions",
        icon: "impression",
        fields: [
          { key: "eSituation.11", label: "Primary Impression", kind: "select", options: IMPRESSION_OPTIONS },
          { key: "eSituation.12", label: "Secondary Impressions", kind: "multi", options: IMPRESSION_OPTIONS },
          {
            key: "eSituation.13",
            label: "Initial Patient Acuity",
            quick: ["2813001", "2813003", "2813005", "2813009"],
            quickLabels: { "2813001": "Critical", "2813003": "Emergent", "2813005": "Lower Acuity", "2813009": "Non-Acute" },
          },
          { key: "eSituation.14", label: "Work-Related" },
          { key: "eSituation.15", label: "Patient's Occupational Industry", applies: (payload) => has(payload, "eSituation.14", WORK_RELATED_YES) },
          { key: "eSituation.16", label: "Patient's Occupation", applies: (payload) => has(payload, "eSituation.14", WORK_RELATED_YES) },
          {
            key: "custom.supervisorName",
            label: "Supervisor Name",
            kind: "text",
            half: true,
            applies: (payload) => has(payload, "eSituation.14", WORK_RELATED_YES),
            hint: "Chart and printout only. Not sent to the state.",
          },
          {
            key: "custom.supervisorPhone",
            label: "Supervisor Phone Number",
            kind: "text",
            half: true,
            applies: (payload) => has(payload, "eSituation.14", WORK_RELATED_YES),
            hint: "Chart and printout only. Not sent to the state.",
          },
        ],
      },
      {
        id: "symptoms",
        label: "Symptoms",
        icon: "symptoms",
        fields: [
          { key: "eSituation.09", label: "Primary Symptom", kind: "select", options: SYMPTOM_OPTIONS },
          {
            key: "eSituation.10",
            label: "Other Associated Symptoms",
            kind: "multi",
            options: SYMPTOM_OPTIONS,
            hint: "Symptoms that are present besides the primary symptom.",
          },
          {
            key: SYMPTOMS_NOT_PRESENT_KEY,
            label: "Symptoms Assessed, Not Present",
            kind: "multi",
            options: SYMPTOM_OPTIONS,
            hint: "Symptoms you checked for that the patient does not have. The NEMSIS file records each one as Symptom Not Present.",
          },
        ],
      },
      {
        id: "injury",
        label: "Injury",
        icon: "injury",
        fields: [
          { key: "eSituation.02", label: "Possible Injury" },
          { key: "eInjury.01", label: "Cause of Injury", kind: "multi", options: INJURY_CAUSE_OPTIONS, applies: possibleInjury },
          { key: "eInjury.02", label: "Mechanism of Injury", applies: possibleInjury },
          { key: "eInjury.03", label: "Trauma Triage: High Risk", applies: possibleInjury },
          { key: "eInjury.04", label: "Trauma Triage: Moderate Risk", applies: possibleInjury },
          { key: "eInjury.07", label: "Occupant Safety Equipment", applies: possibleInjury },
          { key: "eInjury.08", label: "Airbag Deployment", applies: possibleInjury },
          { key: "eInjury.09", label: "Height of Fall (feet)", kind: "number", applies: possibleInjury },
          { key: "eInjury.10", label: "OSHA Personal Protective Equipment Used", kind: "multi", applies: possibleInjury },
        ],
      },
      {
        id: "protocols",
        label: "Protocols",
        icon: "protocol",
        requiredRowsKey: "eProtocols.ProtocolGroup",
        rowGroup: {
          key: "eProtocols.ProtocolGroup",
          itemLabel: "Protocol",
          titleKey: "eProtocols.01",
          legacyFlat: true,
          splitKey: "eProtocols.01",
          fields: [
            { key: "eProtocols.01", label: "Protocol Used", kind: "select" },
            { key: "eProtocols.02", label: "Protocol Age Category" },
          ],
        },
      },
      { id: "narrativeText", label: "Narrative", icon: "narrative", custom: "narrative" },
    ],
  },
  {
    id: "forms",
    label: "Forms",
    helper: "Cardiac arrest, stroke scales, crash, childbirth, outbreak and sepsis screening, and crew safety. Tap a folded form to open it.",
    groups: [
      {
        id: "arrest",
        label: "Cardiac Arrest (CPR)",
        icon: "arrest",
        collapsed: true,
        fields: [
          { key: "eArrest.01", label: "Cardiac Arrest", quickLabels: { "3001001": "No", "3001003": "Yes, Before EMS", "3001005": "Yes, After EMS Arrival" } },
          { key: "eArrest.14", label: "Time of Arrest", applies: inArrest },
          { key: "eArrest.02", label: "Etiology", applies: inArrest },
          { key: "eArrest.04", label: "Arrest Witnessed By", applies: inArrest },
          { key: "eArrest.20", label: "Who First Initiated CPR", applies: inArrest },
          { key: "eArrest.19", label: "Time of Initial CPR", applies: inArrest },
          { key: "eArrest.09", label: "Type of CPR Provided", applies: inArrest },
          { key: "eArrest.07", label: "AED Use Prior to EMS Arrival", applies: inArrest },
          { key: "eArrest.21", label: "Who First Applied the AED", applies: inArrest },
          { key: "eArrest.22", label: "Who First Defibrillated", applies: inArrest },
          { key: "eArrest.03", label: "Resuscitation Attempted by EMS", applies: inArrest },
          { key: "eArrest.11", label: "First Monitored Rhythm", applies: inArrest },
          { key: "eArrest.12", label: "Any ROSC", applies: inArrest },
          { key: "eArrest.10", label: "Therapeutic Hypothermia by EMS", applies: inArrest },
          { key: "eArrest.16", label: "Reason CPR Discontinued", applies: inArrest },
          { key: "eArrest.15", label: "Time Resuscitation Discontinued", applies: inArrest },
          { key: "eArrest.17", label: "Rhythm on Arrival at Destination", applies: inArrest },
          { key: "eArrest.18", label: "End of EMS Arrest Event", applies: inArrest },
        ],
      },
      { id: "cincinnati", label: "Cincinnati Stroke Scale", icon: "stroke", custom: "cincinnati", collapsed: true },
      { id: "race", label: "RACE Stroke Scale", icon: "stroke", custom: "race", collapsed: true },
      {
        id: "mvc",
        label: "Motor Vehicle Crash",
        icon: "vehicle",
        collapsed: true,
        applies: possibleInjury,
        notApplicableMessage: "Opens when an injury is documented (Narrative > Injury).",
        fields: [
          { key: "custom.mvcPosition", label: "Patient Position", kind: "select", options: choices(["Driver", "Front Passenger", "Rear Passenger", "Motorcycle / ATV", "Pedestrian", "Bicyclist", "Other"]) },
          { key: "custom.mvcImpact", label: "Impact", kind: "select", options: choices(["Frontal", "Rear", "Side (Driver)", "Side (Passenger)", "Rollover", "Rotational"]) },
          { key: "custom.mvcSpeed", label: "Estimated Speed (mph)", kind: "number", half: true },
          { key: "custom.mvcIntrusion", label: "Intrusion (inches)", kind: "number", half: true },
          { key: "custom.mvcWindshield", label: "Windshield", kind: "select", options: choices(["Intact", "Starred", "Spidered", "Broken"]) },
          { key: "custom.mvcSteering", label: "Steering Wheel", kind: "select", options: choices(["Intact", "Deformed", "Not Applicable"]) },
          { key: "custom.mvcEjected", label: "Ejected", kind: "select", options: YES_NO },
          { key: "custom.mvcExtrication", label: "Extrication Required", kind: "select", options: YES_NO },
          { key: "custom.mvcExtricationMinutes", label: "Extrication Time (minutes)", kind: "number", applies: yesTo("custom.mvcExtrication") },
          { key: "custom.mvcDeathSameVehicle", label: "Death in Same Vehicle", kind: "select", options: YES_NO },
          { key: "custom.mvcAmbulatory", label: "Ambulatory at Scene", kind: "select", options: YES_NO },
        ],
      },
      {
        id: "ob",
        label: "OB / Childbirth",
        icon: "ob",
        collapsed: true,
        applies: notMale,
        notApplicableMessage: "Not shown for male patients.",
        fields: [
          { key: "custom.obGravida", label: "Gravida", kind: "number", half: true },
          { key: "custom.obPara", label: "Para", kind: "number", half: true },
          { key: "custom.obWeeks", label: "Weeks Pregnant", kind: "number", half: true },
          { key: "custom.obDueDate", label: "Due Date", kind: "date", half: true },
          { key: "custom.obContractionMinutes", label: "Contractions (minutes apart)", kind: "number", half: true },
          { key: "custom.obContractionSeconds", label: "Contraction Length (seconds)", kind: "number", half: true },
          { key: "custom.obMembranes", label: "Membranes", kind: "select", options: choices(["Intact", "Ruptured, Clear", "Ruptured, Meconium", "Unknown"]) },
          { key: "custom.obCrowning", label: "Crowning", kind: "select", options: YES_NO },
          { key: "custom.obDelivered", label: "Delivered by EMS", kind: "select", options: YES_NO },
          { key: "custom.obDeliveryTime", label: "Time of Delivery", kind: "time", applies: yesTo("custom.obDelivered") },
          { key: "custom.obPlacenta", label: "Placenta Delivered", kind: "select", options: YES_NO, applies: yesTo("custom.obDelivered") },
          {
            key: "custom.obComplications",
            label: "Delivery Complications",
            kind: "multi",
            options: choices(["None", "Breech", "Nuchal Cord", "Prolapsed Cord", "Shoulder Dystocia", "Postpartum Hemorrhage", "Multiple Births"]),
            applies: yesTo("custom.obDelivered"),
            hint: "Score the newborn on Vitals > Add Vitals > Scoring > APGAR (one vital set for the baby).",
          },
        ],
      },
      {
        id: "outbreak",
        label: "Outbreak Screening",
        icon: "outbreak",
        collapsed: true,
        fields: [
          { key: "custom.screenFever", label: "Fever or Chills", kind: "select", options: YES_NO },
          { key: "custom.screenCough", label: "New Cough or Shortness of Breath", kind: "select", options: YES_NO },
          { key: "custom.screenRash", label: "New Rash", kind: "select", options: YES_NO },
          { key: "custom.screenVomiting", label: "Vomiting or Diarrhea", kind: "select", options: YES_NO },
          { key: "custom.screenTravel", label: "Travel in the Last 21 Days", kind: "select", options: YES_NO },
          { key: "custom.screenTravelWhere", label: "Where", kind: "text", applies: yesTo("custom.screenTravel") },
          { key: "custom.screenExposure", label: "Contact With a Sick Person", kind: "select", options: YES_NO },
          { key: "custom.screenNotified", label: "Receiving Facility Notified", kind: "select", options: YES_NO },
        ],
      },
      { id: "sepsis", label: "Sepsis Screening", icon: "sepsis", custom: "sepsis", collapsed: true },
      {
        id: "safety",
        label: "Crew Safety & Registry",
        icon: "safety",
        collapsed: true,
        rowGroup: {
          key: "eOther.EMSCrewMemberGroup",
          itemLabel: "Crew Member",
          titleKey: "eOther.04",
          legacyFlat: true,
          fields: [
            { key: "eOther.04", label: "Crew Member", kind: "crew" },
            { key: "eOther.03", label: "PPE Used", kind: "multi" },
            { key: "eOther.05", label: "Suspected EMS Work-Related Exposure or Injury" },
            { key: "eOther.06", label: "Type of Exposure or Injury", kind: "multi", applies: (row) => has(row, "eOther.05", YES) },
          ],
        },
        fields: [
          { key: "eOther.02", label: "Potential Registry Patient", kind: "multi" },
          { key: "eOther.07", label: "Disaster Type", kind: "multi" },
        ],
      },
    ],
  },
  {
    id: "outcome",
    label: "Outcome",
    helper:
      "What happened to the patient at the hospital. Crews usually do not know this at the scene; it comes back from the hospital later. Leave it blank and the file is sent as Not Recorded.",
    groups: [
      {
        id: "hospitalOutcome",
        label: "Hospital Outcome",
        icon: "destination",
        fields: [
          { key: "eOutcome.01", label: "Emergency Department Disposition" },
          { key: "eOutcome.18", label: "Emergency Department Admission" },
          { key: "eOutcome.10", label: "Emergency Department Diagnosis (ICD-10)", placeholder: "J18.9", check: true },
          { key: "eOutcome.02", label: "Hospital Disposition" },
          { key: "eOutcome.11", label: "Hospital Admission" },
          { key: "eOutcome.13", label: "Hospital Diagnosis (ICD-10)", placeholder: "J18.9", check: true },
          { key: "eOutcome.16", label: "Hospital Discharge" },
          { key: "eOutcome.21", label: "Injury Severity Score", kind: "number" },
        ],
      },
      {
        id: "edProcedures",
        label: "Emergency Department Procedures",
        icon: "procedure",
        collapsed: true,
        rowGroup: {
          key: "eOutcome.EmergencyDepartmentProceduresGroup",
          itemLabel: "Procedure",
          titleKey: "eOutcome.09",
          fields: [
            { key: "eOutcome.09", label: "Procedure (ICD-10-PCS)", placeholder: "0BH17EZ", check: true },
            { key: "eOutcome.19", label: "Date / Time Performed" },
          ],
        },
      },
      {
        id: "hospitalProcedures",
        label: "Hospital Procedures",
        icon: "procedure",
        collapsed: true,
        rowGroup: {
          key: "eOutcome.HospitalProceduresGroup",
          itemLabel: "Procedure",
          titleKey: "eOutcome.12",
          fields: [
            { key: "eOutcome.12", label: "Procedure (ICD-10-PCS)", placeholder: "0BH17EZ", check: true },
            { key: "eOutcome.20", label: "Date / Time Performed" },
          ],
        },
      },
      {
        id: "externalReports",
        label: "External Report Numbers",
        icon: "checklist",
        collapsed: true,
        rowGroup: {
          key: "eOutcome.ExternalDataGroup",
          itemLabel: "Report Number",
          titleKey: "eOutcome.04",
          fields: [
            { key: "eOutcome.03", label: "Report Type" },
            { key: "eOutcome.04", label: "Report ID / Number" },
            { key: "eOutcome.05", label: "Other Registry Type", applies: (row) => has(row, "eOutcome.03", "4303013") },
          ],
        },
      },
    ],
  },
  {
    id: "billing",
    label: "Billing",
    helper: "Payment, insurance and responsible party. Demo: made-up insurance only.",
    groups: [
      {
        id: "payment",
        label: "Payment",
        icon: "payment",
        collapsed: true,
        summary: "cmsLevel",
        fields: [
          { key: "ePayment.01", label: "Primary Method of Payment", quick: ["2601005", "2601003", "2601001", "2601011"], quickLabels: { "2601005": "Medicare", "2601003": "Medicaid", "2601001": "Insurance", "2601011": "Self Pay" } },
          { key: "ePayment.50", label: "CMS Service Level" },
          { key: "ePayment.40", label: "Response Urgency" },
          { key: "ePayment.08", label: "Patient Resides in Service Area" },
          { key: "ePayment.49", label: "ALS Assessment Performed and Warranted" },
          { key: "ePayment.41", label: "Patient Transport Assessment", kind: "multi" },
          { key: "ePayment.44", label: "Ambulance Transport Reason", kind: "multi" },
          { key: "ePayment.47", label: "Ambulance Conditions Indicator", kind: "multi" },
          { key: "ePayment.52", label: "CMS Transportation Indicator", kind: "multi" },
          { key: "ePayment.48", label: "Miles to Closest Hospital", kind: "number" },
          { key: "ePayment.42", label: "Specialty Care Transport Care Provider", kind: "multi" },
          { key: "ePayment.46", label: "Stretcher Purpose Description" },
          { key: "ePayment.53", label: "Transport Authorization Code", half: true },
          { key: "ePayment.54", label: "Prior Authorization Code Payer", half: true },
        ],
      },
      {
        id: "insurance",
        uto: true,
        label: "Insurance",
        icon: "insurance",
        collapsed: true,
        applies: (payload) => ["2601001", "2601003", "2601005", "2601013"].some((code) => has(payload, "ePayment.01", code)),
        notApplicableMessage: "Insurance is only needed when the payment method is insurance, Medicare, Medicaid or workers' compensation.",
        fields: [
          { key: "ePayment.10", label: "Insurance Company" },
          { key: "ePayment.09", label: "Insurance Company ID" },
          { key: "ePayment.57", label: "Payer Type" },
          { key: "ePayment.11", label: "Billing Priority" },
          { key: "ePayment.18", label: "Policy ID Number", half: true },
          { key: "ePayment.17", label: "Group ID", half: true },
          { key: "ePayment.20", label: "Insured First Name", half: true },
          { key: "ePayment.21", label: "Insured Middle Name or Initial", half: true },
          { key: "ePayment.19", label: "Insured Last Name", half: true },
          { key: "ePayment.60", label: "Insured Date of Birth", kind: "date", half: true },
          { key: "ePayment.22", label: "Relationship to Insured", half: true },
          { key: "ePayment.12", label: "Insurance Address" },
          { key: "ePayment.13", label: "City", half: true },
          { key: "ePayment.14", label: "State", options: STATE_OPTIONS, half: true },
          { key: "ePayment.15", label: "ZIP", kind: "text", half: true },
          { key: "ePayment.16", label: "Country", kind: "text", half: true, placeholder: "US" },
        ],
      },
      {
        id: "nextOfKin",
        uto: true,
        label: "Next of Kin / Guardian",
        icon: "family",
        collapsed: true,
        fields: [
          { key: "ePayment.24", label: "First Name", half: true },
          { key: "ePayment.25", label: "Middle Name or Initial", half: true },
          { key: "ePayment.23", label: "Last Name", half: true },
          { key: "ePayment.32", label: "Relationship" },
          { key: "ePayment.31", label: "Phone", kind: "text", placeholder: "815-555-0100" },
          { key: "ePayment.26", label: "Address" },
          { key: "ePayment.27", label: "City", half: true },
          { key: "ePayment.28", label: "State", options: STATE_OPTIONS, half: true },
          { key: "ePayment.29", label: "ZIP", kind: "text", half: true },
          { key: "ePayment.30", label: "Country", kind: "text", half: true, placeholder: "US" },
        ],
      },
      {
        id: "employer",
        uto: true,
        label: "Employer",
        icon: "employer",
        collapsed: true,
        fields: [
          { key: "ePayment.33", label: "Employer" },
          { key: "ePayment.39", label: "Employer Phone", kind: "text" },
          { key: "ePayment.34", label: "Address" },
          { key: "ePayment.35", label: "City", half: true },
          { key: "ePayment.36", label: "State", options: STATE_OPTIONS, half: true },
          { key: "ePayment.37", label: "ZIP", kind: "text", half: true },
          { key: "ePayment.38", label: "Country", kind: "text", half: true, placeholder: "US" },
        ],
      },
      {
        id: "pcs",
        label: "Physician Certification (PCS)",
        icon: "checklist",
        collapsed: true,
        fields: [
          { key: "ePayment.02", label: "Physician Certification Statement" },
          { key: "ePayment.03", label: "Date Signed", kind: "date", applies: (payload) => has(payload, "ePayment.02", YES) },
          { key: "ePayment.04", label: "Reasons", kind: "multi", applies: (payload) => has(payload, "ePayment.02", YES) },
          { key: "ePayment.05", label: "Signed By (Provider Type)", applies: (payload) => has(payload, "ePayment.02", YES) },
          { key: "ePayment.07", label: "Signer First Name", half: true, applies: (payload) => has(payload, "ePayment.02", YES) },
          { key: "ePayment.06", label: "Signer Last Name", half: true, applies: (payload) => has(payload, "ePayment.02", YES) },
        ],
      },
      { id: "supplies", label: "Supplies Used", icon: "supplies", custom: "supplies", collapsed: true },
      {
        id: "conditionCodes",
        label: "Condition Codes",
        icon: "checklist",
        collapsed: true,
        fields: [
          { key: "custom.conditionCodes", label: "Medical Conditions (CMS)", kind: "multi", options: CONDITION_CODE_OPTIONS, dropdown: true, hint: "Demo list. Your billing vendor confirms the codes they need." },
          { key: "ePayment.51", label: "EMS Condition Codes (ICD-10)", placeholder: "J18.9", check: true },
        ],
      },
    ],
  },
  {
    id: "signatures",
    label: "Signatures",
    helper: "Add each signature the call needs. If a person can't sign, choose the reason instead.",
    groups: [{ id: "signatureList", label: "Signatures", icon: "signature", custom: "signatures" }],
  },
  {
    id: "review",
    label: "Review",
    helper: "Check what's missing and the NEMSIS file, then Lock the chart from the top bar.",
    groups: [
      { id: "missing", label: "Missing Required Fields", icon: "checklist", custom: "missing" },
      { id: "nemsis", label: "NEMSIS File Check", icon: "checklist", custom: "nemsis" },
      { id: "status", label: "Status", icon: "status", custom: "status" },
      { id: "comments", label: "Reviewer Comments", icon: "comments", custom: "comments" },
      { id: "restock", label: "Restock", icon: "supplies", custom: "restock" },
      {
        id: "reportDetails",
        label: "Report Details",
        icon: "status",
        fields: [
          { key: "eOther.08", label: "Crew Member Completing This Report", kind: "readonly", hint: "Filled in with whoever clicks Lock. It cannot be changed." },
          { key: "eOther.01", label: "Review Requested" },
        ],
      },
      {
        id: "attachments",
        label: "Attachments",
        icon: "print",
        collapsed: true,
        rowGroup: {
          key: "eOther.FileGroup",
          itemLabel: "Attachment",
          titleKey: "eOther.22",
          fields: [
            { key: "eOther.09", label: "Document Type" },
            { key: "eOther.11", label: "File" },
            { key: "eOther.22", label: "File Name", kind: "readonly", half: true },
            { key: "eOther.10", label: "File Type", kind: "readonly", half: true },
          ],
        },
      },
    ],
  },
];

/** Billing answers crews do not know (Primary Method of Payment, CMS Service Level); departments can change the list. */
export const DEFAULT_ADMIN_ONLY_FIELDS = ["ePayment.01", "ePayment.50"];
/** Filled by the server when the chart is locked, so they never block Lock. */
export const LOCK_FILLED_KEYS = ["eOther.08"];

export function nemsisElement(key: string): NemsisElement | undefined {
  return NEMSIS_ELEMENTS[key] ?? XSD_ELEMENTS[key];
}

export function fieldLabel(field: EmsFieldDef): string {
  return field.label ?? nemsisElement(field.key)?.name.replace(/ \(DEPRECATED\)$/, "") ?? field.key;
}

/**
 * Hospital results (eOutcome) are Required by Illinois but the crew cannot know them at the scene; they come back later.
 * They are never starred or listed as missing, and a blank one is sent as Not Recorded (see the Outcome tab).
 */
const HOSPITAL_FEEDBACK_PREFIX = "eOutcome.";

/** Illinois collects the element (Mandatory or Required), so the form marks it with a star. */
export function isStateRequired(key: string): boolean {
  if (key.startsWith(HOSPITAL_FEEDBACK_PREFIX)) return false;
  const element = nemsisElement(key);
  if (!element) return false;
  const usage = element.illinoisUsage ?? element.usage;
  return usage === "Mandatory" || usage === "Required";
}

/**
 * Code list for a field: its own list, else the NEMSIS one, with pertinent negatives (Refused, Unable to Complete...) after.
 * Pertinent negatives are only offered on elements that can be empty (nillable); the export cannot write them on the others
 * (decided in Stage 5, for example the exam regions), so offering them would lose what the crew picked.
 * eSituation.10, eMedications.03 and eProcedures.03 need a real code beside the PN, so those PNs are not listed as values.
 */
const PN_NEEDS_VALUE = new Set(["eSituation.10", "eMedications.03", "eProcedures.03"]);

export function fieldOptions(field: EmsFieldDef): NemsisOption[] {
  const element = nemsisElement(field.key);
  const base = field.options ?? element?.options ?? [];
  if (base.length === 0) return [];
  const first = field.first ?? [];
  const ordered = first.length
    ? [...first.flatMap((code) => base.filter((option) => option.value === code)), ...base.filter((option) => !first.includes(option.value))]
    : base;
  const negatives = element?.nillable && !PN_NEEDS_VALUE.has(field.key) ? (element.pertinentNegatives ?? []) : [];
  return [...ordered.map((option) => ({ ...option, label: option.label.replace(/ \(DEPRECATED\)$/, "") })), ...negatives];
}

/** NEMSIS types that hold a file (base64): device waveforms, lab images, attachments, signatures. */
const BINARY_TYPES = ["WaveformGraphic", "FileImage"];

export function fieldKind(field: EmsFieldDef): EmsFieldKind {
  if (field.kind) return field.kind;
  const element = nemsisElement(field.key);
  if (element?.dataType === "DateTimeType") return "time";
  if (element?.dataType && BINARY_TYPES.includes(element.dataType)) return "file";
  if (fieldOptions(field).length > 0) return element?.repeats ? "multi" : "select";
  if (element?.repeats) return "list";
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

export function stampSeconds(value: EmsValue | undefined): number | null {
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

/** Buttons only when they fit on one row; picked values (and long lists) show as a single-line dropdown. */
const ROW_MAX_BUTTONS = 5;
const ROW_MAX_CHARS = 84;

function fitsOneRow(labels: string[], withOther: boolean): boolean {
  const count = labels.length + (withOther ? 1 : 0);
  const chars = labels.reduce((sum, entry) => sum + entry.length + 4, 0) + (withOther ? 9 : 0);
  return count <= ROW_MAX_BUTTONS && chars <= ROW_MAX_CHARS;
}

/** Which options show as buttons while the field is empty, and which sit behind "Other". null = dropdown only.
 * When the field (or Edit Fields) names specific codes in `quick`, those buttons always show — even if the labels are long.
 * Auto-picked buttons still shrink to one row so the chart stays readable. */
export function buttonChoices(field: EmsFieldDef, options: NemsisOption[]): { buttons: NemsisOption[]; rest: NemsisOption[] } | null {
  if (field.dropdown || options.length === 0) return null;
  const short = (option: NemsisOption) => ({ ...option, label: field.quickLabels?.[option.value] ?? option.label });
  const isNegative = (option: NemsisOption) => option.value.startsWith("8801");
  let buttons: NemsisOption[];
  const explicit = Boolean(field.quick?.length);
  if (explicit) {
    buttons = field.quick!.map((code) => options.find((option) => option.value === code)).filter((option): option is NemsisOption => Boolean(option));
  } else {
    const none = options.find((option) => /^None\b/.test(option.label));
    const base = options.filter((option) => !isNegative(option));
    buttons = fitsOneRow(base.map((option) => short(option).label), base.length < options.length) ? base : none ? [none] : [];
  }
  buttons = buttons.map(short);
  if (buttons.length === 2 && buttons[0].value === "9923001" && buttons[1].value === "9923003") buttons = [buttons[1], buttons[0]];
  if (!explicit) {
    while (buttons.length > 0 && !fitsOneRow(buttons.map((option) => option.label), buttons.length < options.length)) buttons = buttons.slice(0, -1);
  }
  if (buttons.length === 0) return null;
  const shown = new Set(buttons.map((option) => option.value));
  return { buttons, rest: options.filter((option) => !shown.has(option.value)) };
}
