import structure from "./demStructure.generated.json";

/** One element or group from the NEMSIS 3.5.1 DEM XSDs (see scripts/ems/build-dem-structure.mjs). */
export interface DemNode {
  n: string;
  min: number;
  max: number | "unbounded";
  name?: string;
  def?: string;
  u?: string;
  nil?: boolean;
  nv?: string[];
  t?: string;
  o?: [string, string][];
  p?: string;
  l1?: number;
  l2?: number;
  v1?: string;
  v2?: string;
  a?: { n: string; o?: [string, string][] }[];
  g?: boolean;
  k?: DemNode[];
}

export interface DemSection {
  id: string;
  required: boolean;
  def: string;
  k: DemNode[];
}

/** Stored shape (server/modules/emsDem.mjs): values by element ID (attributes as "<id>@<attribute>"), groups by name. */
export interface DemInstance {
  id?: string;
  v: Record<string, string | string[]>;
  g: Record<string, DemInstance[]>;
}

export type DemData = Record<string, DemInstance>;

export const DEM_SECTIONS: DemSection[] = (structure.sections as DemSection[]).filter((section) => section.id !== "dRecord");

export const DEM_SECTION_LABELS: Record<string, string> = {
  dAgency: "Agency",
  dContact: "Contacts",
  dConfiguration: "Configuration",
  dLocation: "Stations",
  dVehicle: "Vehicles",
  dPersonnel: "Personnel",
  dDevice: "Devices",
  dFacility: "Facilities",
};

export const NOT_VALUE_LABELS: Record<string, string> = {
  "7701001": "Not Applicable",
  "7701003": "Not Recorded",
  "7701005": "Not Reporting",
};

export const emptyInstance = (): DemInstance => ({ v: {}, g: {} });
export const repeatsNode = (node: DemNode) => node.max === "unbounded" || node.max > 1;

/** "dContact.ContactInfoGroup" -> "Contact Info". */
export function groupLabel(name: string): string {
  const bare = name.includes(".") ? name.slice(name.indexOf(".") + 1) : name.replace(/^d(?=[A-Z])/, "");
  return bare.replace(/Group$/, "").replace(/([a-z])([A-Z])/g, "$1 $2").trim() || name;
}

const hasText = (value: string | string[] | undefined) => (Array.isArray(value) ? value.some((entry) => entry.trim()) : Boolean(value?.trim()));

/** How many XSD-required elements are still blank (a group with no entries counts once when the XSD requires one). */
export function countMissing(nodes: DemNode[], instance: DemInstance | undefined, locked: Record<string, string> = {}): number {
  let missing = 0;
  for (const node of nodes) {
    if (node.k) {
      const entries = instance?.g[node.n] ?? [];
      if (entries.length === 0) {
        if (node.min > 0) missing += 1;
        continue;
      }
      for (const entry of entries) missing += countMissing(node.k, entry, locked);
      continue;
    }
    if (node.min > 0 && !hasText(instance?.v[node.n]) && !locked[node.n]) missing += 1;
  }
  return missing;
}
