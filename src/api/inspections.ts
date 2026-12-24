/** Apparatus inspections and daily rig checks API client. */
import { apiJson, send, type MaintenanceReadings } from "./maintenance";

/** OK, X = Repair Needed, O = Repair Made, NA = Not Applicable. */
export type InspectionResult = "OK" | "X" | "O" | "NA";

export const INSPECTION_RESULTS: { value: InspectionResult; label: string; title: string }[] = [
  { value: "OK", label: "OK", title: "OK" },
  { value: "X", label: "X", title: "Repair Needed" },
  { value: "O", label: "O", title: "Repair Made" },
  { value: "NA", label: "N/A", title: "Not Applicable" },
];

/** Choices in the dropdown beside the OK box. */
export const INSPECTION_ISSUE_RESULTS = INSPECTION_RESULTS.filter((option) => option.value !== "OK");

/** Apparatus Inspections or Daily Rig Checks. They share the form, with their own templates and numbers. */
export type InspectionKind = "inspection" | "rigCheck";

/** Choices for a "level" item, fullest first. */
export const LEVEL_OPTIONS = ["Full", "3/4", "1/2", "1/4", "Empty"];

/**
 * status = OK / X / O / N/A; level and select = pick a choice; kitContent = a kit item's count and expiration;
 * kitSeal = the seal seen on a sealed kit, compared with the last seal applied when the check is submitted.
 */
export type InspectionItemType = "status" | "level" | "select" | "kitContent" | "kitSeal";

export interface InspectionSection {
  id: string;
  title: string;
  defaultNa?: boolean;
  /** Set on sections built from the unit's compartment inventory. */
  compartment?: boolean;
  /** Set on sections built from a kit kept on the unit. */
  kit?: boolean;
  items: InspectionItem[];
}

export interface InspectionItem {
  id: string;
  label: string;
  /** Set on Special Equipment rows that come from the Equipment List. */
  equipmentId?: string;
  /** Compartment subheader the item sits under. */
  group?: string;
  /** Left out on status items. */
  type?: InspectionItemType;
  /** Choices for level and select items. */
  options?: string[];
  /** Choices that count as Repair Needed. */
  failOptions?: string[];
  /** Kit content rows: the kit, the count it should hold, and whether an expiration is asked for. */
  kitId?: string;
  par?: number;
  expires?: boolean;
  /** Kit seal rows: whether a tag number is asked for, when it was last sealed, and what expires soon. */
  kitName?: string;
  numberMode?: "required" | "off";
  sealedAt?: string;
  expiring?: { label: string; expiresOn: string; status: "expired" | "soon" }[];
}

/** Items whose result comes from the answer: a choice or a kit count. */
export function isScoredItem(item: InspectionItem): boolean {
  return item.type === "level" || item.type === "select" || item.type === "kitContent" || item.type === "kitSeal";
}

export type InspectionReadingKey = "mileage" | "engineHours" | "pumpHours" | "generatorHours" | "aerialHours";
export type InspectionReadingMode = "required" | "optional" | "hidden";

export const INSPECTION_READING_KEYS: Array<[InspectionReadingKey, string]> = [
  ["mileage", "Mileage"],
  ["engineHours", "Engine Hours"],
  ["pumpHours", "Pump Hours"],
  ["generatorHours", "Generator Hours"],
  ["aerialHours", "Aerial Hours"],
];

export type InspectionExtraKey = "equipment" | "inventory" | "kits";

export const INSPECTION_EXTRAS: Array<[InspectionExtraKey, string]> = [
  ["equipment", "Equipment List items kept on the apparatus"],
  ["inventory", "Compartment inventory"],
  ["kits", "Kit contents (count and expiration) for kits kept on the apparatus"],
];

/** Which header readings a template shows and which are required, and which apparatus rows the form adds. */
export interface InspectionHeader {
  readings: Record<InspectionReadingKey, InspectionReadingMode>;
  extras: Record<InspectionExtraKey, boolean>;
}

export const DEFAULT_INSPECTION_HEADER: InspectionHeader = {
  readings: { mileage: "required", engineHours: "required", pumpHours: "required", generatorHours: "optional", aerialHours: "hidden" },
  extras: { equipment: true, inventory: true, kits: false },
};

export const DEFAULT_RIG_CHECK_HEADER: InspectionHeader = {
  readings: { mileage: "optional", engineHours: "optional", pumpHours: "hidden", generatorHours: "hidden", aerialHours: "hidden" },
  extras: { equipment: false, inventory: false, kits: true },
};

export interface InspectionTemplate {
  templateId: string;
  versionId: string;
  version: number;
  kind: InspectionKind;
  name: string;
  enabled: boolean;
  /** The department's default template of the kind: always in use and can't be deleted. */
  isSystem: boolean;
  /** Unit ids of the apparatus that use this template. An apparatus with none uses the default. */
  apparatus: string[];
  sections: InspectionSection[];
  header: InspectionHeader;
}

export interface InspectionTemplateInput {
  kind: InspectionKind;
  name: string;
  enabled: boolean;
  apparatus: string[];
  sections: InspectionSection[];
  header: InspectionHeader;
}

/** Short work order filled in on the inspection; it becomes a maintenance record when the inspection is submitted. */
export interface RepairNeededOrder {
  description: string;
  priority: string;
  outOfService: boolean;
}

export interface RepairMadeOrder {
  problem: string;
  repair: string;
  performedBy: string;
  laborHours: number | null;
  /** On Shift, Overtime or Comp Time. */
  laborType: string;
  /** Optional on the inspection. Without a cost, a part and an attachment the work order stays Draft. */
  costs?: { description: string; amount: number; vendorId: string }[];
  parts?: { partId: string; quantity: number }[];
  attachments?: { name: string; type: string; size: number; dataUrl: string }[];
}

