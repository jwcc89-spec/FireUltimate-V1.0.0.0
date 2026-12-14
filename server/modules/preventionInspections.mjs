/**
 * Fire Prevention inspections: scheduling, completing against a versioned inspection template, and
 * reinspections. Templates share the ChecklistTemplate tables, told apart by subjectKind "fireInspection".
 *
 * Permissions (permissionForRequest): reading, starting and completing need incidents.view (anyone in the
 * department, operator decision 2026-11-27); scheduling, editing, cancelling, deleting and templates need
 * prevention.manage. Every query filters on tenant.
 */
import { randomUUID } from "node:crypto";
import { PublicError } from "../http/publicError.mjs";
import { cleanSections, scoreItem } from "./checklists.mjs";
import { pointInGeofences } from "./mapsGeometry.mjs";
import {
  actorOf,
  detailsOf,
  formatDateOnly,
  fullNameFor,
  isUniqueViolation,
  oneOf,
  parseDateOnly,
  sendError,
  tenantIdOf,
  text,
} from "./moduleHelpers.mjs";
import {
  INSPECTION_STATUSES,
  INSPECTION_TYPES,
  STARTER_INSPECTION_SECTIONS,
  STARTER_INSPECTION_TEMPLATE_NAME,
} from "./preventionDefaults.mjs";

const SUBJECT_KIND = "fireInspection";
const OPEN_STATUSES = ["Scheduled", "In Progress", "Pending Reinspection"];
const MAX_OTHER_INSPECTORS = 10;

function stamp(value) {
  return value instanceof Date ? value.toISOString() : "";
}

