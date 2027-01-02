/**
 * EMS patient care reports (EHR): list, create (blank or from an incident), read, save, delete, pick lists and settings.
 * Report fields are stored in EmsReport.payload keyed by NEMSIS 3.5.1 element ID (for example "ePatient.02").
 * Permissions are mapped in permissionForRequest: every /api/ems route needs ems.write; delete needs ems.review;
 * changing settings or lists needs ems.manage.
 * Locking: a crew member on the chart, an EMS reviewer (ems.review), or admin-only-field staff (ems.adminFields, e.g.
 * billing) can lock when the NEMSIS check has no errors; the locker becomes the author (eOther.08). A locked chart
 * opens only for those same groups (plus whoever locked it). A locked chart is read-only until unlocked — even for
 * reviewers — except ems.adminFields holders may still change the admin-only fields (billing).
 * QM (emsQm.mjs) can send a locked chart back as "Info Needed": it reopens for its crew and author only until they lock again.
 * Department custom fields (customFields.mjs) are stored as "custom.cf.<key>"; a save shares them with the call's other reports.
 */
import { hasPermission } from "../auth/access.mjs";
import { canonicalRole } from "../auth/permissions.mjs";
import { PublicError } from "../http/publicError.mjs";
import { cleanDem } from "./emsDem.mjs";
import { buildDemXml } from "./emsDemXml.mjs";
import { DEFAULT_EMS_LIST_ITEMS, EMS_LIST_KEYS, cleanDose, cleanRestock } from "./emsDefaults.mjs";
import { restockLines, restockList } from "./emsRestock.mjs";
import { notifyEvent } from "../notifications/dispatch.mjs";
import { userIdsForNames } from "../notifications/maintenanceAlerts.mjs";
import { addressLine, censusAddressDetails, censusAddressMatch, drivingMiles, sceneFieldsFromAddress, sceneFieldsWithLookup } from "./emsAddress.mjs";
import { illinoisProblems } from "./emsIllinois.mjs";
import { applyDestinationCodes, buildNemsisXml, cityProblems } from "./emsNemsisXml.mjs";
import { importNemsisEmsXml } from "./emsNemsisImport.mjs";
import { validateNemsisXml } from "./emsNemsisValidate.mjs";
import { cleanSubmission, queueLockedChart, registerSubmissionRoutes, startSubmissionWorker } from "./emsSubmit.mjs";
import { memberLevels } from "./personnel.mjs";
import { scheduleCrew } from "./emsScheduleCrew.mjs";
import { chartSyncChanges, chartValuesFromShared, pushChartValues } from "./customFields.mjs";
import {
  INFO_NEEDED_REPORT_STATUS,
  NO_REVIEW_EDIT,
  addQmMessage,
  cleanQmLists,
  crewQmView,
  onChartLocked,
  reviewEditAllows,
  reviewerEditAccess,
} from "./emsQm.mjs";
import { applyResidentServiceArea, cleanResidentZipCodes } from "./residentServiceArea.mjs";
import { cleanFieldRules, emsDepartmentLockMissing } from "../../src/fieldRules/evaluate.mjs";
import {
  actorOf,
  detailsOf,
  formatDateOnly,
  fullNameFor,
  isUniqueViolation,
  sendError,
  tenantIdOf,
  text,
} from "./moduleHelpers.mjs";

/** "Info Needed": QM sent the locked chart back; only its crew (and reviewers) can open and fix it, then lock again. */
export const EMS_STATUSES = ["Draft", "In Review", "Locked", "Info Needed"];

const ELEMENT_KEY = /^[ed][A-Z][A-Za-z]+\.(\d{2}|[A-Za-z]+Group)$/;
/** Our own chart keys ("custom.cadCallType") and department custom fields ("custom.cf.district"). */
const CUSTOM_KEY = /^custom\.(cf\.)?[A-Za-z][A-Za-z0-9_]{0,60}$/;
const MAX_PAYLOAD_CHARS = 1_500_000;
const MAX_KEYS = 600;
const MAX_ROWS = 200;
const MAX_LIST_RESULTS = 500;
const MAX_VALIDATION_ISSUES = 300;
/** Longer limits than the 4,000-character default: the narrative, and the signature image (a PNG data URL). */
const FILE_TEXT_LIMIT = 400_000;
const LONG_TEXT_LIMITS = {
  "eNarrative.01": 50_000,
  "eOther.18": 200_000,
  // Files kept in the chart as base64 (the screens allow 250 KB): device waveform, imaging file, attachment.
  "eDevice.05": FILE_TEXT_LIMIT,
  "eLabs.08": FILE_TEXT_LIMIT,
  "eOther.11": FILE_TEXT_LIMIT,
};
/** Rows inside rows (a lab row holds imaging rows that hold file rows): three levels is the deepest NEMSIS group nesting we edit. */
const MAX_ROW_DEPTH = 3;
const REPORT_NUMBER = /^[A-Za-z0-9][A-Za-z0-9-]{0,29}$/;
const STATUS_ACTIONS = {
  submit: { from: ["Draft"], to: "In Review", reviewer: false },
  return: { from: ["In Review"], to: "Draft", reviewer: true },
  lock: { from: ["Draft", "In Review", "Info Needed"], to: "Locked", reviewer: false },
  unlock: { from: ["Locked"], to: "In Review", reviewer: true },
};

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isAllowedKey(key) {
  return ELEMENT_KEY.test(key) || CUSTOM_KEY.test(key);
}

function cleanScalar(key, value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value;
  return text(value, LONG_TEXT_LIMITS[key] ?? 4_000);
}

function cleanRow(row, depth = 1) {
  if (!isPlainObject(row)) throw new PublicError("A report row is not valid.");
  const clean = {};
  for (const [key, value] of Object.entries(row)) {
    if (key === "id") {
      clean.id = text(value, 60);
      continue;
    }
    if (!isAllowedKey(key)) throw new PublicError(`Unknown report field ${text(key, 60)}.`);
    if (Array.isArray(value)) {
      const entries = value.slice(0, MAX_ROWS);
      if (entries.length > 0 && entries.every((entry) => isPlainObject(entry))) {
        if (depth >= MAX_ROW_DEPTH) throw new PublicError(`Report field ${text(key, 60)} is nested too deeply.`);
        clean[key] = entries.map((entry) => cleanRow(entry, depth + 1));
      } else {
        clean[key] = entries.map((entry) => cleanScalar(key, entry));
      }
    } else {
      clean[key] = cleanScalar(key, value);
    }
  }
  return clean;
}

/** Only NEMSIS element IDs, NEMSIS group keys ("eCrew.CrewGroup") and "custom." keys are stored. */
export function cleanPayload(raw) {
  if (raw === undefined || raw === null) return {};
  if (!isPlainObject(raw)) throw new PublicError("The report is not valid.");
  const entries = Object.entries(raw);
  if (entries.length > MAX_KEYS) throw new PublicError("The report has too many fields.");
  const clean = {};
  for (const [key, value] of entries) {
    if (!isAllowedKey(key)) throw new PublicError(`Unknown report field ${text(key, 60)}.`);
    if (Array.isArray(value)) {
      const rows = value.slice(0, MAX_ROWS);
      clean[key] = rows.every((entry) => isPlainObject(entry))
        ? rows.map((entry) => cleanRow(entry))
        : rows.map((entry) => cleanScalar(key, entry));
    } else if (isPlainObject(value)) {
      throw new PublicError(`Report field ${text(key, 60)} is not valid.`);
    } else {
      clean[key] = cleanScalar(key, value);
    }
  }
  if (JSON.stringify(clean).length > MAX_PAYLOAD_CHARS) {
    throw new PublicError("The report is too large to save.");
  }
  return clean;
}

function changedKeys(before, after) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter((key) => JSON.stringify(before[key] ?? "") !== JSON.stringify(after[key] ?? "")).sort();
}

function payloadOf(row) {
  return isPlainObject(row?.payload) ? row.payload : {};
}

const shortValue = (value) => {
  if (value === undefined || value === null || value === "") return "(blank)";
  if (Array.isArray(value)) return value.every((entry) => typeof entry !== "object") ? `"${value.join(", ").slice(0, 80)}"` : `${value.length} row(s)`;
  if (typeof value === "object") return "(changed)";
  return `"${String(value).slice(0, 80)}"`;
};

/** "ePayment.01 = "2601005" → "2601003" (Billing review)" — the chart's history shows the field label in front. */
export function lockedChangeEntry(key, from, to, note = "") {
  return `${key} = ${shortValue(from)} → ${shortValue(to)}${note}`;
}

function str(value) {
  return typeof value === "string" ? value.trim() : "";
}

/** "2026-11-28T14:05:00" (or with seconds/offset) to a date, for the list's Date column. */
function serviceDateFrom(payload, fallback) {
  for (const key of ["eTimes.03", "eTimes.01", "eTimes.05"]) {
    const match = str(payload[key]).match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return new Date(`${match[1]}T00:00:00.000Z`);
  }
  return fallback;
}

function primaryProvider(payload) {
  const crew = Array.isArray(payload["eCrew.CrewGroup"]) ? payload["eCrew.CrewGroup"] : [];
  // 2403011 = "Primary Patient Caregiver-At Scene", 2403013 = "Primary Patient Caregiver-Transport".
  const primary =
    crew.find((row) => Array.isArray(row["eCrew.03"]) && row["eCrew.03"].some((code) => code === "2403011" || code === "2403013")) ??
    crew[0];
  return text(primary?.["eCrew.01"], 200);
}

