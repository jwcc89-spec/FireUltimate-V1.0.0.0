/**
 * Asset-to-apparatus links. An item is linked to an apparatus when its locationRef is that
 * apparatus's unit ID (apparatus and stations are names from Department Details, not tables).
 */
import type { NerisValueOption } from "../../nerisMetadata";

export interface LocationLookups {
  apparatus: { unitId: string; label: string }[];
  stations: string[];
}

export interface LinkableItem {
  id: string;
  name: string;
  locationRef: string;
}

export const APPARATUS_LINK_HINT = "Pick an apparatus to link this item to it. A station keeps it unlinked.";

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

/** Location choices: apparatus first (labelled so a link is clear), then stations, plus any saved name no longer listed. */
export function locationOptions(lookups: LocationLookups, current = ""): NerisValueOption[] {
  const units = [...lookups.apparatus].sort((a, b) => byName(a.unitId, b.unitId));
  const unitIds = new Set(units.map((unit) => unit.unitId));
  const options: NerisValueOption[] = units.map((unit) => ({ value: unit.unitId, label: `${unit.label} (Apparatus)` }));
  for (const station of [...new Set(lookups.stations)].sort(byName)) {
    if (!unitIds.has(station)) options.push({ value: station, label: `${station} (Station)` });
  }
  if (current && !options.some((option) => option.value === current)) options.push({ value: current, label: current });
  return options;
}

/** The apparatus unit ID an item is linked to, or "" when its location is a station, blank, or unknown. */
export function linkedApparatusId(locationRef: string, lookups: Pick<LocationLookups, "apparatus">): string {
  const ref = locationRef.trim();
  return ref && lookups.apparatus.some((unit) => unit.unitId === ref) ? ref : "";
}

/** Items grouped by the apparatus they are linked to. */
export function itemsByApparatus<T extends LinkableItem>(
  items: readonly T[],
  lookups: Pick<LocationLookups, "apparatus">,
): Map<string, T[]> {
  const grouped = new Map<string, T[]>();
  for (const item of items) {
    const unitId = linkedApparatusId(item.locationRef, lookups);
    if (!unitId) continue;
    const list = grouped.get(unitId) ?? [];
    list.push(item);
    grouped.set(unitId, list);
  }
  for (const list of grouped.values()) list.sort((a, b) => byName(a.name, b.name));
  return grouped;
}

export type EquipmentTypeFilter = "Hose" | "SCBA";

/** Hose and SCBA pages show Equipment List rows whose type mentions that word. */
export function matchesTypeFilter(equipmentType: string, filter: EquipmentTypeFilter): boolean {
  return equipmentGroup(equipmentType) === filter;
}

/** Same rule as the server: a type with SCBA is SCBA, else a type with Hose is Hose, else general equipment. */
export function equipmentGroup(equipmentType: string): EquipmentTypeFilter | "Equipment" {
  const type = equipmentType.toLowerCase();
  if (type.includes("scba")) return "SCBA";
  if (type.includes("hose")) return "Hose";
  return "Equipment";
}

/** Manage key for each Assets page. */
export const MANAGE_KEY_BY_GROUP = { Equipment: "equipment.manage", Hose: "hose.manage", SCBA: "scba.manage" } as const;
