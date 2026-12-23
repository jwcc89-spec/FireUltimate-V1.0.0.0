/** Apparatus inspections API client. */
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

export interface InspectionSection {
  id: string;
  title: string;
  defaultNa?: boolean;
  /** Set on sections built from the unit's compartment inventory. */
  compartment?: boolean;
  items: InspectionItem[];
}

export interface InspectionItem {
  id: string;
  label: string;
  /** Set on Special Equipment rows that come from the Equipment List. */
  equipmentId?: string;
  /** Compartment subheader the item sits under. */
  group?: string;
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

/** Which header readings a template shows and which are required. */
export interface InspectionHeader {
  readings: Record<InspectionReadingKey, InspectionReadingMode>;
}

export const DEFAULT_INSPECTION_HEADER: InspectionHeader = {
  readings: { mileage: "required", engineHours: "required", pumpHours: "required", generatorHours: "optional", aerialHours: "hidden" },
};

export interface InspectionTemplate {
  templateId: string;
  versionId: string;
  version: number;
  name: string;
  enabled: boolean;
  /** The department's Default Engine Inspection: always in use and can't be deleted. */
  isSystem: boolean;
  /** Unit ids of the apparatus that use this template. An apparatus with none uses the default. */
  apparatus: string[];
  sections: InspectionSection[];
  header: InspectionHeader;
}

export interface InspectionTemplateInput {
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

/** A template by id, the template linked to an apparatus, or (with neither) the default. */
export const getInspectionTemplate = ({ templateId, subjectRef }: { templateId?: string; subjectRef?: string } = {}) => {
  const query = templateId ? `?templateId=${encodeURIComponent(templateId)}` : subjectRef ? `?subjectRef=${encodeURIComponent(subjectRef)}` : "";
  return apiJson<InspectionTemplate>(`/api/inspections/template${query}`);
};
export const getInspectionTemplates = () => apiJson<InspectionTemplate[]>("/api/inspections/templates");
export const createInspectionTemplate = (input: InspectionTemplateInput) =>
  apiJson<InspectionTemplate>("/api/inspections/templates", send("POST", input));
export const updateInspectionTemplate = (id: string, input: InspectionTemplateInput) =>
  apiJson<InspectionTemplate>(`/api/inspections/templates/${encodeURIComponent(id)}`, send("PATCH", input));
export const deleteInspectionTemplate = (id: string) =>
  apiJson<void>(`/api/inspections/templates/${encodeURIComponent(id)}`, send("DELETE"));
export const getInspections = (unit?: string) =>
  apiJson<InspectionSummary[]>(`/api/inspections${unit ? `?unit=${encodeURIComponent(unit)}` : ""}`);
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
export const getOpenDeficiencies = (unit: string) =>
  apiJson<{ byItem: Record<string, OpenDeficiency>; deficiencies: OpenDeficiency[] }>(
    `/api/inspections/open-deficiencies?unit=${encodeURIComponent(unit)}`,
  );