/** Copies the values the EMS list searches and sorts on out of the payload. */
function summaryColumns(payload, summary, fallbackDate) {
  const extra = isPlainObject(summary) ? summary : {};
  return {
    incidentNumber: text(payload["eResponse.03"], 100),
    dispatchNumber: text(payload["eResponse.04"], 100),
    unit: text(payload["eResponse.13"], 100),
    patientFirstName: text(payload["ePatient.03"], 100),
    patientLastName: text(payload["ePatient.02"], 100),
    serviceDate: serviceDateFrom(payload, fallbackDate),
    primaryProviderName: primaryProvider(payload),
    chiefComplaint: text(extra.chiefComplaint ?? payload["eSituation.04"], 200),
    dispositionLabel: text(extra.dispositionLabel, 200),
  };
}

function serializeSummary(row) {
  return {
    id: row.id,
    reportNumber: row.reportNumber,
    incidentId: row.incidentId ?? "",
    incidentNumber: row.incidentNumber,
    dispatchNumber: row.dispatchNumber,
    unit: row.unit,
    status: row.status,
    serviceDate: formatDateOnly(row.serviceDate),
    patientFirstName: row.patientFirstName,
    patientLastName: row.patientLastName,
    chiefComplaint: row.chiefComplaint,
    dispositionLabel: row.dispositionLabel,
    primaryProviderName: row.primaryProviderName,
    // Street address from the chart (no extra column needed), for the list and its search.
    address: text(payloadOf(row)["eScene.15"], 300),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
  };
}

function serializeDetail(row, viewer = null) {
  return {
    ...serializeSummary(row),
    payload: payloadOf(row),
    lockedAt: row.lockedAt ? row.lockedAt.toISOString() : "",
    lockedBy: row.lockedBy,
    ...(viewer ? { viewerCanEdit: canEditReport(row, viewer) } : {}),
  };
}

/**
 * "26-0001" by default. The department picks a 2- or 4-digit year ("yy" or "yyyy") and how many digits follow it
 * (CIFPD 26-001, KFD 2026-0000001). Numbers count up per year and per format.
 */
export async function nextReportNumber(prisma, tenantId, now = new Date(), digits = 4, yearFormat = "yy") {
  const year = String(now.getUTCFullYear());
  const prefix = `${yearFormat === "yyyy" ? year : year.slice(-2)}-`;
  const rows = await prisma.emsReport.findMany({ where: { tenantId }, select: { reportNumber: true } });
  const highest = rows
    .map((row) => row.reportNumber)
    .filter((number) => number.startsWith(prefix))
    .reduce((max, number) => Math.max(max, Number(number.slice(prefix.length)) || 0), 0);
  return `${prefix}${String(highest + 1).padStart(digits, "0")}`;
}

/** CAD "2026-11-17 13:35:00" (or ISO) to the "YYYY-MM-DDTHH:MM:SS" the form uses, or "". */
export function cadTimeToLocal(raw) {
  const match = str(raw).match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  return match ? `${match[1]}T${match[2]}:${match[3]}:${match[4] ?? "00"}` : "";
}

/** Report fields a new EHR copies from its incident. The crew still picks the unit and checks every value. */
export function payloadFromIncident(incident, scene = null) {
  const payload = {
    "eResponse.03": text(incident.incidentNumber, 100),
    "eResponse.04": text(incident.dispatchNumber, 100),
    // 2205001 = Emergency Response (Primary Response Area): calls that come in through CAD.
    "eResponse.05": "2205001",
    ...(scene ?? sceneFieldsFromAddress(incident.address)),
    "custom.cadCallType": text(incident.incidentType, 200),
    "custom.cadAssignedUnits": text(incident.assignedUnits, 300),
  };
  const received = cadTimeToLocal(incident.receivedAt);
  if (received) payload["eTimes.01"] = received;
  return Object.fromEntries(Object.entries(payload).filter(([, value]) => value !== ""));
}

async function findIncident(prisma, tenantId, incidentId) {
  if (!incidentId) return null;
  const incident = await prisma.incident.findFirst({ where: { id: incidentId, tenantId, deletedAt: null } });
  if (!incident) throw new PublicError("That incident was not found.");
  return incident;
}

async function findReport(prisma, tenantId, id) {
  return prisma.emsReport.findFirst({ where: { id, tenantId, deletedAt: null } });
}

/** Known Illinois hospital codes for seeded destination names that were created before codes were filled in. */
const DESTINATION_CODE_BACKFILL = [
  ["Riverside Medical Center", "0480"],
  ["Ascension Saint Mary - Kankakee", "0482"],
  ["Iroquois Memorial Hospital", "0392"],
];

async function ensureDefaultLists(prisma, tenantId, actor) {
  const existing = await prisma.emsListItem.findMany({ where: { tenantId }, select: { listKey: true, label: true } });
  const have = new Set(existing.map((row) => `${row.listKey}|${row.label.toLowerCase()}`));
  const missing = DEFAULT_EMS_LIST_ITEMS.map((item, index) => ({ item, index })).filter(
    ({ item }) => !have.has(`${item.listKey}|${item.label.toLowerCase()}`),
  );
  if (missing.length > 0) {
    await prisma.emsListItem.createMany({
      data: missing.map(({ item, index }) => ({
        tenantId,
        listKey: item.listKey,
        code: item.code,
        label: item.label,
        levels: item.levels,
        detailsJson: item.details ?? {},
        enabled: true,
        isSystem: true,
        sortOrder: index,
        createdBy: actor,
        updatedBy: actor,
      })),
    });
  }
  // Region VII items created before default doses (15.3) or restock items (15.5) existed get the draft once. A dose or
  // restock list an admin cleared is saved empty and is not filled again.
  const drafts = new Map(
    DEFAULT_EMS_LIST_ITEMS.filter((item) => item.listKey !== "destinations").map((item) => [`${item.listKey}|${item.label.toLowerCase()}`, item.details]),
  );
  const systemItems = await prisma.emsListItem.findMany({
    where: { tenantId, listKey: { in: ["medications", "procedures"] }, isSystem: true, deletedAt: null },
    select: { id: true, listKey: true, label: true, detailsJson: true },
  });
  for (const row of systemItems) {
    const details = detailsOf(row);
    const draft = drafts.get(`${row.listKey}|${row.label.toLowerCase()}`);
    if (!draft) continue;
    const fill = Object.fromEntries(["dose", "restock"].filter((key) => draft[key] !== undefined && details[key] === undefined).map((key) => [key, draft[key]]));
    if (Object.keys(fill).length === 0) continue;
    await prisma.emsListItem.update({ where: { id: row.id }, data: { detailsJson: { ...details, ...fill }, updatedBy: actor } });
  }
  // Older departments still have these hospitals with a blank IDPH code — fill them so Illinois Validate can pass.
  for (const [label, code] of DESTINATION_CODE_BACKFILL) {
    await prisma.emsListItem.updateMany({
      where: { tenantId, listKey: "destinations", label, code: "", deletedAt: null },
      data: { code, updatedBy: actor },
    });
  }
}

async function destinationsFor(prisma, tenantId) {
  const rows = await prisma.emsListItem.findMany({
    where: { tenantId, listKey: "destinations", deletedAt: null, enabled: true },
    select: { label: true, code: true },
  });
  return rows.map((row) => ({ label: row.label, code: row.code }));
}

function serializeListItem(row) {
  return {
    id: row.id,
    listKey: row.listKey,
    code: row.code,
    label: row.label,
    levels: row.levels ? row.levels.split(",").filter(Boolean) : [],
    details: detailsOf(row),
    enabled: row.enabled,
    isSystem: row.isSystem,
    sortOrder: row.sortOrder,
  };
}

export function cleanReportNumberDigits(value) {
  const digits = Math.round(Number(value));
  return Number.isFinite(digits) && digits >= 3 && digits <= 10 ? digits : 4;
}

export function cleanReportYearFormat(value) {
  return value === "yyyy" ? "yyyy" : "yy";
}

async function agencySettingsFor(prisma, tenantId) {
  const row = await prisma.emsAgencySettings.findUnique({ where: { tenantId } });
  return cleanSettings(detailsOf(row));
}

async function canReview(prisma, request) {
  return hasPermission(prisma, request, "ems.review");
}

/** Who is asking: reviewer, admin-only-field holder, and the names they may appear under on a crew. */
async function viewerFor(prisma, request, tenantId) {
  const username = text(actorOf(request), 120);
  const reviewer = await canReview(prisma, request);
  const fullName = username ? await fullNameFor(prisma, tenantId, username) : "";
  return {
    reviewer,
    adminFields: reviewer || (await hasPermission(prisma, request, "ems.adminFields")),
    names: new Set([username, fullName].map((name) => str(name).toLowerCase()).filter(Boolean)),
  };
}

/** Crew member names on the chart (Incident > Personnel), lowercased. */
function crewNamesOf(row) {
  const payload = payloadOf(row);
  const crew = Array.isArray(payload["eCrew.CrewGroup"]) ? payload["eCrew.CrewGroup"] : [];
  return crew.map((member) => str(member?.["eCrew.01"]).toLowerCase()).filter(Boolean);
}

/** True when the viewer is listed on this chart's crew. */
export function isOnCrew(row, viewer) {
  return crewNamesOf(row).some((name) => viewer.names.has(name));
}

/**
 * Who may Lock: ePCR reviewers, admin-only-field (billing) staff, or a crew member named on this chart.
 * A non-crew member with only ems.write cannot lock (they must not become the author).
 */
