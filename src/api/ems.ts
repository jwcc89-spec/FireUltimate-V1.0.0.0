/** EMS patient care report (EHR) API client. Report fields are keyed by NEMSIS 3.5.1 element ID. */
import { apiJson, send } from "./maintenance";

export const EMS_STATUSES = ["Draft", "In Review", "Locked"] as const;
export type EmsStatus = (typeof EMS_STATUSES)[number];

export type EmsScalar = string | number | boolean;
export type EmsRow = Record<string, EmsScalar | EmsScalar[]> & { id: string };
export type EmsValue = EmsScalar | EmsScalar[] | EmsRow[];
export type EmsPayload = Record<string, EmsValue>;

export interface EmsReportSummary {
  id: string;
  reportNumber: string;
  incidentId: string;
  incidentNumber: string;
  dispatchNumber: string;
  unit: string;
  status: EmsStatus;
  serviceDate: string;
  patientFirstName: string;
  patientLastName: string;
  chiefComplaint: string;
  dispositionLabel: string;
  primaryProviderName: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export interface EmsReportDetail extends EmsReportSummary {
  payload: EmsPayload;
  lockedAt: string;
  lockedBy: string;
}

/** Labels the server can't work out from codes on its own; they fill the list columns. */
export interface EmsReportSummaryInput {
  chiefComplaint?: string;
  dispositionLabel?: string;
}

export interface EmsChange {
  id: string;
  actorUsername: string;
  fieldNames: string[];
  createdAt: string;
}

export interface EmsListItem {
  id: string;
  listKey: string;
  code: string;
  label: string;
  levels: string[];
  details: Record<string, unknown>;
  enabled: boolean;
  isSystem: boolean;
  sortOrder: number;
}

export type EmsLists = Record<string, EmsListItem[]>;

export interface EmsAgencySettings {
  agencyStateId: string;
  agencyNumber: string;
  agencyName: string;
  agencyState: string;
  emsSystem: string;
  units: { unitId: string; callSign: string; capability: string }[];
  crew: { name: string; level: string; license: string }[];
}

const reportUrl = (id: string) => `/api/ems/reports/${encodeURIComponent(id)}`;

export const getEmsReports = (filters: { incidentId?: string; status?: string } = {}) => {
  const query = new URLSearchParams();
  if (filters.incidentId) query.set("incidentId", filters.incidentId);
  if (filters.status) query.set("status", filters.status);
  const suffix = query.toString();
  return apiJson<EmsReportSummary[]>(`/api/ems/reports${suffix ? `?${suffix}` : ""}`);
};
export const createEmsReport = (input: { incidentId?: string; payload?: EmsPayload; summary?: EmsReportSummaryInput } = {}) =>
  apiJson<EmsReportDetail>("/api/ems/reports", send("POST", input));
export const getEmsReport = (id: string) => apiJson<EmsReportDetail>(reportUrl(id));
export const updateEmsReport = (
  id: string,
  input: { payload?: EmsPayload; summary?: EmsReportSummaryInput; incidentId?: string; expectedUpdatedAt?: string },
) => apiJson<EmsReportDetail>(reportUrl(id), send("PATCH", input));
export const deleteEmsReport = (id: string) => apiJson<null>(reportUrl(id), send("DELETE"));
export const getEmsReportHistory = (id: string) => apiJson<EmsChange[]>(`${reportUrl(id)}/history`);
export const getEmsLists = () => apiJson<EmsLists>("/api/ems/lists");
export const getEmsSettings = () => apiJson<EmsAgencySettings>("/api/ems/settings");

export function patientName(report: Pick<EmsReportSummary, "patientFirstName" | "patientLastName">): string {
  const last = report.patientLastName.trim();
  const first = report.patientFirstName.trim();
  if (last && first) return `${last}, ${first}`;
  return last || first;
}

export function emsStatusTone(status: string): "positive" | "warning" | "neutral" {
  if (status === "Locked") return "positive";
  if (status === "In Review") return "warning";
  return "neutral";
}
