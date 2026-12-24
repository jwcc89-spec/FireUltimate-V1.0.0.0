/**
 * Apparatus and equipment maintenance: records, types, vendors, PM schedules and the equipment registry.
 * Reads are open to any signed-in member of the department. Writes are mapped in permissionForRequest;
 * closing, reopening or changing someone else's record also needs maintenance.manage (checked here).
 */
import { notifyMaintenanceSaved } from "../notifications/maintenanceAlerts.mjs";
import { PublicError } from "../http/publicError.mjs";
import { equipmentAccess, equipmentCategories, equipmentCategory } from "../auth/equipmentAccess.mjs";
import { DEFAULT_MAINTENANCE_TYPES } from "./maintenanceDefaults.mjs";
import {
  actorOf,
  assertBelongsToTenant,
  canManage,
  decimalOrNull,
  detailsOf,
  formatDateOnly,
  fullNameFor,
  isUniqueViolation,
  oneOf,
  parseDateOnly,
  parseDecimal,
  sendError,
  tenantIdOf,
  text,
} from "./moduleHelpers.mjs";
import { cleanPartsUsed, loadRecordParts, replaceRecordParts } from "./parts.mjs";

export const OPEN_STATUSES = ["Draft", "Scheduled", "Open", "Assigned", "In Progress", "Parts Ordered"];
const CLOSED_STATUSES = ["Completed", "Cancelled"];
const RECORD_STATUSES = [...OPEN_STATUSES, ...CLOSED_STATUSES];
const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const ASSET_KINDS = ["apparatus", "equipment"];
const PERFORMED_BY_KINDS = ["personnel", "vendor"];
const TYPE_CATEGORIES = ["Preventive", "Corrective"];
const FREQUENCIES = ["", "Weekly", "Monthly", "Quarterly", "Semi-Annual", "Annual", "5 Years"];
const EQUIPMENT_STATUSES = ["In Service", "Out of Service", "Retired"];
const COMMENT_OWNER_TYPE = "maintenanceRecord";
const MAX_ATTACHMENT_CHARS = 2_000_000;
const MAX_ATTACHMENTS_TOTAL_CHARS = 3_000_000;

const PM_BASES = ["date", "engineHours", "pumpHours", "mileage"];
const FREQUENCY_MONTHS = { Monthly: 1, Quarterly: 3, "Semi-Annual": 6, Annual: 12, "5 Years": 60 };

function addFrequency(date, frequency) {
  const next = new Date(date.getTime());
  if (frequency === "Weekly") next.setUTCDate(next.getUTCDate() + 7);
  else next.setUTCMonth(next.getUTCMonth() + (FREQUENCY_MONTHS[frequency] ?? 12));
  return next;
}

const PM_FORBIDDEN_MESSAGE = "Only people who manage maintenance can log preventive maintenance tasks on a ticket.";

/** PM tasks the person completing a ticket checked as done: [{ scheduleId, reading }]. */
function cleanPmPerformed(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const rows = [];
  for (const entry of raw.slice(0, 50)) {
    const scheduleId = text(entry?.scheduleId, 60);
    if (!scheduleId || seen.has(scheduleId)) continue;
    seen.add(scheduleId);
    rows.push({ scheduleId, reading: parseDecimal(entry?.reading, "The PM reading") });
  }
  return rows;
}

/** Extra fields shown when the category is "Oil and Filter Change". The oil change readings are the ticket's readings. */
function cleanOilChange(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  return {
    oilType: text(source.oilType, 100),
    quarts: parseDecimal(source.quarts, "Quarts"),
    filterPartNumber: text(source.filterPartNumber, 100),
  };
}

/**
 * Resets the PM tasks checked on a ticket that just became Completed. Reading-based tasks take the
 * reading typed on the PM line, or else the ticket's reading for that meter.
 */
async function applyPmPerformed(tx, { tenantId, actor, assetRefs, pmPerformed, readings, completedDate }) {
  for (const entry of pmPerformed) {
    const schedule = await tx.pmSchedule.findFirst({
      where: { id: entry.scheduleId, tenantId, deletedAt: null },
    });
    if (!schedule || (schedule.assetRef && !assetRefs.includes(schedule.assetRef))) continue;
    const data = { lastServiceDate: completedDate, updatedBy: actor };
    if (schedule.trackingBasis === "date") {
      data.nextDueAt = addFrequency(completedDate, schedule.frequency);
    } else {
      const reading = entry.reading ?? readings[schedule.trackingBasis] ?? null;
      if (reading === null) {
        throw new PublicError(`Enter the reading for the PM task "${schedule.name}" before completing.`);
      }
      data.lastServiceReading = reading;
    }
    await tx.pmSchedule.updateMany({ where: { id: schedule.id, tenantId }, data });
  }
}

const READING_FIELDS = [
  ["mileage", "Mileage"],
  ["engineHours", "Engine Hours"],
  ["pumpHours", "Pump Hours"],
];

/** Odometer and hour meter readings: { mileage, engineHours, pumpHours }, each a number or null. */
function cleanReadings(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const readings = {};
  for (const [key, label] of READING_FIELDS) {
    const value = source[key];
    if (value === null || value === undefined || String(value).trim() === "") {
      readings[key] = null;
      continue;
    }
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0 || number > 10_000_000) {
      throw new PublicError(`${label} must be a number of 0 or more.`);
    }
    readings[key] = Math.round(number * 10) / 10;
  }
  return readings;
}

export function readingsOf(details) {
  return cleanReadings(details.readings);
}

/** Stored opening or completion readings, or null when the record has none. */
function snapshotOf(raw) {
  if (!raw || typeof raw !== "object") return null;
  try {
    return cleanReadings(raw);
  } catch {
    return null;
  }
}

/** "Completion Mileage (45,000) is lower than when the record was opened (45,300)" for each meter that went down. */
function belowOpeningError(opening, completion) {
  if (!opening) return null;
  const lower = READING_FIELDS.filter(
    ([key]) => opening[key] != null && completion[key] != null && completion[key] < opening[key],
  ).map(
    ([key, label]) =>
      `${label} ${Number(completion[key]).toLocaleString("en-US")} (opened at ${Number(opening[key]).toLocaleString("en-US")})`,
  );
  return lower.length > 0 ? `Completion readings can't be lower than when the record was opened: ${lower.join(", ")}.` : null;
}

/** The unit's latest known readings, for the opening snapshot of a record entered outside an inspection. */
async function latestUnitReadings(prisma, tenantId, unitRef) {
  if (!unitRef) return null;
  const unit = (await apparatusStatusFor(prisma, tenantId)).find((entry) => entry.unitId === unitRef);
  return unit ? snapshotOf(unit.readings) : null;
}

export const LABOR_TYPES = ["Comp Time", "Overtime", "On Shift"];

/**
 * Hours people spent on a ticket: who, which day, how long and the pay type. Read by the cost and down
 * time report now, and by payroll once it is built. Older lines have no workDate.
 */
export function cleanLaborHours(raw) {
  if (!Array.isArray(raw)) return [];
  const lines = [];
  for (const entry of raw.slice(0, 100)) {
    const hours = Number(entry?.hours);
    if (!Number.isFinite(hours) || hours <= 0) continue;
    if (hours > 1000) throw new PublicError("Labor hours must be 1000 or less per line.");
    const workDate = String(entry?.workDate ?? "").trim();
    lines.push({
      personName: text(entry?.personName, 200),
      workDate: workDate && parseDateOnly(workDate, "Date Worked") ? workDate : "",
      hours: Math.round(hours * 100) / 100,
      laborType: LABOR_TYPES.includes(entry?.laborType) ? entry.laborType : "On Shift",
      note: text(entry?.note, 300),
    });
  }
  return lines;
}

function scheduledDueDateError(status, dueDate) {
  if (status === "Scheduled" && !dueDate) return "Enter a Due Date to schedule this record.";
  return null;
}

