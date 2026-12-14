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

export interface QmSettings {
  reviewTypes: QmReviewType[];
  feedbackCategories: string[];
  ratings: string[];
  groups?: { id: string; name: string }[];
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
  reportId: string;
  reportNumber: string;
  reportStatus: string;
  incidentNumber: string;
  serviceDate: string;
  unit: string;
  lockedBy: string;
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
}

export interface QmCrewView {
  feedback: QmFeedback[];
  messages: QmMessage[];
}

const reviewUrl = (id: string) => `/api/ems/qm/reviews/${encodeURIComponent(id)}`;

export const getQmSettings = () => apiJson<QmSettings>("/api/ems/qm/settings");
export const saveQmSettings = (settings: Omit<QmSettings, "groups">) => apiJson<QmSettings>("/api/ems/qm/settings", send("PUT", settings));
export const getQmPeople = () => apiJson<{ userId: string; name: string }[]>("/api/ems/qm/people");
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
export const updateQmReview = (id: string, input: { status?: string; rating?: string; reviewerUserId?: string }) =>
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