export function canLockReport(row, viewer) {
  return Boolean(viewer.reviewer || viewer.adminFields || isOnCrew(row, viewer));
}

/** True when the viewer is on the crew or locked the chart (its author). */
function isCrewOrAuthor(row, viewer) {
  const names = [...crewNamesOf(row), str(row.lockedBy).toLowerCase()].filter(Boolean);
  return names.some((name) => viewer.names.has(name));
}

/** A locked (or QM Info Needed) chart opens only for reviewers, admin-only-field staff and the people on its crew (or who locked it). */
export function canOpenReport(row, viewer) {
  if ((row.status !== "Locked" && row.status !== INFO_NEEDED_REPORT_STATUS) || viewer.reviewer || viewer.adminFields) return true;
  return isCrewOrAuthor(row, viewer);
}

/** Locked: read-only for everyone. Info Needed: reopened for its crew and the author only (reviewers too). */
export function canEditReport(row, viewer) {
  if (row.status === "Locked") return false;
  if (row.status === INFO_NEEDED_REPORT_STATUS) return viewer.reviewer || isCrewOrAuthor(row, viewer);
  return true;
}

const LOCKED_CHART_MESSAGE = "This chart is locked. Only admins, ePCR reviewers and the crew on this call can open it.";
const LOCK_CREW_MESSAGE =
  "You are not on the crew for this chart. Only a crew member listed on this call, an ePCR reviewer, or billing staff (admin-only ePCR fields) can lock it.";

/** The report if it exists in this department and the caller may open it; otherwise answers 404 or 403 and returns null. */
async function openableReport(prisma, request, response, tenantId) {
  const row = await findReport(prisma, tenantId, request.params.id);
  if (!row) {
    response.status(404).json({ ok: false, message: "ePCR not found." });
    return null;
  }
  const viewer = await viewerFor(prisma, request, tenantId);
  if (!canOpenReport(row, viewer)) {
    response.status(403).json({ ok: false, message: LOCKED_CHART_MESSAGE });
    return null;
  }
  return { row, viewer };
}

/** Builds the report's NEMSIS XML and runs every check (XSD, national, Illinois, app checks). */
async function checkReport(row, payload, settings, validate, destinations = []) {
  const withCodes = applyDestinationCodes(payload, destinations);
  const xml = buildNemsisXml(row, withCodes, { ...settings, destinations });
  const result = await validate(xml, { dataset: "EMS", illinois: true });
  const issues = [...illinoisProblems(withCodes, settings), ...cityProblems(withCodes, settings), ...result.issues];
  const counts = { error: 0, warning: 0, info: 0 };
  for (const issue of issues) counts[issue.level] += 1;
  return { issues, counts, skipped: result.skipped, payload: withCodes };
}

/**
 * NEMSIS file import is for test departments only, and only for a SuperAdmin.
 * Set EMS_TEST_IMPORT_SLUGS on the server to a comma-separated list of department slugs (for example "ciems").
 */
export function importAllowedFor(slug, role) {
  const slugs = String(process.env.EMS_TEST_IMPORT_SLUGS ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return slugs.includes(String(slug ?? "").trim().toLowerCase()) && canonicalRole(role) === "superadmin";
}

async function importAllowedRequest(prisma, request, tenantId) {
  // Check the cheap rules first, so ordinary users and departments not on the list never touch the database for this.
  if (canonicalRole(request.auth?.role) !== "superadmin") return false;
  const listed = String(process.env.EMS_TEST_IMPORT_SLUGS ?? "").trim();
  if (!listed) return false;
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { slug: true } });
  return importAllowedFor(tenant?.slug, request.auth?.role);
}

async function logChange(prisma, tenantId, reportId, request, actor, fieldNames) {
  await prisma.emsReportChange.create({
    data: { tenantId, reportId, actorUserId: request.auth?.userId ?? null, actorUsername: actor, fieldNames },
  });
}

/** HIPAA access log. A failed write is reported on the server but never blocks the chart. */
async function logAccess(prisma, tenantId, request, action, row = null) {
  try {
    await prisma.emsAccessLog.create({
      data: {
        tenantId,
        reportId: row?.id ?? null,
        reportNumber: row?.reportNumber ?? "",
        action,
        actorUserId: request.auth?.userId ?? null,
        actorUsername: text(actorOf(request), 120) || "unknown",
      },
    });
  } catch (error) {
    console.error(`EMS access log write failed (${action}):`, error instanceof Error ? error.message : error);
  }
}

function serializeComment(row) {
  return { id: row.id, body: row.body, authorName: row.authorName, createdAt: row.createdAt.toISOString() };
}

const VITAL_CATEGORIES = ["bp", "pulse", "resp", "spo2", "temp", "scoring", "ecg", "pain", "stroke"];
const DEFAULT_REQUIRED_VITALS = ["bp", "pulse", "resp", "scoring", "pain"];
/** Billing answers crews do not know: Primary Method of Payment and CMS Service Level. */
export const DEFAULT_ADMIN_ONLY_FIELDS = ["ePayment.01", "ePayment.50"];

function cleanSettings(raw) {
  if (!isPlainObject(raw)) throw new PublicError("ePCR settings are not valid.");
  const units = Array.isArray(raw.units) ? raw.units.slice(0, 100) : [];
  const crew = Array.isArray(raw.crew) ? raw.crew.slice(0, 500) : [];
  const hidden = Array.isArray(raw.hiddenFields) ? raw.hiddenFields.slice(0, 400) : [];
  const otherAgencies = Array.isArray(raw.otherAgencies) ? raw.otherAgencies.slice(0, 200) : [];
  const cleaned = {
    agencyStateId: text(raw.agencyStateId, 50),
    agencyNumber: text(raw.agencyNumber, 50),
    agencyName: text(raw.agencyName, 200),
    agencyState: text(raw.agencyState, 2),
    emsSystem: text(raw.emsSystem, 200),
    emsSystemCode: /^\d{4}$/.test(text(raw.emsSystemCode, 4)) ? text(raw.emsSystemCode, 4) : "",
    reportNumberDigits: cleanReportNumberDigits(raw.reportNumberDigits),
    reportYearFormat: cleanReportYearFormat(raw.reportYearFormat),
    units: units.filter(isPlainObject).map((unit) => ({
      unitId: text(unit.unitId, 50),
      callSign: text(unit.callSign, 50),
      capability: text(unit.capability, 20),
      stateVehicleNumber: text(unit.stateVehicleNumber, 12).toUpperCase(),
    })),
    crew: crew.filter(isPlainObject).map((member) => ({
      name: text(member.name, 200),
      level: text(member.level, 20),
      license: text(member.license, 50),
    })),
    otherAgencies: otherAgencies
      .filter(isPlainObject)
      .map((agency) => ({ name: text(agency.name, 200), agencyId: text(agency.agencyId, 50), serviceType: text(agency.serviceType, 20) }))
      .filter((agency) => agency.name),
    /** Admin list of service-area ZIP codes; fills ePayment.08 from the patient home ZIP (13.12). */
    residentZipCodes: cleanResidentZipCodes(raw.residentZipCodes),
    hiddenFields: [...new Set(hidden.filter((key) => typeof key === "string" && isAllowedKey(key)))],
    adminOnlyFields: Array.isArray(raw.adminOnlyFields)
      ? [...new Set(raw.adminOnlyFields.slice(0, 200).filter((key) => typeof key === "string" && ELEMENT_KEY.test(key)))]
      : DEFAULT_ADMIN_ONLY_FIELDS,
    requiredVitals: Array.isArray(raw.requiredVitals)
      ? [...new Set(raw.requiredVitals.filter((entry) => VITAL_CATEGORIES.includes(entry)))]
      : DEFAULT_REQUIRED_VITALS,
    requiredVitalsWhen: cleanRequiredVitalsWhen(raw.requiredVitalsWhen),
    requiredFields: Array.isArray(raw.requiredFields)
      ? [...new Set(raw.requiredFields.slice(0, 400).filter((key) => typeof key === "string" && ELEMENT_KEY.test(key)))]
      : [],
    requiredWhen: cleanRequiredWhenMap(raw.requiredWhen),
    fieldButtons: cleanFieldButtons(raw.fieldButtons),
    qm: cleanQmLists(raw.qm),
    dem: cleanDem(raw.dem),
    /** New medication rows start with the pick list's default dose (15.3). On unless the department turns it off. */
    defaultDoses: raw.defaultDoses !== false,
    workflows: cleanWorkflows(raw.workflows),
    fieldRules: cleanFieldRules(raw.fieldRules),
    /** Send to IDPH (8.3): off until an admin turns it on with a start date; the server login and mode are separate. */
    submission: cleanSubmission(raw.submission),
  };
  // Hidden fields cannot also be required (Edit Fields).
  const hiddenKeys = new Set(cleaned.hiddenFields);
  cleaned.requiredFields = cleaned.requiredFields.filter((key) => !hiddenKeys.has(key));
  for (const key of Object.keys(cleaned.requiredWhen)) {
    if (hiddenKeys.has(key)) delete cleaned.requiredWhen[key];
  }
  for (const workflow of cleaned.workflows) workflow.fields = workflow.fields.filter((key) => !hiddenKeys.has(key));
  return cleaned;
}

const WORKFLOW_ID = /^[A-Za-z0-9_-]{1,40}$/;
const labelList = (raw, max) =>
  Array.isArray(raw) ? [...new Set(raw.slice(0, max * 2).map((entry) => text(entry, 200)).filter(Boolean))].slice(0, max) : [];

