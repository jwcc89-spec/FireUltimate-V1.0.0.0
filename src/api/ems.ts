/** EMS patient care report (EHR) API client. Report fields are keyed by NEMSIS 3.5.1 element ID. */
import type { DemData } from "../ems/demModel";
import { apiJson, send } from "./maintenance";

/** "Info Needed": QM sent the locked chart back to its crew to fix and lock again. */
export const EMS_STATUSES = ["Draft", "In Review", "Locked", "Info Needed"] as const;
export type EmsStatus = (typeof EMS_STATUSES)[number];

export type EmsScalar = string | number | boolean;
/** One row of a repeating group. A row can hold groups of its own (a lab result row holds imaging rows). */
export interface EmsRow {
  id: string;
  [key: string]: EmsScalar | EmsScalar[] | EmsRow[];
}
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
  /** Street address from the chart (eScene.15). */
  address: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export interface EmsReportDetail extends EmsReportSummary {
  /** Locked chart: what this viewer may fix because of a QM review on the chart (16.1). From the chart load only. */
  viewerReviewEdit?: { all: boolean; fields: string[]; typeNames: string[] };
  payload: EmsPayload;
  lockedAt: string;
  lockedBy: string;
  /** Set by the server for the person asking: false while Locked, and on Info Needed for anyone not on the crew. */
  viewerCanEdit?: boolean;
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

export interface EmsAccessEntry {
  id: string;
  action: string;
  actorUsername: string;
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
  /** IDPH 4-digit EMS System number (for example 0746 = Riverside Medical Center). */
  emsSystemCode: string;
  /** Digits after the year in new report numbers: 3 = 26-001, 7 = 26-0000001. */
  reportNumberDigits: number;
  /** "yy" gives 26-0001, "yyyy" gives 2026-0001. */
  reportYearFormat: "yy" | "yyyy";
  /** stateVehicleNumber: IDPH vehicle number sent as eResponse.13 (2 digits, NT, or agency + 2 digits such as 677301). */
  units: { unitId: string; callSign: string; capability: string; stateVehicleNumber?: string }[];
  crew: { name: string; level: string; license: string }[];
  /** Department members with an EMS level in Personnel Management (read-only; names and levels only). */
  memberLevels?: { name: string; level: string }[];
  /** True only for a SuperAdmin on a test department: the EHR list shows Import NEMSIS XML. Set by the server. */
  nemsisImportAllowed?: boolean;
  /** Agencies often on scene (police, fire, other EMS): picked from a list on the chart's Other Agencies at Scene cards. serviceType is an eScene.04 code. */
  otherAgencies?: { name: string; agencyId: string; serviceType: string }[];
  /** Service-area ZIP codes: matching patient home ZIP (ePatient.09) fills ePayment.08 as Resident (Stage 13.12). */
  residentZipCodes?: string[];
  /** Optional fields the department turned off. Illinois-required fields always show. */
  hiddenFields: string[];
  /** Fields only people with ems.adminFields see and fill (billing). They do not block Lock. Defaults to ePayment.01 and ePayment.50. */
  adminOnlyFields?: string[];
  /** Vital boxes every vital set must have (or mark Unable to Obtain): bp, pulse, resp, spo2, temp, scoring, ecg, pain, stroke. */
  requiredVitals?: string[];
  /** Vital boxes required only when another chart field has one of these answers (Edit Fields on Vitals). */
  requiredVitalsWhen?: Record<string, { key: string; values: string[] }>;
  /** Agency demographics (NEMSIS DEM), by section; see src/ems/demModel.ts. */
  dem?: DemData;
  /** Fields the department made required (Edit Fields). */
  requiredFields?: string[];
  /** Fields required only when another field has one of these answers. */
  requiredWhen?: Record<string, { key: string; values: string[] }>;
  /** Pick-list layout per field: a dropdown, or up to 4 answers as buttons with Other behind them. */
  fieldButtons?: Record<string, { mode: "dropdown" | "buttons"; codes: string[] }>;
  /** New medication rows start with the pick list's default dose and an unchecked Confirm dose box. Off only when false. */
  defaultDoses?: boolean;
  /** Call-type workflows (ePCR Settings > Workflows). */
  workflows?: EmsWorkflow[];
  /** Shared field rules (7.1). Old requiredWhen entries still apply beside these. */
  fieldRules?: import("../fieldRules/evaluate.mjs").FieldRule[];
  /** Send to IDPH (8.3). Only charts locked on or after startDate are sent. */
  submission?: EmsSubmissionSetting;
  /** QM pick lists (edited on the Quality Management settings tab). */
  qm?: { feedbackCategories: string[]; ratings: string[] };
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
  input: { payload?: EmsPayload; summary?: EmsReportSummaryInput; incidentId?: string; reportNumber?: string; expectedUpdatedAt?: string },
) => apiJson<EmsReportDetail>(reportUrl(id), send("PATCH", input));
export const deleteEmsReport = (id: string) => apiJson<null>(reportUrl(id), send("DELETE"));
export const getEmsReportHistory = (id: string) => apiJson<EmsChange[]>(`${reportUrl(id)}/history`);
export const getEmsReportAccess = (id: string) => apiJson<EmsAccessEntry[]>(`${reportUrl(id)}/access`);
/** Sends the save even while the page is closing; the result is not read. */
export function saveEmsReportOnLeave(id: string, input: { payload: EmsPayload; summary?: EmsReportSummaryInput; expectedUpdatedAt?: string }) {
  void fetch(reportUrl(id), {
    ...send("PATCH", input),
    keepalive: true,
    headers: { "Content-Type": "application/json" },
  }).catch(() => undefined);
}

export interface EmsPatientMatch {
  reportId: string;
  reportNumber: string;
  serviceDate: string;
  demographics: EmsPayload;
}

export const searchEmsPatients = (input: { lastName: string; firstName?: string; dob: string; exclude?: string }) =>
  apiJson<EmsPatientMatch[]>("/api/ems/patients/search", send("POST", input));
export interface EmsScheduleCrew {
  found: boolean;
  unitId: string;
  shiftType: string;
  dateKey: string;
  people: Array<{ name: string; level: string }>;
}
/** Who Personnel > Schedule shows on this unit at this time (`at` is local, like 2026-12-10T09:30). */
export const getEmsScheduleCrew = (unit: string, at: string) =>
  apiJson<EmsScheduleCrew>(`/api/ems/schedule-crew?${new URLSearchParams({ unit, at }).toString()}`);
/** Test departments only: a new EHR from a NEMSIS 3.5.1 EMS file. importSkipped lists what the chart does not keep. */
export interface EmsImportSkipped {
  element: string;
  reason: string;
}
export const importEmsNemsisXml = (xml: string) =>
  apiJson<EmsReportDetail & { importSkipped: EmsImportSkipped[] }>("/api/ems/reports/import-nemsis", send("POST", { xml }));

/** City, state (FIPS), county (FIPS) and ZIP for a street address, from the US Census geocoder. Not for a patient's home address. */
export interface EmsAddressMatch {
  found: boolean;
  city: string;
  state: string;
  county: string;
  zip: string;
}
export const lookupEmsAddress = (input: { street: string; zip: string; city: string; state: string }) =>
  apiJson<EmsAddressMatch>("/api/ems/address-lookup", send("POST", input));

/** Driving miles between two addresses (scene to hospital), or found: false. */
export const getEmsRouteMiles = (input: { from: string; to: string }) =>
  apiJson<{ found: boolean; miles: string }>("/api/ems/route-miles", send("POST", input));

export const getEmsLists = () => apiJson<EmsLists>("/api/ems/lists");
export const getAllEmsLists = () => apiJson<EmsLists>("/api/ems/lists?all=1");
export type EmsListItemInput = Pick<EmsListItem, "listKey" | "label" | "code" | "levels" | "details" | "enabled" | "sortOrder">;
export const addEmsListItem = (input: Partial<EmsListItemInput>) => apiJson<EmsListItem>("/api/ems/lists", send("POST", input));
export const updateEmsListItem = (id: string, input: Partial<EmsListItemInput>) =>
  apiJson<EmsListItem>(`/api/ems/lists/${encodeURIComponent(id)}`, send("PATCH", input));
export const deleteEmsListItem = (id: string) => apiJson<null>(`/api/ems/lists/${encodeURIComponent(id)}`, send("DELETE"));

/** Downloads the draft NEMSIS 3.5.1 XML for one report. The file only lives in memory until the browser saves it. */
export async function downloadNemsisXml(id: string, reportNumber: string): Promise<void> {
  const response = await fetch(`${reportUrl(id)}/nemsis.xml`);
  if (!response.ok) {
    const json = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(json?.message ?? `Request failed (${response.status}).`);
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = `NEMSIS-${reportNumber}.xml`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface NemsisIssue {
  level: "error" | "warning" | "info";
  /** xsd = file format, national / illinois = rule sets, app = our own check */
  source: "xsd" | "national" | "illinois" | "pretest" | "app";
  element: string;
  message: string;
  location: string;
}
export interface NemsisCheckResult {
  valid: boolean;
  counts: { error: number; warning: number; info: number };
  skipped: string[];
  issues: NemsisIssue[];
  truncated: boolean;
  checkedAt: string;
  /** Present when Validate filled eDisposition.02 from the Settings destination list. */
  destinationCode?: string;
}
/** Builds this report's NEMSIS file on the server and checks it. Nothing is stored or sent anywhere. */
export const checkEmsReportNemsis = (id: string) => apiJson<NemsisCheckResult>(`${reportUrl(id)}/validate`, send("POST", {}));

/** Downloads the agency demographics (DEM) file built from the saved settings. */
export async function downloadDemXml(): Promise<void> {
  const response = await fetch("/api/ems/dem.xml");
  if (!response.ok) {
    const json = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(json?.message ?? `Request failed (${response.status}).`);
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = "NEMSIS-DEM.xml";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** Builds the demographics file from the saved settings and checks it (file format and national rules). Nothing is stored or sent. */
export const checkDemNemsis = () => apiJson<NemsisCheckResult>("/api/ems/dem/validate", send("POST", {}));

export const getEmsSettings = () => apiJson<EmsAgencySettings>("/api/ems/settings");
/** QM lists are left out: they save from the QM tab, and the server keeps the stored ones. */
export interface EmsSubmissionSetting {
  enabled: boolean;
  startDate: string;
}

export interface EmsSubmissionConfig extends EmsSubmissionSetting {
  mode: "off" | "check" | "live";
  endpointHost: string;
  hasLogin: boolean;
  username: string;
  organization: string;
}

export interface EmsSubmissionRow {
  id: string;
  dataset: "EMS" | "DEM";
  reportId: string;
  reportNumber: string;
  status: string;
  attempts: number;
  lastAttemptAt: string;
  nextAttemptAt: string;
  requestHandle: string;
  responseCode: string;
  responseSummary: string;
  createdBy: string;
  createdAt: string;
}

export const getEmsSubmissions = () => apiJson<{ config: EmsSubmissionConfig; rows: EmsSubmissionRow[] }>("/api/ems/submissions");
export const checkEmsStateLogin = () =>
  apiJson<{ loginWorks: boolean; statusCode: number | null; limitKb: number | null; message: string; checkedAt: string }>("/api/ems/submissions/check", send("POST", {}));
export const sendEmsDem = () => apiJson<EmsSubmissionRow>("/api/ems/submissions/dem", send("POST", {}));
export const retryEmsSubmission = (id: string) => apiJson<EmsSubmissionRow>(`/api/ems/submissions/${encodeURIComponent(id)}/retry`, send("POST", {}));

export const saveEmsSettings = (settings: EmsAgencySettings) =>
  apiJson<EmsAgencySettings>("/api/ems/settings", send("PUT", { ...settings, qm: undefined }));

export type EmsStatusAction = "submit" | "return" | "lock" | "unlock";

/** Thrown when Lock is refused because the NEMSIS check found errors. `result` is the same payload as Check NEMSIS file. */
export class EmsNemsisLockError extends Error {
  result: NemsisCheckResult;
  constructor(message: string, result: NemsisCheckResult) {
    super(message);
    this.name = "EmsNemsisLockError";
    this.result = result;
  }
}

export async function changeEmsReportStatus(id: string, action: EmsStatusAction, note = ""): Promise<EmsReportDetail> {
  const response = await fetch(`${reportUrl(id)}/status`, {
    ...send("POST", { action, note }),
    headers: { "Content-Type": "application/json" },
  });
  const json = (await response.json().catch(() => null)) as
    | { data?: EmsReportDetail | NemsisCheckResult; message?: string }
    | null;
  if (!response.ok) {
    const maybe = json?.data as NemsisCheckResult | undefined;
    if (action === "lock" && maybe && Array.isArray(maybe.issues) && maybe.counts) {
      throw new EmsNemsisLockError(json?.message ?? "The NEMSIS check found errors.", maybe);
    }
    throw new Error(json?.message ?? `Request failed (${response.status}).`);
  }
  return json?.data as EmsReportDetail;
}

export interface EmsComment {
  id: string;
  body: string;
  authorName: string;
  createdAt: string;
}
export const getEmsComments = (id: string) => apiJson<EmsComment[]>(`${reportUrl(id)}/comments`);
export const addEmsComment = (id: string, body: string) => apiJson<EmsComment>(`${reportUrl(id)}/comments`, send("POST", { body }));
/** Texts the restock list to the chart's crew. `sent` is how many crew members were notified. */
export const sendEmsRestock = (id: string) => apiJson<{ sent: number; items: number }>(`${reportUrl(id)}/restock/send`, send("POST", {}));

/** Call-type workflow (15.6): when `when.key` has one of `when.values`, these become required. */
export interface EmsWorkflow {
  id: string;
  name: string;
  when: { key: string; values: string[] };
  fields: string[];
  /** Pick-list labels that must be charted at least once. */
  procedures: string[];
  medications: string[];
}

export function patientName(report: Pick<EmsReportSummary, "patientFirstName" | "patientLastName">): string {
  const last = report.patientLastName.trim();
  const first = report.patientFirstName.trim();
  if (last && first) return `${last}, ${first}`;
  return last || first;
}

export function emsStatusTone(status: string): "positive" | "warning" | "neutral" {
  if (status === "Locked") return "positive";
  if (status === "In Review" || status === "Info Needed") return "warning";
  return "neutral";
}

export interface EmsSyncChange {
  key: string;
  label: string;
  chartValue: string | string[];
  sharedValue: string | string[];
}
/** Shared custom-field answers (from NERIS or another chart on this call) that differ from this chart. */
export const getEmsCustomSync = (id: string) => apiJson<EmsSyncChange[]>(`${reportUrl(id)}/custom-sync`);
export const applyEmsCustomSync = (id: string) => apiJson<EmsReportDetail>(`${reportUrl(id)}/custom-sync`, send("POST", {}));
