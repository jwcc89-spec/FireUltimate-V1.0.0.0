/**
 * EMS Quality Management (Stage 13): review types, reviews of locked charts, feedback, reviewer notes and the crew message thread.
 * Every query is filtered by tenantId. Routes under /api/ems/qm need ems.qm.clinical (permissionForRequest; everyone with ems.qm
 * holds it too), except the settings: reading them needs ems.qm or ems.manage, saving them needs ems.manage.
 * A holder of ems.qm.clinical without ems.qm (see auth/clinicalQm.mjs) only sees and works review types named Clinical.
 * Every review starts In Progress. Setting a status marked "needs feedback" (Info Needed) needs at least one feedback item;
 * it sends the feedback to the crew, reopens the chart for its crew only (status "Info Needed") and alerts the author.
 * When the crew locks again, those reviews go back to In Progress.
 */
import { hasPermission, resolveAccess, whoHasAccess } from "../auth/access.mjs";
import { isClinicalTypeName } from "../auth/clinicalQm.mjs";
import { roleLevel } from "../auth/permissions.mjs";
import { PublicError } from "../http/publicError.mjs";
import { notifyEvent } from "../notifications/dispatch.mjs";
import { userIdsForNames } from "../notifications/maintenanceAlerts.mjs";
import { actorOf, detailsOf, formatDateOnly, fullNameFor, isUniqueViolation, sendError, tenantIdOf, text } from "./moduleHelpers.mjs";

export const START_STATUS = "In Progress";
export const INFO_NEEDED_REPORT_STATUS = "Info Needed";
/** Documentation statuses that mean the chart is ready for Clinical review (Stage 13.10). */
export const DOCUMENTATION_FINISHED_STATUSES = ["Approved", "Approved - Do Not Bill"];

export function isDocumentationTypeName(name) {
  return String(name ?? "").trim().toLowerCase() === "documentation";
}

/** Documentation and Clinical names stay fixed so Clinical-after-Documentation and Clinical-only access keep working. */
export function isLockedReviewTypeName(name) {
  return isDocumentationTypeName(name) || isClinicalTypeName(name);
}

export function isDocumentationFinishedStatus(status) {
  const value = String(status ?? "").trim().toLowerCase();
  return DOCUMENTATION_FINISHED_STATUSES.some((entry) => entry.toLowerCase() === value);
}

export const DEFAULT_REVIEW_TYPES = [
  {
    name: "Documentation",
    statuses: [
      { name: "Info Needed", needsFeedback: true },
      { name: "Approved", needsFeedback: false },
      { name: "Approved - Do Not Bill", needsFeedback: false },
    ],
    autoCreateOnLock: true,
  },
  {
    name: "Clinical",
    statuses: [
      { name: "In Progress", needsFeedback: false },
      { name: "Review Committee", needsFeedback: false },
      { name: "Review Complete", needsFeedback: false },
      { name: "Closed", needsFeedback: false },
    ],
    autoCreateOnLock: false,
  },
  {
    name: "Billing",
    statuses: [
      { name: "Incomplete", needsFeedback: false },
      { name: "Pending", needsFeedback: false },
      { name: "Reviewed", needsFeedback: false },
      { name: "Billed", needsFeedback: false },
      { name: "Do Not Bill", needsFeedback: false },
    ],
    autoCreateOnLock: false,
  },
];

export const DEFAULT_FEEDBACK_CATEGORIES = [
  "Assessment",
  "Billing Details",
  "Consumables",
  "Impressions/S&S",
  "Incomplete Vitals",
  "Insufficient Narrative",
  "Interventions",
  "Less than 2 Sets of Vitals",
  "Medical Necessity",
  "Patient Demographics",
  "Patient Refusal",
  "Signatures",
  "Spelling/Typos",
  "Times/Mileage",
];
export const DEFAULT_RATINGS = ["Meets Standard", "Needs Improvement", "Exceeds Standard"];

const MAX_TEXT = 4000;

