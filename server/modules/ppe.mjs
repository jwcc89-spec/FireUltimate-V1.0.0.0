/**
 * PPE (sprint C2, Logistics 5.1). Gear is listed on Assets; checks are recorded in E-Checks.
 * Retirement date is manufacture date plus the type's years. Every query filters on tenantId.
 * userName is written on every PpeItem so the row still reads after the account is deleted.
 */
import { PublicError } from "../http/publicError.mjs";
import { fullNameFor, formatDateOnly, oneOf, parseDateOnly, sendError, tenantIdOf, text } from "./moduleHelpers.mjs";

const STATUSES = ["in_service", "out_of_service", "retired"];
const EVENT_KINDS = [
  "routine_inspection",
  "advanced_inspection",
  "cleaning",
  "advanced_cleaning",
  "exposure",
  "repair",
  "out_of_service",
  "note",
];
const DEFAULT_TYPES = ["Coat", "Pants", "Helmet", "Hood", "Gloves", "Boots"];

function userIdOf(request) {
  return String(request.auth?.userId ?? "").slice(0, 60);
}

export function addMonths(date, months) {
  const next = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, date.getUTCDate()));
  return next;
}

export function addYears(date, years) {
  return new Date(Date.UTC(date.getUTCFullYear() + years, date.getUTCMonth(), date.getUTCDate()));
}

export function retirementDate(manufactureDate, years) {
  if (!manufactureDate) return "";
  return formatDateOnly(addYears(manufactureDate, years));
}

function lastEvent(events, kind) {
  return events.filter((event) => event.kind === kind).sort((a, b) => b.occurredAt - a.occurredAt)[0] ?? null;
}

export function dueDates(item, type, events, now = new Date()) {
  const start = item.inServiceDate ?? item.manufactureDate ?? item.createdAt;
  const nextFor = (kind, months) => {
    const last = lastEvent(events, kind);
    const from = last?.occurredAt ?? start;
    const due = addMonths(from instanceof Date ? from : new Date(from), months);
    return formatDateOnly(due);
  };
  const today = formatDateOnly(now);
  const routineDue = nextFor("routine_inspection", type.routineInspectionMonths);
  const advancedDue = nextFor("advanced_inspection", type.advancedInspectionMonths);
  const cleaningDue = nextFor("advanced_cleaning", type.advancedCleaningMonths);
  const retire = retirementDate(item.manufactureDate, type.retirementYears);
  return {
    routineDue,
    advancedDue,
    cleaningDue,
    retirementDate: retire,
    routineOverdue: Boolean(routineDue && routineDue <= today),
    advancedOverdue: Boolean(advancedDue && advancedDue <= today),
    cleaningOverdue: Boolean(cleaningDue && cleaningDue <= today),
    retirementDue: Boolean(retire && retire <= today),
  };
}

async function ensureTypes(prisma, tenantId) {
  const existing = await prisma.ppeType.findMany({ where: { tenantId } });
  if (existing.length > 0) return existing;
  for (const name of DEFAULT_TYPES) {
    await prisma.ppeType.create({
      data: { tenantId, name, routineInspectionMonths: 6, advancedInspectionMonths: 12, advancedCleaningMonths: 12, retirementYears: 10 },
    });
  }
  return prisma.ppeType.findMany({ where: { tenantId }, orderBy: { name: "asc" } });
}

async function memberName(prisma, tenantId, userId) {
  const user = await prisma.user.findFirst({ where: { id: userId, tenantId }, select: { username: true } });
  if (!user) return "";
  return fullNameFor(prisma, tenantId, user.username);
}

function stationOf(details) {
  const json = details?.detailsJson && typeof details.detailsJson === "object" ? details.detailsJson : {};
  return text(json.station ?? json.homeStation ?? "", 80);
}

