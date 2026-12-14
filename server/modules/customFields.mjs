/**
 * Department custom fields (Stage 12): a field is defined once (CustomFieldDefinition) and placed on one or more screens
 * (CustomFieldPlacement: EMS chart or NERIS report, with its own label and required rule there). One shared answer per call
 * (CustomFieldValue) lets NERIS and EMS show the same value. NerisDraft and the NERIS export are never touched; custom fields
 * reach the NEMSIS file only when linkedElement names a real element (the chart then stores the value under that element).
 * Every query is filtered by tenantId. Placing a field on EMS needs ems.manage; on NERIS needs neris.settings.
 */
import { hasPermission } from "../auth/access.mjs";
import { PublicError } from "../http/publicError.mjs";
import { actorOf, sendError, tenantIdOf, text } from "./moduleHelpers.mjs";

export const CUSTOM_FIELD_KINDS = ["text", "number", "select", "multi", "yesno", "date", "time"];
export const CUSTOM_FIELD_MODULES = ["ems", "neris"];
const ELEMENT_KEY = /^e[A-Z][A-Za-z]+\.\d{2}$/;
const FIELD_KEY = /^[a-z][a-z0-9_]{0,39}$/;
const SECTION_ID = /^[A-Za-z][A-Za-z0-9_-]{0,59}$/;
const MODULE_PERMISSION = { ems: "ems.manage", neris: "neris.settings" };

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** Where an EMS chart keeps this field's answer: the linked NEMSIS element, or custom.cf.<fieldKey>. */
export function chartKeyFor(definition) {
  return definition.linkedElement || `custom.cf.${definition.fieldKey}`;
}

export function fieldKeyFromLabel(label) {
  const slug = String(label ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^[^a-z]+/, "")
    .slice(0, 36);
  return slug || "field";
}

function cleanOptions(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const seen = new Set();
  const options = [];
  for (const entry of list.slice(0, 100)) {
    const label = text(isPlainObject(entry) ? (entry.label ?? entry.value) : entry, 120);
    const value = text(isPlainObject(entry) ? (entry.value ?? entry.label) : entry, 120);
    if (!value || seen.has(value)) continue;
    seen.add(value);
    options.push({ value, label: label || value });
  }
  return options;
}

export function cleanDefinitionInput(raw, partial = false) {
  if (!isPlainObject(raw)) throw new PublicError("The custom field is not valid.");
  const data = {};
  if (!partial || raw.label !== undefined) {
    data.label = text(raw.label, 120);
    if (!data.label) throw new PublicError("Give the field a name.");
  }
  if (!partial || raw.kind !== undefined) {
    data.kind = CUSTOM_FIELD_KINDS.includes(raw.kind) ? raw.kind : "text";
  }
  if (!partial || raw.options !== undefined) data.optionsJson = cleanOptions(raw.options);
  if (!partial || raw.linkedElement !== undefined) {
    const linked = text(raw.linkedElement, 40);
    if (linked && !ELEMENT_KEY.test(linked)) throw new PublicError("Linked element must be a NEMSIS element ID such as eScene.23.");
    data.linkedElement = linked;
  }
  return data;
}

function cleanRequiredWhen(raw) {
  if (!isPlainObject(raw)) return {};
  const key = text(raw.key, 80);
  const values = Array.isArray(raw.values) ? [...new Set(raw.values.map((value) => text(value, 120)).filter(Boolean))].slice(0, 50) : [];
  return key && values.length ? { key, values } : {};
}

export function cleanPlacementInput(raw, partial = false) {
  if (!isPlainObject(raw)) throw new PublicError("The field placement is not valid.");
  const data = {};
  if (!partial || raw.module !== undefined) {
    if (!CUSTOM_FIELD_MODULES.includes(raw.module)) throw new PublicError("Pick EMS or NERIS.");
    data.module = raw.module;
  }
  if (!partial || raw.sectionId !== undefined) {
    data.sectionId = text(raw.sectionId, 60);
    if (!SECTION_ID.test(data.sectionId)) throw new PublicError("Pick the screen section for this field.");
  }
  if (!partial || raw.groupId !== undefined) {
    data.groupId = text(raw.groupId, 60);
    if (data.groupId && !SECTION_ID.test(data.groupId)) throw new PublicError("The group for this field is not valid.");
  }
  if (!partial || raw.label !== undefined) data.label = text(raw.label, 120);
  if (!partial || raw.required !== undefined) data.required = raw.required === true;
  if (!partial || raw.requiredWhen !== undefined) data.requiredWhenJson = cleanRequiredWhen(raw.requiredWhen);
  if (raw.sortOrder !== undefined) data.sortOrder = Math.max(0, Math.min(9999, Math.trunc(Number(raw.sortOrder) || 0)));
  return data;
}

