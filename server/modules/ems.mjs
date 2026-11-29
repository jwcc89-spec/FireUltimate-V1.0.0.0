/**
 * EMS patient care reports (EHR): list, create (blank or from an incident), read, save, delete, pick lists and settings.
 * Report fields are stored in EmsReport.payload keyed by NEMSIS 3.5.1 element ID (for example "ePatient.02").
 * Permissions are mapped in permissionForRequest: every /api/ems route needs ems.write; delete needs ems.review;
 * changing settings or lists needs ems.manage.
 */
import { PublicError } from "../http/publicError.mjs";
import { DEFAULT_EMS_LIST_ITEMS, EMS_LIST_KEYS } from "./emsDefaults.mjs";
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

export const EMS_STATUSES = ["Draft", "In Review", "Locked"];

const ELEMENT_KEY = /^[ed][A-Z][A-Za-z]+\.(\d{2}|[A-Za-z]+Group)$/;
const CUSTOM_KEY = /^custom\.[A-Za-z][A-Za-z0-9_]{0,60}$/;
const MAX_PAYLOAD_CHARS = 1_500_000;
const MAX_KEYS = 600;
const MAX_ROWS = 200;
const MAX_LIST_RESULTS = 500;
const LONG_TEXT_KEYS = new Set(["eNarrative.01"]);

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isAllowedKey(key) {
  return ELEMENT_KEY.test(key) || CUSTOM_KEY.test(key);
}

function cleanScalar(key, value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value;
  return text(value, LONG_TEXT_KEYS.has(key) ? 50_000 : 4_000);
}

function cleanRow(row) {
  if (!isPlainObject(row)) throw new PublicError("A report row is not valid.");
  const clean = {};
  for (const [key, value] of Object.entries(row)) {
    if (key === "id") {
      clean.id = text(value, 60);
      continue;
    }
    if (!isAllowedKey(key)) throw new PublicError(`Unknown report field ${text(key, 60)}.`);
    clean[key] = Array.isArray(value) ? value.slice(0, MAX_ROWS).map((entry) => cleanScalar(key, entry)) : cleanScalar(key, value);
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
        ? rows.map(cleanRow)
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
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
  };
}

function serializeDetail(row) {
  return {
    ...serializeSummary(row),
    payload: payloadOf(row),
    lockedAt: row.lockedAt ? row.lockedAt.toISOString() : "",
    lockedBy: row.lockedBy,
  };
}

export async function nextReportNumber(prisma, tenantId, now = new Date()) {
  const prefix = `${String(now.getUTCFullYear()).slice(-2)}-`;
  const rows = await prisma.emsReport.findMany({ where: { tenantId }, select: { reportNumber: true } });
  const highest = rows
    .map((row) => row.reportNumber)
    .filter((number) => number.startsWith(prefix))
    .reduce((max, number) => Math.max(max, Number(number.slice(prefix.length)) || 0), 0);
  return `${prefix}${String(highest + 1).padStart(4, "0")}`;
}

/** CAD "2026-11-17 13:35:00" (or ISO) to the "YYYY-MM-DDTHH:MM:SS" the form uses, or "". */
export function cadTimeToLocal(raw) {
  const match = str(raw).match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  return match ? `${match[1]}T${match[2]}:${match[3]}:${match[4] ?? "00"}` : "";
}