/** Repair Made stays Draft until the record has a cost line, a part and an attachment. */
export function repairMadeSupportError(costs, parts, attachments) {
  const hasCost = Array.isArray(costs) && costs.some((cost) => text(cost?.description, 300) || Number(cost?.amount) > 0);
  const hasPart = Array.isArray(parts) && parts.some((part) => text(part?.partId, 60));
  const hasAttachment = Array.isArray(attachments) && attachments.length > 0;
  if (hasCost && hasPart && hasAttachment) return null;
  return "Add a cost, a part and an attachment before completing this Repair Made record.";
}

function missingReadingsError(assetKind, readings) {
  if (assetKind !== "apparatus") return null;
  if (readings.mileage === null || readings.engineHours === null) {
    return "Enter the Mileage and Engine Hours before completing this record.";
  }
  return null;
}

function parseTimestamp(value, label) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) throw new PublicError(`${label} must be a date and time.`);
  return date.toISOString();
}

// ----- Records -----

function cleanAssets(raw, assetKind) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const assets = [];
  for (const entry of raw.slice(0, 50)) {
    const ref = text(entry?.ref, 200);
    if (!ref || seen.has(ref)) continue;
    seen.add(ref);
    assets.push({ kind: assetKind, ref, label: text(entry?.label, 200) || ref });
  }
  return assets;
}

export function cleanAttachments(raw, previous, actor) {
  if (!Array.isArray(raw)) return previous;
  const previousById = new Map(previous.map((item) => [item.id, item]));
  const attachments = [];
  let total = 0;
  for (const entry of raw.slice(0, 20)) {
    const kept = entry?.id ? previousById.get(String(entry.id)) : null;
    if (kept) {
      attachments.push(kept);
      total += kept.dataUrl.length;
      continue;
    }
    const dataUrl = String(entry?.dataUrl ?? "");
    if (!dataUrl.startsWith("data:")) continue;
    if (dataUrl.length > MAX_ATTACHMENT_CHARS) {
      throw new PublicError("Each attachment must be smaller than about 1.5 MB for now.");
    }
    total += dataUrl.length;
    attachments.push({
      id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      name: text(entry?.name, 200) || "Attachment",
      type: text(entry?.type, 100),
      size: Number(entry?.size) || 0,
      dataUrl,
      addedBy: actor,
      addedAt: new Date().toISOString(),
    });
  }
  if (total > MAX_ATTACHMENTS_TOTAL_CHARS) {
    throw new PublicError("Attachments on one record must total less than about 2 MB for now.");
  }
  return attachments;
}

export function cleanCosts(raw) {
  if (!Array.isArray(raw)) return null;
  return raw.slice(0, 100).map((entry) => {
    const amount = Number(entry?.amount);
    if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000) {
      throw new PublicError("Each cost amount must be a number of 0 or more.");
    }
    return {
      description: text(entry?.description, 300),
      amount: Math.round(amount * 100) / 100,
      vendorId: text(entry?.vendorId, 60) || null,
    };
  });
}

/** Display names for this department's sign-in accounts, keyed by user id. */
async function assigneeNameMap(prisma, tenantId) {
  const [users, details] = await Promise.all([
    prisma.user.findMany({ where: { tenantId }, select: { id: true, username: true } }),
    prisma.departmentDetails.findUnique({ where: { tenantId }, select: { payloadJson: true } }),
  ]);
  const names = details?.payloadJson?.userFullNames;
  const map = new Map();
  for (const user of users) {
    const match =
      names && typeof names === "object" && !Array.isArray(names)
        ? Object.entries(names).find(([key]) => key.trim().toLowerCase() === user.username.trim().toLowerCase())
        : null;
    map.set(user.id, text(match?.[1], 200) || user.username);
  }
  return map;
}

/** One user id when the name matches exactly one person in this department; otherwise null. */
async function uniqueUserIdForName(prisma, tenantId, name) {
  const wanted = String(name ?? "").trim().toLowerCase();
  if (!wanted) return null;
  const nameByUserId = await assigneeNameMap(prisma, tenantId);
  const users = await prisma.user.findMany({ where: { tenantId }, select: { id: true, username: true } });
  const matches = [];
  for (const user of users) {
    const full = String(nameByUserId.get(user.id) ?? "").trim().toLowerCase();
    if (user.username.trim().toLowerCase() === wanted || (full && full === wanted)) matches.push(user.id);
  }
  const unique = [...new Set(matches)];
  return unique.length === 1 ? unique[0] : null;
}

/**
 * Turns the request into the stored assignee. A user id must belong to this department.
 * The display name is taken from that person's current name, not from the client.
 */
async function resolveAssignment(prisma, tenantId, body) {
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
  const requestedId = has("assignedUserId") ? text(body.assignedUserId, 60) : "";
  if (requestedId) {
    const user = await prisma.user.findFirst({
      where: { id: requestedId, tenantId },
      select: { id: true, username: true },
    });
    if (!user) throw new PublicError("The assigned person was not found.");
    return { assignedUserId: user.id, assignedTo: await fullNameFor(prisma, tenantId, user.username) };
  }
  if (has("assignedUserId") && !requestedId && !has("assignedTo")) {
    return { assignedUserId: null, assignedTo: "" };
  }
  const assignedTo = has("assignedTo") ? text(body.assignedTo, 200) : "";
  if (!assignedTo) return { assignedUserId: null, assignedTo: "" };
  return { assignedUserId: await uniqueUserIdForName(prisma, tenantId, assignedTo), assignedTo };
}

function serializeRecord(row, { includeDetail = false, nameByUserId = null } = {}) {
  const details = detailsOf(row);
  const attachments = Array.isArray(details.attachments) ? details.attachments : [];
  const costs = (row.costs ?? []).filter((cost) => !cost.deletedAt);
  const storedName = text(details.assignedTo, 200);
  const liveName = row.assignedUserId && nameByUserId ? text(nameByUserId.get(row.assignedUserId), 200) : "";
  const base = {
    id: row.id,
    recordNumber: row.recordNumber,
    assetKind: row.assetKind,
    assetRef: row.assetRef,
    assets: Array.isArray(details.assets) ? details.assets : [],
    typeId: row.typeId ?? "",
    typeName: row.type?.name ?? "",
    typeCategory: row.type?.category ?? "",
    nfpaStandard: row.type?.nfpaStandard ?? "",
    description: row.description,
    status: row.status,
    priority: row.priority,
    dueDate: formatDateOnly(row.dueDate),
    completedDate: formatDateOnly(row.completedDate),
    performedByKind: row.performedByKind,
    performedByName: row.performedByName,
    vendorId: row.vendorId ?? "",
    vendorName: row.vendor?.name ?? "",
    outOfService: row.outOfService,
    outOfServiceAt: text(details.outOfServiceAt, 40),
    completedAt: text(details.completedAt, 40),
    assignedUserId: row.assignedUserId ?? "",
    assignedTo: liveName || storedName,
    readings: readingsOf(details),
    openedAt: text(details.openedAt, 40) || row.createdAt.toISOString(),
    openedByName: text(details.openedByName, 200) || row.createdBy,
    openReadings: snapshotOf(details.openReadings),
    completedReadings: snapshotOf(details.completedReadings) ?? (row.status === "Completed" ? readingsOf(details) : null),
    source: details.source && typeof details.source === "object" ? details.source : null,
    pmPerformed: cleanPmPerformed(details.pmPerformed),
    oilChange: cleanOilChange(details.oilChange),
    location: text(details.location, 200),
    locationDetails: text(details.locationDetails, 300),
    laborHours: cleanLaborHours(details.laborHours),
    costTotal: costs.reduce((sum, cost) => sum + Number(cost.amount), 0),
    costLines: costs.map((cost) => ({ amount: Number(cost.amount), vendorId: cost.vendorId ?? "" })),
    attachmentCount: attachments.length,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
  };
  if (!includeDetail) return base;
  return {
    ...base,
    costs: costs.map((cost) => ({
      id: cost.id,
      description: cost.description,
      amount: Number(cost.amount),
      vendorId: cost.vendorId ?? "",
    })),
    attachments,
  };
}

