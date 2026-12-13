import type { NerisFieldMetadata, NerisSectionId } from "./nerisMetadata";

/**
 * Sub-sections of a NERIS report tab, listed in the pinned left menu.
 * "fields" groups split the section's field list: a group starts at `startFieldId`
 * (the first "fields" group also takes every field before the next start).
 * "custom" groups are blocks the form renders itself (hazard items, risk reduction).
 */
export interface NerisFormGroup {
  id: string;
  label: string;
  kind: "fields" | "custom";
  startFieldId?: string;
  showTitle?: boolean;
}

const SECTION_GROUPS: Partial<Record<NerisSectionId, NerisFormGroup[]>> = {
  core: [
    { id: "core-incident", label: "Incident", kind: "fields", startFieldId: "incident_neris_id", showTitle: true },
    { id: "core-dispatch", label: "Dispatch", kind: "fields", startFieldId: "fd_neris_id", showTitle: true },
    { id: "core-aid", label: "Aid Given / Received", kind: "fields", startFieldId: "incident_has_aid", showTitle: true },
    { id: "core-people", label: "People / Displacement", kind: "fields", startFieldId: "incident_people_present", showTitle: true },
  ],
  location: [
    { id: "location-incident", label: "Incident Location", kind: "fields", startFieldId: "incident_location_address", showTitle: true },
    { id: "location-usage", label: "Location / Usage", kind: "fields", startFieldId: "location_use_primary", showTitle: true },
  ],
  emergingHazards: [
    { id: "emerging-electrocution", label: "Electrocution", kind: "custom" },
    { id: "emerging-power", label: "Power Generation", kind: "custom" },
    { id: "emerging-notes", label: "Notes", kind: "fields" },
  ],
  admin: [
    { id: "admin-change-history", label: "Change History", kind: "custom" },
    { id: "admin-submitted-vs-retrieved", label: "Submitted vs Retrieved", kind: "custom" },
    { id: "admin-get-incident-test", label: "Get Incident Test", kind: "custom" },
    { id: "admin-required-matrix", label: "Required Field Matrix", kind: "custom" },
  ],
};

/** Groups for a section. Resources are listed per unit by the form, so they are not defined here. */
export function nerisSectionGroups(sectionId: NerisSectionId, sectionLabel: string): NerisFormGroup[] {
  return SECTION_GROUPS[sectionId] ?? [{ id: sectionId, label: sectionLabel, kind: "fields" }];
}

/** Splits an ordered field list into the section's "fields" groups. */
export function partitionFieldsByGroup(
  groups: NerisFormGroup[],
  fields: NerisFieldMetadata[],
): Map<string, NerisFieldMetadata[]> {
  const fieldGroups = groups.filter((group) => group.kind === "fields");
  const result = new Map<string, NerisFieldMetadata[]>(fieldGroups.map((group) => [group.id, []]));
  let currentId = fieldGroups[0]?.id;
  for (const field of fields) {
    const starting = fieldGroups.find((group) => group.startFieldId === field.id);
    if (starting) currentId = starting.id;
    if (currentId) result.get(currentId)?.push(field);
  }
  return result;
}

export const nerisGroupDomId = (groupId: string) => `neris-group-${groupId}`;