/** "930", "0930", "9:30" or "14:30" to HH:MM; blank stays blank. */
export function cleanTime(raw, label = "Scheduled Time") {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  const digits = value.replace(/[^0-9]/g, "");
  if (digits.length < 3 || digits.length > 4) throw new PublicError(`${label} must be a 24-hour time like 14:30.`);
  const hours = Number(digits.slice(0, -2));
  const minutes = Number(digits.slice(-2));
  if (hours > 23 || minutes > 59) throw new PublicError(`${label} must be a 24-hour time like 14:30.`);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function cleanNames(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return [...new Set(list.map((name) => text(name, 200)).filter(Boolean))].slice(0, MAX_OTHER_INSPECTORS);
}

export async function nextInspectionNumber(prisma, tenantId, now = new Date()) {
  const prefix = `FPI-${String(now.getUTCFullYear()).slice(-2)}-`;
  const rows = await prisma.inspection.findMany({ where: { tenantId }, select: { inspectionNumber: true } });
  const highest = rows
    .map((row) => row.inspectionNumber)
    .filter((number) => number.startsWith(prefix))
    .reduce((max, number) => Math.max(max, Number(number.slice(prefix.length)) || 0), 0);
  return `${prefix}${String(highest + 1).padStart(4, "0")}`;
}

function sectionsOf(version) {
  return Array.isArray(version?.itemsJson) ? version.itemsJson : [];
}

function propertyLabel(property) {
  return {
    propertyName: property?.name ?? "",
    propertyAddress: property ? [property.address, property.unit].filter(Boolean).join(" ") : "",
    propertyCity: property?.city ?? "",
  };
}

function serializeSummary(row, property) {
  const details = detailsOf(row);
  return {
    id: row.id,
    inspectionNumber: row.inspectionNumber,
    propertyId: row.propertyId,
    ...propertyLabel(property),
    inspectionType: row.inspectionType,
    isReinspection: row.isReinspection === true,
    reinspectionOfId: row.reinspectionOfId ?? "",
    receivedOn: formatDateOnly(row.receivedOn),
    scheduledOn: formatDateOnly(row.scheduledOn),
    scheduledTime: row.scheduledTime,
    status: row.status,
    leadInspector: row.leadInspector,
    otherInspectors: Array.isArray(row.otherInspectors) ? row.otherInspectors : [],
    reason: row.reason,
    district: row.district,
    division: row.division,
    station: row.station,
    shift: row.shift,
    unit: row.unit,
    templateId: text(details.templateId, 60),
    templateName: text(details.templateName, 200),
    completedOn: formatDateOnly(row.completedOn),
    completedBy: text(details.completedBy, 200),
    flagCount: Number(details.flagCount) || 0,
    reinspectionId: text(details.reinspectionId, 60),
    updatedAt: stamp(row.updatedAt),
  };
}

function serializeDetail(row, property, version) {
  const details = detailsOf(row);
  return {
    ...serializeSummary(row, property),
    sections: sectionsOf(version),
    templateVersion: version?.version ?? 0,
    results: row.resultsJson && typeof row.resultsJson === "object" ? row.resultsJson : {},
    notes: text(details.notes, 8000),
    flags: Array.isArray(details.flags) ? details.flags : [],
  };
}

async function propertiesById(prisma, tenantId, ids) {
  if (ids.length === 0) return new Map();
  const rows = await prisma.property.findMany({
    where: { tenantId, id: { in: [...new Set(ids)] } },
    select: { id: true, name: true, address: true, unit: true, city: true, latitude: true, longitude: true },
  });
  return new Map(rows.map((row) => [row.id, row]));
}

async function findInspection(prisma, tenantId, id) {
  return prisma.inspection.findFirst({ where: { id: text(id, 60), tenantId, deletedAt: null } });
}

async function inspectionTemplate(prisma, tenantId, id) {
  const template = await prisma.checklistTemplate.findFirst({
    where: { id: text(id, 60), tenantId, subjectKind: SUBJECT_KIND, deletedAt: null },
  });
  if (!template) throw new PublicError("That inspection template was not found.");
  return template;
}

async function latestVersion(prisma, tenantId, templateId) {
  const versions = await prisma.checklistTemplateVersion.findMany({ where: { tenantId, templateId } });
  return versions.reduce((best, row) => (!best || row.version > best.version ? row : best), null);
}

/** District and station names from geofences that contain the property's pin, when they were left blank. */
async function areaDefaults(prisma, tenantId, property) {
  if (property?.latitude == null || property?.longitude == null) return { district: "", station: "" };
  const areas = await prisma.geofence.findMany({
    where: { tenantId, deletedAt: null, kind: { in: ["district", "station"] } },
    select: { name: true, kind: true, geometryJson: true },
  });
  const inside = pointInGeofences(property.latitude, property.longitude, areas);
  return {
    district: inside.find((area) => area.kind === "district")?.name ?? "",
    station: inside.find((area) => area.kind === "station")?.name ?? "",
  };
}

/** Schedule fields from a request. partial: only keys that are present. */
function scheduleFields(body, partial) {
  const has = (key) => !partial || Object.prototype.hasOwnProperty.call(body ?? {}, key);
  const data = {};
  if (has("inspectionType")) data.inspectionType = oneOf(body.inspectionType, INSPECTION_TYPES, "");
  if (has("receivedOn")) data.receivedOn = parseDateOnly(body.receivedOn, "Received Date");
  if (has("scheduledOn")) data.scheduledOn = parseDateOnly(body.scheduledOn, "Scheduled Date");
  if (has("scheduledTime")) data.scheduledTime = cleanTime(body.scheduledTime);
  if (has("leadInspector")) data.leadInspector = text(body.leadInspector, 200);
  if (has("otherInspectors")) data.otherInspectors = cleanNames(body.otherInspectors);
  if (has("reason")) data.reason = text(body.reason, 2000);
  if (has("district")) data.district = text(body.district, 120);
  if (has("division")) data.division = text(body.division, 120);
  if (has("station")) data.station = text(body.station, 120);
  if (has("shift")) data.shift = text(body.shift, 120);
  if (has("unit")) data.unit = text(body.unit, 120);
  if (partial && has("status")) data.status = oneOf(body.status, INSPECTION_STATUSES, "Scheduled");
  return data;
}

async function createWithNumber(prisma, tenantId, data) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const inspectionNumber = await nextInspectionNumber(prisma, tenantId);
    try {
      return await prisma.inspection.create({ data: { ...data, tenantId, inspectionNumber } });
    } catch (error) {
      if (!isUniqueViolation(error) || attempt === 3) throw error;
    }
  }
  throw new PublicError("Could not number the inspection. Try again.");
}