async function serializeItems(prisma, tenantId, rows, now = new Date()) {
  const types = await prisma.ppeType.findMany({ where: { tenantId } });
  const typeById = new Map(types.map((row) => [row.id, row]));
  const events = rows.length
    ? await prisma.ppeEvent.findMany({ where: { tenantId, itemId: { in: rows.map((row) => row.id) } }, orderBy: { occurredAt: "desc" } })
    : [];
  const eventsByItem = new Map();
  for (const event of events) eventsByItem.set(event.itemId, [...(eventsByItem.get(event.itemId) ?? []), event]);
  const details = await prisma.personnelDetails.findMany({
    where: { tenantId, userId: { in: [...new Set(rows.map((row) => row.userId))] } },
    select: { userId: true, detailsJson: true, firstName: true, lastName: true },
  });
  const detailByUser = new Map(details.map((row) => [row.userId, row]));
  return rows.map((row) => {
    const type = typeById.get(row.ppeTypeId) ?? {
      name: "",
      routineInspectionMonths: 6,
      advancedInspectionMonths: 12,
      advancedCleaningMonths: 12,
      retirementYears: 10,
    };
    const itemEvents = eventsByItem.get(row.id) ?? [];
    const due = dueDates(row, type, itemEvents, now);
    const detail = detailByUser.get(row.userId);
    return {
      id: row.id,
      userId: row.userId,
      userName: row.userName,
      station: stationOf(detail),
      ppeTypeId: row.ppeTypeId,
      typeName: type.name,
      manufacturer: row.manufacturer,
      model: row.model,
      serial: row.serial,
      size: row.size,
      manufactureDate: formatDateOnly(row.manufactureDate),
      inServiceDate: formatDateOnly(row.inServiceDate),
      status: row.status,
      ...due,
      events: itemEvents.map((event) => ({
        id: event.id,
        kind: event.kind,
        incidentNumber: event.incidentNumber,
        note: event.note,
        userId: event.userId,
        occurredAt: event.occurredAt.toISOString(),
      })),
    };
  });
}

async function members(prisma, tenantId) {
  const users = await prisma.user.findMany({ where: { tenantId }, select: { id: true, username: true }, orderBy: { username: "asc" } });
  const details = await prisma.personnelDetails.findMany({
    where: { tenantId },
    select: { userId: true, firstName: true, lastName: true, detailsJson: true },
  });
  const detailByUser = new Map(details.map((row) => [row.userId, row]));
  const names = [];
  for (const user of users) {
    const detail = detailByUser.get(user.id);
    const full = [detail?.firstName, detail?.lastName].filter(Boolean).join(" ").trim();
    names.push({
      userId: user.id,
      username: user.username,
      name: full || (await fullNameFor(prisma, tenantId, user.username)),
      station: stationOf(detail),
    });
  }
  return names;
}

function parseMonths(value, label) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > 120) throw new PublicError(`${label} must be a whole number of months from 1 to 120.`);
  return number;
}

export async function ppeDueList(prisma, tenantId, now = new Date()) {
  await ensureTypes(prisma, tenantId);
  const rows = await prisma.ppeItem.findMany({ where: { tenantId, status: "in_service" }, orderBy: { userName: "asc" } });
  const items = await serializeItems(prisma, tenantId, rows, now);
  return items.filter((item) => item.routineOverdue || item.advancedOverdue || item.cleaningOverdue || item.retirementDue);
}