const RECORD_INCLUDE = {
  type: { select: { name: true, category: true, nfpaStandard: true } },
  vendor: { select: { name: true } },
  costs: { where: { deletedAt: null }, select: { id: true, amount: true, description: true, vendorId: true, deletedAt: true } },
};

async function nextRecordNumber(prisma, tenantId) {
  const prefix = `${String(new Date().getUTCFullYear()).slice(-2)}-`;
  const last = await prisma.maintenanceRecord.findFirst({
    where: { tenantId, recordNumber: { startsWith: prefix } },
    orderBy: { recordNumber: "desc" },
    select: { recordNumber: true },
  });
  const lastNumber = last ? Number.parseInt(last.recordNumber.slice(prefix.length), 10) || 0 : 0;
  return `${prefix}${String(lastNumber + 1).padStart(4, "0")}`;
}

function closeRequirementsError(status, performedByKind, performedByName, vendorId) {
  if (status !== "Completed") return null;
  if (performedByKind === "vendor" ? !vendorId : !performedByName) {
    return "Enter who performed the work before completing this record.";
  }
  return null;
}

/**
 * Keeps the Equipment List status in step with Out of Service on equipment maintenance records.
 * Marking a record OOS sets the item Out of Service. Clearing OOS (or closing the last OOS ticket)
 * puts it back In Service only when no other open OOS ticket still points at it. Retired is left alone.
 */
async function syncEquipmentStatus(tx, { tenantId, assetKind, assetRefs, outOfService, actor }) {
  if (assetKind !== "equipment") return;
  const ids = [...new Set((assetRefs ?? []).map((ref) => text(ref, 60)).filter(Boolean))];
  if (ids.length === 0) return;
  if (outOfService) {
    await tx.equipment.updateMany({
      where: { tenantId, deletedAt: null, id: { in: ids }, status: { not: "Retired" } },
      data: { status: "Out of Service", updatedBy: actor },
    });
    return;
  }
  const openOos = await tx.maintenanceRecord.findMany({
    where: { tenantId, deletedAt: null, assetKind: "equipment", outOfService: true, status: { in: OPEN_STATUSES } },
    select: { assetRef: true, detailsJson: true },
  });
  const stillDown = new Set();
  for (const row of openOos) {
    if (row.assetRef) stillDown.add(row.assetRef);
    const assets = detailsOf(row).assets;
    if (Array.isArray(assets)) for (const asset of assets) if (asset?.ref) stillDown.add(asset.ref);
  }
  const clearIds = ids.filter((id) => !stillDown.has(id));
  if (clearIds.length === 0) return;
  await tx.equipment.updateMany({
    where: { tenantId, deletedAt: null, id: { in: clearIds }, status: "Out of Service" },
    data: { status: "In Service", updatedBy: actor },
  });
}

async function loadCommentsFor(prisma, tenantId, recordId) {
  const rows = await prisma.comment.findMany({
    where: { tenantId, ownerType: COMMENT_OWNER_TYPE, ownerId: recordId, deletedAt: null },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    authorName: row.authorName,
    createdAt: row.createdAt.toISOString(),
  }));
}