/**
 * Call-type workflows (15.6): when one chart field has one of these answers, a set of fields, procedures and
 * medications becomes required (charted at least once). Adds to Edit Fields' one-field rules.
 */
export function cleanWorkflows(raw) {
  if (!Array.isArray(raw)) return [];
  const workflows = [];
  const ids = new Set();
  for (const entry of raw.slice(0, 100)) {
    if (!isPlainObject(entry) || !isPlainObject(entry.when)) continue;
    const name = text(entry.name, 120);
    const key = text(entry.when.key, 80);
    const values = labelList(entry.when.values, 50).map((value) => value.slice(0, 120));
    if (!name || !isAllowedKey(key) || values.length === 0) continue;
    let id = text(entry.id, 40);
    if (!WORKFLOW_ID.test(id) || ids.has(id)) id = `wf-${workflows.length + 1}-${Date.now().toString(36)}`;
    ids.add(id);
    workflows.push({
      id,
      name,
      when: { key, values },
      fields: Array.isArray(entry.fields)
        ? [...new Set(entry.fields.slice(0, 400).filter((field) => typeof field === "string" && isAllowedKey(field) && field !== key))].slice(0, 200)
        : [],
      procedures: labelList(entry.procedures, 50),
      medications: labelList(entry.medications, 50),
    });
  }
  return workflows;
}

/** Vital boxes required only when another chart field has certain answers (12.4). */
function cleanRequiredVitalsWhen(raw) {
  if (!isPlainObject(raw)) return {};
  const clean = {};
  for (const [category, rule] of Object.entries(raw).slice(0, 20)) {
    if (!VITAL_CATEGORIES.includes(category) || !isPlainObject(rule) || !isAllowedKey(text(rule.key, 80))) continue;
    const values = Array.isArray(rule.values) ? [...new Set(rule.values.map((value) => text(value, 120)).filter(Boolean))].slice(0, 50) : [];
    if (values.length) clean[category] = { key: text(rule.key, 80), values };
  }
  return clean;
}

/** { element: { key, values } }: the element is required only when another field has one of these answers (12.2). */
function cleanRequiredWhenMap(raw) {
  if (!isPlainObject(raw)) return {};
  const clean = {};
  for (const [key, rule] of Object.entries(raw).slice(0, 400)) {
    if (!ELEMENT_KEY.test(key) || !isPlainObject(rule) || !isAllowedKey(text(rule.key, 80))) continue;
    const values = Array.isArray(rule.values) ? [...new Set(rule.values.map((value) => text(value, 120)).filter(Boolean))].slice(0, 50) : [];
    if (values.length) clean[key] = { key: text(rule.key, 80), values };
  }
  return clean;
}

/** { element: { mode: "dropdown" | "buttons", codes } }: up to 4 answers as buttons with Other behind them (12.1). */
function cleanFieldButtons(raw) {
  if (!isPlainObject(raw)) return {};
  const clean = {};
  for (const [key, entry] of Object.entries(raw).slice(0, 400)) {
    if (!ELEMENT_KEY.test(key) || !isPlainObject(entry)) continue;
    const mode = entry.mode === "dropdown" ? "dropdown" : "buttons";
    const codes = Array.isArray(entry.codes) ? [...new Set(entry.codes.map((code) => text(code, 40)).filter(Boolean))].slice(0, 4) : [];
    if (mode === "dropdown" || codes.length) clean[key] = { mode, codes: mode === "dropdown" ? [] : codes };
  }
  return clean;
}

const LIST_LEVELS = ["EMR", "BLS", "ILS", "ALS"];

/** A pick-list item from the settings page. `partial` keeps fields the request leaves out. */
const DESTINATION_PLACE = [
  ["address", (value) => text(value, 200)],
  ["city", (value) => text(value, 100)],
  ["state", (value) => (/^\d{2}$/.test(text(value, 2)) ? text(value, 2) : "")],
  ["county", (value) => (/^\d{5}$/.test(text(value, 5)) ? text(value, 5) : "")],
  ["zip", (value) => (/^\d{5}(-\d{4})?$/.test(text(value, 10)) ? text(value, 10) : "")],
  ["type", (value) => (/^\d{4,9}$/.test(text(value, 9)) ? text(value, 9) : "")],
];

/** A destination's address (eDisposition.03 to .07, .21) fills the chart when the hospital is picked. */
function cleanDestinationPlace(details) {
  return Object.fromEntries(DESTINATION_PLACE.map(([key, clean]) => [key, clean(details[key])]).filter(([, value]) => value));
}

export function cleanListItem(raw, partial = false) {
  if (!isPlainObject(raw)) throw new PublicError("The list item is not valid.");
  const item = {};
  if (!partial || raw.listKey !== undefined) {
    if (!EMS_LIST_KEYS.includes(raw.listKey)) throw new PublicError("Pick medications, procedures or destinations.");
    item.listKey = raw.listKey;
  }
  if (!partial || raw.label !== undefined) {
    item.label = text(raw.label, 200);
    if (!item.label) throw new PublicError("Give the item a name.");
  }
  if (!partial || raw.code !== undefined) item.code = text(raw.code, 60);
  if (!partial || raw.levels !== undefined) {
    const levels = Array.isArray(raw.levels) ? raw.levels : [];
    item.levels = LIST_LEVELS.filter((level) => levels.includes(level)).join(",");
  }
  if (!partial || raw.details !== undefined) {
    const details = isPlainObject(raw.details) ? raw.details : {};
    const routes = isPlainObject(details.routes) ? details.routes : {};
    item.detailsJson = {
      ...(text(details.group, 60) ? { group: text(details.group, 60) } : {}),
      ...(Object.keys(routes).length
        ? { routes: Object.fromEntries(LIST_LEVELS.filter((level) => text(routes[level], 200)).map((level) => [level, text(routes[level], 200)])) }
        : {}),
      ...(details.dose !== undefined ? { dose: cleanDose(details.dose) } : {}),
      ...(details.restock !== undefined ? { restock: cleanRestock(details.restock) } : {}),
      ...cleanDestinationPlace(details),
    };
  }
  if (raw.enabled !== undefined) item.enabled = raw.enabled !== false;
  if (raw.sortOrder !== undefined) item.sortOrder = Math.max(0, Math.min(9999, Math.trunc(Number(raw.sortOrder) || 0)));
  return item;
}

/** The file the state gets, built when it is sent: the chart as locked now, or the department's DEM. */
export async function buildSubmissionFile(prisma, row) {
  const settings = await agencySettingsFor(prisma, row.tenantId);
  if (row.dataset === "DEM") return { xml: buildDemXml(settings).xml };
  const report = row.reportId ? await findReport(prisma, row.tenantId, row.reportId) : null;
  if (!report || report.status !== "Locked") return { skip: "The chart was unlocked or deleted before it was sent. It is queued again when it is locked." };
  const destinations = await destinationsFor(prisma, row.tenantId);
  return { xml: buildNemsisXml(report, applyDestinationCodes(payloadOf(report), destinations), { ...settings, destinations }) };
}

async function submissionSettingsFor(prisma) {
  const rows = await prisma.emsAgencySettings.findMany();
  return rows.map((row) => ({ tenantId: row.tenantId, submission: cleanSubmission(detailsOf(row).submission) }));
}

const submissionOptions = {
  buildFile: buildSubmissionFile,
  submissionSettingsFor,
  submissionSettingFor: async (prisma, tenantId) => (await agencySettingsFor(prisma, tenantId)).submission,
};

/** Background sender for IDPH (does nothing unless IDPH_NEMSIS_MODE=live and a login is set). */
export function startEmsSubmitWorker(prisma) {
  return startSubmissionWorker(prisma, submissionOptions);
}

