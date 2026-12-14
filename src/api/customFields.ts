/** Department custom fields (Stage 12): defined once, placed on EMS and/or NERIS screens, one shared answer per call. */
import { apiJson, send } from "./maintenance";

export const CUSTOM_FIELD_KINDS = ["text", "number", "select", "multi", "yesno", "date", "time"] as const;
export type CustomFieldKind = (typeof CUSTOM_FIELD_KINDS)[number];
export type CustomFieldModule = "ems" | "neris";
export type CustomFieldValue = string | string[];

export interface CustomFieldRequiredWhen {
  key?: string;
  values?: string[];
}

export interface CustomFieldPlacement {
  id: string;
  definitionId: string;
  module: CustomFieldModule;
  sectionId: string;
  groupId: string;
  /** Label on this screen; empty uses the field's own label. */
  label: string;
  required: boolean;
  requiredWhen: CustomFieldRequiredWhen;
  sortOrder: number;
}

export interface CustomFieldDefinition {
  id: string;
  fieldKey: string;
  /** Where an EMS chart stores the answer: the linked NEMSIS element, or custom.cf.<fieldKey>. */
  chartKey: string;
  label: string;
  kind: CustomFieldKind;
  options: { value: string; label: string }[];
  /** A NEMSIS element this field feeds (EMS only), or "". */
  linkedElement: string;
  placements: CustomFieldPlacement[];
}

export interface CustomFieldDefinitionInput {
  label: string;
  kind?: CustomFieldKind;
  options?: { value: string; label: string }[];
  linkedElement?: string;
}

export interface CustomFieldPlacementInput {
  definitionId: string;
  module: CustomFieldModule;
  sectionId: string;
  groupId?: string;
  label?: string;
  required?: boolean;
  requiredWhen?: CustomFieldRequiredWhen;
  sortOrder?: number;
}

export const CUSTOM_FIELD_KIND_LABELS: Record<CustomFieldKind, string> = {
  text: "Text",
  number: "Number",
  select: "Pick one from a list",
  multi: "Pick several from a list",
  yesno: "Yes / No",
  date: "Date",
  time: "Date and time (24-hour)",
};

export const getCustomFields = () => apiJson<CustomFieldDefinition[]>("/api/custom-fields");
export const addCustomFieldDefinition = (input: CustomFieldDefinitionInput) =>
  apiJson<CustomFieldDefinition>("/api/custom-fields/definitions", send("POST", input));
export const updateCustomFieldDefinition = (id: string, input: Partial<CustomFieldDefinitionInput>) =>
  apiJson<CustomFieldDefinition>(`/api/custom-fields/definitions/${encodeURIComponent(id)}`, send("PATCH", input));
export const deleteCustomFieldDefinition = (id: string) =>
  apiJson<null>(`/api/custom-fields/definitions/${encodeURIComponent(id)}`, send("DELETE"));
export const addCustomFieldPlacement = (input: CustomFieldPlacementInput) =>
  apiJson<CustomFieldPlacement>("/api/custom-fields/placements", send("POST", input));
export const updateCustomFieldPlacement = (id: string, input: Partial<CustomFieldPlacementInput>) =>
  apiJson<CustomFieldPlacement>(`/api/custom-fields/placements/${encodeURIComponent(id)}`, send("PATCH", input));
export const deleteCustomFieldPlacement = (id: string) =>
  apiJson<null>(`/api/custom-fields/placements/${encodeURIComponent(id)}`, send("DELETE"));
export const getCustomFieldValues = (incidentId: string) =>
  apiJson<Record<string, CustomFieldValue>>(`/api/custom-fields/values?incidentId=${encodeURIComponent(incidentId)}`);
export const saveCustomFieldValues = (incidentId: string, values: Record<string, CustomFieldValue>) =>
  apiJson<Record<string, CustomFieldValue>>("/api/custom-fields/values", send("PUT", { incidentId, values }));

export const YES_NO_OPTIONS = [
  { value: "Yes", label: "Yes" },
  { value: "No", label: "No" },
];

/** Answers for a pick-list field (Yes/No fields get Yes and No). */
export function customFieldOptions(definition: Pick<CustomFieldDefinition, "kind" | "options">): { value: string; label: string }[] {
  return definition.kind === "yesno" ? YES_NO_OPTIONS : definition.options;
}

/** True when a placement's "required only when" rule is met by these answers. */
export function requiredWhenMet(rule: CustomFieldRequiredWhen | undefined, valueOf: (key: string) => string[]): boolean {
  if (!rule?.key || !rule.values?.length) return false;
  const answers = valueOf(rule.key);
  return rule.values.some((value) => answers.includes(value));
}
