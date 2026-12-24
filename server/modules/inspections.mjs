/**
 * Apparatus inspections and daily rig checks (Logistics 3.3), stored as checklist submissions against a
 * versioned checklist template. Inspections use subjectKind "apparatus" and daily rig checks "rigcheck";
 * list and template routes take ?kind=rigCheck, and routes with an id work out the kind from the row.
 * Reads are open to any signed-in member; submitting needs maintenance.submit and deleting needs
 * maintenance.manage (both mapped in permissionForRequest).
 */
import { PublicError } from "../http/publicError.mjs";
import {
  CHECK_SUBJECT_KINDS,
  READING_KEYS,
  checkKind,
  kindOfSubject,
  loadTemplate,
  registerTemplateRoutes,
  templateForUnit,
  versionContent,
} from "./inspectionTemplates.mjs";
import { kitContents } from "./checklists.mjs";
import { compareSealAnswers, notifySealProblems, scoreSealAnswer, sealedKitSections } from "./kitSeals.mjs";
import { notifyInspectionSubmitted } from "../notifications/moduleAlerts.mjs";
import { registerInventoryRoutes, unitInventorySections } from "./apparatusInventory.mjs";
import {
  LABOR_TYPES,
  apparatusStatusFor,
  cleanAttachments,
  cleanCosts,
  createInspectionWorkOrder,
  noteRepairOnOpenRecord,
  readingsOf,
} from "./maintenance.mjs";
import { cleanPartsUsed } from "./parts.mjs";
import {
  actorOf,
  detailsOf,
  formatDateOnly,
  isUniqueViolation,
  oneOf,
  parseDateOnly,
  parseDecimal,
  sendError,
  tenantIdOf,
  text,
} from "./moduleHelpers.mjs";

/** OK, X = Repair Needed, O = Repair Made, NA = Not Applicable. */
const RESULTS = ["OK", "X", "O", "NA"];
const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const OPEN_RECORD_STATUSES = ["Draft", "Open", "Assigned", "In Progress", "Parts Ordered"];
/** Equipment List items kept on the inspected unit are added as rows to this section. */
const EQUIPMENT_SECTION_ID = "special";
const EQUIPMENT_ITEM_PREFIX = "equipment-";
const KIT_PREFIX = "kit-";

/** Equipment List items on a unit, as inspection rows. Retired items are left out. */
async function unitEquipment(prisma, tenantId, unit) {
  const rows = await prisma.equipment.findMany({
    where: { tenantId, deletedAt: null, locationRef: unit },
    orderBy: { name: "asc" },
  });
  return rows
    .filter((row) => row.status !== "Retired")
    .map((row) => ({
      id: `${EQUIPMENT_ITEM_PREFIX}${row.id}`,
      label: row.serialNumber ? `${row.name} (${row.serialNumber})` : row.name,
      equipmentId: row.id,
    }));
}

/** Adds equipment rows to the Special Equipment section (or a new section if a template has none). */
function withEquipment(sections, equipmentItems) {
  if (equipmentItems.length === 0) return sections;
  if (!sections.some((section) => section.id === EQUIPMENT_SECTION_ID)) {
    return [...sections, { id: EQUIPMENT_SECTION_ID, title: "Special Equipment", defaultNa: false, items: equipmentItems }];
  }
  return sections.map((section) =>
    section.id === EQUIPMENT_SECTION_ID ? { ...section, items: [...(section.items ?? []), ...equipmentItems] } : section,
  );
}

/**
 * Kits kept on a unit: one section per kit (Logistics 3.4). A sealed kit (2.5) gets only a Seal row, since
 * the crew does not open it; other kits get a row per content item.
 */
