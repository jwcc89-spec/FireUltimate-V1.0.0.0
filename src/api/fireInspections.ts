/** Fire Prevention inspections API client: scheduling, completing, templates and form lists. */
import type { ChecklistAnswer, ChecklistSection, ChecklistTemplate, ChecklistTemplateInput } from "./checklists";
import { apiJson, send } from "./maintenance";

export type InspectionStatus = "Scheduled" | "In Progress" | "Passed" | "Failed" | "Pending Reinspection" | "Cancelled";

export interface InspectionSummary {
  id: string;
  inspectionNumber: string;
  propertyId: string;
  propertyName: string;
  propertyAddress: string;
  propertyCity: string;
  inspectionType: string;
  isReinspection: boolean;
  reinspectionOfId: string;
  receivedOn: string;
  scheduledOn: string;
  scheduledTime: string;
  status: InspectionStatus;
  leadInspector: string;
  otherInspectors: string[];
  reason: string;
  district: string;
  division: string;
  station: string;
  shift: string;
  unit: string;
  templateId: string;
  templateName: string;
  completedOn: string;
  completedBy: string;
  flagCount: number;
  reinspectionId: string;
  updatedAt: string;
}

export interface InspectionFlag {
  itemId: string;
  label: string;
  reason: string;
  note: string;
}

export interface InspectionDetail extends InspectionSummary {
  sections: ChecklistSection[];
  templateVersion: number;
  results: Record<string, ChecklistAnswer>;
  notes: string;
  flags: InspectionFlag[];
}

export interface InspectionInput {
  propertyId: string;
  inspectionType: string;
  templateId: string;
  receivedOn: string;
  scheduledOn: string;
  scheduledTime: string;
  leadInspector: string;
  otherInspectors: string[];
  reason: string;
  district: string;
  division: string;
  station: string;
  shift: string;
  unit: string;
}

export interface InspectionCompletion {
  outcome: "Passed" | "Failed";
  completedOn: string;
  notes: string;
  results: Record<string, ChecklistAnswer>;
  reinspectOn: string;
  reinspectTime: string;
}

export interface InspectionOptions {
  me: string;
  people: string[];
  stations: string[];
  shifts: string[];
  units: string[];
  districts: string[];
  inspectionTypes: string[];
  statuses: InspectionStatus[];
}

const id = (value: string) => encodeURIComponent(value);
const base = "/api/prevention/inspections";

export const getInspectionOptions = () => apiJson<InspectionOptions>("/api/prevention/inspection-options");
export const getFireInspections = (propertyId = "") =>
  apiJson<InspectionSummary[]>(propertyId ? `${base}?propertyId=${id(propertyId)}` : base);
export const getFireInspection = (inspectionId: string) => apiJson<InspectionDetail>(`${base}/${id(inspectionId)}`);
export const scheduleInspection = (input: InspectionInput & { startNow?: boolean }) =>
  apiJson<InspectionSummary>(base, send("POST", input));
export const updateFireInspection = (inspectionId: string, input: Partial<InspectionInput> & { status?: InspectionStatus }) =>
  apiJson<InspectionSummary>(`${base}/${id(inspectionId)}`, send("PATCH", input));
export const startFireInspection = (inspectionId: string) => apiJson<void>(`${base}/${id(inspectionId)}/start`, send("POST"));
export const completeFireInspection = (inspectionId: string, input: InspectionCompletion) =>
  apiJson<InspectionDetail>(`${base}/${id(inspectionId)}/complete`, send("POST", input));
export const deleteFireInspection = (inspectionId: string) => apiJson<void>(`${base}/${id(inspectionId)}`, send("DELETE"));

const templates = "/api/prevention/inspection-templates";
export const getInspectionTemplates = () => apiJson<ChecklistTemplate[]>(templates);
export const createInspectionTemplate = (input: ChecklistTemplateInput) => apiJson<ChecklistTemplate>(templates, send("POST", input));
export const updateInspectionTemplate = (templateId: string, input: ChecklistTemplateInput) =>
  apiJson<ChecklistTemplate>(`${templates}/${id(templateId)}`, send("PATCH", input));
export const deleteInspectionTemplate = (templateId: string) => apiJson<void>(`${templates}/${id(templateId)}`, send("DELETE"));

export function statusTone(status: string): string {
  if (status === "Passed") return "tone-positive";
  if (status === "Failed") return "tone-critical";
  if (status === "Pending Reinspection" || status === "In Progress") return "tone-warning";
  return "tone-neutral";
}
