/**
 * NERIS Edit Fields catalogue: every field an admin can hide, require or show as buttons,
 * including the Resources unit answers and Risk Reduction follow-up answers that are not in
 * NERIS_FORM_FIELDS. Pure functions only (no React, no fetch).
 *
 * Do not add these extra fields to NERIS_FORM_FIELDS: validateNerisSection reads
 * formValues[field.id], and unit answers live inside resource_units_json.
 */
import {
  emptyNerisFieldLayout,
  type NerisFieldLayout,
} from "./api/nerisFieldLayout";
import { evaluateFieldRules, nerisRulesFromLayout } from "./fieldRules/evaluate.mjs";
import {
  NERIS_FORM_SECTIONS,
  getNerisFieldsForSection,
  getNerisValueOptions,
  isFieldConditionallyRequiredByNerisApi,
  isFieldEffectivelyRequired,
  isFieldRecommendedByNeris,
  isFieldRequiredByNeris,
  isNerisFieldRequired,
  currentNerisValue,
  type NerisFieldMetadata,
  type NerisFormValues,
  type NerisSectionId,
  type NerisValueOption,
} from "./nerisMetadata";

export interface NerisEditField extends NerisFieldMetadata {
  /** Answers for fields whose list is not in NERIS_VALUE_SETS. */
  options?: NerisValueOption[];
  /** Asked only while this field is answered YES. */
  parentId?: string;
  /** Filled by the system, so it can be hidden but never required. */
  hideOnly?: boolean;
}

// ----- Resources: one set of rules, checked on every unit -----

export const UNIT_FIELD_KEYS = [
  "unitId",
  "unitType",
  "responseMode",
  "transportMode",
  "dispatchTime",
  "enrouteTime",
  "stagedTime",
  "onSceneTime",
  "returningTime",
  "canceledTime",
  "clearTime",
  "personnel",
  "unitNarrative",
  "reportWriter",
] as const;
export type NerisUnitFieldKey = (typeof UNIT_FIELD_KEYS)[number];
export type NerisUnitValues = Partial<Record<NerisUnitFieldKey, string>> & { isCanceledEnroute?: boolean };

const UNIT_PREFIX = "resource_unit.";
export const unitFieldId = (key: NerisUnitFieldKey): string => UNIT_PREFIX + key;

const unitField = (
  key: NerisUnitFieldKey,
  label: string,
  inputKind: NerisFieldMetadata["inputKind"],
  extra: Partial<NerisEditField> = {},
): NerisEditField => ({ id: unitFieldId(key), sectionId: "resources", label, inputKind, layout: "half", ...extra });

/** `required: true` = our form's default. NERIS itself only needs the unit ID (API 1.6.0). */
export const NERIS_UNIT_FIELDS: NerisEditField[] = [
  unitField("unitId", "Responding Unit ID", "select"),
  unitField("unitType", "Unit Type", "readonly", { hideOnly: true }),
  unitField("responseMode", "Unit Response Mode", "select", { optionsKey: "response_mode" }),
  unitField("transportMode", "Transport Mode (to hospital)", "select", { optionsKey: "response_mode" }),
  unitField("dispatchTime", "Dispatch time", "datetime", { required: true }),
  unitField("enrouteTime", "Enroute time", "datetime", { required: true }),
  unitField("stagedTime", "Staged time", "datetime"),
  unitField("onSceneTime", "On Scene time", "datetime", { required: true }),
  unitField("returningTime", "Return/Avail time", "datetime"),
  unitField("canceledTime", "Canceled time (only when canceled en route)", "datetime", { required: true }),
  unitField("clearTime", "Clear time", "datetime", { required: true }),
  unitField("personnel", "Personnel", "multiselect", { required: true }),
  unitField("unitNarrative", "Unit Narrative", "textarea"),
  unitField("reportWriter", "Unit Report Writer", "select"),
];

// ----- Risk Reduction -----