/** One row per apparatus that has maintenance or inspection history. Units with no history are In Service. */
export async function apparatusStatusFor(prisma, tenantId) {
  const rows = await prisma.maintenanceRecord.findMany({
    where: { tenantId, deletedAt: null, assetKind: "apparatus" },
    include: { type: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
  const units = new Map();
  const unitFor = (ref) => {
    if (!units.has(ref)) {
      units.set(ref, {
        unitId: ref,
        status: "In Service",
        outOfServiceSince: "",
        outOfServiceRecordId: "",
        outOfServiceRecordNumber: "",
        outOfServiceReason: "",
        openRecords: 0,
        openDeficiencies: 0,
        readings: { mileage: null, engineHours: null, pumpHours: null, generatorHours: null, recordedAt: "" },
      });
    }
    return units.get(ref);
  };
  const applyReadings = (unit, readings, readAt) => {
    for (const key of ["mileage", "engineHours", "pumpHours", "generatorHours"]) {
      if (readings[key] === undefined) continue;
      const timeKey = `${key}At`;
      if (readings[key] !== null && readAt >= (unit.readings[timeKey] ?? "")) {
        unit.readings[key] = readings[key];
        unit.readings[timeKey] = readAt;
        if (readAt > unit.readings.recordedAt) unit.readings.recordedAt = readAt;
      }
    }
  };
  for (const row of rows) {
    const details = detailsOf(row);
    const refs = (Array.isArray(details.assets) ? details.assets : []).map((asset) => text(asset?.ref, 200)).filter(Boolean);
    const open = OPEN_STATUSES.includes(row.status);
    const readings = readingsOf(details);
    const readAt = text(details.completedAt, 40) || row.updatedAt.toISOString();
    for (const ref of refs) {
      const unit = unitFor(ref);
      if (open) {
        unit.openRecords += 1;
        if (row.type?.name === "Deficiency") unit.openDeficiencies += 1;
        if (row.outOfService) {
          const since = text(details.outOfServiceAt, 40) || row.createdAt.toISOString();
          if (!unit.outOfServiceSince || since < unit.outOfServiceSince) {
            unit.status = "Out of Service";
            unit.outOfServiceSince = since;
            unit.outOfServiceRecordId = row.id;
            unit.outOfServiceRecordNumber = row.recordNumber;
            unit.outOfServiceReason = text(row.description, 200);
          }
        }
      }
      applyReadings(unit, readings, readAt);
    }
  }
  const inspections = await prisma.checklistSubmission.findMany({
    where: { tenantId, deletedAt: null, subjectKind: { in: ["apparatus", "rigcheck"] }, status: { not: "Draft" } },
    select: { subjectRef: true, detailsJson: true, createdAt: true },
  });
  for (const inspection of inspections) {
    const ref = text(inspection.subjectRef, 200);
    const details = detailsOf(inspection);
    const generator = Number(details.readings?.generatorHours);
    const readings = {
      ...readingsOf(details),
      generatorHours: details.readings?.generatorHours != null && Number.isFinite(generator) ? generator : null,
    };
    if (ref) applyReadings(unitFor(ref), readings, inspection.createdAt.toISOString());
  }
  return Array.from(units.values()).map((unit) => ({
    ...unit,
    readings: {
      mileage: unit.readings.mileage,
      engineHours: unit.readings.engineHours,
      pumpHours: unit.readings.pumpHours,
      generatorHours: unit.readings.generatorHours,
      recordedAt: unit.readings.recordedAt,
    },
  }));
}

function formatReadingsLine(readings) {
  const parts = READING_FIELDS.filter(([key]) => readings?.[key] != null).map(
    ([key, label]) => `${label} ${Number(readings[key]).toLocaleString("en-US")}`,
  );
  return parts.length > 0 ? parts.join(" · ") : "none entered";
}

/**
 * Work order raised from an apparatus inspection. Repair Needed opens a record for maintenance to work.
 * Repair Made records the crew's fix. Costs, parts and an attachment are optional on the inspection; without
 * all three the record stays Draft. Both stamp who opened it, when, and the inspection's readings, and start
 * the comment trail with where the record came from.
 */
export async function createInspectionWorkOrder(prisma, request, input) {
  const tenantId = request.tenant?.id;
  const actor = actorOf(request);
  const actorName = await fullNameFor(prisma, tenantId, actor);
  const repairMade = input.result === "O";
  const now = new Date();
  const readings = input.assetKind === "apparatus" ? cleanReadings(input.readings) : { mileage: null, engineHours: null, pumpHours: null };
  const assets = [{ kind: input.assetKind, ref: input.asset.ref, label: input.asset.label || input.asset.ref }];
  const workOrder = input.workOrder;
  const costs = repairMade ? cleanCosts(workOrder.costs) ?? [] : [];
  const partsUsed = repairMade ? cleanPartsUsed(workOrder.parts) ?? [] : [];
  const attachments = repairMade ? cleanAttachments(workOrder.attachments, [], actor) : [];
  for (const cost of costs) await assertBelongsToTenant(prisma, "vendor", cost.vendorId, tenantId, "The cost vendor");
  const repairComplete = repairMade && !repairMadeSupportError(costs, partsUsed, attachments);
  const description = repairMade
    ? `${input.itemLabel}: ${workOrder.problem}\nRepair made: ${workOrder.repair}`
    : `${input.itemLabel}: ${workOrder.description}`;
  const details = {
    assets,
    assignedTo: "",
    readings,
    openedAt: now.toISOString(),
    openedByName: actorName,
    openReadings: input.assetKind === "apparatus" ? readings : null,
    completedReadings: repairComplete && input.assetKind === "apparatus" ? readings : null,
    source: {
      kind: "inspection",
      result: input.result,
      submissionId: input.submissionId,
      submissionNumber: input.submissionNumber,
      itemId: input.itemId,
      itemLabel: input.itemLabel,
    },
    pmPerformed: [],
    oilChange: cleanOilChange({}),
    outOfServiceAt: !repairMade && workOrder.outOfService ? now.toISOString() : "",
    completedAt: repairComplete ? now.toISOString() : "",
    location: "",
    locationDetails: "",
    laborHours: repairMade
      ? cleanLaborHours([
          {
            personName: workOrder.performedBy,
            workDate: formatDateOnly(input.completedOn),
            hours: workOrder.laborHours,
            laborType: workOrder.laborType,
            note: `Repair made during inspection ${input.submissionNumber}`,
          },
        ])
      : [],
    attachments,
  };
  let created = null;
  for (let attempt = 0; attempt < 3 && !created; attempt += 1) {
    const recordNumber = await nextRecordNumber(prisma, tenantId);
    try {
      created = await prisma.$transaction(async (tx) => {
        const row = await tx.maintenanceRecord.create({
          data: {
            tenantId,
            recordNumber,
            assetKind: input.assetKind,
            assetRef: input.asset.ref,
            typeId: input.typeId || null,
            description: text(description, 4000),
            status: repairMade ? (repairComplete ? "Completed" : "Draft") : "Open",
            priority: repairMade ? "Medium" : oneOf(workOrder.priority, PRIORITIES, "Medium"),
            completedDate: repairComplete ? input.completedOn : null,
            performedByKind: "personnel",
            performedByName: repairMade ? workOrder.performedBy : "",
            outOfService: !repairMade && workOrder.outOfService === true,
            detailsJson: details,
            createdBy: actor,
            updatedBy: actor,
            costs: {
              create: costs.map((cost) => ({ ...cost, tenantId, createdBy: actor, updatedBy: actor })),
            },
          },
          include: RECORD_INCLUDE,
        });
        if (partsUsed.length > 0) {
          await replaceRecordParts(tx, { tenantId, recordId: row.id, actor, partsUsed });
        }
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error) || attempt === 2) throw error;
    }
  }
  const unitText = input.unitLabel ? ` of ${input.unitLabel}` : "";
  const opening = input.assetKind === "apparatus" ? ` Readings at opening: ${formatReadingsLine(readings)}.` : "";
  const body = repairMade
    ? `Repair made during inspection ${input.submissionNumber}${unitText} (${input.itemLabel}), documented by ${actorName}. Performed by ${workOrder.performedBy}, ${workOrder.laborHours} labor hours.${opening}${repairComplete ? "" : " Saved as Draft until a cost, a part and an attachment are added."}`
    : `Opened from inspection ${input.submissionNumber}${unitText} (${input.itemLabel}) by ${actorName}.${opening}`;
  await prisma.comment.create({
    data: {
      tenantId,
      ownerType: COMMENT_OWNER_TYPE,
      ownerId: created.id,
      body,
      authorUserId: request.auth?.userId ?? null,
      authorName: actorName,
    },
  });
  if (input.assetKind === "equipment" && created.outOfService) {
    await syncEquipmentStatus(prisma, { tenantId, assetKind: "equipment", assetRefs: [input.asset.ref], outOfService: true, actor });
  }
  await notifyMaintenanceSaved(prisma, request, { before: null, after: created });
  return created;
}

/** Notes on an open record that a crew reported fixing it during an inspection. Maintenance still closes it. */
export async function noteRepairOnOpenRecord(prisma, request, { recordId, submissionNumber, newRecordNumber }) {
  const tenantId = request.tenant?.id;
  const actor = actorOf(request);
  const actorName = await fullNameFor(prisma, tenantId, actor);
  await prisma.comment.create({
    data: {
      tenantId,
      ownerType: COMMENT_OWNER_TYPE,
      ownerId: recordId,
      body: `${actorName} reported this repaired during inspection ${submissionNumber} (see ${newRecordNumber}). Close this record once confirmed.`,
      authorUserId: request.auth?.userId ?? null,
      authorName: actorName,
    },
  });
}

function recordRefs(row) {
  const assets = detailsOf(row).assets;
  return [row.assetRef, ...(Array.isArray(assets) ? assets.map((asset) => asset?.ref) : [])].filter(Boolean);
}

/**
 * Who can see and manage a record. Apparatus records: everyone sees them; maintenance.manage manages.
 * Equipment records follow the items' groups: seen with any item's view key, managed only with every item's manage key.
 */
async function recordRights(prisma, request, tenantId, assetKind, refs, cache = {}) {
  if (assetKind !== "equipment") {
    cache.maintenance ??= await canManage(prisma, request);
    return { view: true, manage: cache.maintenance };
  }
  cache.equipment ??= await equipmentAccess(prisma, request);
  const categoryById = cache.categories ?? (await equipmentCategories(prisma, tenantId, refs));
  const categories = refs.length > 0 ? refs.map((ref) => categoryById.get(ref) ?? "equipment") : ["equipment"];
  return {
    view: categories.some((category) => cache.equipment.canView(category)),
    manage: categories.every((category) => cache.equipment.canManage(category)),
  };
}

function forbid(response, message) {
  response.status(403).json({ ok: false, code: "FORBIDDEN", message });
}

const EQUIPMENT_RECORD_FORBIDDEN =
  "Only the people who manage that equipment group (Equipment, Hose or SCBA) can close, reopen or delete its records, or change someone else's.";

function registerRecordRoutes(app, prisma) {
  app.get("/api/maintenance/records", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const assetKind = ASSET_KINDS.includes(String(request.query.assetKind)) ? String(request.query.assetKind) : null;
      const rows = await prisma.maintenanceRecord.findMany({
        where: { tenantId, deletedAt: null, ...(assetKind ? { assetKind } : {}) },
        include: RECORD_INCLUDE,
        orderBy: { createdAt: "desc" },
      });
      const equipmentRefs = rows.filter((row) => row.assetKind === "equipment").flatMap(recordRefs);
      const cache = { categories: await equipmentCategories(prisma, tenantId, equipmentRefs) };
      const visible = [];
      for (const row of rows) {
        const rights = await recordRights(prisma, request, tenantId, row.assetKind, recordRefs(row), cache);
        if (rights.view) visible.push({ row, canManage: rights.manage });
      }
      const nameByUserId = await assigneeNameMap(prisma, tenantId);
      response.json({ ok: true, data: visible.map(({ row, canManage: manage }) => ({ ...serializeRecord(row, { nameByUserId }), canManage: manage })) });
    } catch (error) {
      sendError(response, error, "Could not load maintenance records.");
    }
  });

  /**
   * Current status of each apparatus, worked out from maintenance records: out of service while an open
   * record is marked Out of Service. Display boards and dashboards should read status from here.
   */
  app.get("/api/maintenance/apparatus-status", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      response.json({ ok: true, data: await apparatusStatusFor(prisma, tenantId) });
    } catch (error) {
      sendError(response, error, "Could not load apparatus status.");
    }
  });

  app.get("/api/maintenance/records/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const row = await prisma.maintenanceRecord.findFirst({
        where: { id: request.params.id, tenantId, deletedAt: null },
        include: RECORD_INCLUDE,
      });
      if (!row) {
        response.status(404).json({ ok: false, message: "Maintenance record not found." });
        return;
      }
      const rights = await recordRights(prisma, request, tenantId, row.assetKind, recordRefs(row));
      if (!rights.view) return forbid(response, "You don't have access to that equipment group's records.");
      const comments = await loadCommentsFor(prisma, tenantId, row.id);
      const parts = await loadRecordParts(prisma, tenantId, row.id);
      const nameByUserId = await assigneeNameMap(prisma, tenantId);
      response.json({
        ok: true,
        data: { ...serializeRecord(row, { includeDetail: true, nameByUserId }), canManage: rights.manage, comments, parts },
      });
    } catch (error) {
      sendError(response, error, "Could not load the maintenance record.");
    }
  });

  app.post("/api/maintenance/records", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = request.body ?? {};
      const actor = actorOf(request);
      const assetKind = oneOf(body.assetKind, ASSET_KINDS, "apparatus");
      const status = oneOf(body.status, RECORD_STATUSES, "Open");
      const rights = await recordRights(prisma, request, tenantId, assetKind, cleanAssets(body.assets, assetKind).map((asset) => asset.ref));
      if (!rights.view) return forbid(response, "You don't have access to that equipment group.");
      if (CLOSED_STATUSES.includes(status) && !rights.manage) {
        return forbid(response, assetKind === "equipment" ? EQUIPMENT_RECORD_FORBIDDEN : "Only people who manage maintenance can close a record.");
      }
      if (cleanPmPerformed(body.pmPerformed).length > 0 && !rights.manage) {
        return forbid(response, PM_FORBIDDEN_MESSAGE);
      }
      const typeId = text(body.typeId, 60) || null;
      const vendorId = text(body.vendorId, 60) || null;
      await assertBelongsToTenant(prisma, "maintenanceType", typeId, tenantId, "The category");
      await assertBelongsToTenant(prisma, "vendor", vendorId, tenantId, "The vendor");
      const assets = cleanAssets(body.assets, assetKind);
      const costs = cleanCosts(body.costs) ?? [];
      const partsUsed = cleanPartsUsed(body.parts) ?? [];
      for (const cost of costs) await assertBelongsToTenant(prisma, "vendor", cost.vendorId, tenantId, "The cost vendor");
      const performedByKind = oneOf(body.performedByKind, PERFORMED_BY_KINDS, "personnel");
      const performedByName = text(body.performedByName, 200);
      const closeError = closeRequirementsError(status, performedByKind, performedByName, vendorId);
      if (closeError) throw new PublicError(closeError);
      const dueDate = parseDateOnly(body.dueDate, "Due Date");
      const scheduleError = scheduledDueDateError(status, dueDate);
      if (scheduleError) throw new PublicError(scheduleError);
      const completing = status === "Completed";
      const readings = cleanReadings(body.readings);
      const readingsError = completing ? missingReadingsError(assetKind, readings) : null;
      if (readingsError) throw new PublicError(readingsError);
      const completedDate = completing
        ? parseDateOnly(body.completedDate, "Completed Date") ?? parseDateOnly(new Date().toISOString().slice(0, 10), "Completed Date")
        : null;
      const outOfService = body.outOfService === true;
      const assignment = await resolveAssignment(prisma, tenantId, body);
      const openReadings = assetKind === "apparatus" ? await latestUnitReadings(prisma, tenantId, assets[0]?.ref) : null;
      const openingError = completing ? belowOpeningError(openReadings, readings) : null;
      if (openingError) throw new PublicError(openingError);
      const details = {
        assets,
        assignedTo: assignment.assignedTo,
        readings,
        openedAt: new Date().toISOString(),
        openedByName: await fullNameFor(prisma, tenantId, actor),
        openReadings,
        completedReadings: completing ? readings : null,
        pmPerformed: cleanPmPerformed(body.pmPerformed),
        oilChange: cleanOilChange(body.oilChange),
        outOfServiceAt: outOfService ? parseTimestamp(body.outOfServiceAt, "Taken Out of Service") || new Date().toISOString() : "",
        completedAt: completing ? new Date().toISOString() : "",
        location: text(body.location, 200),
        locationDetails: text(body.locationDetails, 300),
        laborHours: cleanLaborHours(body.laborHours),
        attachments: cleanAttachments(body.attachments, [], actor),
      };

      let created = null;
      for (let attempt = 0; attempt < 3 && !created; attempt += 1) {
        const recordNumber = await nextRecordNumber(prisma, tenantId);
        try {
          created = await prisma.$transaction(async (tx) => {
            const row = await tx.maintenanceRecord.create({
            data: {
              tenantId,
              recordNumber,
              assetKind,
              assetRef: assets[0]?.ref ?? "",
              typeId,
              description: text(body.description, 4000),
              status,
              priority: oneOf(body.priority, PRIORITIES, "Medium"),
              dueDate,
              completedDate,
              performedByKind,
              performedByName,
              vendorId,
              outOfService,
              assignedUserId: assignment.assignedUserId,
              detailsJson: details,
              createdBy: actor,
              updatedBy: actor,
              costs: {
                create: costs.map((cost) => ({ ...cost, tenantId, createdBy: actor, updatedBy: actor })),
              },
            },
            include: RECORD_INCLUDE,
            });
            if (partsUsed.length > 0) {
              await replaceRecordParts(tx, { tenantId, recordId: row.id, actor, partsUsed });
            }
            if (completing) {
              await applyPmPerformed(tx, {
                tenantId,
                actor,
                assetRefs: assets.map((asset) => asset.ref),
                pmPerformed: details.pmPerformed,
                readings,
                completedDate,
              });
            }
            if (outOfService) {
              await syncEquipmentStatus(tx, {
                tenantId,
                assetKind,
                assetRefs: assets.map((asset) => asset.ref),
                outOfService: OPEN_STATUSES.includes(status),
                actor,
              });
            }
            return row;
          });
        } catch (error) {
          if (!isUniqueViolation(error) || attempt === 2) throw error;
        }
      }
      await notifyMaintenanceSaved(prisma, request, { before: null, after: created });
      const parts = await loadRecordParts(prisma, tenantId, created.id);
      const nameByUserId = await assigneeNameMap(prisma, tenantId);
      response.status(201).json({ ok: true, data: { ...serializeRecord(created, { includeDetail: true, nameByUserId }), comments: [], parts } });
    } catch (error) {
      sendError(response, error, "Could not save the maintenance record.");
    }
  });

  app.patch("/api/maintenance/records/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = request.body ?? {};
      const actor = actorOf(request);
      const existing = await prisma.maintenanceRecord.findFirst({
        where: { id: request.params.id, tenantId, deletedAt: null },
      });
      if (!existing) {
        response.status(404).json({ ok: false, message: "Maintenance record not found." });
        return;
      }
      const status = body.status === undefined ? existing.status : oneOf(body.status, RECORD_STATUSES, existing.status);
      const wasClosed = CLOSED_STATUSES.includes(existing.status);
      const closing = CLOSED_STATUSES.includes(status) && status !== existing.status;
      const completingNow = status === "Completed" && existing.status !== "Completed";
      const ownRecord = existing.createdBy === actor;
      const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
      const refs = [...recordRefs(existing), ...(has("assets") ? cleanAssets(body.assets, existing.assetKind).map((asset) => asset.ref) : [])];
      const rights = await recordRights(prisma, request, tenantId, existing.assetKind, refs);
      if (!rights.view) return forbid(response, "You don't have access to that equipment group's records.");
      if ((wasClosed || closing || !ownRecord) && !rights.manage) {
        return forbid(
          response,
          existing.assetKind === "equipment"
            ? `${EQUIPMENT_RECORD_FORBIDDEN} You can still add a comment.`
            : "Only people who manage maintenance can close or reopen a record, or change someone else's record. You can still add a comment.",
        );
      }

      const previousDetails = detailsOf(existing);
      const data = { status, updatedBy: actor };
      if (has("typeId")) {
        data.typeId = text(body.typeId, 60) || null;
        await assertBelongsToTenant(prisma, "maintenanceType", data.typeId, tenantId, "The category");
      }
      if (has("vendorId")) {
        data.vendorId = text(body.vendorId, 60) || null;
        await assertBelongsToTenant(prisma, "vendor", data.vendorId, tenantId, "The vendor");
      }
      if (has("description")) data.description = text(body.description, 4000);
      if (has("priority")) data.priority = oneOf(body.priority, PRIORITIES, existing.priority);
      if (has("dueDate")) data.dueDate = parseDateOnly(body.dueDate, "Due Date");
      if (has("completedDate")) data.completedDate = parseDateOnly(body.completedDate, "Completed Date");
      if (has("performedByKind")) data.performedByKind = oneOf(body.performedByKind, PERFORMED_BY_KINDS, existing.performedByKind);
      if (has("performedByName")) data.performedByName = text(body.performedByName, 200);
      if (has("outOfService")) data.outOfService = body.outOfService === true;

      const nextDetails = { ...previousDetails };
      if (has("assets")) {
        nextDetails.assets = cleanAssets(body.assets, existing.assetKind);
        data.assetRef = nextDetails.assets[0]?.ref ?? "";
      }
      if (has("assignedUserId") || has("assignedTo")) {
        const assignment = await resolveAssignment(prisma, tenantId, body);
        data.assignedUserId = assignment.assignedUserId;
        nextDetails.assignedTo = assignment.assignedTo;
      }
      if (has("readings")) nextDetails.readings = cleanReadings(body.readings);
      if (has("pmPerformed")) {
        const nextPm = cleanPmPerformed(body.pmPerformed);
        const pmChanged = JSON.stringify(nextPm) !== JSON.stringify(cleanPmPerformed(previousDetails.pmPerformed));
        if (pmChanged && !rights.manage) return forbid(response, PM_FORBIDDEN_MESSAGE);
        nextDetails.pmPerformed = nextPm;
      }
      if (has("oilChange")) nextDetails.oilChange = cleanOilChange(body.oilChange);
      if (completingNow) {
        const readingsError = missingReadingsError(existing.assetKind, readingsOf(nextDetails));
        if (readingsError) throw new PublicError(readingsError);
        const openingError = belowOpeningError(snapshotOf(previousDetails.openReadings), readingsOf(nextDetails));
        if (openingError) throw new PublicError(openingError);
        nextDetails.completedReadings = readingsOf(nextDetails);
      } else if (status === "Completed" && has("readings")) {
        nextDetails.completedReadings = readingsOf(nextDetails);
      }
      if (has("outOfServiceAt")) nextDetails.outOfServiceAt = parseTimestamp(body.outOfServiceAt, "Taken Out of Service");
      const outOfService = data.outOfService ?? existing.outOfService;
      if (outOfService && !nextDetails.outOfServiceAt) nextDetails.outOfServiceAt = new Date().toISOString();
      if (!outOfService && has("outOfService")) nextDetails.outOfServiceAt = "";
      if (completingNow) {
        nextDetails.completedAt = new Date().toISOString();
        data.completedDate =
          parseDateOnly(body.completedDate, "Completed Date") ??
          parseDateOnly(new Date().toISOString().slice(0, 10), "Completed Date");
      } else if (wasClosed && OPEN_STATUSES.includes(status)) {
        nextDetails.completedAt = "";
        nextDetails.completedReadings = null;
        data.completedDate = null;
      }
      if (has("location")) nextDetails.location = text(body.location, 200);
      if (has("locationDetails")) nextDetails.locationDetails = text(body.locationDetails, 300);
      if (has("laborHours")) nextDetails.laborHours = cleanLaborHours(body.laborHours);
      if (has("attachments")) {
        const previousAttachments = Array.isArray(previousDetails.attachments) ? previousDetails.attachments : [];
        nextDetails.attachments = cleanAttachments(body.attachments, previousAttachments, actor);
      }
      data.detailsJson = nextDetails;

      const closeError = closeRequirementsError(
        status,
        data.performedByKind ?? existing.performedByKind,
        data.performedByName ?? existing.performedByName,
        data.vendorId === undefined ? existing.vendorId : data.vendorId,
      );
      if (closeError) throw new PublicError(closeError);
      const scheduleError = scheduledDueDateError(status, has("dueDate") ? data.dueDate : existing.dueDate);
      if (scheduleError) throw new PublicError(scheduleError);

      const partsUsed = cleanPartsUsed(body.parts);
      const costs = cleanCosts(body.costs);
      if (costs) {
        for (const cost of costs) await assertBelongsToTenant(prisma, "vendor", cost.vendorId, tenantId, "The cost vendor");
      }
      if (completingNow && previousDetails.source?.kind === "inspection" && previousDetails.source?.result === "O") {
        const supportCosts =
          costs ??
          (await prisma.maintenanceCost.findMany({
            where: { tenantId, recordId: existing.id, deletedAt: null },
            select: { description: true, amount: true },
          }));
        const supportParts = partsUsed ?? (await loadRecordParts(prisma, tenantId, existing.id));
        const supportAttachments = Array.isArray(nextDetails.attachments) ? nextDetails.attachments : [];
        const supportError = repairMadeSupportError(supportCosts, supportParts, supportAttachments);
        if (supportError) throw new PublicError(supportError);
      }
      const now = new Date();
      const updated = await prisma.$transaction(async (tx) => {
        if (costs) {
          await tx.maintenanceCost.updateMany({
            where: { tenantId, recordId: existing.id, deletedAt: null },
            data: { deletedAt: now, updatedBy: actor },
          });
          if (costs.length > 0) {
            await tx.maintenanceCost.createMany({
              data: costs.map((cost) => ({ ...cost, tenantId, recordId: existing.id, createdBy: actor, updatedBy: actor })),
            });
          }
        }
        await tx.maintenanceRecord.updateMany({ where: { id: existing.id, tenantId }, data });
        if (partsUsed) await replaceRecordParts(tx, { tenantId, recordId: existing.id, actor, partsUsed });
        if (completingNow) {
          await applyPmPerformed(tx, {
            tenantId,
            actor,
            assetRefs: [
              data.assetRef ?? existing.assetRef,
              ...(Array.isArray(nextDetails.assets) ? nextDetails.assets.map((asset) => asset?.ref) : []),
            ].filter(Boolean),
            pmPerformed: cleanPmPerformed(nextDetails.pmPerformed),
            readings: readingsOf(nextDetails),
            completedDate: data.completedDate,
          });
        }
        const assetRefs = [
          data.assetRef ?? existing.assetRef,
          ...(Array.isArray(nextDetails.assets) ? nextDetails.assets.map((asset) => asset?.ref) : []),
        ].filter(Boolean);
        await syncEquipmentStatus(tx, {
          tenantId,
          assetKind: existing.assetKind,
          assetRefs,
          outOfService: Boolean(outOfService) && OPEN_STATUSES.includes(status),
          actor,
        });
        return tx.maintenanceRecord.findFirst({ where: { id: existing.id, tenantId }, include: RECORD_INCLUDE });
      });
      await notifyMaintenanceSaved(prisma, request, { before: existing, after: updated });
      const comments = await loadCommentsFor(prisma, tenantId, existing.id);
      const parts = await loadRecordParts(prisma, tenantId, existing.id);
      const nameByUserId = await assigneeNameMap(prisma, tenantId);
      response.json({ ok: true, data: { ...serializeRecord(updated, { includeDetail: true, nameByUserId }), comments, parts } });
    } catch (error) {
      sendError(response, error, "Could not save the maintenance record.");
    }
  });

  app.delete("/api/maintenance/records/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const existing = await prisma.maintenanceRecord.findFirst({ where: { id: request.params.id, tenantId, deletedAt: null } });
      if (!existing) {
        response.status(404).json({ ok: false, message: "Maintenance record not found." });
        return;
      }
      const rights = await recordRights(prisma, request, tenantId, existing.assetKind, recordRefs(existing));
      if (!rights.manage) {
        return forbid(response, existing.assetKind === "equipment" ? EQUIPMENT_RECORD_FORBIDDEN : "Only people who manage maintenance can delete a record.");
      }
      await prisma.maintenanceRecord.updateMany({
        where: { id: existing.id, tenantId, deletedAt: null },
        data: { deletedAt: new Date(), updatedBy: actorOf(request) },
      });
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, "Could not delete the maintenance record.");
    }
  });

  app.post("/api/maintenance/records/:id/comments", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = text(request.body?.body, 4000);
      if (!body) throw new PublicError("Type a comment first.");
      const record = await prisma.maintenanceRecord.findFirst({
        where: { id: request.params.id, tenantId, deletedAt: null },
        select: { id: true, assetKind: true, assetRef: true, detailsJson: true },
      });
      if (!record) {
        response.status(404).json({ ok: false, message: "Maintenance record not found." });
        return;
      }
      const rights = await recordRights(prisma, request, tenantId, record.assetKind, recordRefs(record));
      if (!rights.view) return forbid(response, "You don't have access to that equipment group's records.");
      const username = actorOf(request);
      const row = await prisma.comment.create({
        data: {
          tenantId,
          ownerType: COMMENT_OWNER_TYPE,
          ownerId: record.id,
          body,
          authorUserId: request.auth?.userId ?? null,
          authorName: await fullNameFor(prisma, tenantId, username),
        },
      });
      response.status(201).json({
        ok: true,
        data: { id: row.id, body: row.body, authorName: row.authorName, createdAt: row.createdAt.toISOString() },
      });
    } catch (error) {
      sendError(response, error, "Could not save the comment.");
    }
  });
}