async function templateRefs(prisma, tenantId, templateId) {
  if (!templateId) return { templateVersionId: null, templateId: "", templateName: "" };
  const template = await inspectionTemplate(prisma, tenantId, templateId);
  const version = await latestVersion(prisma, tenantId, template.id);
  return { templateVersionId: version?.id ?? null, templateId: template.id, templateName: template.name };
}

function serializeTemplate(template, version) {
  return {
    id: template.id,
    name: template.name,
    enabled: template.enabled,
    version: version?.version ?? 0,
    versionId: version?.id ?? "",
    sections: sectionsOf(version),
    updatedAt: stamp(template.updatedAt),
  };
}

async function seedStarterTemplate(prisma, tenantId) {
  const any = await prisma.checklistTemplate.findFirst({ where: { tenantId, subjectKind: SUBJECT_KIND }, select: { id: true } });
  if (any) return;
  const id = randomUUID();
  try {
    await prisma.$transaction([
      prisma.checklistTemplate.create({
        data: { id, tenantId, name: STARTER_INSPECTION_TEMPLATE_NAME, subjectKind: SUBJECT_KIND, isSystem: true, createdBy: "system", updatedBy: "system" },
      }),
      prisma.checklistTemplateVersion.create({
        data: { tenantId, templateId: id, version: 1, itemsJson: STARTER_INSPECTION_SECTIONS, createdBy: "system" },
      }),
    ]);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
  }
}