async function unitKitSections(prisma, tenantId, unit) {
  const kits = await prisma.kit.findMany({ where: { tenantId, deletedAt: null, locationRef: unit }, orderBy: { name: "asc" } });
  const sealed = await sealedKitSections(prisma, tenantId, kits);
  return kits
    .map((kit) => ({ kit, contents: kitContents(kit) }))
    .filter(({ kit, contents }) => sealed.has(kit.id) || contents.length > 0)
    .map(({ kit, contents }) => sealed.get(kit.id) ?? ({
      id: `${KIT_PREFIX}${kit.id}`,
      title: `Kit: ${kit.name}`,
      defaultNa: false,
      kit: true,
      items: contents.map((entry) => ({
        id: `${KIT_PREFIX}${kit.id}-${entry.id}`,
        label: entry.label,
        type: "kitContent",
        kitId: kit.id,
        par: entry.par,
        expires: entry.expires,
      })),
    }));
}

function kitCheckLink(row) {
  return row.subjectKind === "rigcheck" ? "/e-checks/daily-rig-checks" : "/e-checks/apparatus-inspections";
}

function savedKitSections(row) {
  const saved = detailsOf(row).kitSections;
  return Array.isArray(saved) ? saved.filter((section) => section && typeof section === "object" && Array.isArray(section.items)) : [];
}

function savedInventorySections(row) {
  const saved = detailsOf(row).inventorySections;
  return Array.isArray(saved) ? saved.filter((section) => section && typeof section === "object" && Array.isArray(section.items)) : [];
}

function savedEquipmentItems(row) {
  const saved = detailsOf(row).equipmentItems;
  return Array.isArray(saved)
    ? saved
        .filter((entry) => entry && typeof entry === "object")
        .map((entry) => ({ id: text(entry.id, 80), label: text(entry.label, 300), equipmentId: text(entry.equipmentId, 60) }))
        .filter((entry) => entry.id.startsWith(EQUIPMENT_ITEM_PREFIX))
    : [];
}

/** Each item's label, its "Section > Subheader > Item" path for work orders, and its Equipment List id. */
function itemLabels(sections) {
  const labels = new Map();
  for (const section of sections) {
    for (const item of section.items ?? []) {
      const path = [section.title, item.group, item.label].filter(Boolean).join(" > ");
      labels.set(item.id, { label: item.label, path, equipmentId: item.equipmentId ?? "" });
    }
  }
  return labels;
}

/** { [itemId]: recordId } for items on this unit whose Repair Needed record from an earlier inspection is still open. */
async function openRecordsByItem(prisma, tenantId, unit, subjectKind) {
  const open = await prisma.maintenanceRecord.findMany({
    where: { tenantId, deletedAt: null, status: { in: OPEN_RECORD_STATUSES } },
    select: { id: true },
  });
  const openIds = new Set(open.map((record) => record.id));
  if (openIds.size === 0) return {};
  const submissions = await prisma.checklistSubmission.findMany({
    where: { tenantId, deletedAt: null, subjectKind, subjectRef: unit },
    orderBy: { createdAt: "asc" },
    select: { resultsJson: true },
  });
  const byItem = {};
  for (const submission of submissions) {
    const results = submission.resultsJson && typeof submission.resultsJson === "object" ? submission.resultsJson : {};
    for (const [itemId, entry] of Object.entries(results)) {
      if (entry?.result === "X" && openIds.has(entry?.recordId)) byItem[itemId] = entry.recordId;
    }
  }
  return byItem;
}

function sectionsOf(version, kind) {
  return versionContent(version, kind).sections;
}

/**
 * The short work order filled in on the inspection. Repair Needed: what is wrong, priority, out of service.
 * Repair Made: the problem, the repair, who did it and labor hours.
 */
function cleanWorkOrder(result, raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  if (result === "X") {
    return {
      description: text(source.description, 2000),
      priority: oneOf(source.priority, PRIORITIES, "Medium"),
      outOfService: source.outOfService === true,
    };
  }
  if (result === "O") {
    const hours = Number(source.laborHours);
    return {
      problem: text(source.problem, 2000),
      repair: text(source.repair, 2000),
      performedBy: text(source.performedBy, 200),
      laborHours: Number.isFinite(hours) && hours > 0 && hours <= 1000 ? Math.round(hours * 100) / 100 : null,
      laborType: oneOf(source.laborType, LABOR_TYPES, "On Shift"),
      costs: cleanCosts(source.costs) ?? [],
      parts: cleanPartsUsed(source.parts) ?? [],
      attachments: cleanAttachments(source.attachments, [], ""),
    };
  }
  return null;
}