/** Report fields a new EHR copies from its incident. The crew still picks the unit and checks every value. */
export function payloadFromIncident(incident) {
  const payload = {
    "eResponse.03": text(incident.incidentNumber, 100),
    "eResponse.04": text(incident.dispatchNumber, 100),
    // 2205001 = Emergency Response (Primary Response Area): calls that come in through CAD.
    "eResponse.05": "2205001",
    "eScene.15": text(incident.address, 300),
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

async function ensureDefaultLists(prisma, tenantId, actor) {
  const existing = await prisma.emsListItem.findMany({ where: { tenantId }, select: { listKey: true, label: true } });
  const have = new Set(existing.map((row) => `${row.listKey}|${row.label.toLowerCase()}`));
  const missing = DEFAULT_EMS_LIST_ITEMS.map((item, index) => ({ item, index })).filter(
    ({ item }) => !have.has(`${item.listKey}|${item.label.toLowerCase()}`),
  );
  if (missing.length === 0) return;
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

function cleanSettings(raw) {
  if (!isPlainObject(raw)) throw new PublicError("EMS settings are not valid.");
  const units = Array.isArray(raw.units) ? raw.units.slice(0, 100) : [];
  const crew = Array.isArray(raw.crew) ? raw.crew.slice(0, 500) : [];
  return {
    agencyStateId: text(raw.agencyStateId, 50),
    agencyNumber: text(raw.agencyNumber, 50),
    agencyName: text(raw.agencyName, 200),
    agencyState: text(raw.agencyState, 2),
    emsSystem: text(raw.emsSystem, 200),
    units: units.filter(isPlainObject).map((unit) => ({
      unitId: text(unit.unitId, 50),
      callSign: text(unit.callSign, 50),
      capability: text(unit.capability, 20),
    })),
    crew: crew.filter(isPlainObject).map((member) => ({
      name: text(member.name, 200),
      level: text(member.level, 20),
      license: text(member.license, 50),
    })),
  };
}

export function register(app, prisma) {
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
      response.json({ ok: true, data: rows.map(serializeSummary) });
    } catch (error) {
      sendError(response, error, "Could not load EMS reports.");
    }
  });

  app.post("/api/ems/reports", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const actor = await fullNameFor(prisma, tenantId, actorOf(request));
      const incidentId = text(request.body?.incidentId, 60) || null;
      const incident = await findIncident(prisma, tenantId, incidentId);
      const base = incident ? payloadFromIncident(incident) : {};
      const payload = { ...base, ...cleanPayload(request.body?.payload) };
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        const reportNumber = await nextReportNumber(prisma, tenantId);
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
      sendError(response, error, "Could not create the EMS report.");
    }
  });

  app.get("/api/ems/reports/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const row = await findReport(prisma, tenantId, request.params.id);
      if (!row) {
        response.status(404).json({ ok: false, message: "EMS report not found." });
        return;
      }
      response.json({ ok: true, data: serializeDetail(row) });
    } catch (error) {
      sendError(response, error, "Could not load the EMS report.");
    }
  });

  app.patch("/api/ems/reports/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const row = await findReport(prisma, tenantId, request.params.id);
      if (!row) {
        response.status(404).json({ ok: false, message: "EMS report not found." });
        return;
      }
      if (row.status === "Locked") throw new PublicError("This report is locked. A reviewer must unlock it first.");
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
      if (request.body?.payload !== undefined) {
        const payload = { ...cleanPayload(request.body.payload), "eRecord.01": row.reportNumber };
        fieldNames = changedKeys(before, payload);
        data.payload = payload;
        Object.assign(data, summaryColumns(payload, request.body?.summary, row.serviceDate ?? row.createdAt));
      }
      if (request.body?.incidentId !== undefined) {
        const incidentId = text(request.body.incidentId, 60) || null;
        await findIncident(prisma, tenantId, incidentId);
        if (incidentId !== row.incidentId) fieldNames.push("incident link");
        data.incidentId = incidentId;
      }
      const updated = await prisma.emsReport.update({ where: { id: row.id }, data });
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
      response.json({ ok: true, data: serializeDetail(updated) });
    } catch (error) {
      sendError(response, error, "Could not save the EMS report.");
    }
  });

  app.delete("/api/ems/reports/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const row = await findReport(prisma, tenantId, request.params.id);
      if (!row) {
        response.status(404).json({ ok: false, message: "EMS report not found." });
        return;
      }
      const actor = await fullNameFor(prisma, tenantId, actorOf(request));
      await prisma.emsReport.update({ where: { id: row.id }, data: { deletedAt: new Date(), updatedBy: actor } });
      await prisma.emsReportChange.create({
        data: { tenantId, reportId: row.id, actorUserId: request.auth?.userId ?? null, actorUsername: actor, fieldNames: ["deleted"] },
      });
      response.json({ ok: true, data: null });
    } catch (error) {
      sendError(response, error, "Could not delete the EMS report.");
    }
  });

  app.get("/api/ems/reports/:id/history", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const row = await findReport(prisma, tenantId, request.params.id);
      if (!row) {
        response.status(404).json({ ok: false, message: "EMS report not found." });
        return;
      }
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

  app.get("/api/ems/patients", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    const lastName = str(request.query.lastName).toLowerCase();
    const firstName = str(request.query.firstName).toLowerCase();
    const birthDate = str(request.query.dob);
    const excludeId = str(request.query.exclude);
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
      const data = rows
        .filter((row) => row.id !== excludeId)
        .map((row) => ({ row, payload: payloadOf(row) }))
        .filter(({ row, payload }) => {
          if (str(row.patientLastName).toLowerCase() !== lastName) return false;
          if (str(payload["ePatient.17"]) !== birthDate) return false;
          return !firstName || str(row.patientFirstName).toLowerCase().startsWith(firstName);
        })
        .slice(0, 10)
        .map(({ row, payload }) => ({
          reportId: row.id,
          reportNumber: row.reportNumber,
          serviceDate: row.serviceDate,
          demographics: Object.fromEntries(
            Object.entries(payload).filter(
              ([key]) => key.startsWith("ePatient.") || key.startsWith("eHistory.") || key === "eExam.01",
            ),
          ),
        }));
      response.json({ ok: true, data });
    } catch (error) {
      sendError(response, error, "Could not search patient records.");
    }
  });

  app.get("/api/ems/lists", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      await ensureDefaultLists(prisma, tenantId, actorOf(request));
      const rows = await prisma.emsListItem.findMany({
        where: { tenantId, deletedAt: null, enabled: true },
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

  app.get("/api/ems/settings", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const row = await prisma.emsAgencySettings.findUnique({ where: { tenantId } });
      response.json({ ok: true, data: cleanSettings(detailsOf(row)) });
    } catch (error) {
      sendError(response, error, "Could not load EMS settings.");
    }
  });

  app.put("/api/ems/settings", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const detailsJson = cleanSettings(request.body);
      const updatedBy = actorOf(request);
      const row = await prisma.emsAgencySettings.upsert({
        where: { tenantId },
        create: { tenantId, detailsJson, updatedBy },
        update: { detailsJson, updatedBy },
      });
      response.json({ ok: true, data: cleanSettings(detailsOf(row)) });
    } catch (error) {
      sendError(response, error, "Could not save EMS settings.");
    }
  });
}
