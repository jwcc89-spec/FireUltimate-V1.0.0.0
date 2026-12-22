import type { CustomFieldDefinition } from "../../api/customFields";

export type NerisCustomPlacement = {
  definition: CustomFieldDefinition;
  placement: CustomFieldDefinition["placements"][number];
};

export function placementsForNerisGroup(
  definitions: CustomFieldDefinition[],
  sectionId: string,
  groupId: string,
  options?: { includeSectionOrphans?: boolean },
): NerisCustomPlacement[] {
  return definitions
    .flatMap((definition) =>
      definition.placements
        .filter((placement) => placement.module === "neris" && placement.sectionId === sectionId)
        .filter((placement) => {
          const placementGroup = placement.groupId || "";
          if (placementGroup === groupId) return true;
          return Boolean(options?.includeSectionOrphans && !placementGroup);
        })
        .map((placement) => ({ definition, placement })),
    )
    .sort((a, b) => a.placement.sortOrder - b.placement.sortOrder);
}