export function workOrderMissing(entry) {
  if (entry.recordId || entry.noWorkOrder) return false;
  const order = entry.workOrder;
  if (entry.result === "X") return !order?.description;
  if (entry.result === "O") return !order?.problem || !order?.repair || !order?.performedBy || !(order?.laborHours > 0);
  return false;
}

/** Items answered by a choice or a kit count: their result comes from the answer, not from the crew. */
export function isScoredItem(item) {
  return item?.type === "level" || item?.type === "select" || item?.type === "kitContent" || item?.type === "kitSeal";
}

function wholeOrNull(value) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 && number <= 100000 ? number : null;
}

/**
 * The result for a choice or kit item. A failing choice, a count under par, or an expiration before the
 * check date is Repair Needed (X); otherwise OK. Returns null when nothing was answered yet.
 */
export function scoreAnswer(item, entry, completedOn) {
  if (item.type === "kitSeal") return scoreSealAnswer(item, entry);
  if (entry?.result === "NA") return { result: "NA" };
  if (item.type === "level" || item.type === "select") {
    const value = oneOf(text(entry?.value, 100), item.options ?? [], "");
    if (!value) return null;
    const failed = (item.failOptions ?? []).includes(value);
    return { result: failed ? "X" : "OK", value, flags: failed ? [`${value}`] : [] };
  }
  const quantity = wholeOrNull(entry?.quantity);
  const expiration = item.expires && entry?.expiration ? formatDateOnly(parseDateOnly(entry.expiration, `"${item.label}" expiration`)) : "";
  if (quantity === null && !expiration) return null;
  const flags = [];
  if (quantity !== null && typeof item.par === "number" && quantity < item.par) flags.push(`Short ${quantity} of ${item.par}`);
  if (expiration && completedOn && expiration < formatDateOnly(completedOn)) flags.push(`Expired ${expiration}`);
  return { result: flags.length > 0 ? "X" : "OK", quantity, expiration, flags };
}

function cleanResults(raw, itemsById, completedOn) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const results = {};
  for (const [itemId, entry] of Object.entries(source)) {
    const item = itemsById.get(itemId);
    if (!item) continue;
    const base = { note: text(entry?.note, 500), recordId: text(entry?.recordId, 60) };
    if (isScoredItem(item)) {
      const scored = scoreAnswer(item, entry, completedOn);
      if (!scored) continue;
      const workOrder = scored.result === "X" && !scored.noWorkOrder ? cleanWorkOrder("X", entry?.workOrder) : null;
      results[itemId] = { ...scored, ...base, ...(workOrder ? { workOrder } : {}) };
      continue;
    }
    const result = oneOf(entry?.result, RESULTS, "");
    if (!result) continue;
    const workOrder = cleanWorkOrder(result, entry?.workOrder);
    results[itemId] = { result, ...base, ...(workOrder ? { workOrder } : {}) };
  }
  return results;
}

/** A failing choice or kit count files its work order without the crew typing one: "Fuel level: 1/4". */
function fillScoredWorkOrders(results, itemsById) {
  for (const [itemId, entry] of Object.entries(results)) {
    const item = itemsById.get(itemId);
    if (!isScoredItem(item) || entry.result !== "X" || entry.noWorkOrder || entry.recordId || entry.workOrder?.description) continue;
    entry.workOrder = {
      description: `${item.label}: ${(entry.flags ?? []).join(", ")}`,
      priority: entry.workOrder?.priority ?? "Medium",
      outOfService: entry.workOrder?.outOfService === true,
    };
  }
}