// ----- Types -----

function serializeType(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    nfpaStandard: row.nfpaStandard,
    defaultFrequency: row.defaultFrequency,
    description: row.description,
    isSystem: row.isSystem,
    enabled: row.enabled,
  };
}

/** Adds any default type the department doesn't have a row for yet, so new defaults reach existing departments. */
async function ensureDefaultTypes(prisma, tenantId) {
  const existing = await prisma.maintenanceType.findMany({ where: { tenantId }, select: { name: true } });
  const names = new Set(existing.map((row) => row.name.trim().toLowerCase()));
  const missing = DEFAULT_MAINTENANCE_TYPES.filter((item) => !names.has(item.name.toLowerCase()));
  if (missing.length === 0) return;
  await prisma.maintenanceType.createMany({
    data: missing.map((item) => ({
      tenantId,
      name: item.name,
      category: item.category,
      nfpaStandard: item.nfpaStandard ?? "",
      defaultFrequency: item.defaultFrequency ?? "",
      description: item.description ?? "",
      isSystem: true,
      enabled: true,
      createdBy: "system",
      updatedBy: "system",
    })),
    skipDuplicates: true,
  });
}

function typeFieldsFrom(body, { allowName }) {
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
  const data = {};
  if (allowName && has("name")) data.name = text(body.name, 120);
  if (has("category")) data.category = oneOf(body.category, TYPE_CATEGORIES, "Preventive");
  if (has("nfpaStandard")) data.nfpaStandard = text(body.nfpaStandard, 60);
  if (has("defaultFrequency")) data.defaultFrequency = oneOf(body.defaultFrequency, FREQUENCIES, "");
  if (has("description")) data.description = text(body.description, 300);
  if (has("enabled")) data.enabled = body.enabled === true;
  return data;
}