/** A shared answer: text, or a list of texts for multi-select fields. */
export function cleanValue(raw) {
  if (Array.isArray(raw)) return [...new Set(raw.map((entry) => text(entry, 200)).filter(Boolean))].slice(0, 50);
  if (raw === null || raw === undefined) return "";
  return text(raw, 2000);
}

function isEmptyValue(value) {
  return Array.isArray(value) ? value.length === 0 : String(value ?? "").trim() === "";
}

function sameValue(a, b) {
  return JSON.stringify(cleanValue(a)) === JSON.stringify(cleanValue(b));
}

function serializePlacement(row) {
  return {
    id: row.id,
    definitionId: row.definitionId,
    module: row.module,
    sectionId: row.sectionId,
    groupId: row.groupId,
    label: row.label,
    required: row.required,
    requiredWhen: isPlainObject(row.requiredWhenJson) ? row.requiredWhenJson : {},
    sortOrder: row.sortOrder,
  };
}

function serializeDefinition(row, placements) {
  return {
    id: row.id,
    fieldKey: row.fieldKey,
    chartKey: chartKeyFor(row),
    label: row.label,
    kind: row.kind,
    options: cleanOptions(row.optionsJson),
    linkedElement: row.linkedElement,
    placements: placements.filter((placement) => placement.definitionId === row.id).map(serializePlacement),
  };
}

export async function activeDefinitions(prisma, tenantId) {
  const rows = await prisma.customFieldDefinition.findMany({ where: { tenantId, deletedAt: null } });
  return rows.sort((a, b) => a.label.localeCompare(b.label));
}

/** Shared answers for one call, keyed by definition id. */
export async function sharedValues(prisma, tenantId, incidentId) {
  if (!incidentId) return new Map();
  const rows = await prisma.customFieldValue.findMany({ where: { tenantId, incidentId } });
  return new Map(rows.map((row) => [row.definitionId, row.value]));
}

async function saveShared(prisma, tenantId, incidentId, definitionId, value, actor) {
  const existing = await prisma.customFieldValue.findFirst({ where: { tenantId, definitionId, incidentId } });
  if (existing) {
    if (sameValue(existing.value, value)) return;
    await prisma.customFieldValue.update({ where: { id: existing.id }, data: { value, updatedBy: actor } });
  } else if (!isEmptyValue(value)) {
    await prisma.customFieldValue.create({ data: { tenantId, definitionId, incidentId, value, updatedBy: actor } });
  }
}

/** EMS definitions placed on the chart (only these share answers with the chart). */
async function emsDefinitions(prisma, tenantId) {
  const [definitions, placements] = await Promise.all([
    activeDefinitions(prisma, tenantId),
    prisma.customFieldPlacement.findMany({ where: { tenantId, module: "ems" } }),
  ]);
  const placed = new Set(placements.map((placement) => placement.definitionId));
  return definitions.filter((definition) => placed.has(definition.id));
}

/** Chart fields a new EHR copies from the call's shared answers (charts not started yet get them automatically). */
export async function chartValuesFromShared(prisma, tenantId, incidentId) {
  if (!incidentId) return {};
  const [definitions, values] = await Promise.all([emsDefinitions(prisma, tenantId), sharedValues(prisma, tenantId, incidentId)]);
  const payload = {};
  for (const definition of definitions) {
    const value = values.get(definition.id);
    if (value !== undefined && !isEmptyValue(value)) payload[chartKeyFor(definition)] = cleanValue(value);
  }
  return payload;
}

/** After an EMS save: the custom fields this save changed become the call's shared answer. */
export async function pushChartValues(prisma, { tenantId, incidentId, changedKeys, payload, actor }) {
  if (!incidentId || changedKeys.length === 0) return;
  const changed = new Set(changedKeys);
  for (const definition of await emsDefinitions(prisma, tenantId)) {
    const key = chartKeyFor(definition);
    if (changed.has(key)) await saveShared(prisma, tenantId, incidentId, definition.id, cleanValue(payload[key]), actor);
  }
}