function isAdminOrHigher(role) {
  return roleLevel(role) >= roleLevel("admin");
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanNameList(raw, fallback, max = 60) {
  if (!Array.isArray(raw)) return fallback;
  return [...new Set(raw.map((entry) => text(entry, 80)).filter(Boolean))].slice(0, max);
}

const SUMMARY_FIELD_KEYS = [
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
];
/** Clinical Summary hides the lead provider unless the admin turns it back on. */
const DEFAULT_CLINICAL_SUMMARY_FIELDS = SUMMARY_FIELD_KEYS.filter((key) => key !== "leadProvider");

function cleanClinicalSummaryFields(raw) {
  if (!Array.isArray(raw)) return [...DEFAULT_CLINICAL_SUMMARY_FIELDS];
  const allowed = new Set(SUMMARY_FIELD_KEYS);
  const next = [...new Set(raw.map((entry) => text(entry, 60)).filter((key) => allowed.has(key)))];
  return next.length ? next : [...DEFAULT_CLINICAL_SUMMARY_FIELDS];
}

/** Built-in summary rows, or any chart field key (NEMSIS element or custom.*). */
const SUMMARY_ENTRY = /^(e[A-Z][A-Za-z]*\.\d{2,3}|custom\.[A-Za-z0-9_.]{1,60})$/;

/** { "<review type name, lower case>": [fields in order] }. Missing types use the defaults. */
function cleanSummaryFieldsByType(raw) {
  if (!isPlainObject(raw)) return {};
  const allowed = new Set(SUMMARY_FIELD_KEYS);
  const out = {};
  for (const [name, list] of Object.entries(raw).slice(0, 30)) {
    const key = text(name, 60).toLowerCase();
    if (!key || !Array.isArray(list)) continue;
    out[key] = [...new Set(list.map((entry) => text(entry, 80)).filter((entry) => allowed.has(entry) || SUMMARY_ENTRY.test(entry)))].slice(0, 80);
  }
  return out;
}

/** Summary rows for one review type: its saved list, else Clinical's older list, else every built-in row. */
export function summaryFieldsFor(lists, typeName) {
  const key = String(typeName ?? "").trim().toLowerCase();
  const saved = lists.summaryFieldsByType?.[key];
  if (Array.isArray(saved)) return saved;
  if (key === "clinical") return lists.clinicalSummaryFields;
  return [...SUMMARY_FIELD_KEYS];
}

/** QM pick lists kept in EmsAgencySettings.detailsJson.qm. */
export function cleanQmLists(raw) {
  const source = isPlainObject(raw) ? raw : {};
  return {
    feedbackCategories: cleanNameList(source.feedbackCategories, DEFAULT_FEEDBACK_CATEGORIES),
    ratings: cleanNameList(source.ratings, DEFAULT_RATINGS, 20),
    clinicalSummaryFields: cleanClinicalSummaryFields(source.clinicalSummaryFields),
    summaryFieldsByType: cleanSummaryFieldsByType(source.summaryFieldsByType),
    editFieldsByType: cleanEditFieldsByType(source.editFieldsByType),
  };
}

/** A chart key, or "ePayment.*" for every field in that NEMSIS section. */
const EDIT_FIELD_ENTRY = /^(e[A-Z][A-Za-z]*\.(\d{2,3}|[A-Za-z]+Group|\*)|custom\.[A-Za-z0-9_.]{1,60})$/;
const EDIT_MODES = ["all", "none", "list"];
/** Never editable on a locked chart, whatever the rule says: the report number and the author (set by Lock). */
const NEVER_REVIEW_EDITABLE = new Set(["eRecord.01", "eOther.08"]);

/** { "<review type name, lower case>": { mode: "all" | "none" | "list", fields } }. Missing types use the defaults. */
function cleanEditFieldsByType(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  for (const [name, rule] of Object.entries(raw).slice(0, 30)) {
    const key = text(name, 60).toLowerCase();
    if (!key || !isPlainObject(rule) || !EDIT_MODES.includes(rule.mode)) continue;
    const fields = Array.isArray(rule.fields) ? [...new Set(rule.fields.map((entry) => text(entry, 80)).filter((entry) => EDIT_FIELD_ENTRY.test(entry)))].slice(0, 400) : [];
    out[key] = { mode: rule.mode, fields: rule.mode === "list" ? fields : [] };
  }
  return out;
}

/** Fields a reviewer of this type may change on a locked chart (16.1): saved rule, else Documentation all, Billing ePayment, others none. */
export function editRuleFor(lists, typeName) {
  const key = String(typeName ?? "").trim().toLowerCase();
  const saved = lists.editFieldsByType?.[key];
  if (saved) return saved;
  if (key === "documentation") return { mode: "all", fields: [] };
  if (key === "billing") return { mode: "list", fields: ["ePayment.*"] };
  return { mode: "none", fields: [] };
}

export function ruleAllowsKey(rule, key) {
  if (NEVER_REVIEW_EDITABLE.has(key)) return false;
  if (rule.mode === "all") return true;
  if (rule.mode !== "list") return false;
  return rule.fields.some((entry) => entry === key || (entry.endsWith(".*") && key.startsWith(entry.slice(0, -1))));
}

export const NO_REVIEW_EDIT = { all: false, fields: [], typeNames: [] };

/**
 * What this viewer may change on a locked chart because the chart has a review they can work (16.1): every review type
 * on the chart that is visible to them (reviewer groups, Clinical-only limits) adds its rule. Needs ePCR Quality Management.
 */
export async function reviewerEditAccess(prisma, request, tenantId, reportId) {
  const isReviewer = (await hasPermission(prisma, request, "ems.qm")) || (await hasPermission(prisma, request, "ems.qm.clinical"));
  if (!isReviewer) return NO_REVIEW_EDIT;
  const reviews = await prisma.emsQmReview.findMany({ where: { tenantId, reportId } });
  if (reviews.length === 0) return NO_REVIEW_EDIT;
  const types = await activeTypes(prisma, tenantId);
  const visible = await visibleTypeIds(prisma, request, tenantId, types);
  const lists = await qmListsFor(prisma, tenantId);
  const access = { all: false, fields: new Set(), typeNames: [] };
  for (const review of reviews) {
    const type = types.find((entry) => entry.id === review.reviewTypeId);
    if (!type || !visible.has(type.id)) continue;
    const rule = editRuleFor(lists, type.name);
    if (rule.mode === "none") continue;
    access.typeNames.push(type.name);
    if (rule.mode === "all") access.all = true;
    for (const field of rule.fields) access.fields.add(field);
  }
  return { all: access.all, fields: [...access.fields], typeNames: access.typeNames };
}

export function reviewEditAllows(access, key) {
  return ruleAllowsKey({ mode: access.all ? "all" : "list", fields: access.fields }, key);
}

/** [{ name, needsFeedback }]; names are unique and "In Progress" is always the start, so it is not stored twice. */
export function cleanStatuses(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const seen = new Set();
  const statuses = [];
  for (const entry of list.slice(0, 20)) {
    const name = text(isPlainObject(entry) ? entry.name : entry, 60);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    statuses.push({ name, needsFeedback: isPlainObject(entry) && entry.needsFeedback === true });
  }
  return statuses;
}

function statusesOf(type) {
  return cleanStatuses(type?.statusesJson);
}

/** Statuses a reviewer can pick: In Progress first, then the type's own. */
export function statusChoices(type) {
  const own = statusesOf(type);
  return own.some((status) => status.name === START_STATUS) ? own : [{ name: START_STATUS, needsFeedback: false }, ...own];
}

function needsFeedbackStatus(type, status) {
  return statusesOf(type).some((entry) => entry.name === status && entry.needsFeedback);
}

function groupIdsOf(type) {
  return Array.isArray(type?.reviewerGroupIds) ? type.reviewerGroupIds.map((id) => String(id)).filter(Boolean) : [];
}

function serializeType(row) {
  return {
    id: row.id,
    name: row.name,
    statuses: statusesOf(row),
    autoCreateOnLock: row.autoCreateOnLock,
    reviewerGroupIds: groupIdsOf(row),
    sortOrder: row.sortOrder,
    enabled: row.enabled,
  };
}

/** Creates the three starting review types the first time a department opens QM. */
export async function ensureDefaultReviewTypes(prisma, tenantId, actor = "") {
  const existing = await prisma.emsQmReviewType.findMany({ where: { tenantId } });
  if (existing.length > 0) return;
  for (const [index, type] of DEFAULT_REVIEW_TYPES.entries()) {
    await prisma.emsQmReviewType.create({
      data: {
        tenantId,
        name: type.name,
        statusesJson: type.statuses,
        autoCreateOnLock: type.autoCreateOnLock,
        reviewerGroupIds: [],
        sortOrder: index,
        enabled: true,
        updatedBy: actor,
      },
    });
  }
}

async function activeTypes(prisma, tenantId) {
  const rows = await prisma.emsQmReviewType.findMany({ where: { tenantId, deletedAt: null } });
  return rows.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

async function qmListsFor(prisma, tenantId) {
  const row = await prisma.emsAgencySettings.findUnique({ where: { tenantId } });
  return cleanQmLists(detailsOf(row).qm);
}

/** True for a reviewer who holds ems.qm.clinical but not ems.qm: they can only work the Clinical review type. */
async function isClinicalOnlyReviewer(prisma, request) {
  return (await resolveAccess(prisma, request)).clinicalQmOnly === true;
}

/**
 * Admins see every review type; others see types with no reviewer groups or a group they belong to.
 * A Clinical-only reviewer is held to the types named Clinical, whatever the groups say.
 */
async function visibleTypeIds(prisma, request, tenantId, allTypes) {
  const types = (await isClinicalOnlyReviewer(prisma, request)) ? allTypes.filter((type) => isClinicalTypeName(type.name)) : allTypes;
  if (isAdminOrHigher(request.auth?.role)) return new Set(types.map((type) => type.id));
  const userId = request.auth?.userId ?? "";
  const memberships = userId ? await prisma.groupMember.findMany({ where: { tenantId, userId }, select: { groupId: true } }) : [];
  const mine = new Set(memberships.map((row) => row.groupId));
  return new Set(types.filter((type) => groupIdsOf(type).length === 0 || groupIdsOf(type).some((id) => mine.has(id))).map((type) => type.id));
}

/** Everyone who can be assigned a review: full QM holders, plus Clinical-only holders (flagged, so they only take Clinical reviews). */
async function reviewerChoices(prisma, tenantId) {
  const [full, clinical] = await Promise.all([whoHasAccess(prisma, tenantId, "ems.qm"), whoHasAccess(prisma, tenantId, "ems.qm.clinical")]);
  const fullIds = new Set(full.filter((entry) => entry.hasAccess).map((entry) => entry.userId));
  const choices = full.filter((entry) => entry.hasAccess).map((entry) => ({ userId: entry.userId, username: entry.username, clinicalOnly: false }));
  for (const entry of clinical) {
    if (entry.hasAccess && !fullIds.has(entry.userId)) choices.push({ userId: entry.userId, username: entry.username, clinicalOnly: true });
  }
  return choices;
}

async function nextReviewNumber(prisma, tenantId) {
  const rows = await prisma.emsQmReview.findMany({ where: { tenantId }, select: { reviewNumber: true } });
  return rows.reduce((max, row) => Math.max(max, Number(row.reviewNumber) || 0), 0) + 1;
}

/** True when this chart's Documentation review is Approved or Approved - Do Not Bill. */
async function documentationFinishedForReport(prisma, tenantId, reportId, types) {
  const documentation = types.find((type) => isDocumentationTypeName(type.name));
  if (!documentation) return false;
  const review = await prisma.emsQmReview.findFirst({ where: { tenantId, reportId, reviewTypeId: documentation.id } });
  return Boolean(review && isDocumentationFinishedStatus(review.status));
}

/**
 * Creates one review; returns the existing one when this chart already has that type.
 * A new Clinical review is refused until Documentation is finished (Stage 13.10). Existing Clinical reviews stay.
 */
async function createReview(prisma, tenantId, report, type, actor, { types = null, allowClinicalBeforeDocumentation = false } = {}) {
  const existing = await prisma.emsQmReview.findFirst({ where: { tenantId, reportId: report.id, reviewTypeId: type.id } });
  if (existing) return existing;
  if (isClinicalTypeName(type.name) && !allowClinicalBeforeDocumentation) {
    const allTypes = types ?? (await activeTypes(prisma, tenantId));
    if (!(await documentationFinishedForReport(prisma, tenantId, report.id, allTypes))) {
      throw new PublicError("Clinical review starts only after Documentation is Approved or Approved - Do Not Bill.");
    }
  }
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      return await prisma.emsQmReview.create({
        data: {
          tenantId,
          reportId: report.id,
          reportNumber: report.reportNumber,
          reviewTypeId: type.id,
          reviewNumber: await nextReviewNumber(prisma, tenantId),
          status: START_STATUS,
          createdBy: actor,
          updatedBy: actor,
        },
      });
    } catch (error) {
      if (!isUniqueViolation(error) || attempt === 4) throw error;
      const raced = await prisma.emsQmReview.findFirst({ where: { tenantId, reportId: report.id, reviewTypeId: type.id } });
      if (raced) return raced;
    }
  }
  return null;
}