function registerTypeRoutes(app, prisma) {
  app.get("/api/maintenance/types", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      await ensureDefaultTypes(prisma, tenantId);
      const rows = await prisma.maintenanceType.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: [{ category: "desc" }, { name: "asc" }],
      });
      response.json({ ok: true, data: rows.map(serializeType) });
    } catch (error) {
      sendError(response, error, "Could not load maintenance types.");
    }
  });

  app.post("/api/maintenance/types", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const actor = actorOf(request);
      const data = typeFieldsFrom(request.body ?? {}, { allowName: true });
      if (!data.name) throw new PublicError("Enter a name for the type.");
      const previous = await prisma.maintenanceType.findFirst({ where: { tenantId, name: data.name } });
      if (previous && !previous.deletedAt) {
        response.status(409).json({ ok: false, message: "A type with that name already exists." });
        return;
      }
      const row = previous
        ? await prisma.maintenanceType.update({
            where: { id: previous.id },
            data: { ...data, enabled: data.enabled ?? true, deletedAt: null, updatedBy: actor },
          })
        : await prisma.maintenanceType.create({
            data: { ...data, tenantId, isSystem: false, createdBy: actor, updatedBy: actor },
          });
      response.status(201).json({ ok: true, data: serializeType(row) });
    } catch (error) {
      if (isUniqueViolation(error)) {
        response.status(409).json({ ok: false, message: "A type with that name already exists." });
        return;
      }
      sendError(response, error, "Could not save the type.");
    }
  });

  app.patch("/api/maintenance/types/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const existing = await prisma.maintenanceType.findFirst({
        where: { id: request.params.id, tenantId, deletedAt: null },
      });
      if (!existing) {
        response.status(404).json({ ok: false, message: "Type not found." });
        return;
      }
      const data = typeFieldsFrom(request.body ?? {}, { allowName: !existing.isSystem });
      if (data.name === "") throw new PublicError("Enter a name for the type.");
      await prisma.maintenanceType.updateMany({
        where: { id: existing.id, tenantId },
        data: { ...data, updatedBy: actorOf(request) },
      });
      const row = await prisma.maintenanceType.findFirst({ where: { id: existing.id, tenantId } });
      response.json({ ok: true, data: serializeType(row) });
    } catch (error) {
      if (isUniqueViolation(error)) {
        response.status(409).json({ ok: false, message: "A type with that name already exists." });
        return;
      }
      sendError(response, error, "Could not save the type.");
    }
  });

  app.delete("/api/maintenance/types/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const existing = await prisma.maintenanceType.findFirst({
        where: { id: request.params.id, tenantId, deletedAt: null },
      });
      if (!existing) {
        response.status(404).json({ ok: false, message: "Type not found." });
        return;
      }
      if (existing.isSystem) throw new PublicError("Default types can be turned off but not deleted.");
      await prisma.maintenanceType.updateMany({
        where: { id: existing.id, tenantId },
        data: { deletedAt: new Date(), updatedBy: actorOf(request) },
      });
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, "Could not delete the type.");
    }
  });
}