function cleanDetails(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const readings = source.readings && typeof source.readings === "object" ? source.readings : {};
  return {
    officer: text(source.officer, 200),
    station: text(source.station, 200),
    vehicleMake: text(source.vehicleMake, 200),
    readings: {
      mileage: parseDecimal(readings.mileage, "Mileage"),
      engineHours: parseDecimal(readings.engineHours, "Engine Hours"),
      pumpHours: parseDecimal(readings.pumpHours, "Pump Hours"),
      generatorHours: parseDecimal(readings.generatorHours, "Generator Hours"),
      aerialHours: parseDecimal(readings.aerialHours, "Aerial Hours"),
    },
    lastServiceMileage: parseDecimal(source.lastServiceMileage, "Last Service Mileage"),
    lastServiceEngineHours: parseDecimal(source.lastServiceEngineHours, "Last Service Engine Hours"),
    comments: text(source.comments, 4000),
  };
}

const READING_LABELS = READING_KEYS;

/** Readings the template hides are dropped; required ones that are blank are returned as labels. */
export function applyHeaderReadings(details, header) {
  const missing = [];
  for (const [key, label] of READING_KEYS) {
    const mode = header?.readings?.[key];
    if (mode === "hidden") details.readings[key] = null;
    else if (mode === "required" && details.readings[key] === null) missing.push(label);
  }
  return missing;
}

/** Odometers and hour meters only go up. Returns "Mileage (last 12,000)" style labels for each reading below the last one. */
export function readingsBelowLast(readings, last) {
  if (!last) return [];
  return READING_LABELS.filter(([key]) => readings?.[key] != null && last[key] != null && readings[key] < last[key]).map(
    ([key, label]) => `${label} (last ${Number(last[key]).toLocaleString("en-US")})`,
  );
}

function serializeSubmission(row, { includeDetail = false } = {}) {
  const details = detailsOf(row);
  const base = {
    id: row.id,
    kind: kindOfSubject(row.subjectKind).key,
    submissionNumber: row.submissionNumber,
    subjectRef: row.subjectRef,
    completedOn: formatDateOnly(row.completedOn),
    completedByName: row.completedByName,
    repairCount: row.repairCount,
    status: row.status,
    templateId: row.templateId ?? "",
    readings: {
      ...readingsOf(details),
      generatorHours: details.readings?.generatorHours ?? null,
      aerialHours: details.readings?.aerialHours ?? null,
    },
    createdAt: row.createdAt.toISOString(),
    createdBy: row.createdBy,
  };
  if (!includeDetail) return base;
  return { ...base, details: cleanDetails(details), results: row.resultsJson ?? {} };
}

async function nextSubmissionNumber(prisma, tenantId, numberPrefix = "INS") {
  const prefix = `${numberPrefix}-${String(new Date().getUTCFullYear()).slice(-2)}-`;
  const last = await prisma.checklistSubmission.findFirst({
    where: { tenantId, submissionNumber: { startsWith: prefix } },
    orderBy: { submissionNumber: "desc" },
    select: { submissionNumber: true },
  });
  const lastNumber = Number(last?.submissionNumber.slice(prefix.length)) || 0;
  return `${prefix}${String(lastNumber + 1).padStart(4, "0")}`;
}