/** When Documentation reaches a finished status, open Clinical automatically if the chart does not already have one. */
async function openClinicalAfterDocumentation(prisma, tenantId, report, actor, types) {
  const clinical = types.find((type) => isClinicalTypeName(type.name) && type.enabled);
  if (!clinical || !report) return null;
  return createReview(prisma, tenantId, report, clinical, actor, { types, allowClinicalBeforeDocumentation: true });
}

/**
 * Called after a chart is locked. Creates the auto-create reviews, and when the crew re-locked after Info Needed, sends those
 * reviews back to the reviewer as In Progress. Never throws: a QM problem must not undo a lock.
 */
export async function onChartLocked(prisma, { tenantId, report, actor, wasInfoNeeded = false }) {
  try {
    await ensureDefaultReviewTypes(prisma, tenantId, actor);
    const types = await activeTypes(prisma, tenantId);
    const documentationDone = await documentationFinishedForReport(prisma, tenantId, report.id, types);
    for (const type of types) {
      if (!(type.enabled && type.autoCreateOnLock)) continue;
      // Clinical waits for finished Documentation even if an admin turns on "Start when locked".
      if (isClinicalTypeName(type.name) && !documentationDone) continue;
      await createReview(prisma, tenantId, report, type, actor, { types });
    }
    if (wasInfoNeeded) {
      const reviews = await prisma.emsQmReview.findMany({ where: { tenantId, reportId: report.id } });
      const byId = new Map(types.map((type) => [type.id, type]));
      for (const review of reviews) {
        if (!needsFeedbackStatus(byId.get(review.reviewTypeId), review.status)) continue;
        await prisma.emsQmReview.update({ where: { id: review.id }, data: { status: START_STATUS, updatedBy: actor } });
      }
    }
  } catch (error) {
    console.error("[ems qm] could not update reviews after lock:", error instanceof Error ? error.message : error);
  }
}