export interface InspectionItemResult {
  result: InspectionResult;
  note: string;
  /** Maintenance record for an X or O result. */
  recordId: string;
  workOrder?: RepairNeededOrder | RepairMadeOrder;
  /** Level and select items: the choice picked. */
  value?: string;
  /** Kit content rows: the count found and the earliest expiration (YYYY-MM-DD). */
  quantity?: number | null;
  expiration?: string;
  /** Why the server scored it Repair Needed, for example "Short 1 of 2". */
  flags?: string[];
  /** Kit seal rows: the seal the crew saw, and (after submit) the seal last applied. */
  sealMissing?: boolean;
  sealColor?: string;
  sealNumber?: string;
  expectedSeal?: string;
  /** Seal problems alert instead of filing a work order. */
  noWorkOrder?: boolean;
}

export type InspectionReadings = MaintenanceReadings & { generatorHours: number | null; aerialHours?: number | null };

export interface InspectionDetails {
  officer: string;
  station: string;
  vehicleMake: string;
  readings: InspectionReadings;
  lastServiceMileage: number | null;
  lastServiceEngineHours: number | null;
  comments: string;
}

export interface InspectionSummary {
  id: string;
  kind: InspectionKind;
  submissionNumber: string;
  subjectRef: string;
  completedOn: string;
  completedByName: string;
  repairCount: number;
  status: string;
  templateId: string;
  readings: InspectionReadings;
  createdAt: string;
  createdBy: string;
}

export interface InspectionDetail extends InspectionSummary {
  details: InspectionDetails;
  results: Record<string, InspectionItemResult>;
  sections?: InspectionSection[];
  templateName?: string;
  header?: InspectionHeader;
  /** Set when submitting kept the inspection as a draft because a work order could not be saved. */
  warning?: string;
}

/** The server picks the template from the apparatus. */
export interface InspectionInput {
  kind: InspectionKind;
  subjectRef: string;
  completedOn: string;
  completedByName: string;
  results: Record<string, InspectionItemResult>;
  details: InspectionDetails;
  /** true = Save for later (bay iPad). false/omitted = Submit when everything required is filled. */
  draft?: boolean;
}

export interface OpenDeficiency {
  recordId: string;
  recordNumber: string;
  description: string;
  assetKind: "apparatus" | "equipment";
}

const kindParam = (kind: InspectionKind) => (kind === "rigCheck" ? "kind=rigCheck" : "");
const withQuery = (path: string, ...parts: string[]) => {
  const query = parts.filter(Boolean).join("&");
  return query ? `${path}?${query}` : path;
};

/** A template by id, the template of the kind linked to an apparatus, or (with neither) the kind's default. */
export const getInspectionTemplate = (
  kind: InspectionKind,
  { templateId, subjectRef }: { templateId?: string; subjectRef?: string } = {},
) =>
  apiJson<InspectionTemplate>(
    withQuery(
      "/api/inspections/template",
      kindParam(kind),
      templateId ? `templateId=${encodeURIComponent(templateId)}` : subjectRef ? `subjectRef=${encodeURIComponent(subjectRef)}` : "",
    ),
  );
export const getInspectionTemplates = (kind: InspectionKind) =>
  apiJson<InspectionTemplate[]>(withQuery("/api/inspections/templates", kindParam(kind)));
export const createInspectionTemplate = (input: InspectionTemplateInput) =>
  apiJson<InspectionTemplate>("/api/inspections/templates", send("POST", input));
export const updateInspectionTemplate = (id: string, input: InspectionTemplateInput) =>
  apiJson<InspectionTemplate>(`/api/inspections/templates/${encodeURIComponent(id)}`, send("PATCH", input));
export const deleteInspectionTemplate = (id: string) =>
  apiJson<void>(`/api/inspections/templates/${encodeURIComponent(id)}`, send("DELETE"));
export const getInspections = (kind: InspectionKind, unit?: string) =>
  apiJson<InspectionSummary[]>(withQuery("/api/inspections", kindParam(kind), unit ? `unit=${encodeURIComponent(unit)}` : ""));
export const getInspection = (id: string) => apiJson<InspectionDetail>(`/api/inspections/${encodeURIComponent(id)}`);
export const createInspection = (input: InspectionInput) =>
  apiJson<InspectionDetail>("/api/inspections", send("POST", input));
export const updateInspection = (id: string, input: InspectionInput) =>
  apiJson<InspectionDetail>(`/api/inspections/${encodeURIComponent(id)}`, send("PATCH", input));
export const deleteInspection = (id: string) => apiJson<void>(`/api/inspections/${encodeURIComponent(id)}`, send("DELETE"));
export const getUnitEquipment = (unit: string) =>
  apiJson<InspectionItem[]>(`/api/inspections/unit-equipment?unit=${encodeURIComponent(unit)}`);
export const getUnitInventory = (unit: string) =>
  apiJson<InspectionSection[]>(`/api/inspections/unit-inventory?unit=${encodeURIComponent(unit)}`);
export const getUnitKits = (unit: string) =>
  apiJson<InspectionSection[]>(`/api/inspections/unit-kits?unit=${encodeURIComponent(unit)}`);
export const getOpenDeficiencies = (kind: InspectionKind, unit: string) =>
  apiJson<{ byItem: Record<string, OpenDeficiency>; deficiencies: OpenDeficiency[] }>(
    withQuery("/api/inspections/open-deficiencies", `unit=${encodeURIComponent(unit)}`, kindParam(kind)),
  );