/** Shared answers that differ from this chart (filled on another screen after the chart was started). */
export async function chartSyncChanges(prisma, { tenantId, incidentId, payload }) {
  if (!incidentId) return [];
  const [definitions, values, placements] = await Promise.all([
    emsDefinitions(prisma, tenantId),
    sharedValues(prisma, tenantId, incidentId),
    prisma.customFieldPlacement.findMany({ where: { tenantId, module: "ems" } }),
  ]);
  const changes = [];
  for (const definition of definitions) {
    const shared = values.get(definition.id);
    if (shared === undefined || isEmptyValue(shared)) continue;
    const key = chartKeyFor(definition);
    if (sameValue(payload[key] ?? "", shared)) continue;
    const placement = placements.find((entry) => entry.definitionId === definition.id);
    changes.push({ key, label: placement?.label || definition.label, chartValue: cleanValue(payload[key] ?? ""), sharedValue: cleanValue(shared) });
  }
  return changes;
}

export function register(app, prisma) {
  async function mayPlace(request, module) {
    return hasPermission(prisma, request, MODULE_PERMISSION[module]);
  }
  async function mayEditDefinitions(request) {
    return (await mayPlace(request, "ems")) || (await mayPlace(request, "neris"));
  }

  /** Field definitions and where they show. No patient data, so any signed-in member can read them. */
  app.get("/api/custom-fields", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const [definitions, placements] = await Promise.all([
        activeDefinitions(prisma, tenantId),
        prisma.customFieldPlacement.findMany({ where: { tenantId } }),
      ]);
      response.json({ ok: true, data: definitions.map((row) => serializeDefinition(row, placements)) });
    } catch (error) {
      sendError(response, error, "Could not load custom fields.");
    }
  });

  app.post("/api/custom-fields/definitions", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await mayEditDefinitions(request))) {
        response.status(403).json({ ok: false, message: "Adding custom fields needs EMS manage or NERIS settings permission." });
        return;
      }
      const data = cleanDefinitionInput(request.body);
      if ((data.kind === "select" || data.kind === "multi") && data.optionsJson.length === 0) {
        throw new PublicError("Add at least one answer for a pick-list field.");
      }
      const taken = new Set((await prisma.customFieldDefinition.findMany({ where: { tenantId }, select: { fieldKey: true } })).map((row) => row.fieldKey));
      const base = fieldKeyFromLabel(data.label);
      let fieldKey = base;
      for (let suffix = 2; taken.has(fieldKey); suffix += 1) fieldKey = `${base}_${suffix}`;
      if (!FIELD_KEY.test(fieldKey)) throw new PublicError("Give the field a name that starts with a letter.");
      const actor = actorOf(request);
      const row = await prisma.customFieldDefinition.create({ data: { tenantId, fieldKey, ...data, createdBy: actor, updatedBy: actor } });
      response.status(201).json({ ok: true, data: serializeDefinition(row, []) });
    } catch (error) {
      sendError(response, error, "Could not add the custom field.");
    }
  });

  app.patch("/api/custom-fields/definitions/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await mayEditDefinitions(request))) {
        response.status(403).json({ ok: false, message: "Changing custom fields needs EMS manage or NERIS settings permission." });
        return;
      }
      const existing = await prisma.customFieldDefinition.findFirst({ where: { id: request.params.id, tenantId, deletedAt: null } });
      if (!existing) {
        response.status(404).json({ ok: false, message: "Custom field not found." });
        return;
      }
      const data = cleanDefinitionInput(request.body, true);
      // The answer type and the chart key stay fixed once answers may exist.
      delete data.kind;
      delete data.linkedElement;
      const row = await prisma.customFieldDefinition.update({ where: { id: existing.id }, data: { ...data, updatedBy: actorOf(request) } });
      const placements = await prisma.customFieldPlacement.findMany({ where: { tenantId, definitionId: row.id } });
      response.json({ ok: true, data: serializeDefinition(row, placements) });
    } catch (error) {
      sendError(response, error, "Could not save the custom field.");
    }
  });

  app.delete("/api/custom-fields/definitions/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await mayEditDefinitions(request))) {
        response.status(403).json({ ok: false, message: "Removing custom fields needs EMS manage or NERIS settings permission." });
        return;
      }
      const existing = await prisma.customFieldDefinition.findFirst({ where: { id: request.params.id, tenantId, deletedAt: null } });
      if (!existing) {
        response.status(404).json({ ok: false, message: "Custom field not found." });
        return;
      }
      await prisma.customFieldPlacement.deleteMany({ where: { tenantId, definitionId: existing.id } });
      await prisma.customFieldDefinition.update({ where: { id: existing.id }, data: { deletedAt: new Date(), updatedBy: actorOf(request) } });
      response.json({ ok: true, data: null });
    } catch (error) {
      sendError(response, error, "Could not remove the custom field.");
    }
  });

  app.post("/api/custom-fields/placements", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const data = cleanPlacementInput(request.body);
      if (!(await mayPlace(request, data.module))) {
        response.status(403).json({ ok: false, message: `Placing fields on ${data.module.toUpperCase()} needs ${MODULE_PERMISSION[data.module]}.` });
        return;
      }
      const definitionId = text(request.body?.definitionId, 60);
      const definition = await prisma.customFieldDefinition.findFirst({ where: { id: definitionId, tenantId, deletedAt: null } });
      if (!definition) throw new PublicError("That custom field was not found.");
      if (data.module === "neris" && definition.linkedElement) {
        throw new PublicError("A field linked to a NEMSIS element can only be placed on the EMS chart.");
      }
      const duplicate = await prisma.customFieldPlacement.findFirst({
        where: { tenantId, definitionId, module: data.module, sectionId: data.sectionId },
      });
      if (duplicate) throw new PublicError("This field is already on that screen.");
      const row = await prisma.customFieldPlacement.create({ data: { tenantId, definitionId, ...data, updatedBy: actorOf(request) } });
      response.status(201).json({ ok: true, data: serializePlacement(row) });
    } catch (error) {
      sendError(response, error, "Could not place the field.");
    }
  });

  app.patch("/api/custom-fields/placements/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const existing = await prisma.customFieldPlacement.findFirst({ where: { id: request.params.id, tenantId } });
      if (!existing) {
        response.status(404).json({ ok: false, message: "Field placement not found." });
        return;
      }
      if (!(await mayPlace(request, existing.module))) {
        response.status(403).json({ ok: false, message: `Changing fields on ${existing.module.toUpperCase()} needs ${MODULE_PERMISSION[existing.module]}.` });
        return;
      }
      const data = cleanPlacementInput(request.body, true);
      delete data.module;
      delete data.sectionId;
      const row = await prisma.customFieldPlacement.update({ where: { id: existing.id }, data: { ...data, updatedBy: actorOf(request) } });
      response.json({ ok: true, data: serializePlacement(row) });
    } catch (error) {
      sendError(response, error, "Could not save the field placement.");
    }
  });

  app.delete("/api/custom-fields/placements/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const existing = await prisma.customFieldPlacement.findFirst({ where: { id: request.params.id, tenantId } });
      if (!existing) {
        response.status(404).json({ ok: false, message: "Field placement not found." });
        return;
      }
      if (!(await mayPlace(request, existing.module))) {
        response.status(403).json({ ok: false, message: `Removing fields from ${existing.module.toUpperCase()} needs ${MODULE_PERMISSION[existing.module]}.` });
        return;
      }
      await prisma.customFieldPlacement.deleteMany({ where: { tenantId, id: existing.id } });
      response.json({ ok: true, data: null });
    } catch (error) {
      sendError(response, error, "Could not remove the field from this screen.");
    }
  });

  /** Shared answers for one call (the NERIS report reads these; EMS charts sync through /api/ems/reports/:id/custom-sync). */
  app.get("/api/custom-fields/values", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const incidentId = text(request.query.incidentId, 60);
      if (!incidentId) throw new PublicError("Pick an incident.");
      const incident = await prisma.incident.findFirst({ where: { id: incidentId, tenantId }, select: { id: true } });
      if (!incident) {
        response.status(404).json({ ok: false, message: "Incident not found." });
        return;
      }
      const values = await sharedValues(prisma, tenantId, incidentId);
      response.json({ ok: true, data: Object.fromEntries(values) });
    } catch (error) {
      sendError(response, error, "Could not load custom field answers.");
    }
  });

  app.put("/api/custom-fields/values", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const incidentId = text(request.body?.incidentId, 60);
      const incident = incidentId ? await prisma.incident.findFirst({ where: { id: incidentId, tenantId }, select: { id: true } }) : null;
      if (!incident) throw new PublicError("That incident was not found.");
      const values = isPlainObject(request.body?.values) ? request.body.values : {};
      const definitions = new Map((await activeDefinitions(prisma, tenantId)).map((row) => [row.id, row]));
      const actor = actorOf(request);
      for (const [definitionId, raw] of Object.entries(values).slice(0, 200)) {
        if (!definitions.has(definitionId)) throw new PublicError("A custom field in this save was not found.");
        await saveShared(prisma, tenantId, incidentId, definitionId, cleanValue(raw), actor);
      }
      const saved = await sharedValues(prisma, tenantId, incidentId);
      response.json({ ok: true, data: Object.fromEntries(saved) });
    } catch (error) {
      sendError(response, error, "Could not save custom field answers.");
    }
  });
}
