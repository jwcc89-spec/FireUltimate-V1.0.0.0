/**
 * The chart layout after the department's Edit Fields choices (Stage 12): pick-list fields as a dropdown or chosen buttons,
 * fields made required (always or only when another answer is given), and department custom fields placed into groups.
 * NEMSIS Mandatory and Illinois-required fields stay required and cannot be hidden.
 */
import type { EmsAgencySettings, EmsPayload } from "../api/ems";
import {
  customFieldOptions,
  requiredWhenMet,
  type CustomFieldDefinition,
  type CustomFieldPlacement,
} from "../api/customFields";
import { EMS_SECTIONS, asList, asText, type EmsFieldDef, type EmsSection } from "./emsForm";
import { workflowRequires } from "./workflows";

export interface EmsCustomPlacement {
  definition: CustomFieldDefinition;
  placement: CustomFieldPlacement;
}

export interface EmsLayout {
  sections: EmsSection[];
  /** Custom fields on the chart by chart key (custom.cf.<key> or the linked element). */
  custom: Map<string, EmsCustomPlacement>;
  /** Required by the department (Edit Fields), on top of what Illinois requires. */
  isAgencyRequired: (key: string, payload: EmsPayload) => boolean;
}

const valuesOf = (payload: EmsPayload) => (key: string) => {
  const list = asList(payload[key]);
  return list.length ? list : [asText(payload[key])].filter(Boolean);
};

/** How a custom field shows on the chart. A field linked to a NEMSIS element uses that element's own answers. */
export function customFieldDef({ definition, placement }: EmsCustomPlacement): EmsFieldDef {
  const label = placement.label || definition.label;
  if (definition.linkedElement) return { key: definition.linkedElement, label, hint: "Department field, sent to NEMSIS as this element." };
  const base = { key: definition.chartKey, label };
  switch (definition.kind) {
    case "number":
      return { ...base, kind: "number" };
    case "select":
    case "yesno":
      return { ...base, kind: "select", options: customFieldOptions(definition) };
    case "multi":
      return { ...base, kind: "multi", options: customFieldOptions(definition) };
    case "date":
      return { ...base, kind: "date" };
    case "time":
      return { ...base, kind: "time" };
    default:
      return { ...base, kind: "text" };
  }
}

function withButtons(field: EmsFieldDef, settings: EmsAgencySettings | null): EmsFieldDef {
  const choice = settings?.fieldButtons?.[field.key];
  if (!choice) return field;
  if (choice.mode === "dropdown") return { ...field, dropdown: true };
  return { ...field, dropdown: false, quick: choice.codes };
}

export function buildEmsLayout(settings: EmsAgencySettings | null, definitions: CustomFieldDefinition[]): EmsLayout {
  const custom = new Map<string, EmsCustomPlacement>();
  const placed = new Map<string, EmsCustomPlacement[]>();
  for (const definition of definitions) {
    for (const placement of definition.placements) {
      if (placement.module !== "ems") continue;
      const entry = { definition, placement };
      const key = `${placement.sectionId}/${placement.groupId}`;
      placed.set(key, [...(placed.get(key) ?? []), entry]);
      custom.set(customFieldDef(entry).key, entry);
    }
  }
  const sections = EMS_SECTIONS.map((section) => ({
    ...section,
    groups: section.groups.map((group) => {
      const extra = (placed.get(`${section.id}/${group.id}`) ?? []).sort((a, b) => a.placement.sortOrder - b.placement.sortOrder).map(customFieldDef);
      if (!group.fields && extra.length === 0) return group;
      return { ...group, fields: [...(group.fields ?? []).map((field) => withButtons(field, settings)), ...extra] };
    }),
  }));
  const required = new Set(settings?.requiredFields ?? []);
  const isAgencyRequired = (key: string, payload: EmsPayload) => {
    if (required.has(key)) return true;
    const valueOf = valuesOf(payload);
    if (requiredWhenMet(settings?.requiredWhen?.[key], valueOf)) return true;
    if (workflowRequires(settings?.workflows, key, payload)) return true;
    const entry = custom.get(key);
    return Boolean(entry && (entry.placement.required || requiredWhenMet(entry.placement.requiredWhen, valueOf)));
  };
  return { sections, custom, isAgencyRequired };
}