export const RISK_REDUCTION_YES_NO_UNKNOWN_OPTIONS: NerisValueOption[] = [
  { value: "YES", label: "Yes" },
  { value: "NO", label: "No" },
  { value: "UNKNOWN", label: "Unknown" },
];
export const RISK_REDUCTION_YES_NO_OPTIONS: NerisValueOption[] = [
  { value: "YES", label: "Yes" },
  { value: "NO", label: "No" },
];
export const RISK_REDUCTION_SMOKE_ALARM_TYPE_OPTIONS: NerisValueOption[] = [
  { value: "BED_SHAKER", label: "Bed Shaker" },
  { value: "COMBINATION_SMOKE_CO", label: "Combination (smoke / CO)" },
  { value: "HARD_OF_HEARING_STROBE", label: "Hard of hearing with strobe" },
  { value: "HARDWIRED", label: "Hardwired" },
  { value: "INTERCONNECTED", label: "Interconnected" },
  { value: "LONG_LIFE_BATTERY_POWERED", label: "Long Life Battery Powered" },
  { value: "REPLACEABLE_BATTERY_POWERED", label: "Replaceable Battery Powered" },
  { value: "UNKNOWN", label: "Unknown" },
];
export const RISK_REDUCTION_FIRE_ALARM_TYPE_OPTIONS: NerisValueOption[] = [
  { value: "AUTOMATIC", label: "Automatic" },
  { value: "MANUAL", label: "Manual" },
  { value: "MANUAL_AND_AUTOMATIC", label: "Manual and Automatic" },
];
export const RISK_REDUCTION_OTHER_ALARM_TYPE_OPTIONS: NerisValueOption[] = [
  { value: "CARBON_MONOXIDE", label: "Carbon Monoxide" },
  { value: "HEAT_DETECTOR", label: "Heat Detector" },
  { value: "NATURAL_GAS", label: "Natural Gas" },
  { value: "OTHER_CHEMICAL_DETECTOR", label: "Other Chemical Detector" },
];
export const RISK_REDUCTION_COOKING_SUPPRESSION_TYPE_OPTIONS: NerisValueOption[] = [
  { value: "COMMERCIAL_HOOD_SUPPRESSION", label: "Commercial Hood Suppression" },
  { value: "ELECTRIC_POWER_CUTOFF_DEVICE", label: "Electric Power Cutoff Device" },
  { value: "RESIDENTIAL_HOOD_MOUNTED_SUPPRESSION_DEVICE", label: "Residential Hood Mounted Suppression Device" },
  { value: "TEMPERATURE_LIMITING_STOVE_BURNER", label: "Temperature limiting Stove Burner" },
  { value: "OTHER", label: "Other" },
];

export const RISK_PROTECTION_FIELD_IDS = [
  "risk_reduction_smoke_alarm_present",
  "risk_reduction_fire_alarm_present",
  "risk_reduction_other_alarm_present",
  "risk_reduction_fire_suppression_present",
  "risk_reduction_cooking_suppression_present",
] as const;
export const SUPPRESSION_SYSTEMS_FIELD_ID = "risk_reduction_fire_suppression_systems_json";

const riskBase = (id: string, extra: Partial<NerisEditField> = {}): NerisEditField => {
  const field = getNerisFieldsForSection("riskReduction").find((entry) => entry.id === id);
  if (!field) throw new Error("Unknown Risk Reduction field " + id);
  return { ...field, ...extra };
};
const riskDetail = (
  id: string,
  label: string,
  parentId: string,
  inputKind: NerisFieldMetadata["inputKind"],
  options?: NerisValueOption[],
): NerisEditField => ({ id, sectionId: "riskReduction", label, inputKind, layout: "half", parentId, options });