function serializeFeedback(row) {
  return {
    id: row.id,
    category: row.category,
    text: row.text,
    sentToCrewAt: row.sentToCrewAt ? row.sentToCrewAt.toISOString() : "",
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
  };
}

function serializeNote(row) {
  return { id: row.id, text: row.text, createdBy: row.createdBy, createdAt: row.createdAt.toISOString() };
}

export function serializeMessage(row, viewerUserId = "") {
  return {
    id: row.id,
    authorName: row.authorName,
    text: row.text,
    createdAt: row.createdAt.toISOString(),
    mine: Boolean(viewerUserId) && row.authorUserId === viewerUserId,
  };
}

function byCreated(a, b) {
  return a.createdAt.getTime() - b.createdAt.getTime();
}

/** What the crew sees on their chart: feedback already sent to them and the message thread. Never reviewer notes. */
export async function crewQmView(prisma, tenantId, reportId) {
  const reviews = await prisma.emsQmReview.findMany({ where: { tenantId, reportId } });
  const types = new Map((await prisma.emsQmReviewType.findMany({ where: { tenantId } })).map((type) => [type.id, type.name]));
  const feedback = [];
  for (const review of reviews) {
    const rows = await prisma.emsQmFeedback.findMany({ where: { tenantId, reviewId: review.id } });
    for (const row of rows) {
      if (row.sentToCrewAt) feedback.push({ ...serializeFeedback(row), reviewType: types.get(review.reviewTypeId) ?? "" });
    }
  }
  const messages = await prisma.emsQmMessage.findMany({ where: { tenantId, reportId } });
  return {
    feedback: feedback.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    messages: messages.sort(byCreated).map((row) => serializeMessage(row)),
  };
}

export async function addQmMessage(prisma, request, tenantId, reportId) {
  const body = text(request.body?.text, MAX_TEXT);
  if (!body) throw new PublicError("Write a message first.");
  const authorName = await fullNameFor(prisma, tenantId, actorOf(request));
  const row = await prisma.emsQmMessage.create({
    data: { tenantId, reportId, authorUserId: request.auth?.userId ?? null, authorName, text: body },
  });
  return serializeMessage(row, request.auth?.userId ?? "");
}

function str(value) {
  return typeof value === "string" ? value.trim() : "";
}

function payloadOf(row) {
  return isPlainObject(row?.payload) ? row.payload : {};
}

/** Age, gender and sex only (no name), plus call facts, for the Summary tab. */
function reviewSummary(report) {
  const payload = payloadOf(report);
  const list = (key) => (Array.isArray(payload[key]) ? payload[key] : str(payload[key]) ? [payload[key]] : []).map(String);
  return {
    incidentNumber: report.incidentNumber,
    serviceDate: formatDateOnly(report.serviceDate),
    unit: report.unit,
    leadProvider: report.primaryProviderName,
    lockedBy: report.lockedBy,
    age: str(payload["ePatient.15"]),
    ageUnits: str(payload["ePatient.16"]),
    gender: str(payload["ePatient.13"]),
    sex: str(payload["ePatient.25"]),
    dispatchComplaint: str(payload["eDispatch.01"]),
    cadCallType: str(payload["custom.cadCallType"]),
    primaryImpression: str(payload["eSituation.11"]),
    secondaryImpressions: list("eSituation.12"),
    unitDisposition: str(payload["eDisposition.27"]),
    transportDisposition: str(payload["eDisposition.30"]),
    dispositionLabel: report.dispositionLabel,
    chiefComplaint: report.chiefComplaint,
  };
}