// ----- Vendors, PM schedules and equipment (simple lists) -----

function registerSimpleList(app, prisma, { path, model, label, fields, serialize, orderBy, validate }) {
  const readFields = (body, { partial }) => {
    const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
    const data = {};
    for (const field of fields) {
      if (partial && !has(field.key)) continue;
      const value = body[field.key];
      if (field.kind === "bool") data[field.key] = value === undefined ? (field.fallback ?? false) : value === true;
      else if (field.kind === "date") data[field.key] = parseDateOnly(value, field.label);
      else if (field.kind === "enum") data[field.key] = oneOf(value, field.values, field.fallback);
      else if (field.kind === "id") data[field.key] = text(value, 60) || null;
      else if (field.kind === "decimal") data[field.key] = parseDecimal(value, field.label);
      else data[field.key] = text(value, field.max ?? 300);
    }
    return data;
  };

  app.get(path, async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const rows = await prisma[model].findMany({ where: { tenantId, deletedAt: null }, orderBy });
      response.json({ ok: true, data: rows.map(serialize) });
    } catch (error) {
      sendError(response, error, `Could not load ${label}s.`);
    }
  });

  app.post(path, async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const actor = actorOf(request);
      const data = readFields(request.body ?? {}, { partial: false });
      if (!data.name) throw new PublicError(`Enter a name for the ${label}.`);
      await validate?.(prisma, tenantId, data);
      const row = await prisma[model].create({ data: { ...data, tenantId, createdBy: actor, updatedBy: actor } });
      response.status(201).json({ ok: true, data: serialize(row) });
    } catch (error) {
      sendError(response, error, `Could not save the ${label}.`);
    }
  });

  app.patch(`${path}/:id`, async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const data = readFields(request.body ?? {}, { partial: true });
      if (data.name === "") throw new PublicError(`Enter a name for the ${label}.`);
      await validate?.(prisma, tenantId, data);
      const result = await prisma[model].updateMany({
        where: { id: request.params.id, tenantId, deletedAt: null },
        data: { ...data, updatedBy: actorOf(request) },
      });
      if (result.count === 0) {
        response.status(404).json({ ok: false, message: `That ${label} was not found.` });
        return;
      }
      const row = await prisma[model].findFirst({ where: { id: request.params.id, tenantId } });
      response.json({ ok: true, data: serialize(row) });
    } catch (error) {
      sendError(response, error, `Could not save the ${label}.`);
    }
  });

  app.delete(`${path}/:id`, async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const result = await prisma[model].updateMany({
        where: { id: request.params.id, tenantId, deletedAt: null },
        data: { deletedAt: new Date(), updatedBy: actorOf(request) },
      });
      if (result.count === 0) {
        response.status(404).json({ ok: false, message: `That ${label} was not found.` });
        return;
      }
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, `Could not delete the ${label}.`);
    }
  });
}