const CONTACT = "risk_reduction_contacts_made";
/** In screen order. Only fields the Risk Reduction screen really draws. */
export const NERIS_RISK_FIELDS: NerisEditField[] = [
  riskBase("risk_reduction_completed"),
  riskBase("risk_reduction_follow_up_required"),
  riskBase(CONTACT, { label: "Contact Made?", inputKind: "select", options: RISK_REDUCTION_YES_NO_OPTIONS }),
  riskDetail("risk_reduction_contact_full_name", "Contact: Full Name", CONTACT, "text"),
  riskDetail("risk_reduction_contact_phone_number", "Contact: Phone Number", CONTACT, "text"),
  riskDetail("risk_reduction_contact_street", "Contact: Street", CONTACT, "text"),
  riskDetail("risk_reduction_contact_city", "Contact: City", CONTACT, "text"),
  riskDetail("risk_reduction_contact_state", "Contact: State", CONTACT, "text"),
  riskDetail("risk_reduction_contact_zip_code", "Contact: Zip Code", CONTACT, "text"),
  riskBase("risk_reduction_smoke_alarm_present"),
  riskDetail("risk_reduction_smoke_alarm_working", "Working smoke alarm?", "risk_reduction_smoke_alarm_present", "select", RISK_REDUCTION_YES_NO_OPTIONS),
  riskDetail("risk_reduction_smoke_alarm_types", "Smoke Alarm Type(s)", "risk_reduction_smoke_alarm_present", "multiselect", RISK_REDUCTION_SMOKE_ALARM_TYPE_OPTIONS),
  riskBase("risk_reduction_fire_alarm_present"),
  riskDetail("risk_reduction_fire_alarm_types", "Fire Alarm Type(s)", "risk_reduction_fire_alarm_present", "multiselect", RISK_REDUCTION_FIRE_ALARM_TYPE_OPTIONS),
  riskBase("risk_reduction_other_alarm_present"),
  riskDetail("risk_reduction_other_alarm_types", "Other Alarm Type(s)", "risk_reduction_other_alarm_present", "multiselect", RISK_REDUCTION_OTHER_ALARM_TYPE_OPTIONS),
  riskBase("risk_reduction_fire_suppression_present"),
  riskDetail(SUPPRESSION_SYSTEMS_FIELD_ID, "Fire suppression system type", "risk_reduction_fire_suppression_present", "text"),
  riskBase("risk_reduction_cooking_suppression_present"),
  riskDetail("risk_reduction_cooking_suppression_types", "Cooking Fire Suppression Type(s)", "risk_reduction_cooking_suppression_present", "multiselect", RISK_REDUCTION_COOKING_SUPPRESSION_TYPE_OPTIONS),
];

// ----- Lookups used by Edit Fields and Workflows -----

/** In the metadata but drawn nowhere on the form. Requiring one would block the report for good. */
const NOT_ON_SCREEN = new Set(["risk_reduction_referrals", "riskReduction_notes", "resources_notes"]);
/** Copied from the first unit card. Old rules on them keep working; new rules use the unit fields. */
const COPIED_FROM_FIRST_UNIT = new Set([
  "resource_primary_unit_id",
  "resource_primary_unit_type",
  "resource_primary_unit_staffing",
  "resource_primary_unit_response_mode",
  "resource_additional_units",
]);

export function nerisEditFields(sectionId: NerisSectionId): NerisEditField[] {
  if (sectionId === "resources") return NERIS_UNIT_FIELDS;
  if (sectionId === "riskReduction") return NERIS_RISK_FIELDS;
  return getNerisFieldsForSection(sectionId);
}

export function findNerisEditField(fieldId: string): NerisEditField | undefined {
  return (
    NERIS_UNIT_FIELDS.find((field) => field.id === fieldId) ??
    NERIS_RISK_FIELDS.find((field) => field.id === fieldId) ??
    NERIS_FORM_SECTIONS.flatMap((section) => getNerisFieldsForSection(section.id)).find((field) => field.id === fieldId)
  );
}

export function nerisEditFieldOptions(field: NerisEditField | undefined): NerisValueOption[] {
  if (!field) return [];
  return field.options ?? (field.optionsKey ? getNerisValueOptions(field.optionsKey) : []);
}

/** Every editable field. `keepIds` = ids a saved rule already uses, so an old choice never disappears. */
export function allNerisEditFields(keepIds: string[] = []): NerisEditField[] {
  const fields = NERIS_FORM_SECTIONS.filter((section) => section.id !== "admin").flatMap((section) => nerisEditFields(section.id));
  const have = new Set(fields.map((field) => field.id));
  const kept = keepIds.filter((id) => !have.has(id)).map(findNerisEditField).filter((field): field is NerisEditField => Boolean(field));
  return [...fields, ...kept];
}

export interface NerisEditPolicy {
  /** NERIS always needs it: no hide, no optional. */
  locked: boolean;
  /** NERIS needs it for some incident types: a hide applies to the other types only. */
  conditional: boolean;
  /** Required by default, and an admin may untick it. */
  recommended: boolean;
  canRequire: boolean;
  /** Text for the grey tag in the Edit Fields list. */
  tag: string;
}