function serializeReviewRow(review, type, report) {
  return {
    id: review.id,
    reviewNumber: review.reviewNumber,
    reviewTypeId: review.reviewTypeId,
    reviewTypeName: type?.name ?? "",
    status: review.status,
    reviewerUserId: review.reviewerUserId ?? "",
    reviewerName: review.reviewerName,
    rating: review.rating,
    score: review.score ?? null,
    reportId: review.reportId,
    reportNumber: report?.reportNumber ?? review.reportNumber,
    reportStatus: report?.status ?? "",
    incidentNumber: report?.incidentNumber ?? "",
    serviceDate: report ? formatDateOnly(report.serviceDate) : "",
    unit: report?.unit ?? "",
    lockedBy: report?.lockedBy ?? "",
    lockedAt: report?.lockedAt ? report.lockedAt.toISOString() : "",
    createdAt: review.createdAt.toISOString(),
    updatedAt: review.updatedAt.toISOString(),
  };
}

async function logQmAccess(prisma, tenantId, request, report) {
  try {
    await prisma.emsAccessLog.create({
      data: {
        tenantId,
        reportId: report.id,
        reportNumber: report.reportNumber,
        action: "qm view",
        actorUserId: request.auth?.userId ?? null,
        actorUsername: text(actorOf(request), 120) || "unknown",
      },
    });
  } catch (error) {
    console.error("EMS access log write failed (qm view):", error instanceof Error ? error.message : error);
  }
}

function cleanTypeInput(raw, index) {
  if (!isPlainObject(raw)) throw new PublicError("A review type is not valid.");
  const name = text(raw.name, 60);
  if (!name) throw new PublicError("Every review type needs a name.");
  const statuses = cleanStatuses(raw.statuses);
  if (statuses.length === 0) throw new PublicError(`Give ${name} at least one status.`);
  if (statuses.filter((status) => status.needsFeedback).length > 1) {
    throw new PublicError(`${name}: mark only one status as needing feedback.`);
  }
  const groups = Array.isArray(raw.reviewerGroupIds) ? raw.reviewerGroupIds : [];
  return {
    id: text(raw.id, 60),
    name,
    statusesJson: statuses,
    autoCreateOnLock: raw.autoCreateOnLock === true,
    reviewerGroupIds: [...new Set(groups.map((id) => text(id, 60)).filter(Boolean))].slice(0, 50),
    sortOrder: index,
    enabled: raw.enabled !== false,
  };
}