export function register(app, prisma) {
  registerInventoryRoutes(app, prisma);
  registerTemplateRoutes(app, prisma);

  app.get("/api/inspections", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const unit = text(request.query.unit, 200);
      const kind = checkKind(request.query.kind);
      const rows = await prisma.checklistSubmission.findMany({
        where: { tenantId, deletedAt: null, subjectKind: kind.subjectKind, ...(unit ? { subjectRef: unit } : {}) },
        orderBy: [{ completedOn: "desc" }, { createdAt: "desc" }],
      });
      response.json({ ok: true, data: rows.map((row) => serializeSubmission(row)) });
    } catch (error) {
      sendError(response, error, "Could not load inspections.");
    }
  });

  /**
   * Deficiencies still open for a unit: by checklist item (from earlier inspections' X results) and
   * every open Deficiency record on the unit, so the next inspection can show what isn't fixed yet.
   */
  app.get("/api/inspections/open-deficiencies", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const unit = text(request.query.unit, 200);
      if (!unit) throw new PublicError("Pick an apparatus.");
      const equipmentIds = new Set((await unitEquipment(prisma, tenantId, unit)).map((item) => item.equipmentId));
      const openRecords = (
        await prisma.maintenanceRecord.findMany({
          where: { tenantId, deletedAt: null, assetKind: { in: ["apparatus", "equipment"] } },
          include: { type: { select: { name: true } } },
          orderBy: { createdAt: "asc" },
        })
      ).filter((record) => {
        if (!OPEN_RECORD_STATUSES.includes(record.status)) return false;
        const refs = (Array.isArray(detailsOf(record).assets) ? detailsOf(record).assets : []).map((asset) => asset?.ref);
        if (record.assetKind === "equipment") return [record.assetRef, ...refs].some((ref) => equipmentIds.has(ref));
        return record.assetRef === unit || refs.includes(unit);
      });
      const openById = new Map(openRecords.map((record) => [record.id, record]));
      const submissions = await prisma.checklistSubmission.findMany({
        where: { tenantId, deletedAt: null, subjectKind: checkKind(request.query.kind).subjectKind, subjectRef: unit },
        orderBy: { createdAt: "asc" },
        select: { resultsJson: true },
      });
      const byItem = {};
      for (const submission of submissions) {
        const results = submission.resultsJson && typeof submission.resultsJson === "object" ? submission.resultsJson : {};
        for (const [itemId, entry] of Object.entries(results)) {
          const record = openById.get(entry?.recordId);
          if (entry?.result === "X" && record) {
            byItem[itemId] = {
              recordId: record.id,
              recordNumber: record.recordNumber,
              description: text(record.description, 200),
              assetKind: record.assetKind,
            };
          }
        }
      }
      const deficiencies = openRecords
        .filter((record) => record.type?.name === "Deficiency")
        .map((record) => ({
          recordId: record.id,
          recordNumber: record.recordNumber,
          description: text(record.description, 200),
          assetKind: record.assetKind,
        }));
      response.json({ ok: true, data: { byItem, deficiencies } });
    } catch (error) {
      sendError(response, error, "Could not load open deficiencies.");
    }
  });

  app.get("/api/inspections/unit-equipment", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const unit = text(request.query.unit, 200);
      if (!unit) throw new PublicError("Pick an apparatus.");
      response.json({ ok: true, data: await unitEquipment(prisma, tenantId, unit) });
    } catch (error) {
      sendError(response, error, "Could not load the equipment on this unit.");
    }
  });

  app.get("/api/inspections/unit-inventory", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const unit = text(request.query.unit, 200);
      if (!unit) throw new PublicError("Pick an apparatus.");
      response.json({ ok: true, data: await unitInventorySections(prisma, tenantId, unit) });
    } catch (error) {
      sendError(response, error, "Could not load the compartments on this unit.");
    }
  });

  app.get("/api/inspections/unit-kits", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const unit = text(request.query.unit, 200);
      if (!unit) throw new PublicError("Pick an apparatus.");
      response.json({ ok: true, data: await unitKitSections(prisma, tenantId, unit) });
    } catch (error) {
      sendError(response, error, "Could not load the kits on this unit.");
    }
  });

  app.get("/api/inspections/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const row = await prisma.checklistSubmission.findFirst({
        where: { id: request.params.id, tenantId, subjectKind: { in: CHECK_SUBJECT_KINDS }, deletedAt: null },
      });
      if (!row) {
        response.status(404).json({ ok: false, message: "That inspection was not found." });
        return;
      }
      const version = await prisma.checklistTemplateVersion.findFirst({
        where: { id: row.templateVersionId, tenantId },
      });
      const template = row.templateId
        ? await prisma.checklistTemplate.findFirst({ where: { id: row.templateId, tenantId }, select: { name: true } })
        : null;
      response.json({
        ok: true,
        data: {
          ...serializeSubmission(row, { includeDetail: true }),
          templateName: template?.name ?? "",
          header: versionContent(version, kindOfSubject(row.subjectKind)).header,
          sections: [
            ...withEquipment(sectionsOf(version, kindOfSubject(row.subjectKind)), savedEquipmentItems(row)),
            ...savedInventorySections(row),
            ...savedKitSections(row),
          ],
        },
      });
    } catch (error) {
      sendError(response, error, "Could not load the inspection.");
    }
  });

  /**
   * The template comes from the apparatus (its linked template of the kind, else the kind's default); a draft
   * keeps its own while the unit is unchanged. The template's header says which apparatus rows are added.
   */
  async function buildInspectionPayload(prisma, tenantId, body, { draft, existing = null }) {
    const kind = existing ? kindOfSubject(existing.subjectKind) : checkKind(body.kind);
    const subjectRef = text(body.subjectRef, 200);
    if (!subjectRef) throw new PublicError("Pick the apparatus that was inspected.");
    const completedOn = parseDateOnly(body.completedOn, "Inspection Date");
    if (!draft && !completedOn) throw new PublicError("Enter the inspection date.");
    const completedByName = text(body.completedByName, 200);
    if (!draft && !completedByName) throw new PublicError("Enter the firefighter / driver who did the inspection.");

    const keepTemplate = existing?.templateId && existing.subjectRef === subjectRef;
    const { template, version } = keepTemplate
      ? await loadTemplate(prisma, tenantId, existing.templateId, { kind })
      : await templateForUnit(prisma, tenantId, subjectRef, kind);
    const { header } = versionContent(version, kind);
    const onUnit = header.extras.equipment ? await unitEquipment(prisma, tenantId, subjectRef) : [];
    const inventorySections = header.extras.inventory ? await unitInventorySections(prisma, tenantId, subjectRef) : [];
    const kitSections = header.extras.kits ? await unitKitSections(prisma, tenantId, subjectRef) : [];
    const shownSections = [...withEquipment(sectionsOf(version, kind), onUnit), ...inventorySections, ...kitSections];
    const itemsById = new Map(shownSections.flatMap((section) => (section.items ?? []).map((item) => [item.id, item])));
    const results = cleanResults(body.results, itemsById, completedOn ?? new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`));
    const equipmentItems = onUnit.filter((item) => results[item.id]);
    const recordIds = [...new Set(Object.values(results).map((entry) => entry.recordId).filter(Boolean))];
    if (recordIds.length > 0) {
      const found = await prisma.maintenanceRecord.findMany({
        where: { tenantId, deletedAt: null, id: { in: recordIds } },
        select: { id: true },
      });
      const foundIds = new Set(found.map((row) => row.id));
      for (const entry of Object.values(results)) {
        if (entry.recordId && !foundIds.has(entry.recordId)) entry.recordId = "";
      }
    }
    const stillOpen = await openRecordsByItem(prisma, tenantId, subjectRef, kind.subjectKind);
    for (const [itemId, entry] of Object.entries(results)) {
      if (entry.result === "X" && !entry.recordId && !entry.workOrder?.description && stillOpen[itemId]) {
        entry.recordId = stillOpen[itemId];
      }
    }
    const sealProblems = draft ? [] : await compareSealAnswers(prisma, tenantId, results, [...itemsById.values()]);
    fillScoredWorkOrders(results, itemsById);
    const details = cleanDetails(body.details);
    const missingReadings = applyHeaderReadings(details, header);
    if (!draft) {
      const missing = [!details.officer && "Officer / OOR", !details.station && "Station", ...missingReadings].filter(Boolean);
      if (missing.length > 0) throw new PublicError(`Fill in the required fields: ${missing.join(", ")}.`);
      const unit = (await apparatusStatusFor(prisma, tenantId)).find((entry) => entry.unitId === subjectRef);
      const lower = readingsBelowLast(details.readings, unit?.readings);
      if (lower.length > 0) throw new PublicError(`These readings are lower than the last recorded: ${lower.join(", ")}.`);
      const labels = itemLabels(shownSections);
      const unfinished = Object.entries(results)
        .filter(([, entry]) => workOrderMissing(entry))
        .map(([itemId]) => labels.get(itemId)?.label ?? itemId);
      if (unfinished.length > 0) throw new PublicError(`Finish the work order for: ${unfinished.join(", ")}.`);
      const noExpiration = kitSections
        .flatMap((section) => section.items)
        .filter((item) => item.expires && results[item.id] && results[item.id].result !== "NA" && !results[item.id].expiration)
        .map((item) => item.label);
      if (noExpiration.length > 0) throw new PublicError(`Enter the expiration date for: ${noExpiration.join(", ")}.`);
      const noSeal = kitSections
        .flatMap((section) => section.items)
        .filter((item) => item.type === "kitSeal" && !results[item.id])
        .map((item) => item.kitName);
      if (noSeal.length > 0) throw new PublicError(`Enter the seal you see on: ${noSeal.join(", ")}.`);
    }
    return {
      kind,
      template,
      version,
      subjectRef,
      shownSections,
      completedOn: completedOn ?? new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`),
      completedByName,
      repairCount: Object.values(results).filter((entry) => entry.result === "X" && !entry.noWorkOrder).length,
      sealProblems,
      resultsJson: results,
      detailsJson: { ...details, equipmentItems, inventorySections, kitSections },
      status: draft ? "Draft" : "Submitted",
    };
  }

  /**
   * Files the work order for each Repair Needed and Repair Made result that doesn't have one yet. If one
   * fails, the inspection goes back to Draft with the records already made linked, so submitting again
   * doesn't make duplicates.
   */
  async function fileWorkOrders(request, submission, payload) {
    if (submission.status !== "Submitted") return { row: submission, warning: "" };
    const tenantId = submission.tenantId;
    const results = { ...(submission.resultsJson ?? {}) };
    const pending = Object.entries(results).filter(([, entry]) => (entry.result === "X" || entry.result === "O") && !entry.recordId && !entry.noWorkOrder);
    if (pending.length === 0) return { row: submission, warning: "" };
    const labels = itemLabels(payload.shownSections);
    const deficiency = await prisma.maintenanceType.findFirst({
      where: { tenantId, name: "Deficiency", deletedAt: null },
      select: { id: true },
    });
    const openByItem = await openRecordsByItem(prisma, tenantId, submission.subjectRef, submission.subjectKind);
    const readings = detailsOf(submission).readings ?? {};
    try {
      for (const [itemId, entry] of pending) {
        const item = labels.get(itemId);
        const created = await createInspectionWorkOrder(prisma, request, {
          result: entry.result,
          workOrder: entry.workOrder,
          assetKind: item?.equipmentId ? "equipment" : "apparatus",
          asset: item?.equipmentId
            ? { ref: item.equipmentId, label: item.label }
            : { ref: submission.subjectRef, label: submission.subjectRef },
          unitLabel: submission.subjectRef,
          typeId: deficiency?.id ?? null,
          readings,
          completedOn: submission.completedOn,
          submissionId: submission.id,
          submissionNumber: submission.submissionNumber,
          itemId,
          itemLabel: item?.path ?? itemId,
        });
        results[itemId] = { ...entry, recordId: created.id };
        const stillOpen = openByItem[itemId];
        if (entry.result === "O" && stillOpen) {
          await noteRepairOnOpenRecord(prisma, request, {
            recordId: stillOpen,
            submissionNumber: submission.submissionNumber,
            newRecordNumber: created.recordNumber,
          });
        }
      }
    } catch (error) {
      console.error("Inspection work order failed", error);
      await prisma.checklistSubmission.updateMany({
        where: { id: submission.id, tenantId },
        data: { status: "Draft", resultsJson: results },
      });
      return {
        row: await prisma.checklistSubmission.findFirst({ where: { id: submission.id, tenantId } }),
        warning: "Some work orders could not be saved, so the inspection was kept as a draft. Submit again to finish.",
      };
    }
    await prisma.checklistSubmission.updateMany({ where: { id: submission.id, tenantId }, data: { resultsJson: results } });
    return { row: await prisma.checklistSubmission.findFirst({ where: { id: submission.id, tenantId } }), warning: "" };
  }

  app.post("/api/inspections", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const body = request.body ?? {};
      const actor = actorOf(request);
      const draft = body.draft === true;
      const payload = await buildInspectionPayload(prisma, tenantId, body, { draft });

      let created = null;
      for (let attempt = 0; attempt < 3 && !created; attempt += 1) {
        try {
          created = await prisma.checklistSubmission.create({
            data: {
              tenantId,
              submissionNumber: await nextSubmissionNumber(prisma, tenantId, payload.kind.numberPrefix),
              templateId: payload.template.id,
              templateVersionId: payload.version.id,
              subjectKind: payload.kind.subjectKind,
              subjectRef: payload.subjectRef,
              completedOn: payload.completedOn,
              completedByName: payload.completedByName,
              status: payload.status,
              repairCount: payload.repairCount,
              resultsJson: payload.resultsJson,
              detailsJson: payload.detailsJson,
              createdBy: actor,
              updatedBy: actor,
            },
          });
        } catch (error) {
          if (!isUniqueViolation(error) || attempt === 2) throw error;
        }
      }
      const filed = await fileWorkOrders(request, created, payload);
      await notifyInspectionSubmitted(prisma, request, { before: null, after: filed.row });
      if (filed.row.status === "Submitted") {
        await notifySealProblems(prisma, request, { problems: payload.sealProblems, reference: filed.row.submissionNumber, linkPath: kitCheckLink(filed.row) });
      }
      response.status(201).json({ ok: true, data: { ...serializeSubmission(filed.row, { includeDetail: true }), warning: filed.warning } });
    } catch (error) {
      sendError(response, error, "Could not save the inspection.");
    }
  });

  app.patch("/api/inspections/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const existing = await prisma.checklistSubmission.findFirst({
        where: { id: request.params.id, tenantId, subjectKind: { in: CHECK_SUBJECT_KINDS }, deletedAt: null },
      });
      if (!existing) {
        response.status(404).json({ ok: false, message: "That inspection was not found." });
        return;
      }
      if (existing.status !== "Draft") throw new PublicError("Only a saved draft can be updated. Submitted checks stay as they are.");
      const body = request.body ?? {};
      const draft = body.draft !== false;
      const actor = actorOf(request);
      const payload = await buildInspectionPayload(prisma, tenantId, body, { draft, existing });
      await prisma.checklistSubmission.updateMany({
        where: { id: existing.id, tenantId },
        data: {
          templateId: payload.template.id,
          templateVersionId: payload.version.id,
          subjectRef: payload.subjectRef,
          completedOn: payload.completedOn,
          completedByName: payload.completedByName,
          status: payload.status,
          repairCount: payload.repairCount,
          resultsJson: payload.resultsJson,
          detailsJson: payload.detailsJson,
          updatedBy: actor,
        },
      });
      const row = await prisma.checklistSubmission.findFirst({ where: { id: existing.id, tenantId } });
      const filed = await fileWorkOrders(request, row, payload);
      await notifyInspectionSubmitted(prisma, request, { before: existing, after: filed.row });
      if (filed.row.status === "Submitted") {
        await notifySealProblems(prisma, request, { problems: payload.sealProblems, reference: filed.row.submissionNumber, linkPath: kitCheckLink(filed.row) });
      }
      response.json({ ok: true, data: { ...serializeSubmission(filed.row, { includeDetail: true }), warning: filed.warning } });
    } catch (error) {
      sendError(response, error, "Could not save the inspection.");
    }
  });

  app.delete("/api/inspections/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const result = await prisma.checklistSubmission.updateMany({
        where: { id: request.params.id, tenantId, subjectKind: { in: CHECK_SUBJECT_KINDS }, deletedAt: null },
        data: { deletedAt: new Date(), updatedBy: actorOf(request) },
      });
      if (result.count === 0) {
        response.status(404).json({ ok: false, message: "That inspection was not found." });
        return;
      }
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, "Could not delete the inspection.");
    }
  });
}