export function register(app, prisma) {
  app.get("/api/ppe/health", (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    response.json({ ok: true, module: "ppe", tenant: request.tenant.slug });
  });

  app.get("/api/ppe", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const types = await ensureTypes(prisma, tenantId);
      const rows = await prisma.ppeItem.findMany({ where: { tenantId }, orderBy: [{ userName: "asc" }, { createdAt: "asc" }] });
      response.json({
        ok: true,
        data: {
          types: types.map((row) => ({
            id: row.id,
            name: row.name,
            routineInspectionMonths: row.routineInspectionMonths,
            advancedInspectionMonths: row.advancedInspectionMonths,
            advancedCleaningMonths: row.advancedCleaningMonths,
            retirementYears: row.retirementYears,
            active: row.active,
          })),
          items: await serializeItems(prisma, tenantId, rows),
          members: await members(prisma, tenantId),
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load PPE.");
    }
  });

  app.get("/api/ppe/due", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      response.json({ ok: true, data: await ppeDueList(prisma, tenantId) });
    } catch (error) {
      sendError(response, error, "Could not load PPE checks that are due.");
    }
  });

  app.get("/api/ppe/member/:userId", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      await ensureTypes(prisma, tenantId);
      const rows = await prisma.ppeItem.findMany({ where: { tenantId, userId: request.params.userId }, orderBy: { createdAt: "asc" } });
      response.json({ ok: true, data: await serializeItems(prisma, tenantId, rows) });
    } catch (error) {
      sendError(response, error, "Could not load that member's gear.");
    }
  });

  app.post("/api/ppe/types", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = request.body ?? {};
      const name = text(body.name, 80);
      if (!name) throw new PublicError("Enter a PPE type name.");
      const row = await prisma.ppeType.create({
        data: {
          tenantId,
          name,
          routineInspectionMonths: parseMonths(body.routineInspectionMonths ?? 6, "Routine inspection"),
          advancedInspectionMonths: parseMonths(body.advancedInspectionMonths ?? 12, "Advanced inspection"),
          advancedCleaningMonths: parseMonths(body.advancedCleaningMonths ?? 12, "Advanced cleaning"),
          retirementYears: (() => {
            const years = Number(body.retirementYears ?? 10);
            if (!Number.isInteger(years) || years < 1 || years > 40) throw new PublicError("Retirement years must be a whole number from 1 to 40.");
            return years;
          })(),
        },
      });
      response.status(201).json({ ok: true, data: row });
    } catch (error) {
      if (error?.code === "P2002") {
        sendError(response, new PublicError("A PPE type with that name already exists."), "Could not save the type.");
        return;
      }
      sendError(response, error, "Could not save the type.");
    }
  });

  app.patch("/api/ppe/types/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = request.body ?? {};
      const data = {};
      if (body.name !== undefined) data.name = text(body.name, 80);
      if (body.routineInspectionMonths !== undefined) data.routineInspectionMonths = parseMonths(body.routineInspectionMonths, "Routine inspection");
      if (body.advancedInspectionMonths !== undefined) data.advancedInspectionMonths = parseMonths(body.advancedInspectionMonths, "Advanced inspection");
      if (body.advancedCleaningMonths !== undefined) data.advancedCleaningMonths = parseMonths(body.advancedCleaningMonths, "Advanced cleaning");
      if (body.retirementYears !== undefined) {
        const years = Number(body.retirementYears);
        if (!Number.isInteger(years) || years < 1 || years > 40) throw new PublicError("Retirement years must be a whole number from 1 to 40.");
        data.retirementYears = years;
      }
      if (body.active !== undefined) data.active = body.active !== false;
      const result = await prisma.ppeType.updateMany({ where: { id: request.params.id, tenantId }, data });
      if (result.count === 0) {
        response.status(404).json({ ok: false, message: "That PPE type was not found." });
        return;
      }
      response.json({ ok: true, data: await prisma.ppeType.findFirst({ where: { id: request.params.id, tenantId } }) });
    } catch (error) {
      sendError(response, error, "Could not save the type.");
    }
  });

  app.post("/api/ppe/items", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = request.body ?? {};
      const userId = text(body.userId, 60);
      const user = await prisma.user.findFirst({ where: { id: userId, tenantId }, select: { id: true } });
      if (!user) throw new PublicError("Pick a member.");
      const type = await prisma.ppeType.findFirst({ where: { id: text(body.ppeTypeId, 60), tenantId, active: true } });
      if (!type) throw new PublicError("Pick a PPE type.");
      const userName = text(body.userName, 200) || (await memberName(prisma, tenantId, userId));
      if (!userName) throw new PublicError("The member name is missing.");
      const row = await prisma.ppeItem.create({
        data: {
          tenantId,
          userId,
          userName,
          ppeTypeId: type.id,
          manufacturer: text(body.manufacturer, 80),
          model: text(body.model, 80),
          serial: text(body.serial, 80),
          size: text(body.size, 40),
          manufactureDate: parseDateOnly(body.manufactureDate, "Manufacture date"),
          inServiceDate: parseDateOnly(body.inServiceDate, "In-service date"),
          status: oneOf(body.status, STATUSES, "in_service"),
        },
      });
      const [item] = await serializeItems(prisma, tenantId, [row]);
      response.status(201).json({ ok: true, data: item });
    } catch (error) {
      sendError(response, error, "Could not save the gear.");
    }
  });

  app.patch("/api/ppe/items/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const existing = await prisma.ppeItem.findFirst({ where: { id: request.params.id, tenantId } });
      if (!existing) {
        response.status(404).json({ ok: false, message: "That gear item was not found." });
        return;
      }
      const body = request.body ?? {};
      const data = {};
      if (body.userId) {
        const user = await prisma.user.findFirst({ where: { id: text(body.userId, 60), tenantId } });
        if (!user) throw new PublicError("Pick a member.");
        data.userId = user.id;
        data.userName = await memberName(prisma, tenantId, user.id);
      } else {
        data.userName = existing.userName || (await memberName(prisma, tenantId, existing.userId));
      }
      if (body.ppeTypeId) data.ppeTypeId = text(body.ppeTypeId, 60);
      if (body.manufacturer !== undefined) data.manufacturer = text(body.manufacturer, 80);
      if (body.model !== undefined) data.model = text(body.model, 80);
      if (body.serial !== undefined) data.serial = text(body.serial, 80);
      if (body.size !== undefined) data.size = text(body.size, 40);
      if (body.manufactureDate !== undefined) data.manufactureDate = parseDateOnly(body.manufactureDate, "Manufacture date");
      if (body.inServiceDate !== undefined) data.inServiceDate = parseDateOnly(body.inServiceDate, "In-service date");
      if (body.status !== undefined) data.status = oneOf(body.status, STATUSES, existing.status);
      await prisma.ppeItem.updateMany({ where: { id: existing.id, tenantId }, data });
      const row = await prisma.ppeItem.findFirst({ where: { id: existing.id, tenantId } });
      const [item] = await serializeItems(prisma, tenantId, [row]);
      response.json({ ok: true, data: item });
    } catch (error) {
      sendError(response, error, "Could not save the gear.");
    }
  });

  app.delete("/api/ppe/items/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const existing = await prisma.ppeItem.findFirst({ where: { id: request.params.id, tenantId } });
      if (!existing) {
        response.status(404).json({ ok: false, message: "That gear item was not found." });
        return;
      }
      await prisma.ppeEvent.deleteMany({ where: { tenantId, itemId: existing.id } });
      await prisma.ppeItem.deleteMany({ where: { tenantId, id: existing.id } });
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, "Could not delete the gear.");
    }
  });

  app.post("/api/ppe/events", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = request.body ?? {};
      const item = await prisma.ppeItem.findFirst({ where: { id: text(body.itemId, 60), tenantId } });
      if (!item) throw new PublicError("That gear item was not found.");
      const kind = oneOf(body.kind, EVENT_KINDS, "");
      if (!kind) throw new PublicError("Pick a check kind.");
      const occurredAt = body.occurredAt ? new Date(body.occurredAt) : new Date();
      if (Number.isNaN(occurredAt.getTime())) throw new PublicError("The check date is not valid.");
      const failed = body.failed === true;
      await prisma.ppeEvent.create({
        data: {
          tenantId,
          itemId: item.id,
          kind,
          incidentNumber: text(body.incidentNumber, 40),
          note: text(failed ? `Failed. ${body.note ?? ""}` : body.note, 500),
          userId: userIdOf(request),
          occurredAt,
        },
      });
      if (failed || kind === "out_of_service") {
        await prisma.ppeItem.updateMany({ where: { id: item.id, tenantId }, data: { status: "out_of_service", userName: item.userName } });
      }
      const row = await prisma.ppeItem.findFirst({ where: { id: item.id, tenantId } });
      const [serialized] = await serializeItems(prisma, tenantId, [row]);
      response.status(201).json({ ok: true, data: serialized });
    } catch (error) {
      sendError(response, error, "Could not save the PPE check.");
    }
  });
}

export async function scanPpeDue(prisma, { now = new Date() } = {}) {
  let sent = 0;
  try {
    const { notifyEvent } = await import("../notifications/dispatch.mjs");
    const tenants = await prisma.ppeItem.findMany({ where: { status: "in_service" }, select: { tenantId: true }, distinct: ["tenantId"], take: 500 });
    const today = formatDateOnly(now);
    for (const { tenantId } of tenants) {
      const due = await ppeDueList(prisma, tenantId, now);
      for (const item of due) {
        const linkPath = `/e-checks/ppe-checks?item=${item.id}&day=${today}`;
        const already = await prisma.notification.findFirst({ where: { tenantId, eventKey: "ppe.due", linkPath }, select: { id: true } });
        if (already) continue;
        const result = await notifyEvent(prisma, {
          tenantId,
          eventKey: "ppe.due",
          title: `PPE due: ${item.typeName} for ${item.userName}`,
          body: `Routine due ${item.routineDue}. Retirement ${item.retirementDate || "unknown"}.`,
          linkPath,
          now,
        });
        sent += result?.notified ?? 0;
      }
    }
  } catch (error) {
    console.error("[notifications] PPE due scan failed:", error?.message ?? error);
  }
  return { sent };
}