export function register(app, prisma) {
  async function loadReview(request, response, tenantId) {
    const review = await prisma.emsQmReview.findFirst({ where: { id: request.params.id, tenantId } });
    if (!review) {
      response.status(404).json({ ok: false, message: "Review not found." });
      return null;
    }
    const types = await activeTypes(prisma, tenantId);
    const visible = await visibleTypeIds(prisma, request, tenantId, types);
    if (!visible.has(review.reviewTypeId)) {
      response.status(403).json({ ok: false, message: "This review type is limited to other reviewer groups." });
      return null;
    }
    const type = types.find((entry) => entry.id === review.reviewTypeId) ?? null;
    return { review, type, types, visible };
  }

  app.get("/api/ems/qm/settings", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const allowed = (await hasPermission(prisma, request, "ems.qm")) || (await hasPermission(prisma, request, "ems.manage"));
      if (!allowed) {
        response.status(403).json({ ok: false, message: "QM settings need the ePCR Quality Management or ePCR manage permission." });
        return;
      }
      await ensureDefaultReviewTypes(prisma, tenantId, actorOf(request));
      const [types, lists, groups] = await Promise.all([
        activeTypes(prisma, tenantId),
        qmListsFor(prisma, tenantId),
        prisma.group.findMany({ where: { tenantId, deletedAt: null }, select: { id: true, name: true } }),
      ]);
      response.json({
        ok: true,
        data: { reviewTypes: types.map(serializeType), ...lists, groups: groups.sort((a, b) => a.name.localeCompare(b.name)) },
      });
    } catch (error) {
      sendError(response, error, "Could not load QM settings.");
    }
  });

  app.put("/api/ems/qm/settings", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = isPlainObject(request.body) ? request.body : {};
      const incoming = Array.isArray(body.reviewTypes) ? body.reviewTypes.slice(0, 30) : null;
      if (!incoming || incoming.length === 0) throw new PublicError("Keep at least one review type.");
      const cleaned = incoming.map(cleanTypeInput);
      const names = new Set();
      for (const type of cleaned) {
        if (names.has(type.name.toLowerCase())) throw new PublicError(`Two review types are named ${type.name}.`);
        names.add(type.name.toLowerCase());
      }
      const groups = new Set(
        (await prisma.group.findMany({ where: { tenantId, deletedAt: null }, select: { id: true } })).map((group) => group.id),
      );
      const actor = actorOf(request);
      const existing = await activeTypes(prisma, tenantId);
      const existingIds = new Set(existing.map((type) => type.id));
      const existingById = new Map(existing.map((type) => [type.id, type]));
      const kept = new Set();
      for (const type of cleaned) {
        const { id, ...data } = type;
        data.reviewerGroupIds = data.reviewerGroupIds.filter((groupId) => groups.has(groupId));
        if (id && existingIds.has(id)) {
          const prior = existingById.get(id);
          if (prior && isLockedReviewTypeName(prior.name) && data.name !== prior.name) {
            throw new PublicError(`The ${prior.name} review type cannot be renamed.`);
          }
          // Clinical is opened by finished Documentation, not by chart lock.
          if (prior && isClinicalTypeName(prior.name)) data.autoCreateOnLock = false;
          kept.add(id);
          await prisma.emsQmReviewType.update({ where: { id }, data: { ...data, updatedBy: actor } });
        } else {
          if (isLockedReviewTypeName(data.name) && existing.some((entry) => entry.name.toLowerCase() === data.name.toLowerCase())) {
            throw new PublicError(`A review type named ${data.name} already exists and cannot be duplicated.`);
          }
          if (isClinicalTypeName(data.name)) data.autoCreateOnLock = false;
          await prisma.emsQmReviewType.create({ data: { tenantId, ...data, updatedBy: actor } });
        }
      }
      for (const type of existing) {
        if (!kept.has(type.id)) {
          if (isLockedReviewTypeName(type.name)) {
            throw new PublicError(`The ${type.name} review type cannot be removed.`);
          }
          await prisma.emsQmReviewType.update({ where: { id: type.id }, data: { deletedAt: new Date(), updatedBy: actor } });
        }
      }
      const settingsRow = await prisma.emsAgencySettings.findUnique({ where: { tenantId } });
      const details = detailsOf(settingsRow);
      const qm = cleanQmLists({
        feedbackCategories: body.feedbackCategories,
        ratings: body.ratings,
        clinicalSummaryFields: body.clinicalSummaryFields,
        summaryFieldsByType: body.summaryFieldsByType,
        editFieldsByType: body.editFieldsByType,
      });
      await prisma.emsAgencySettings.upsert({
        where: { tenantId },
        create: { tenantId, detailsJson: { ...details, qm }, updatedBy: actor },
        update: { detailsJson: { ...details, qm }, updatedBy: actor },
      });
      const types = await activeTypes(prisma, tenantId);
      response.json({ ok: true, data: { reviewTypes: types.map(serializeType), ...qm } });
    } catch (error) {
      sendError(response, error, "Could not save QM settings.");
    }
  });

  /** Reviewers the admin can assign: everyone in this department who holds EMS Quality Management. */
  app.get("/api/ems/qm/people", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const people = [];
      for (const entry of await reviewerChoices(prisma, tenantId)) {
        people.push({ userId: entry.userId, name: await fullNameFor(prisma, tenantId, entry.username), clinicalOnly: entry.clinicalOnly });
      }
      response.json({ ok: true, data: people.sort((a, b) => a.name.localeCompare(b.name)) });
    } catch (error) {
      sendError(response, error, "Could not load reviewers.");
    }
  });

  app.get("/api/ems/qm/reviews", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      await ensureDefaultReviewTypes(prisma, tenantId, actorOf(request));
      const types = await activeTypes(prisma, tenantId);
      const visible = await visibleTypeIds(prisma, request, tenantId, types);
      const typeId = text(request.query.typeId, 60);
      const status = text(request.query.status, 60);
      const mine = request.query.mine === "1";
      const matchWhere = { tenantId };
      if (typeId) matchWhere.reviewTypeId = typeId;
      if (status) matchWhere.status = status;
      if (mine) matchWhere.reviewerUserId = request.auth?.userId ?? "-";
      // Match first, then load every visible review on those charts so the list can show one row per call
      // with a status cell for each type (siblings stay even when the filter is one type or status).
      const matched = (await prisma.emsQmReview.findMany({ where: matchWhere })).filter((review) => visible.has(review.reviewTypeId));
      const reportIds = [...new Set(matched.map((review) => review.reportId))];
      const reviews =
        reportIds.length === 0
          ? []
          : (await prisma.emsQmReview.findMany({ where: { tenantId, reportId: { in: reportIds } } })).filter((review) =>
              visible.has(review.reviewTypeId),
            );
      const reports = reportIds.length
        ? await prisma.emsReport.findMany({ where: { tenantId, id: { in: reportIds }, deletedAt: null } })
        : [];
      const reportById = new Map(reports.map((report) => [report.id, report]));
      const typeById = new Map(types.map((type) => [type.id, type]));
      const data = reviews
        .filter((review) => reportById.has(review.reportId))
        .sort((a, b) => b.reviewNumber - a.reviewNumber)
        .slice(0, 2000)
        .map((review) => serializeReviewRow(review, typeById.get(review.reviewTypeId), reportById.get(review.reportId)));
      response.json({
        ok: true,
        data: { reviews: data, reviewTypes: types.filter((type) => visible.has(type.id)).map((type) => ({ ...serializeType(type), statuses: statusChoices(type) })) },
      });
    } catch (error) {
      sendError(response, error, "Could not load reviews.");
    }
  });

  /** A reviewer adds a review type to a locked chart by hand. */
  app.post("/api/ems/qm/reviews", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const report = await prisma.emsReport.findFirst({ where: { id: text(request.body?.reportId, 60), tenantId, deletedAt: null } });
      if (!report) throw new PublicError("That chart was not found.");
      if (report.status !== "Locked" && report.status !== INFO_NEEDED_REPORT_STATUS) {
        throw new PublicError("Only locked charts can be reviewed.");
      }
      const types = await activeTypes(prisma, tenantId);
      const visible = await visibleTypeIds(prisma, request, tenantId, types);
      const type = types.find((entry) => entry.id === text(request.body?.reviewTypeId, 60) && entry.enabled);
      if (!type || !visible.has(type.id)) throw new PublicError("Pick a review type you can review.");
      const review = await createReview(prisma, tenantId, report, type, await fullNameFor(prisma, tenantId, actorOf(request)), { types });
      response.status(201).json({ ok: true, data: serializeReviewRow(review, type, report) });
    } catch (error) {
      sendError(response, error, "Could not add the review.");
    }
  });

  app.get("/api/ems/qm/reviews/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await loadReview(request, response, tenantId);
      if (!found) return;
      const { review, type, types, visible } = found;
      const report = await prisma.emsReport.findFirst({ where: { id: review.reportId, tenantId } });
      if (!report) {
        response.status(404).json({ ok: false, message: "The chart for this review was deleted." });
        return;
      }
      await logQmAccess(prisma, tenantId, request, report);
      const [feedback, notes, messages, siblings] = await Promise.all([
        prisma.emsQmFeedback.findMany({ where: { tenantId, reviewId: review.id } }),
        prisma.emsQmNote.findMany({ where: { tenantId, reviewId: review.id } }),
        prisma.emsQmMessage.findMany({ where: { tenantId, reportId: report.id } }),
        prisma.emsQmReview.findMany({ where: { tenantId, reportId: report.id } }),
      ]);
      const typeById = new Map(types.map((entry) => [entry.id, entry]));
      const lists = await qmListsFor(prisma, tenantId);
      response.json({
        ok: true,
        data: {
          review: serializeReviewRow(review, type, report),
          statuses: statusChoices(type),
          summary: reviewSummary(report),
          clinicalSummaryFields: lists.clinicalSummaryFields,
          summaryFields: summaryFieldsFor(lists, type?.name),
          report: {
            id: report.id,
            reportNumber: report.reportNumber,
            incidentId: report.incidentId ?? "",
            incidentNumber: report.incidentNumber,
            dispatchNumber: report.dispatchNumber,
            unit: report.unit,
            status: report.status,
            serviceDate: formatDateOnly(report.serviceDate),
            patientFirstName: report.patientFirstName,
            patientLastName: report.patientLastName,
            chiefComplaint: report.chiefComplaint,
            dispositionLabel: report.dispositionLabel,
            primaryProviderName: report.primaryProviderName,
            address: "",
            createdAt: report.createdAt.toISOString(),
            updatedAt: report.updatedAt.toISOString(),
            createdBy: report.createdBy,
            updatedBy: report.updatedBy,
            payload: payloadOf(report),
            lockedAt: report.lockedAt ? report.lockedAt.toISOString() : "",
            lockedBy: report.lockedBy,
          },
          feedback: feedback.sort(byCreated).map(serializeFeedback),
          notes: notes.sort(byCreated).map(serializeNote),
          messages: messages.sort(byCreated).map((row) => serializeMessage(row, request.auth?.userId ?? "")),
          otherReviews: siblings
            .filter((entry) => visible.has(entry.reviewTypeId))
            .sort((a, b) => a.reviewNumber - b.reviewNumber)
            .map((entry) => ({ id: entry.id, reviewNumber: entry.reviewNumber, reviewTypeName: typeById.get(entry.reviewTypeId)?.name ?? "", status: entry.status })),
          addableTypes: types
            .filter((entry) => {
              if (!(entry.enabled && visible.has(entry.id))) return false;
              if (siblings.some((sibling) => sibling.reviewTypeId === entry.id)) return false;
              // Hide + Add Clinical until Documentation is finished (Stage 13.10).
              if (isClinicalTypeName(entry.name) && !siblings.some((sibling) => isDocumentationTypeName(typeById.get(sibling.reviewTypeId)?.name) && isDocumentationFinishedStatus(sibling.status))) {
                return false;
              }
              return true;
            })
            .map((entry) => ({ id: entry.id, name: entry.name })),
          ...lists,
          canAssign: isAdminOrHigher(request.auth?.role),
          viewerUserId: request.auth?.userId ?? "",
          viewerClinicalOnly: await isClinicalOnlyReviewer(prisma, request),
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load the review.");
    }
  });

  app.patch("/api/ems/qm/reviews/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await loadReview(request, response, tenantId);
      if (!found) return;
      const { review, type, types } = found;
      const body = isPlainObject(request.body) ? request.body : {};
      const actor = await fullNameFor(prisma, tenantId, actorOf(request));
      const data = { updatedBy: actor };
      if (body.reviewerUserId !== undefined) {
        const self = request.auth?.userId ?? "";
        const asked = text(body.reviewerUserId, 60);
        const wanted = asked === "me" ? self : asked;
        if (wanted && wanted !== self && !isAdminOrHigher(request.auth?.role)) {
          response.status(403).json({ ok: false, message: "Only an admin can assign a review to someone else." });
          return;
        }
        if (!wanted && review.reviewerUserId && review.reviewerUserId !== self && !isAdminOrHigher(request.auth?.role)) {
          response.status(403).json({ ok: false, message: "Only an admin can take a review away from another reviewer." });
          return;
        }
        if (wanted) {
          const person = (await reviewerChoices(prisma, tenantId)).find((entry) => entry.userId === wanted);
          if (!person) throw new PublicError("That person does not have ePCR Quality Management.");
          if (person.clinicalOnly && !isClinicalTypeName(type?.name)) throw new PublicError("That person can only take Clinical reviews.");
          data.reviewerUserId = wanted;
          data.reviewerName = await fullNameFor(prisma, tenantId, person.username);
        } else {
          data.reviewerUserId = null;
          data.reviewerName = "";
        }
      }
      if (body.rating !== undefined) {
        const rating = text(body.rating, 80);
        const { ratings } = await qmListsFor(prisma, tenantId);
        if (rating && !ratings.includes(rating)) throw new PublicError("Pick a rating from the list.");
        data.rating = rating;
      }
      if (body.score !== undefined) {
        if (!isDocumentationTypeName(type?.name) && !isClinicalTypeName(type?.name)) {
          throw new PublicError("Only Documentation and Clinical reviews are scored.");
        }
        const score = body.score === null || body.score === "" ? null : Number(body.score);
        if (score !== null && !(Number.isInteger(score) && score >= 1 && score <= 5)) throw new PublicError("Pick a score from 1 to 5 stars.");
        data.score = score;
      }
      let sendToCrew = false;
      let openClinical = false;
      if (body.status !== undefined) {
        const status = text(body.status, 60);
        if (!statusChoices(type).some((entry) => entry.name === status)) throw new PublicError("Pick a status from this review type.");
        if (status !== review.status && needsFeedbackStatus(type, status)) {
          const feedback = await prisma.emsQmFeedback.findMany({ where: { tenantId, reviewId: review.id } });
          if (feedback.length === 0) throw new PublicError(`Add at least one feedback item before setting ${status}.`);
          sendToCrew = true;
        }
        if (status !== review.status && isDocumentationTypeName(type?.name) && isDocumentationFinishedStatus(status)) {
          openClinical = true;
        }
        data.status = status;
      }
      const updated = await prisma.emsQmReview.update({ where: { id: review.id }, data });
      const report = await prisma.emsReport.findFirst({ where: { id: review.reportId, tenantId } });
      if (sendToCrew && report) await sendFeedbackToCrew(prisma, request, { tenantId, review: updated, report, actor });
      if (openClinical && report) {
        try {
          await openClinicalAfterDocumentation(prisma, tenantId, report, actor, types);
        } catch (error) {
          console.error("[ems qm] could not open Clinical after Documentation:", error instanceof Error ? error.message : error);
        }
      }
      const fresh = report ? await prisma.emsReport.findFirst({ where: { id: report.id, tenantId } }) : null;
      response.json({ ok: true, data: serializeReviewRow(updated, type, fresh) });
    } catch (error) {
      sendError(response, error, "Could not save the review.");
    }
  });

  app.post("/api/ems/qm/reviews/:id/feedback", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await loadReview(request, response, tenantId);
      if (!found) return;
      const category = text(request.body?.category, 80);
      const body = text(request.body?.text, MAX_TEXT);
      const { feedbackCategories } = await qmListsFor(prisma, tenantId);
      if (!feedbackCategories.includes(category)) throw new PublicError("Pick a feedback category.");
      if (!body) throw new PublicError("Write the feedback for the crew.");
      const row = await prisma.emsQmFeedback.create({
        data: { tenantId, reviewId: found.review.id, category, text: body, createdBy: await fullNameFor(prisma, tenantId, actorOf(request)) },
      });
      response.status(201).json({ ok: true, data: serializeFeedback(row) });
    } catch (error) {
      sendError(response, error, "Could not add the feedback.");
    }
  });

  app.post("/api/ems/qm/reviews/:id/notes", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await loadReview(request, response, tenantId);
      if (!found) return;
      const body = text(request.body?.text, MAX_TEXT);
      if (!body) throw new PublicError("Write the note first.");
      const row = await prisma.emsQmNote.create({
        data: { tenantId, reviewId: found.review.id, text: body, createdBy: await fullNameFor(prisma, tenantId, actorOf(request)) },
      });
      response.status(201).json({ ok: true, data: serializeNote(row) });
    } catch (error) {
      sendError(response, error, "Could not add the note.");
    }
  });

  app.post("/api/ems/qm/reviews/:id/messages", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await loadReview(request, response, tenantId);
      if (!found) return;
      response.status(201).json({ ok: true, data: await addQmMessage(prisma, request, tenantId, found.review.reportId) });
    } catch (error) {
      sendError(response, error, "Could not send the message.");
    }
  });
}