function notFound(response, label = "inspection") {
  response.status(404).json({ ok: false, message: `That ${label} was not found.` });
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

function records(value) {
  return list(value).filter((entry) => entry && typeof entry === "object");
}

export function register(app, prisma) {
  // ----- Lists for the schedule form -----

  app.get("/api/prevention/inspection-options", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const [users, details, areas, me] = await Promise.all([
        prisma.user.findMany({ where: { tenantId }, select: { username: true } }),
        prisma.departmentDetails.findUnique({ where: { tenantId }, select: { payloadJson: true } }),
        prisma.geofence.findMany({ where: { tenantId, deletedAt: null, kind: "district" }, select: { name: true } }),
        fullNameFor(prisma, tenantId, actorOf(request)),
      ]);
      const payload = details?.payloadJson && typeof details.payloadJson === "object" ? details.payloadJson : {};
      const fullNames = payload.userFullNames && typeof payload.userFullNames === "object" ? payload.userFullNames : {};
      const nameOf = new Map(Object.entries(fullNames).map(([key, value]) => [key.trim().toLowerCase(), text(value, 200)]));
      const sorted = (values) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      const master = records(payload.masterApparatusRecords);
      response.json({
        ok: true,
        data: {
          me,
          people: sorted(users.map((user) => nameOf.get(user.username.toLowerCase()) || user.username)),
          stations: sorted(records(payload.stationRecords).map((row) => text(row.name, 120))),
          shifts: sorted(records(payload.shiftInformationEntries).map((row) => text(row.shiftType, 120))),
          units: sorted(
            (master.length > 0 ? master : records(payload.apparatusRecords)).map((row) => text(row.unitId, 120) || text(row.commonName, 120)),
          ),
          districts: sorted(areas.map((row) => text(row.name, 120))),
          inspectionTypes: INSPECTION_TYPES,
          statuses: INSPECTION_STATUSES,
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load the inspection lists.");
    }
  });

  // ----- Templates -----

  app.get("/api/prevention/inspection-templates", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      await seedStarterTemplate(prisma, tenantId);
      const templates = await prisma.checklistTemplate.findMany({
        where: { tenantId, subjectKind: SUBJECT_KIND, deletedAt: null },
        orderBy: { name: "asc" },
      });
      const data = [];
      for (const template of templates) data.push(serializeTemplate(template, await latestVersion(prisma, tenantId, template.id)));
      response.json({ ok: true, data });
    } catch (error) {
      sendError(response, error, "Could not load inspection templates.");
    }
  });

  app.post("/api/prevention/inspection-templates", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const name = text(request.body?.name, 200);
      if (!name) throw new PublicError("Enter a template name.");
      const sections = cleanSections(request.body?.sections);
      const actor = actorOf(request);
      const id = randomUUID();
      const [template, version] = await prisma.$transaction([
        prisma.checklistTemplate.create({
          data: { id, tenantId, name, subjectKind: SUBJECT_KIND, enabled: request.body?.enabled !== false, createdBy: actor, updatedBy: actor },
        }),
        prisma.checklistTemplateVersion.create({ data: { tenantId, templateId: id, version: 1, itemsJson: sections, createdBy: actor } }),
      ]);
      response.status(201).json({ ok: true, data: serializeTemplate(template, version) });
    } catch (error) {
      if (isUniqueViolation(error)) {
        response.status(400).json({ ok: false, message: "A template with that name already exists." });
        return;
      }
      sendError(response, error, "Could not save the template.");
    }
  });

  app.patch("/api/prevention/inspection-templates/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const template = await inspectionTemplate(prisma, tenantId, request.params.id);
      const name = text(request.body?.name, 200);
      if (!name) throw new PublicError("Enter a template name.");
      const sections = cleanSections(request.body?.sections);
      const actor = actorOf(request);
      const current = await latestVersion(prisma, tenantId, template.id);
      const changed = JSON.stringify(sectionsOf(current)) !== JSON.stringify(sections);
      const writes = [
        prisma.checklistTemplate.updateMany({
          where: { id: template.id, tenantId },
          data: { name, enabled: request.body?.enabled !== false, updatedBy: actor },
        }),
      ];
      if (changed) {
        writes.push(
          prisma.checklistTemplateVersion.create({
            data: { tenantId, templateId: template.id, version: (current?.version ?? 0) + 1, itemsJson: sections, createdBy: actor },
          }),
        );
      }
      const results = await prisma.$transaction(writes);
      const updated = await inspectionTemplate(prisma, tenantId, template.id);
      response.json({ ok: true, data: serializeTemplate(updated, changed ? results[1] : current) });
    } catch (error) {
      if (isUniqueViolation(error)) {
        response.status(400).json({ ok: false, message: "A template with that name already exists." });
        return;
      }
      if (error instanceof PublicError && /not found/.test(error.message)) {
        notFound(response, "inspection template");
        return;
      }
      sendError(response, error, "Could not save the template.");
    }
  });

  app.delete("/api/prevention/inspection-templates/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const template = await inspectionTemplate(prisma, tenantId, request.params.id);
      const now = new Date();
      // Frees the name; inspections keep pointing at the version they used.
      await prisma.checklistTemplate.updateMany({
        where: { id: template.id, tenantId },
        data: { deletedAt: now, name: `${template.name} (deleted ${now.toISOString()})`.slice(0, 300), updatedBy: actorOf(request) },
      });
      response.json({ ok: true });
    } catch (error) {
      if (error instanceof PublicError) {
        notFound(response, "inspection template");
        return;
      }
      sendError(response, error, "Could not delete the template.");
    }
  });

  // ----- Inspections -----

  app.get("/api/prevention/inspections", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const propertyId = text(request.query.propertyId, 60);
      const rows = await prisma.inspection.findMany({
        where: { tenantId, deletedAt: null, ...(propertyId ? { propertyId } : {}) },
      });
      const properties = await propertiesById(prisma, tenantId, rows.map((row) => row.propertyId));
      response.json({ ok: true, data: rows.map((row) => serializeSummary(row, properties.get(row.propertyId))) });
    } catch (error) {
      sendError(response, error, "Could not load inspections.");
    }
  });

  app.get("/api/prevention/inspections/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const row = await findInspection(prisma, tenantId, request.params.id);
      if (!row) {
        notFound(response);
        return;
      }
      const properties = await propertiesById(prisma, tenantId, [row.propertyId]);
      const version = row.templateVersionId
        ? await prisma.checklistTemplateVersion.findFirst({ where: { id: row.templateVersionId, tenantId } })
        : null;
      response.json({ ok: true, data: serializeDetail(row, properties.get(row.propertyId), version) });
    } catch (error) {
      sendError(response, error, "Could not load the inspection.");
    }
  });

  app.post("/api/prevention/inspections", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = request.body ?? {};
      const property = await prisma.property.findFirst({
        where: { id: text(body.propertyId, 60), tenantId, deletedAt: null },
        select: { id: true, name: true, address: true, unit: true, city: true, latitude: true, longitude: true },
      });
      if (!property) throw new PublicError("Pick the property to inspect.");
      const fields = scheduleFields(body, false);
      if (!fields.inspectionType) throw new PublicError("Pick the inspection type.");
      const areas = await areaDefaults(prisma, tenantId, property);
      const refs = await templateRefs(prisma, tenantId, text(body.templateId, 60));
      const actor = actorOf(request);
      const startNow = body.startNow === true;
      const created = await createWithNumber(prisma, tenantId, {
        ...fields,
        district: fields.district || areas.district,
        station: fields.station || areas.station,
        propertyId: property.id,
        status: startNow ? "In Progress" : "Scheduled",
        templateVersionId: refs.templateVersionId,
        detailsJson: { templateId: refs.templateId, templateName: refs.templateName },
        createdBy: actor,
        updatedBy: actor,
      });
      response.status(201).json({ ok: true, data: serializeSummary(created, property) });
    } catch (error) {
      sendError(response, error, "Could not schedule the inspection.");
    }
  });

  app.patch("/api/prevention/inspections/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const current = await findInspection(prisma, tenantId, request.params.id);
      if (!current) {
        notFound(response);
        return;
      }
      const body = request.body ?? {};
      const data = scheduleFields(body, true);
      if (Object.prototype.hasOwnProperty.call(body, "inspectionType") && !data.inspectionType) {
        throw new PublicError("Pick the inspection type.");
      }
      if (Object.prototype.hasOwnProperty.call(body, "templateId") && OPEN_STATUSES.includes(current.status)) {
        const refs = await templateRefs(prisma, tenantId, text(body.templateId, 60));
        data.templateVersionId = refs.templateVersionId;
        data.detailsJson = { ...detailsOf(current), templateId: refs.templateId, templateName: refs.templateName };
      }
      await prisma.inspection.updateMany({
        where: { id: current.id, tenantId, deletedAt: null },
        data: { ...data, updatedBy: actorOf(request) },
      });
      const row = await findInspection(prisma, tenantId, current.id);
      const properties = await propertiesById(prisma, tenantId, [row.propertyId]);
      response.json({ ok: true, data: serializeSummary(row, properties.get(row.propertyId)) });
    } catch (error) {
      sendError(response, error, "Could not save the inspection.");
    }
  });

  app.post("/api/prevention/inspections/:id/start", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const current = await findInspection(prisma, tenantId, request.params.id);
      if (!current) {
        notFound(response);
        return;
      }
      if (current.status !== "Scheduled") throw new PublicError(`This inspection is ${current.status}.`);
      await prisma.inspection.updateMany({
        where: { id: current.id, tenantId, deletedAt: null },
        data: { status: "In Progress", updatedBy: actorOf(request) },
      });
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, "Could not start the inspection.");
    }
  });

  app.post("/api/prevention/inspections/:id/complete", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const current = await findInspection(prisma, tenantId, request.params.id);
      if (!current) {
        notFound(response);
        return;
      }
      if (!["Scheduled", "In Progress"].includes(current.status)) {
        throw new PublicError(`This inspection is already ${current.status}.`);
      }
      const body = request.body ?? {};
      const outcome = oneOf(body.outcome, ["Passed", "Failed"], "");
      if (!outcome) throw new PublicError("Pick Passed or Failed.");
      const completedOn = parseDateOnly(body.completedOn, "Completed Date") ?? parseDateOnly(new Date().toISOString().slice(0, 10), "Today");
      const version = current.templateVersionId
        ? await prisma.checklistTemplateVersion.findFirst({ where: { id: current.templateVersionId, tenantId } })
        : null;
      const raw = body.results && typeof body.results === "object" ? body.results : {};
      const results = {};
      const flags = [];
      const missing = [];
      for (const section of sectionsOf(version)) {
        for (const item of section.items ?? []) {
          const answer = raw[item.id] && typeof raw[item.id] === "object" ? raw[item.id] : {};
          const scored = scoreItem(item, answer.value, completedOn);
          const note = text(answer.note, 1000);
          if (!scored.value && item.required) missing.push(item.label);
          if (scored.value || note) results[item.id] = { value: scored.value, note, ...(scored.flag ? { flag: scored.flag } : {}) };
          if (scored.flag) flags.push({ itemId: item.id, label: item.label, reason: scored.flag, note });
        }
      }
      if (missing.length > 0) {
        throw new PublicError(`Answer every required item first (${missing.length} left, starting with "${missing[0]}").`);
      }
      const actor = actorOf(request);
      const completedBy = text(body.inspectorName, 200) || (await fullNameFor(prisma, tenantId, actor));
      const reinspectOn = outcome === "Failed" ? parseDateOnly(body.reinspectOn, "Reinspection Date") : null;
      const reinspectTime = reinspectOn ? cleanTime(body.reinspectTime, "Reinspection Time") : "";
      const details = detailsOf(current);

      let reinspection = null;
      if (reinspectOn) {
        reinspection = await createWithNumber(prisma, tenantId, {
          propertyId: current.propertyId,
          inspectionType: current.inspectionType,
          isReinspection: true,
          reinspectionOfId: current.id,
          receivedOn: completedOn,
          scheduledOn: reinspectOn,
          scheduledTime: reinspectTime,
          status: "Scheduled",
          leadInspector: current.leadInspector,
          otherInspectors: Array.isArray(current.otherInspectors) ? current.otherInspectors : [],
          reason: `Reinspection of ${current.inspectionNumber}`,
          district: current.district,
          division: current.division,
          station: current.station,
          shift: current.shift,
          unit: current.unit,
          templateVersionId: current.templateVersionId,
          detailsJson: { templateId: text(details.templateId, 60), templateName: text(details.templateName, 200) },
          createdBy: actor,
          updatedBy: actor,
        });
      }
      await prisma.inspection.updateMany({
        where: { id: current.id, tenantId, deletedAt: null },
        data: {
          status: reinspection ? "Pending Reinspection" : outcome,
          completedOn,
          resultsJson: results,
          detailsJson: {
            ...details,
            outcome,
            notes: text(body.notes, 8000),
            flags,
            flagCount: flags.length,
            completedBy,
            ...(reinspection ? { reinspectionId: reinspection.id } : {}),
          },
          updatedBy: actor,
        },
      });
      // A finished reinspection settles the inspection it followed up on.
      if (current.isReinspection && current.reinspectionOfId) {
        await prisma.inspection.updateMany({
          where: { id: current.reinspectionOfId, tenantId, deletedAt: null, status: "Pending Reinspection" },
          data: { status: "Failed", updatedBy: actor },
        });
      }
      const row = await findInspection(prisma, tenantId, current.id);
      const properties = await propertiesById(prisma, tenantId, [row.propertyId]);
      response.json({
        ok: true,
        data: { ...serializeDetail(row, properties.get(row.propertyId), version), reinspectionId: reinspection?.id ?? "" },
      });
    } catch (error) {
      sendError(response, error, "Could not complete the inspection.");
    }
  });

  app.delete("/api/prevention/inspections/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const result = await prisma.inspection.updateMany({
        where: { id: text(request.params.id, 60), tenantId, deletedAt: null },
        data: { deletedAt: new Date(), updatedBy: actorOf(request) },
      });
      if (result.count === 0) {
        notFound(response);
        return;
      }
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, "Could not delete the inspection.");
    }
  });
}
