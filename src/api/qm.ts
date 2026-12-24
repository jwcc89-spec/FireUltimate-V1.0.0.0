/** EMS Quality Management (Stage 13) API client. Reviewer routes need ems.qm; the crew's side lives on the chart routes. */
import type { EmsReportDetail, EmsReportSummary } from "./ems";
import { apiJson, send } from "./maintenance";

export interface QmStatus {
  name: string;
  /** Picking this status sends the feedback to the crew and reopens the chart for them (Info Needed). */
  needsFeedback: boolean;
}

export interface QmReviewType {
  id: string;
  name: string;
  statuses: QmStatus[];
  autoCreateOnLock: boolean;
  /** Group ids whose members review this type; empty = anyone with EMS Quality Management. */
  reviewerGroupIds: string[];
  sortOrder: number;
  enabled: boolean;
}

/** Summary rows a Clinical review can show. Lead provider is off by default. */
export const QM_SUMMARY_FIELD_KEYS = [
  "incidentNumber",
  "serviceDate",
  "unit",
  "leadProvider",
  "lockedBy",
  "age",
  "gender",
  "sex",
  "dispatchComplaint",
  "cadCallType",
  "chiefComplaint",
  "primaryImpression",
  "secondaryImpressions",
  "unitDisposition",
  "transportDisposition",
  "dispositionLabel",
] as const;
export type QmSummaryFieldKey = (typeof QM_SUMMARY_FIELD_KEYS)[number];
export const QM_SUMMARY_FIELD_LABELS: Record<QmSummaryFieldKey, string> = {
  incidentNumber: "Incident #",
  serviceDate: "Date",
  unit: "Unit",
  leadProvider: "Lead provider",
  lockedBy: "Locked by",
  age: "Age",
  gender: "Gender",
  sex: "Sex",
  dispatchComplaint: "Dispatch complaint",
  cadCallType: "CAD call type",
  chiefComplaint: "Chief complaint",
  primaryImpression: "Primary impression",
  secondaryImpressions: "Secondary impressions",
  unitDisposition: "Unit disposition",
  transportDisposition: "Transport disposition",
  dispositionLabel: "Disposition",
};
/** Clinical Summary starts without the lead provider name. */
export const DEFAULT_CLINICAL_SUMMARY_FIELDS: QmSummaryFieldKey[] = QM_SUMMARY_FIELD_KEYS.filter((key) => key !== "leadProvider");

export interface QmSettings {
  reviewTypes: QmReviewType[];
  feedbackCategories: string[];
  ratings: string[];
  /** Which Summary rows a Clinical review shows. Missing means the defaults (no lead provider). */
  clinicalSummaryFields?: QmSummaryFieldKey[];
  /** Summary page fields per review type (lower-case type name): built-in rows and/or chart field keys. */
  summaryFieldsByType?: Record<string, string[]>;
  /** Fields each review type's reviewer may fix on a locked chart (lower-case type name). Missing means the defaults (16.1). */
  editFieldsByType?: Record<string, QmEditRule>;
  groups?: { id: string; name: string }[];
}

/** "all" fields, "none", or a "list" of chart keys and "ePayment.*"-style sections. */
export interface QmEditRule {
  mode: "all" | "none" | "list";
  fields: string[];
}

/** Same defaults as the server (editRuleFor in server/modules/emsQm.mjs). */
export function editRuleForType(settings: Pick<QmSettings, "editFieldsByType"> | null | undefined, typeName: string): QmEditRule {
  const key = typeName.trim().toLowerCase();
  const saved = settings?.editFieldsByType?.[key];
  if (saved) return saved;
  if (key === "documentation") return { mode: "all", fields: [] };
  if (key === "billing") return { mode: "list", fields: ["ePayment.*"] };
  return { mode: "none", fields: [] };
}

const NEVER_REVIEW_EDITABLE = new Set(["eRecord.01", "eOther.08"]);