/**
 * Info Needed: marks the review's unsent feedback as sent, reopens a locked chart for its crew (status "Info Needed"; lockedBy
 * stays so the author can still open it) and alerts the author. The alert says only the report number, never patient details.
 */
async function sendFeedbackToCrew(prisma, request, { tenantId, review, report, actor }) {
  const now = new Date();
  await prisma.emsQmFeedback.updateMany({ where: { tenantId, reviewId: review.id, sentToCrewAt: null }, data: { sentToCrewAt: now } });
  if (report.status === "Locked") {
    await prisma.emsReport.update({ where: { id: report.id }, data: { status: INFO_NEEDED_REPORT_STATUS, lockedAt: null, updatedBy: actor } });
    await prisma.emsReportChange.create({
      data: { tenantId, reportId: report.id, actorUserId: request.auth?.userId ?? null, actorUsername: actor, fieldNames: ["status: Info Needed (QM)"] },
    });
  }
  const authorIds = report.lockedBy ? await userIdsForNames(prisma, tenantId, [report.lockedBy]) : [];
  await notifyEvent(prisma, {
    tenantId,
    eventKey: "ems.qmInfoNeeded",
    actorUserId: request.auth?.userId ?? "",
    title: `ePCR ${report.reportNumber} needs your fix`,
    body: `Quality review feedback is waiting on ePCR ${report.reportNumber}. Open the report to see it, fix it and lock it again.`,
    linkPath: `/reporting/ems/${report.id}`,
    directUserIds: authorIds,
  });
}