export function register(
  app,
  prisma,
  { addressLookup = censusAddressDetails, addressMatch = censusAddressMatch, routeMiles = drivingMiles, validate = validateNemsisXml } = {},
) {
  /**
   * County search button: city, state, county and ZIP for a street + ZIP. Only for addresses that are not a patient's home
   * (scene, destination) until the vendor agreements are signed; the chart does not offer it on the patient's address.
   */
  app.post("/api/ems/address-lookup", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = isPlainObject(request.body) ? request.body : {};
      const street = text(body.street, 200);
      if (street.length < 3 || (text(body.zip, 10).length < 5 && text(body.city, 100).length < 2)) {
        throw new PublicError("Enter the street and the ZIP (or city) first.");
      }
      const match = await addressMatch(addressLine({ street, city: body.city, state: body.state, zip: body.zip }));
      response.json({
        ok: true,
        data: match.found
          ? { found: true, city: match.city, state: match.state, county: match.county, zip: match.zip }
          : { found: false, city: "", state: "", county: "", zip: "" },
      });
    } catch (error) {
      sendError(response, error, "Could not look up the address.");
    }
  });

  /** Loaded miles: driving distance from the scene to the destination (both addresses come from the chart). */
  app.post("/api/ems/route-miles", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const from = text(request.body?.from, 300);
      const to = text(request.body?.to, 300);
      if (from.length < 5 || to.length < 5) throw new PublicError("The scene and destination addresses are both needed.");
      const miles = await routeMiles(from, to);
      response.json({ ok: true, data: { found: Boolean(miles), miles } });
    } catch (error) {
      sendError(response, error, "Could not work out the miles.");
    }
  });

  app.get("/api/ems/reports", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const where = { tenantId, deletedAt: null };
      const incidentId = text(request.query.incidentId, 60);
      if (incidentId) where.incidentId = incidentId;
      const status = text(request.query.status, 20);
      if (EMS_STATUSES.includes(status)) where.status = status;
      const rows = await prisma.emsReport.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: MAX_LIST_RESULTS,
      });
      const viewer = await viewerFor(prisma, request, tenantId);
      response.json({ ok: true, data: rows.filter((row) => canOpenReport(row, viewer)).map(serializeSummary) });
    } catch (error) {
      sendError(response, error, "Could not load ePCRs.");
    }
  });

  app.post("/api/ems/reports", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const actor = await fullNameFor(prisma, tenantId, actorOf(request));
      const incidentId = text(request.body?.incidentId, 60) || null;
      const incident = await findIncident(prisma, tenantId, incidentId);
      const agency = await agencySettingsFor(prisma, tenantId);
      const scene = incident ? await sceneFieldsWithLookup(incident.address, { state: agency.agencyState }, addressLookup) : null;
      const base = incident ? { ...payloadFromIncident(incident, scene), ...(await chartValuesFromShared(prisma, tenantId, incident.id)) } : {};
      // 2516009 = Years: most patients' age is entered in years. 2803001 = Complaint Type Chief (Primary).
      const payload = { "ePatient.16": "2516009", "eSituation.03": "2803001", ...base, ...cleanPayload(request.body?.payload) };
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        const reportNumber = await nextReportNumber(prisma, tenantId, new Date(), agency.reportNumberDigits, agency.reportYearFormat);
        try {
          const row = await prisma.emsReport.create({
            data: {
              tenantId,
              reportNumber,
              incidentId,
              status: "Draft",
              payload: { ...payload, "eRecord.01": reportNumber },
              ...summaryColumns(payload, request.body?.summary, new Date(`${formatDateOnly(new Date())}T00:00:00.000Z`)),
              createdBy: actor,
              updatedBy: actor,
            },
          });
          await prisma.emsReportChange.create({
            data: {
              tenantId,
              reportId: row.id,
              actorUserId: request.auth?.userId ?? null,
              actorUsername: actor,
              fieldNames: ["created"],
            },
          });
          response.status(201).json({ ok: true, data: serializeDetail(row) });
          return;
        } catch (error) {
          if (!isUniqueViolation(error) || attempt === 3) throw error;
        }
      }
    } catch (error) {
      sendError(response, error, "Could not create the ePCR.");
    }
  });

  /** Creates a new EHR from a NEMSIS 3.5.1 EMS file. Agency number and name come from this department's settings. */
  app.post("/api/ems/reports/import-nemsis", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await importAllowedRequest(prisma, request, tenantId))) {
        response.status(403).json({ ok: false, message: "NEMSIS file import is only available to a SuperAdmin on a test department." });
        return;
      }
      const xml = typeof request.body?.xml === "string" ? request.body.xml : "";
      if (!xml.trim()) throw new PublicError("Choose a NEMSIS EMS XML file to import.");
      if (xml.length > 2_000_000) throw new PublicError("That file is too large to import.");
      let imported;
      try {
        imported = importNemsisEmsXml(xml);
      } catch (error) {
        throw new PublicError(`That file is not a NEMSIS EMS file. ${error.message}`);
      }
      const payload = cleanPayload(imported.payload);
      const actor = await fullNameFor(prisma, tenantId, actorOf(request));
      const agency = await agencySettingsFor(prisma, tenantId);
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        const reportNumber = await nextReportNumber(prisma, tenantId, new Date(), agency.reportNumberDigits, agency.reportYearFormat);
        try {
          const row = await prisma.emsReport.create({
            data: {
              tenantId,
              reportNumber,
              incidentId: null,
              status: "Draft",
              payload: { ...payload, "eRecord.01": reportNumber },
              ...summaryColumns(payload, undefined, new Date(`${formatDateOnly(new Date())}T00:00:00.000Z`)),
              createdBy: actor,
              updatedBy: actor,
            },
          });
          await prisma.emsReportChange.create({
            data: {
              tenantId,
              reportId: row.id,
              actorUserId: request.auth?.userId ?? null,
              actorUsername: actor,
              fieldNames: ["imported from NEMSIS file"],
            },
          });
          response.status(201).json({ ok: true, data: { ...serializeDetail(row), importSkipped: imported.skipped } });
          return;
        } catch (error) {
          if (!isUniqueViolation(error) || attempt === 3) throw error;
        }
      }
    } catch (error) {
      sendError(response, error, "Could not import the NEMSIS file.");
    }
  });

  app.get("/api/ems/reports/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await openableReport(prisma, request, response, tenantId);
      if (!found) return;
      await logAccess(prisma, tenantId, request, "view", found.row);
      const reviewEdit = found.row.status === "Locked" ? await reviewerEditAccess(prisma, request, tenantId, found.row.id) : NO_REVIEW_EDIT;
      response.json({ ok: true, data: { ...serializeDetail(found.row, found.viewer), viewerReviewEdit: reviewEdit } });
    } catch (error) {
      sendError(response, error, "Could not load the ePCR.");
    }
  });

  /** Who opened or exported this chart. Reviewers only; reading this list is not itself logged. */
  app.get("/api/ems/reports/:id/access", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await canReview(prisma, request))) {
        response.status(403).json({ ok: false, message: "Only a reviewer (admin) can see who opened this chart." });
        return;
      }
      const row = await findReport(prisma, tenantId, request.params.id);
      if (!row) {
        response.status(404).json({ ok: false, message: "ePCR not found." });
        return;
      }
      const entries = await prisma.emsAccessLog.findMany({
        where: { tenantId, reportId: row.id },
        orderBy: { createdAt: "desc" },
        take: 200,
      });
      response.json({
        ok: true,
        data: entries.map((entry) => ({
          id: entry.id,
          action: entry.action,
          actorUsername: entry.actorUsername,
          createdAt: entry.createdAt.toISOString(),
        })),
      });
    } catch (error) {
      sendError(response, error, "Could not load the access history.");
    }
  });

  app.patch("/api/ems/reports/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const row = await findReport(prisma, tenantId, request.params.id);
      if (!row) {
        response.status(404).json({ ok: false, message: "ePCR not found." });
        return;
      }
      const viewer = await viewerFor(prisma, request, tenantId);
      if (row.status === INFO_NEEDED_REPORT_STATUS && !canEditReport(row, viewer)) {
        response.status(403).json({ ok: false, message: "QM sent this chart back to its crew. Only the crew on this call can fix it." });
        return;
      }
      const adminOnly = new Set((await agencySettingsFor(prisma, tenantId)).adminOnlyFields);
      // Locked charts are read-only for everyone (including admins) except admin-only fields for billing/reviewers, and
      // the fields a QM review type on this chart lets its reviewer fix (16.1).
      const adminFieldsOnly = row.status === "Locked";
      const reviewEdit = adminFieldsOnly ? await reviewerEditAccess(prisma, request, tenantId, row.id) : NO_REVIEW_EDIT;
      const canReviewEdit = reviewEdit.all || reviewEdit.fields.length > 0;
      if (adminFieldsOnly && (!viewer.adminFields || adminOnly.size === 0) && !canReviewEdit) {
        throw new PublicError("This report is locked. Unlock it to edit, or use billing permission for admin-only fields.");
      }
      if (adminFieldsOnly && (request.body?.reportNumber !== undefined || request.body?.incidentId !== undefined)) {
        throw new PublicError("This report is locked. Unlock it before changing the report number or incident.");
      }
      const expected = text(request.body?.expectedUpdatedAt, 40);
      if (expected && expected !== row.updatedAt.toISOString()) {
        response.status(409).json({
          ok: false,
          message: `${row.updatedBy || "Someone"} saved this report after you opened it. Reload to see their changes.`,
        });
        return;
      }
      const actor = await fullNameFor(prisma, tenantId, actorOf(request));
      const data = { updatedBy: actor };
      const before = payloadOf(row);
      let fieldNames = [];
      let reportNumber = row.reportNumber;
      if (request.body?.reportNumber !== undefined) {
        if (!(await canReview(prisma, request))) {
          response.status(403).json({ ok: false, message: "Only a reviewer (admin) can change a report number." });
          return;
        }
        reportNumber = text(request.body.reportNumber, 30);
        if (!REPORT_NUMBER.test(reportNumber)) throw new PublicError("Report numbers use letters, numbers and dashes only.");
        if (reportNumber !== row.reportNumber) {
          const taken = await prisma.emsReport.findFirst({ where: { tenantId, reportNumber } });
          if (taken) throw new PublicError(`Report number ${reportNumber} is already used.`);
          data.reportNumber = reportNumber;
          fieldNames.push("report number");
        }
      }
      if (request.body?.payload !== undefined || data.reportNumber) {
        const source = request.body?.payload !== undefined ? cleanPayload(request.body.payload) : before;
        const payload = adminFieldsOnly ? { ...before } : { ...source };
        const take = (key, from) => {
          if (from[key] === undefined) delete payload[key];
          else payload[key] = from[key];
        };
        if (adminFieldsOnly && canReviewEdit) {
          for (const key of new Set([...Object.keys(source), ...Object.keys(before)])) {
            if (!adminOnly.has(key) && reviewEditAllows(reviewEdit, key)) take(key, source);
          }
        }
        // Locked: take only the admin-only fields from the request. Crews without the permission never change them.
        for (const key of adminOnly) {
          const allowed = viewer.adminFields || (adminFieldsOnly && reviewEditAllows(reviewEdit, key));
          take(key, allowed ? source : before);
        }
        // Stage 13.12: when the patient home ZIP changes, fill ePayment.08 from the resident ZIP list.
        const zipChanged = String(payload["ePatient.09"] ?? "") !== String(before["ePatient.09"] ?? "");
        if (zipChanged && !adminFieldsOnly) {
          const agency = await agencySettingsFor(prisma, tenantId);
          Object.assign(payload, applyResidentServiceArea(payload, agency.residentZipCodes));
        }
        payload["eRecord.01"] = reportNumber;
        const changed = changedKeys(before, payload).filter((key) => key !== "eRecord.01");
        // A locked chart's change log keeps the old and new value, and the review that allowed it (16.1).
        const reviewNote = canReviewEdit ? ` (${reviewEdit.typeNames.join(", ")} review)` : "";
        fieldNames = [...fieldNames, ...(adminFieldsOnly ? changed.map((key) => lockedChangeEntry(key, before[key], payload[key], reviewNote)) : changed)];
        data.payload = payload;
        Object.assign(data, summaryColumns(payload, request.body?.summary, row.serviceDate ?? row.createdAt));
      }
      if (request.body?.incidentId !== undefined) {
        const incidentId = text(request.body.incidentId, 60) || null;
        const incident = await findIncident(prisma, tenantId, incidentId);
        if (incidentId !== row.incidentId && row.incidentId && !viewer.reviewer) {
          response.status(403).json({ ok: false, message: "Only an admin can change the incident on a chart." });
          return;
        }
        if (incidentId !== row.incidentId) {
          fieldNames.push("incident link");
          if (incident) {
            // A newly linked incident fills only the chart fields that are still blank.
            const agency = await agencySettingsFor(prisma, tenantId);
            const scene = await sceneFieldsWithLookup(incident.address, { state: agency.agencyState }, addressLookup);
            const current = data.payload ?? before;
            const filled = Object.fromEntries(
              Object.entries(payloadFromIncident(incident, scene)).filter(([key]) => !str(current[key]) && !Array.isArray(current[key])),
            );
            if (Object.keys(filled).length > 0) {
              const payload = { ...current, ...filled, "eRecord.01": reportNumber };
              fieldNames.push(...Object.keys(filled));
              data.payload = payload;
              Object.assign(data, summaryColumns(payload, request.body?.summary, row.serviceDate ?? row.createdAt));
            }
          }
        }
        data.incidentId = incidentId;
      }
      const updated = await prisma.emsReport.update({ where: { id: row.id }, data });
      if (data.payload) {
        await pushChartValues(prisma, {
          tenantId,
          incidentId: updated.incidentId,
          changedKeys: changedKeys(before, data.payload),
          payload: data.payload,
          actor,
        });
      }
      if (fieldNames.length > 0) {
        await prisma.emsReportChange.create({
          data: {
            tenantId,
            reportId: row.id,
            actorUserId: request.auth?.userId ?? null,
            actorUsername: actor,
            fieldNames: fieldNames.slice(0, 300),
          },
        });
      }
      response.json({ ok: true, data: serializeDetail(updated, viewer) });
    } catch (error) {
      sendError(response, error, "Could not save the ePCR.");
    }
  });

  app.delete("/api/ems/reports/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const row = await findReport(prisma, tenantId, request.params.id);
      if (!row) {
        response.status(404).json({ ok: false, message: "ePCR not found." });
        return;
      }
      const actor = await fullNameFor(prisma, tenantId, actorOf(request));
      await prisma.emsReport.update({ where: { id: row.id }, data: { deletedAt: new Date(), updatedBy: actor } });
      await prisma.emsReportChange.create({
        data: { tenantId, reportId: row.id, actorUserId: request.auth?.userId ?? null, actorUsername: actor, fieldNames: ["deleted"] },
      });
      response.json({ ok: true, data: null });
    } catch (error) {
      sendError(response, error, "Could not delete the ePCR.");
    }
  });

  app.post("/api/ems/reports/:id/status", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const row = await findReport(prisma, tenantId, request.params.id);
      if (!row) {
        response.status(404).json({ ok: false, message: "ePCR not found." });
        return;
      }
      const actionName = text(request.body?.action, 20);
      const action = STATUS_ACTIONS[actionName];
      if (!action) throw new PublicError("Unknown status change.");
      if (action.reviewer && !(await canReview(prisma, request))) {
        response.status(403).json({ ok: false, message: "Only a reviewer (admin) can do that." });
        return;
      }
      if (!action.from.includes(row.status)) throw new PublicError(`A ${row.status} report can't be changed that way.`);
      const actor = await fullNameFor(prisma, tenantId, actorOf(request));
      const data = { status: action.to, updatedBy: actor };
      const changed = [`status: ${action.to}`];
      if (action.to === "Locked") {
        // Whoever locks is the author (Crew Member Completing This Report); they must be crew, reviewer or billing.
        const viewer = await viewerFor(prisma, request, tenantId);
        if (!canLockReport(row, viewer)) {
          response.status(403).json({ ok: false, message: LOCK_CREW_MESSAGE });
          return;
        }
        // The file must pass every check first.
        await ensureDefaultLists(prisma, tenantId, actor);
        const settings = await agencySettingsFor(prisma, tenantId);
        const destinations = await destinationsFor(prisma, tenantId);
        const payload = { ...payloadOf(row), "eOther.08": actor };
        const { issues, counts, skipped, payload: checked } = await checkReport(row, payload, settings, validate, destinations);
        if (counts.error > 0) {
          // Return the same shape as /validate so the chart can list the issues on Review without a second check.
          response.status(400).json({
            ok: false,
            message: `The NEMSIS check found ${counts.error} error${counts.error === 1 ? "" : "s"}. They are listed on Review > NEMSIS File Check — fix ${counts.error === 1 ? "it" : "them"}, then lock again.`,
            data: {
              valid: false,
              counts,
              skipped,
              issues: issues.slice(0, MAX_VALIDATION_ISSUES),
              truncated: issues.length > MAX_VALIDATION_ISSUES,
              checkedAt: new Date().toISOString(),
            },
          });
          return;
        }
        // Department Edit Fields / field rules. Off until a later dry run finds no newly blocked drafts.
        // B2 dry run on staging (2027-01-01): 10 kankakee unlocked charts would be newly blocked.
        const EMS_ENFORCE_DEPARTMENT_RULES_ON_LOCK = false;
        if (EMS_ENFORCE_DEPARTMENT_RULES_ON_LOCK) {
          const departmentMissing = emsDepartmentLockMissing(payload, settings);
          if (departmentMissing.length > 0) {
            response.status(400).json({
              ok: false,
              message: `This chart is missing ${departmentMissing.length} department required item${departmentMissing.length === 1 ? "" : "s"}: ${departmentMissing
                .slice(0, 8)
                .map((item) => item.label)
                .join(", ")}.`,
            });
            return;
          }
        }
        // Persist any IDPH destination code filled from Settings so the chart matches the file.
        Object.assign(data, { lockedAt: new Date(), lockedBy: actor, payload: checked });
        if (str(payloadOf(row)["eOther.08"]) !== actor) changed.push("eOther.08");
        if (str(payloadOf(row)["eDisposition.02"]) !== str(checked["eDisposition.02"])) changed.push("eDisposition.02");
      }
      if (actionName === "unlock") Object.assign(data, { lockedAt: null, lockedBy: "" });
      const wasInfoNeeded = row.status === INFO_NEEDED_REPORT_STATUS;
      const updated = await prisma.emsReport.update({ where: { id: row.id }, data });
      await logChange(prisma, tenantId, row.id, request, actor, changed);
      if (action.to === "Locked") {
        await onChartLocked(prisma, { tenantId, report: updated, actor, wasInfoNeeded });
        try {
          await queueLockedChart(prisma, { tenantId, report: updated, submission: (await agencySettingsFor(prisma, tenantId)).submission, actor });
        } catch (error) {
          console.error("[ems submit] could not queue the chart:", error instanceof Error ? error.message : error);
        }
      }
      const note = text(request.body?.note, 2000);
      if (note) {
        await prisma.comment.create({
          data: {
            tenantId,
            ownerType: "emsReport",
            ownerId: row.id,
            body: `${action.to}: ${note}`,
            authorUserId: request.auth?.userId ?? null,
            authorName: actor,
          },
        });
      }
      response.json({ ok: true, data: serializeDetail(updated, await viewerFor(prisma, request, tenantId)) });
    } catch (error) {
      sendError(response, error, "Could not change the report status.");
    }
  });

  /** QM on the crew's side: feedback already sent to them and the message thread (never reviewer notes). */
  app.get("/api/ems/reports/:id/qm", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await openableReport(prisma, request, response, tenantId);
      if (!found) return;
      response.json({ ok: true, data: await crewQmView(prisma, tenantId, found.row.id) });
    } catch (error) {
      sendError(response, error, "Could not load QM feedback.");
    }
  });

  app.post("/api/ems/reports/:id/qm/messages", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await openableReport(prisma, request, response, tenantId);
      if (!found) return;
      const { row, viewer } = found;
      if (!viewer.reviewer && !isCrewOrAuthor(row, viewer)) {
        response.status(403).json({ ok: false, message: "Only the crew on this call can answer QM." });
        return;
      }
      response.status(201).json({ ok: true, data: await addQmMessage(prisma, request, tenantId, row.id) });
    } catch (error) {
      sendError(response, error, "Could not send the message.");
    }
  });

  /** Charts QM sent back that this person must fix (they are on the crew or locked it). */
  app.get("/api/ems/needs-fix", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const rows = await prisma.emsReport.findMany({ where: { tenantId, status: INFO_NEEDED_REPORT_STATUS, deletedAt: null } });
      const viewer = await viewerFor(prisma, request, tenantId);
      response.json({ ok: true, data: rows.filter((row) => isCrewOrAuthor(row, viewer)).map(serializeSummary) });
    } catch (error) {
      sendError(response, error, "Could not load charts that need fixing.");
    }
  });

  /** My QM score card (16.2): star scores on charts I was on (or locked), by month, and recent feedback sent to me. Only mine. */
  app.get("/api/ems/my-scores", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const viewer = await viewerFor(prisma, request, tenantId);
      const scored = (await prisma.emsQmReview.findMany({ where: { tenantId } })).filter((review) => Number.isInteger(review.score));
      const reportIds = [...new Set(scored.map((review) => review.reportId))];
      const reports = reportIds.length ? await prisma.emsReport.findMany({ where: { tenantId, id: { in: reportIds }, deletedAt: null } }) : [];
      const mine = new Map(reports.filter((row) => isCrewOrAuthor(row, viewer)).map((row) => [row.id, row]));
      const types = new Map((await prisma.emsQmReviewType.findMany({ where: { tenantId } })).map((type) => [type.id, type.name]));
      const reviews = scored
        .filter((review) => mine.has(review.reportId))
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((review) => {
          const report = mine.get(review.reportId);
          return {
            id: review.id,
            reportId: review.reportId,
            reportNumber: report.reportNumber,
            serviceDate: formatDateOnly(report.serviceDate),
            reviewTypeName: types.get(review.reviewTypeId) ?? "",
            score: review.score,
            reviewerName: review.reviewerName || review.updatedBy,
            scoredAt: review.updatedAt.toISOString(),
          };
        });
      const byMonth = new Map();
      for (const review of reviews) {
        const month = review.scoredAt.slice(0, 7);
        const entry = byMonth.get(month) ?? { month, total: 0, count: 0 };
        entry.total += review.score;
        entry.count += 1;
        byMonth.set(month, entry);
      }
      const average = (total, count) => (count ? Math.round((total / count) * 10) / 10 : null);
      const reviewIds = reviews.map((review) => review.id);
      const feedback = reviewIds.length
        ? (await prisma.emsQmFeedback.findMany({ where: { tenantId, reviewId: { in: reviewIds } } }))
            .filter((row) => row.sentToCrewAt)
            .sort((a, b) => b.createdAt - a.createdAt)
            .slice(0, 5)
            .map((row) => ({
              id: row.id,
              reportNumber: reviews.find((review) => review.id === row.reviewId)?.reportNumber ?? "",
              category: row.category,
              text: row.text,
              createdAt: row.createdAt.toISOString(),
            }))
        : [];
      response.json({
        ok: true,
        data: {
          average: average(reviews.reduce((sum, review) => sum + review.score, 0), reviews.length),
          count: reviews.length,
          months: [...byMonth.values()]
            .sort((a, b) => b.month.localeCompare(a.month))
            .slice(0, 12)
            .map((entry) => ({ month: entry.month, average: average(entry.total, entry.count), count: entry.count })),
          recent: reviews.slice(0, 10),
          feedback,
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load your QM scores.");
    }
  });

  /** Shared custom-field answers (from NERIS or another chart on this call) that differ from this chart. */
  app.get("/api/ems/reports/:id/custom-sync", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await openableReport(prisma, request, response, tenantId);
      if (!found) return;
      const { row } = found;
      response.json({ ok: true, data: await chartSyncChanges(prisma, { tenantId, incidentId: row.incidentId, payload: payloadOf(row) }) });
    } catch (error) {
      sendError(response, error, "Could not check shared fields.");
    }
  });

  app.post("/api/ems/reports/:id/custom-sync", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await openableReport(prisma, request, response, tenantId);
      if (!found) return;
      const { row, viewer } = found;
      if (!canEditReport(row, viewer)) throw new PublicError("This chart can't be edited right now, so shared fields can't be synced.");
      const changes = await chartSyncChanges(prisma, { tenantId, incidentId: row.incidentId, payload: payloadOf(row) });
      if (changes.length === 0) {
        response.json({ ok: true, data: serializeDetail(row, viewer) });
        return;
      }
      const actor = await fullNameFor(prisma, tenantId, actorOf(request));
      const payload = { ...payloadOf(row), ...Object.fromEntries(changes.map((change) => [change.key, change.sharedValue])) };
      const updated = await prisma.emsReport.update({ where: { id: row.id }, data: { payload, updatedBy: actor } });
      await logChange(prisma, tenantId, row.id, request, actor, ["shared fields synced", ...changes.map((change) => change.key)]);
      response.json({ ok: true, data: serializeDetail(updated, viewer) });
    } catch (error) {
      sendError(response, error, "Could not sync shared fields.");
    }
  });

  app.get("/api/ems/reports/:id/comments", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await openableReport(prisma, request, response, tenantId);
      if (!found) return;
      const { row } = found;
      const comments = await prisma.comment.findMany({
        where: { tenantId, ownerType: "emsReport", ownerId: row.id, deletedAt: null },
        orderBy: { createdAt: "asc" },
        take: 200,
      });
      response.json({ ok: true, data: comments.map(serializeComment) });
    } catch (error) {
      sendError(response, error, "Could not load comments.");
    }
  });

  app.post("/api/ems/reports/:id/comments", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await openableReport(prisma, request, response, tenantId);
      if (!found) return;
      const { row } = found;
      const body = text(request.body?.body, 2000);
      if (!body) throw new PublicError("Write a comment first.");
      const actor = await fullNameFor(prisma, tenantId, actorOf(request));
      const comment = await prisma.comment.create({
        data: { tenantId, ownerType: "emsReport", ownerId: row.id, body, authorUserId: request.auth?.userId ?? null, authorName: actor },
      });
      await logChange(prisma, tenantId, row.id, request, actor, ["comment"]);
      response.status(201).json({ ok: true, data: serializeComment(comment) });
    } catch (error) {
      sendError(response, error, "Could not add the comment.");
    }
  });

  /** Send to crew (15.5): texts the restock list to everyone on the chart's crew who has a sign-in account. */
  app.post("/api/ems/reports/:id/restock/send", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await openableReport(prisma, request, response, tenantId);
      if (!found) return;
      const { row } = found;
      const items = await prisma.emsListItem.findMany({
        where: { tenantId, listKey: { in: ["medications", "procedures"] }, deletedAt: null },
        select: { listKey: true, label: true, detailsJson: true },
      });
      const list = restockList(payloadOf(row), items.map((item) => ({ ...item, details: detailsOf(item) })));
      if (list.length === 0) throw new PublicError("Nothing to restock on this chart yet.");
      const crewIds = await userIdsForNames(prisma, tenantId, crewNamesOf(row));
      if (crewIds.length === 0) throw new PublicError("No one on this chart's crew has a sign-in account to text.");
      const { notified } = await notifyEvent(prisma, {
        tenantId,
        eventKey: "ems.restock",
        title: `Restock: ePCR ${row.reportNumber}`,
        body: restockLines(list),
        linkPath: `/reporting/ems/${row.id}`,
        directUserIds: crewIds,
      });
      response.json({ ok: true, data: { sent: notified, items: list.length } });
    } catch (error) {
      sendError(response, error, "Could not send the restock list.");
    }
  });

  app.get("/api/ems/reports/:id/history", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await openableReport(prisma, request, response, tenantId);
      if (!found) return;
      const { row } = found;
      const changes = await prisma.emsReportChange.findMany({
        where: { tenantId, reportId: row.id },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      response.json({
        ok: true,
        data: changes.map((change) => ({
          id: change.id,
          actorUsername: change.actorUsername,
          fieldNames: Array.isArray(change.fieldNames) ? change.fieldNames : [],
          createdAt: change.createdAt.toISOString(),
        })),
      });
    } catch (error) {
      sendError(response, error, "Could not load the report history.");
    }
  });

  // POST so names and birth dates stay out of web addresses, which hosting request logs record (9.3).
  app.post("/api/ems/patients/search", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    const body = request.body ?? {};
    const lastName = str(body.lastName).toLowerCase();
    const firstName = str(body.firstName).toLowerCase();
    const birthDate = str(body.dob);
    const excludeId = str(body.exclude);
    if (lastName.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
      response.status(400).json({ ok: false, message: "Enter the last name and date of birth to search." });
      return;
    }
    try {
      const rows = await prisma.emsReport.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { updatedAt: "desc" },
        take: MAX_LIST_RESULTS,
      });
      const viewer = await viewerFor(prisma, request, tenantId);
      const data = rows
        .filter((row) => row.id !== excludeId && canOpenReport(row, viewer))
        .map((row) => ({ row, payload: payloadOf(row) }))
        .filter(({ row, payload }) => {
          if (str(row.patientLastName).toLowerCase() !== lastName) return false;
          if (str(payload["ePatient.17"]) !== birthDate) return false;
          return !firstName || str(row.patientFirstName).toLowerCase().startsWith(firstName);
        })
        .slice(0, 10);
      for (const { row } of data) await logAccess(prisma, tenantId, request, "patient search", row);
      response.json({
        ok: true,
        data: data.map(({ row, payload }) => ({
          reportId: row.id,
          reportNumber: row.reportNumber,
          serviceDate: row.serviceDate,
          demographics: Object.fromEntries(
            Object.entries(payload).filter(
              ([key]) => key.startsWith("ePatient.") || key.startsWith("eHistory.") || key === "eExam.01",
            ),
          ),
        })),
      });
    } catch (error) {
      sendError(response, error, "Could not search patient records.");
    }
  });

  app.get("/api/ems/lists", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      await ensureDefaultLists(prisma, tenantId, actorOf(request));
      const includeDisabled = request.query?.all === "1";
      const rows = await prisma.emsListItem.findMany({
        where: { tenantId, deletedAt: null, ...(includeDisabled ? {} : { enabled: true }) },
        orderBy: [{ listKey: "asc" }, { sortOrder: "asc" }, { label: "asc" }],
      });
      const data = Object.fromEntries(EMS_LIST_KEYS.map((key) => [key, []]));
      for (const row of rows) {
        if (!data[row.listKey]) data[row.listKey] = [];
        data[row.listKey].push(serializeListItem(row));
      }
      response.json({ ok: true, data });
    } catch (error) {
      sendError(response, error, "Could not load EMS lists.");
    }
  });

  app.post("/api/ems/lists", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const item = cleanListItem(request.body);
      const actor = actorOf(request);
      const duplicate = await prisma.emsListItem.findFirst({ where: { tenantId, listKey: item.listKey, label: item.label, deletedAt: null } });
      if (duplicate) throw new PublicError("That list already has an item with this name.");
      const row = await prisma.emsListItem.create({
        data: { tenantId, ...item, enabled: item.enabled ?? true, sortOrder: item.sortOrder ?? 500, isSystem: false, createdBy: actor, updatedBy: actor },
      });
      response.json({ ok: true, data: serializeListItem(row) });
    } catch (error) {
      sendError(response, error, "Could not add the list item.");
    }
  });

  app.patch("/api/ems/lists/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const existing = await prisma.emsListItem.findFirst({ where: { id: request.params.id, tenantId, deletedAt: null } });
      if (!existing) {
        response.status(404).json({ ok: false, message: "List item not found." });
        return;
      }
      const changes = cleanListItem(request.body, true);
      delete changes.listKey;
      const row = await prisma.emsListItem.update({ where: { id: existing.id }, data: { ...changes, updatedBy: actorOf(request) } });
      response.json({ ok: true, data: serializeListItem(row) });
    } catch (error) {
      sendError(response, error, "Could not save the list item.");
    }
  });

  app.delete("/api/ems/lists/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const existing = await prisma.emsListItem.findFirst({ where: { id: request.params.id, tenantId, deletedAt: null } });
      if (!existing) {
        response.status(404).json({ ok: false, message: "List item not found." });
        return;
      }
      await prisma.emsListItem.update({ where: { id: existing.id }, data: { deletedAt: new Date(), updatedBy: actorOf(request) } });
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, "Could not remove the list item.");
    }
  });

  app.get("/api/ems/reports/:id/nemsis.xml", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await openableReport(prisma, request, response, tenantId);
      if (!found) return;
      const { row, viewer } = found;
      if (!viewer.reviewer) {
        response.status(403).json({ ok: false, message: "Only an admin can download the NEMSIS file." });
        return;
      }
      const settings = cleanSettings(detailsOf(await prisma.emsAgencySettings.findUnique({ where: { tenantId } })));
      const destinations = await destinationsFor(prisma, tenantId);
      const xml = buildNemsisXml(row, payloadOf(row), { ...settings, destinations });
      await logAccess(prisma, tenantId, request, "export", row);
      const fileName = `NEMSIS-${String(row.reportNumber).replace(/[^A-Za-z0-9-]/g, "")}.xml`;
      response.setHeader("Content-Type", "application/xml; charset=utf-8");
      response.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
      response.send(xml);
    } catch (error) {
      sendError(response, error, "Could not build the NEMSIS file.");
    }
  });

  /** Builds the report's NEMSIS XML and checks it (XSD, national and Illinois rules). Nothing is stored or sent anywhere. */
  app.post("/api/ems/reports/:id/validate", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const found = await openableReport(prisma, request, response, tenantId);
      if (!found) return;
      const { row } = found;
      await ensureDefaultLists(prisma, tenantId, actorOf(request));
      const settings = cleanSettings(detailsOf(await prisma.emsAgencySettings.findUnique({ where: { tenantId } })));
      const destinations = await destinationsFor(prisma, tenantId);
      await logAccess(prisma, tenantId, request, "check", row);
      const { issues, counts, skipped, payload: checked } = await checkReport(row, payloadOf(row), settings, validate, destinations);
      // If Settings had the IDPH code and the chart did not, write it back so the form and the next check stay aligned.
      if (str(checked["eDisposition.02"]) && str(checked["eDisposition.02"]) !== str(payloadOf(row)["eDisposition.02"])) {
        await prisma.emsReport.update({
          where: { id: row.id },
          data: { payload: { ...payloadOf(row), "eDisposition.02": checked["eDisposition.02"] }, updatedBy: actorOf(request) },
        });
      }
      response.json({
        ok: true,
        data: {
          valid: counts.error === 0,
          counts,
          skipped,
          issues: issues.slice(0, MAX_VALIDATION_ISSUES),
          truncated: issues.length > MAX_VALIDATION_ISSUES,
          checkedAt: new Date().toISOString(),
          destinationCode: str(checked["eDisposition.02"]) || undefined,
        },
      });
    } catch (error) {
      sendError(response, error, "Could not check the NEMSIS file.");
    }
  });

  registerSubmissionRoutes(app, prisma, submissionOptions);

  /** Agency demographics as a NEMSIS DEMDataSet file (EMS managers only). */
  app.get("/api/ems/dem.xml", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await hasPermission(prisma, request, "ems.manage"))) {
        response.status(403).json({ ok: false, message: "Downloading the demographics file needs the ePCR manage permission." });
        return;
      }
      const { xml } = buildDemXml(await agencySettingsFor(prisma, tenantId));
      response.setHeader("Content-Type", "application/xml; charset=utf-8");
      response.setHeader("Content-Disposition", 'attachment; filename="NEMSIS-DEM.xml"');
      response.send(xml);
    } catch (error) {
      sendError(response, error, "Could not build the demographics file.");
    }
  });

  /** Builds the demographics file and checks it (XSD and national rules). Nothing is stored or sent anywhere. */
  app.post("/api/ems/dem/validate", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await hasPermission(prisma, request, "ems.manage"))) {
        response.status(403).json({ ok: false, message: "Checking the demographics file needs the ePCR manage permission." });
        return;
      }
      const { xml, problems } = buildDemXml(await agencySettingsFor(prisma, tenantId));
      const result = await validateNemsisXml(xml, { dataset: "DEM" });
      const issues = [...problems.map((problem) => ({ level: "warning", source: "app", element: problem.element, message: problem.message, location: "" })), ...result.issues];
      const counts = { error: 0, warning: 0, info: 0 };
      for (const issue of issues) counts[issue.level] += 1;
      response.json({
        ok: true,
        data: {
          valid: counts.error === 0,
          counts,
          skipped: result.skipped,
          issues: issues.slice(0, MAX_VALIDATION_ISSUES),
          truncated: issues.length > MAX_VALIDATION_ISSUES,
          checkedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      sendError(response, error, "Could not check the demographics file.");
    }
  });

  app.get("/api/ems/settings", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const row = await prisma.emsAgencySettings.findUnique({ where: { tenantId } });
      response.json({
        ok: true,
        data: {
          ...cleanSettings(detailsOf(row)),
          memberLevels: await memberLevels(prisma, tenantId),
          nemsisImportAllowed: await importAllowedRequest(prisma, request, tenantId),
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load ePCR settings.");
    }
  });

  /** Who was on a unit at a time, from Personnel > Schedule. Read only; the chart's crew stays editable. */
  app.get("/api/ems/schedule-crew", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const unitId = text(request.query?.unit, 100);
      const at = text(request.query?.at, 40);
      if (!unitId || !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(at)) throw new PublicError("Pick a unit and a dispatch time first.");
      const levels = await memberLevels(prisma, tenantId);
      response.json({ ok: true, data: await scheduleCrew(prisma, tenantId, { unitId, at, levels }) });
    } catch (error) {
      sendError(response, error, "Could not read the schedule.");
    }
  });

  app.put("/api/ems/settings", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = isPlainObject(request.body) ? { ...request.body } : request.body;
      if (isPlainObject(body) && (body.dem === undefined || body.qm === undefined || body.fieldRules === undefined)) {
        // A save that does not mention the demographics, QM lists or field rules (for example an older page) must not erase them.
        const saved = detailsOf(await prisma.emsAgencySettings.findUnique({ where: { tenantId } }));
        if (body.dem === undefined) body.dem = saved.dem;
        if (body.qm === undefined) body.qm = saved.qm;
        if (body.fieldRules === undefined) body.fieldRules = saved.fieldRules;
      }
      const detailsJson = cleanSettings(body);
      const updatedBy = actorOf(request);
      const row = await prisma.emsAgencySettings.upsert({
        where: { tenantId },
        create: { tenantId, detailsJson, updatedBy },
        update: { detailsJson, updatedBy },
      });
      response.json({ ok: true, data: { ...cleanSettings(detailsOf(row)), memberLevels: await memberLevels(prisma, tenantId) } });
    } catch (error) {
      sendError(response, error, "Could not save ePCR settings.");
    }
  });
}