export function nerisEditPolicy(field: NerisEditField): NerisEditPolicy {
  const isUnit = field.id.startsWith(UNIT_PREFIX);
  const locked = field.id === unitFieldId("unitId") || isFieldRequiredByNeris(field);
  const conditional = !locked && isFieldConditionallyRequiredByNerisApi(field);
  const recommended = !locked && !conditional && isFieldRecommendedByNeris(field);
  let tag = "";
  if (locked) tag = "Required by NERIS";
  else if (conditional) tag = "Required by NERIS for some incident types";
  else if (recommended) tag = isUnit ? "Required by default" : "Recommended by NERIS";
  return { locked, conditional, recommended, canRequire: !field.hideOnly, tag };
}

// ----- Rules -----

const splitValue = (raw: unknown): string[] =>
  String(raw ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

function parseRows(raw: string | undefined): Array<Record<string, unknown>> {
  try {
    const parsed = JSON.parse(raw || "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((row) => row && typeof row === "object") : [];
  } catch {
    return [];
  }
}

/** Reads an answer for a rule. With `unit`, unit answers come from that unit; without it, from any unit. */
export function nerisRuleValueOf(values: NerisFormValues, unit?: NerisUnitValues): (fieldId: string) => string[] {
  return (fieldId) => {
    if (!fieldId.startsWith(UNIT_PREFIX)) return splitValue(values[fieldId]);
    const key = fieldId.slice(UNIT_PREFIX.length);
    const rows = unit ? [unit as Record<string, unknown>] : parseRows(values.resource_units_json);
    return rows.flatMap((row) => splitValue(row[key]));
  };
}

/** Replaces the adminRequiredFieldIds memo. Unit ids are left out: use isUnitFieldRequired per unit. */
export function nerisAdminRequiredIds(
  layout: NerisFieldLayout | null,
  values: NerisFormValues,
  setupRequiredIds: Iterable<string> = [],
): Set<string> {
  const rules = layout ?? emptyNerisFieldLayout();
  const valueOf = nerisRuleValueOf(values);
  const result = evaluateFieldRules(nerisRulesFromLayout(rules, setupRequiredIds), valueOf, currentNerisValue);
  const ids = new Set<string>(result.require);
  for (const id of [...ids]) {
    const hidden = (result.hide.has(id) || rules.hiddenFields.includes(id)) && !result.show.has(id);
    if (hidden || NOT_ON_SCREEN.has(id) || id.startsWith(UNIT_PREFIX)) ids.delete(id);
  }
  return ids;
}

/** Replaces the relaxedRequiredFieldIds memo. A hidden field is never a default-required field. */
export function nerisRelaxedIds(layout: NerisFieldLayout | null): Set<string> {
  return new Set([...(layout?.relaxedRequiredFields ?? []), ...(layout?.hiddenFields ?? [])]);
}

/** False only when the admin hid it and NERIS does not need it on this incident. */
export function isNerisFieldShown(fieldId: string, values: NerisFormValues, layout: NerisFieldLayout | null): boolean {
  const rules = layout ?? emptyNerisFieldLayout();
  const result = evaluateFieldRules(nerisRulesFromLayout(rules), nerisRuleValueOf(values), currentNerisValue);
  if (result.show.has(fieldId)) return true;
  const hidden = rules.hiddenFields.includes(fieldId) || result.hide.has(fieldId);
  if (!hidden) return true;
  const field = findNerisEditField(fieldId);
  if (!field) return false;
  const policy = nerisEditPolicy(field);
  return policy.locked || (policy.conditional && isNerisFieldRequired(field, values));
}

export function isUnitFieldRequired(
  key: NerisUnitFieldKey,
  unit: NerisUnitValues,
  values: NerisFormValues,
  layout: NerisFieldLayout | null,
): boolean {
  if (key === "unitId") return true;
  const id = unitFieldId(key);
  const field = NERIS_UNIT_FIELDS.find((entry) => entry.id === id);
  const rules = layout ?? emptyNerisFieldLayout();
  const valueOf = nerisRuleValueOf(values, unit);
  const result = evaluateFieldRules(nerisRulesFromLayout(rules), valueOf, currentNerisValue);
  if (!field || field.hideOnly) return false;
  if ((rules.hiddenFields.includes(id) || result.hide.has(id)) && !result.show.has(id)) return false;
  // A unit canceled en route never staged, arrived or returned. Any other unit has no canceled time.
  if (unit.isCanceledEnroute && ["enrouteTime", "stagedTime", "onSceneTime", "returningTime"].includes(key)) return false;
  if (!unit.isCanceledEnroute && key === "canceledTime") return false;
  if (result.require.has(id)) return true;
  return Boolean(field.required) && !(rules.relaxedRequiredFields ?? []).includes(id);
}

/** True while the alarm and suppression questions are on the Risk Reduction screen. */
export function riskProtectionOpen(
  values: NerisFormValues,
  layout: NerisFieldLayout | null,
  adminRequired: Set<string>,
): boolean {
  if ((values.risk_reduction_completed ?? "").trim() === "YES") return true;
  if (!isNerisFieldShown("risk_reduction_completed", values, layout)) return true;
  const relaxed = nerisRelaxedIds(layout);
  return RISK_PROTECTION_FIELD_IDS.some((id) => {
    const field = findNerisEditField(id);
    return field ? isFieldEffectivelyRequired(field, values, adminRequired, relaxed) : false;
  });
}

/** Follow-up answers (types, contact boxes) that are on screen now and required now. */
export function riskDetailRequiredIds(
  values: NerisFormValues,
  layout: NerisFieldLayout | null,
  adminRequired: Set<string>,
): string[] {
  const open = riskProtectionOpen(values, layout, adminRequired);
  return NERIS_RISK_FIELDS.filter((field) => {
    if (!field.parentId || !adminRequired.has(field.id)) return false;
    if ((values[field.parentId] ?? "").trim() !== "YES") return false;
    if (!isNerisFieldShown(field.parentId, values, layout) || !isNerisFieldShown(field.id, values, layout)) return false;
    return field.parentId === CONTACT || open;
  }).map((field) => field.id);
}

export function isRiskDetailFilled(fieldId: string, values: NerisFormValues): boolean {
  if (fieldId === SUPPRESSION_SYSTEMS_FIELD_ID) {
    const rows = parseRows(values[fieldId]);
    return rows.length > 0 && rows.every((row) => String(row.suppressionType ?? "").trim() !== "");
  }
  return (values[fieldId] ?? "").trim() !== "";
}

// ----- Dropdown or buttons -----

export const NERIS_MAX_BUTTONS = 4;
/** Drawn by their own blocks, or their answers come from department settings. */
const NO_BUTTON_LAYOUT = new Set([
  ...COPIED_FROM_FIRST_UNIT,
  "incident_has_aid",
  "incident_aid_agency_type",
  "incident_aid_direction",
  "incident_aid_type",
  "incident_aid_department_name",
  "incident_aid_nonfd",
  "emerg_haz_electric_type",
  "emerg_haz_pv_type",
  "emerg_haz_pv_source_target",
  "emerg_haz_suppression_methods",
  "dispatch_location_state",
  "location_state",
]);

export function canUseNerisButtons(field: NerisEditField): boolean {
  if (NO_BUTTON_LAYOUT.has(field.id) || NOT_ON_SCREEN.has(field.id) || field.hideOnly) return false;
  return (field.inputKind === "select" || field.inputKind === "multiselect") && nerisEditFieldOptions(field).length > 0;
}

/** null = Standard (today's look). Codes that are no longer in the list are dropped. */
export function nerisButtonLayout(
  field: NerisEditField,
  layout: NerisFieldLayout | null,
  options: NerisValueOption[] = nerisEditFieldOptions(field),
): { mode: "dropdown" } | { mode: "buttons"; buttons: NerisValueOption[]; rest: NerisValueOption[] } | null {
  const saved = layout?.fieldButtons?.[field.id];
  if (!saved || !canUseNerisButtons(field)) return null;
  if (saved.mode === "dropdown") return { mode: "dropdown" };
  const buttons = saved.codes
    .slice(0, NERIS_MAX_BUTTONS)
    .map((code) => options.find((option) => option.value === code))
    .filter((option): option is NerisValueOption => Boolean(option));
  if (buttons.length === 0) return null;
  const shown = new Set(buttons.map((option) => option.value));
  return { mode: "buttons", buttons, rest: options.filter((option) => !shown.has(option.value)) };
}