export function register(app, prisma) {
  registerRecordRoutes(app, prisma);
  registerTypeRoutes(app, prisma);

  registerSimpleList(app, prisma, {
    path: "/api/maintenance/vendors",
    model: "vendor",
    label: "vendor",
    orderBy: { name: "asc" },
    fields: [
      { key: "name", max: 200 },
      { key: "contact", max: 200 },
      { key: "phone", max: 60 },
      { key: "email", max: 200 },
      { key: "website", max: 300 },
      { key: "services", max: 500 },
    ],
    serialize: (row) => ({
      id: row.id,
      name: row.name,
      contact: row.contact,
      phone: row.phone,
      email: row.email,
      website: row.website,
      services: row.services,
    }),
  });

  registerSimpleList(app, prisma, {
    path: "/api/maintenance/schedules",
    model: "pmSchedule",
    label: "schedule",
    orderBy: [{ nextDueAt: "asc" }, { name: "asc" }],
    fields: [
      { key: "name", max: 200 },
      { key: "typeId", kind: "id" },
      { key: "assetKind", kind: "enum", values: ASSET_KINDS, fallback: "apparatus" },
      { key: "assetRef", max: 200 },
      { key: "frequency", kind: "enum", values: FREQUENCIES.filter(Boolean), fallback: "Annual" },
      { key: "nextDueAt", kind: "date", label: "Next Due" },
      { key: "trackingBasis", kind: "enum", values: PM_BASES, fallback: "date" },
      { key: "intervalValue", kind: "decimal", label: "Interval" },
      { key: "lastServiceReading", kind: "decimal", label: "Last Service Reading" },
      { key: "lastServiceDate", kind: "date", label: "Last Service Date" },
      { key: "earlyWarning", kind: "decimal", label: "Early Warning" },
      { key: "active", kind: "bool", fallback: true },
    ],
    validate: async (db, tenantId, data) => {
      await assertBelongsToTenant(db, "maintenanceType", data.typeId, tenantId, "The category");
      if (data.trackingBasis && data.trackingBasis !== "date" && !(data.intervalValue > 0)) {
        throw new PublicError("Enter the interval (hours or miles between services).");
      }
    },
    serialize: (row) => ({
      id: row.id,
      name: row.name,
      typeId: row.typeId ?? "",
      assetKind: row.assetKind,
      assetRef: row.assetRef,
      frequency: row.frequency,
      nextDueAt: formatDateOnly(row.nextDueAt),
      trackingBasis: row.trackingBasis ?? "date",
      intervalValue: decimalOrNull(row.intervalValue),
      lastServiceReading: decimalOrNull(row.lastServiceReading),
      lastServiceDate: formatDateOnly(row.lastServiceDate),
      earlyWarning: decimalOrNull(row.earlyWarning),
      active: row.active,
    }),
  });

  registerEquipmentRoutes(app, prisma);
}

const EQUIPMENT_FORBIDDEN = {
  equipment: "Only people with Manage Equipment can change that item.",
  hose: "Only people with Manage Hose (the Hose committee) can change that item.",
  scba: "Only people with Manage SCBA (the SCBA committee) can change that item.",
};

/** Equipment List items. Each item is seen and changed by the rights for its group: Equipment, Hose or SCBA. */
function registerEquipmentRoutes(app, prisma) {
  const serialize = (row, access) => ({
    id: row.id,
    name: row.name,
    equipmentType: row.equipmentType,
    serialNumber: row.serialNumber,
    locationRef: row.locationRef,
    status: row.status,
    canManage: access.canManage(equipmentCategory(row.equipmentType)),
  });
  const readFields = (body, { partial }) => {
    const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
    const data = {};
    for (const key of ["name", "equipmentType", "serialNumber", "locationRef"]) {
      if (!partial || has(key)) data[key] = text(body[key], key === "name" || key === "locationRef" ? 200 : 120);
    }
    if (!partial || has("status")) data.status = oneOf(body.status, EQUIPMENT_STATUSES, "In Service");
    return data;
  };
  const requireManage = (access, equipmentType) => {
    const category = equipmentCategory(equipmentType);
    if (!access.canManage(category)) throw Object.assign(new PublicError(EQUIPMENT_FORBIDDEN[category]), { status: 403 });
  };
  const forbidden = (response, error) => {
    if (error?.status !== 403) return false;
    response.status(403).json({ ok: false, code: "FORBIDDEN", message: error.message });
    return true;
  };

  app.get("/api/equipment", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const access = await equipmentAccess(prisma, request);
      const rows = await prisma.equipment.findMany({ where: { tenantId, deletedAt: null }, orderBy: { name: "asc" } });
      const visible = rows.filter((row) => access.canView(equipmentCategory(row.equipmentType)));
      response.json({ ok: true, data: visible.map((row) => serialize(row, access)) });
    } catch (error) {
      sendError(response, error, "Could not load equipment items.");
    }
  });

  app.post("/api/equipment", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const access = await equipmentAccess(prisma, request);
      const actor = actorOf(request);
      const data = readFields(request.body ?? {}, { partial: false });
      if (!data.name) throw new PublicError("Enter a name for the equipment item.");
      requireManage(access, data.equipmentType);
      const row = await prisma.equipment.create({ data: { ...data, tenantId, createdBy: actor, updatedBy: actor } });
      response.status(201).json({ ok: true, data: serialize(row, access) });
    } catch (error) {
      if (!forbidden(response, error)) sendError(response, error, "Could not save the equipment item.");
    }
  });

  app.patch("/api/equipment/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const access = await equipmentAccess(prisma, request);
      const existing = await prisma.equipment.findFirst({ where: { id: request.params.id, tenantId, deletedAt: null } });
      if (!existing) {
        response.status(404).json({ ok: false, message: "That equipment item was not found." });
        return;
      }
      const data = readFields(request.body ?? {}, { partial: true });
      if (data.name === "") throw new PublicError("Enter a name for the equipment item.");
      requireManage(access, existing.equipmentType);
      if (data.equipmentType !== undefined) requireManage(access, data.equipmentType);
      await prisma.equipment.updateMany({ where: { id: existing.id, tenantId }, data: { ...data, updatedBy: actorOf(request) } });
      const row = await prisma.equipment.findFirst({ where: { id: existing.id, tenantId } });
      response.json({ ok: true, data: serialize(row, access) });
    } catch (error) {
      if (!forbidden(response, error)) sendError(response, error, "Could not save the equipment item.");
    }
  });

  app.delete("/api/equipment/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const access = await equipmentAccess(prisma, request);
      const existing = await prisma.equipment.findFirst({ where: { id: request.params.id, tenantId, deletedAt: null } });
      if (!existing) {
        response.status(404).json({ ok: false, message: "That equipment item was not found." });
        return;
      }
      requireManage(access, existing.equipmentType);
      await prisma.equipment.updateMany({ where: { id: existing.id, tenantId }, data: { deletedAt: new Date(), updatedBy: actorOf(request) } });
      response.json({ ok: true });
    } catch (error) {
      if (!forbidden(response, error)) sendError(response, error, "Could not delete the equipment item.");
    }
  });
}