/** Same check as the server (reviewEditAllows): may a reviewer change this key on a locked chart? */
export function reviewEditAllows(access: { all: boolean; fields: string[] } | null | undefined, key: string): boolean {
  if (!access || NEVER_REVIEW_EDITABLE.has(key)) return false;
  if (access.all) return true;
  return access.fields.some((entry) => entry === key || (entry.endsWith(".*") && key.startsWith(entry.slice(0, -1))));
}

/** Documentation and Clinical reviews get a 1 to 5 star score (16.2). */
export function isScoredReviewType(typeName: string): boolean {
  const key = typeName.trim().toLowerCase();
  return key === "documentation" || key === "clinical";
}

export interface QmReviewRow {
  id: string;
  reviewNumber: number;
  reviewTypeId: string;
  reviewTypeName: string;
  status: string;
  reviewerUserId: string;
  reviewerName: string;
  rating: string;
  /** 1 to 5 stars, or null when not scored. */
  score: number | null;
  reportId: string;
  reportNumber: string;
  reportStatus: string;
  incidentNumber: string;
  serviceDate: string;
  unit: string;
  lockedBy: string;
  /** When the chart was locked (assigned date on the call list). */
  lockedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface QmFeedback {
  id: string;
  category: string;
  text: string;
  sentToCrewAt: string;
  createdBy: string;
  createdAt: string;
  reviewType?: string;
}

export interface QmNote {
  id: string;
  text: string;
  createdBy: string;
  createdAt: string;
}

export interface QmMessage {
  id: string;
  authorName: string;
  text: string;
  createdAt: string;
  /** Written by the person viewing. */
  mine?: boolean;
}

export interface QmSummary {
  incidentNumber: string;
  serviceDate: string;
  unit: string;
  leadProvider: string;
  lockedBy: string;
  age: string;
  ageUnits: string;
  gender: string;
  sex: string;
  dispatchComplaint: string;
  cadCallType: string;
  primaryImpression: string;
  secondaryImpressions: string[];
  unitDisposition: string;
  transportDisposition: string;
  dispositionLabel: string;
  chiefComplaint: string;
}

export interface QmReviewDetail {
  review: QmReviewRow;
  statuses: QmStatus[];
  summary: QmSummary;
  /** Present for every review; used when the type is Clinical. */
  clinicalSummaryFields?: QmSummaryFieldKey[];
  /** Summary page fields for this review's type, in order. */
  summaryFields?: string[];
  report: EmsReportDetail;
  feedback: QmFeedback[];
  notes: QmNote[];
  messages: QmMessage[];
  otherReviews: { id: string; reviewNumber: number; reviewTypeName: string; status: string }[];
  addableTypes: { id: string; name: string }[];
  feedbackCategories: string[];
  ratings: string[];
  canAssign: boolean;
  viewerUserId: string;
  /** True for a Clinical-only reviewer: they cannot open the chart outside QM. */
  viewerClinicalOnly?: boolean;
}

export interface QmPerson {
  userId: string;
  name: string;
  /** Holds only Clinical Quality Management, so can take Clinical reviews only. */
  clinicalOnly?: boolean;
}

export interface QmCrewView {
  feedback: QmFeedback[];
  messages: QmMessage[];
}

const reviewUrl = (id: string) => `/api/ems/qm/reviews/${encodeURIComponent(id)}`;

export const getQmSettings = () => apiJson<QmSettings>("/api/ems/qm/settings");
export const saveQmSettings = (settings: Omit<QmSettings, "groups">) => apiJson<QmSettings>("/api/ems/qm/settings", send("PUT", settings));

export type QmStatusTone = "warning" | "positive" | "info" | "critical" | "neutral";

/** Badge color for a review status (matches `.tone-*` classes). Unknown custom statuses stay neutral. */
export function qmStatusTone(status: string): QmStatusTone {
  const value = status.trim().toLowerCase();
  if (value === "info needed") return "critical";
  if (["reviewed", "approved"].includes(value)) return "info";
  if (["done", "do not bill", "complete", "completed", "closed", "billed"].includes(value)) return "positive";
  if (["in progress", "incomplete", "pending", "not started"].includes(value)) return "warning";
  return "neutral";
}

/** Clinical Summary field list from settings, or the defaults without lead provider. */
export function clinicalSummaryFieldsOf(settings: Pick<QmSettings, "clinicalSummaryFields"> | null | undefined): QmSummaryFieldKey[] {
  const chosen = settings?.clinicalSummaryFields;
  if (!Array.isArray(chosen) || chosen.length === 0) return [...DEFAULT_CLINICAL_SUMMARY_FIELDS];
  const allowed = new Set<string>(QM_SUMMARY_FIELD_KEYS);
  const next = [...new Set(chosen.filter((key): key is QmSummaryFieldKey => allowed.has(key)))];
  return next.length ? next : [...DEFAULT_CLINICAL_SUMMARY_FIELDS];
}
/** Same rule as the server: the type's saved list, else Clinical's older list, else every built-in row. */
export function summaryFieldsForType(settings: Pick<QmSettings, "clinicalSummaryFields" | "summaryFieldsByType"> | null | undefined, typeName: string): string[] {
  const key = typeName.trim().toLowerCase();
  const saved = settings?.summaryFieldsByType?.[key];
  if (Array.isArray(saved)) return saved;
  if (key === "clinical") return clinicalSummaryFieldsOf(settings);
  return [...QM_SUMMARY_FIELD_KEYS];
}

export const getQmPeople = () => apiJson<QmPerson[]>("/api/ems/qm/people");
export const getQmReviews = (filters: { mine?: boolean; typeId?: string; status?: string } = {}) => {
  const query = new URLSearchParams();
  if (filters.mine) query.set("mine", "1");
  if (filters.typeId) query.set("typeId", filters.typeId);
  if (filters.status) query.set("status", filters.status);
  const suffix = query.toString();
  return apiJson<{ reviews: QmReviewRow[]; reviewTypes: QmReviewType[] }>(`/api/ems/qm/reviews${suffix ? `?${suffix}` : ""}`);
};
export const addQmReview = (reportId: string, reviewTypeId: string) =>
  apiJson<QmReviewRow>("/api/ems/qm/reviews", send("POST", { reportId, reviewTypeId }));
export const getQmReview = (id: string) => apiJson<QmReviewDetail>(reviewUrl(id));
/** reviewerUserId "me" claims the review; "" puts it back in the pool. */
export const updateQmReview = (id: string, input: { status?: string; rating?: string; score?: number | null; reviewerUserId?: string }) =>
  apiJson<QmReviewRow>(reviewUrl(id), send("PATCH", input));
export const addQmFeedback = (id: string, category: string, text: string) =>
  apiJson<QmFeedback>(`${reviewUrl(id)}/feedback`, send("POST", { category, text }));
export const addQmNote = (id: string, text: string) => apiJson<QmNote>(`${reviewUrl(id)}/notes`, send("POST", { text }));
export const addQmReviewerMessage = (id: string, text: string) => apiJson<QmMessage>(`${reviewUrl(id)}/messages`, send("POST", { text }));

/** The crew's side on their own chart. */
export const getChartQm = (reportId: string) => apiJson<QmCrewView>(`/api/ems/reports/${encodeURIComponent(reportId)}/qm`);
export const addChartQmMessage = (reportId: string, text: string) =>
  apiJson<QmMessage>(`/api/ems/reports/${encodeURIComponent(reportId)}/qm/messages`, send("POST", { text }));
/** Charts QM sent back that this person must fix. */
export const getNeedsFix = () => apiJson<EmsReportSummary[]>("/api/ems/needs-fix");

/** My QM score card (16.2): only my own scores. */
export interface MyQmScores {
  average: number | null;
  count: number;
  months: { month: string; average: number | null; count: number }[];
  recent: {
    id: string;
    reportId: string;
    reportNumber: string;
    serviceDate: string;
    reviewTypeName: string;
    score: number;
    reviewerName: string;
    scoredAt: string;
  }[];
  feedback: { id: string; reportNumber: string; category: string; text: string; createdAt: string }[];
}
export const getMyQmScores = () => apiJson<MyQmScores>("/api/ems/my-scores");
