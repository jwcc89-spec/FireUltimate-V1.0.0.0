/**
 * Apparatus inspection and daily rig check templates (Logistics 3.1, 3.2, 3.3). Templates share the
 * ChecklistTemplate tables, told apart by subjectKind: "apparatus" for inspections, "rigcheck" for daily
 * rig checks. A version's itemsJson is either the original plain sections array (seeded inspection
 * versions) or { sections, header }, where header says which readings the template shows and which are
 * required, and which rows the form adds on its own (Equipment List items, compartment inventory, kits).
 * Old versions keep today's readings: mileage, engine hours, and pump hours required.
 *
 * Reads are open to any signed-in member; creating, editing, and deleting templates needs maintenance.manage.
 */
import { PublicError } from "../http/publicError.mjs";
import {
  DEFAULT_INSPECTION_SECTIONS,
  DEFAULT_INSPECTION_TEMPLATE_NAME,
  DEFAULT_RIG_CHECK_SECTIONS,
  DEFAULT_RIG_CHECK_TEMPLATE_NAME,
  LEGACY_INSPECTION_TEMPLATE_NAME,
  LEVEL_OPTIONS,
} from "./inspectionDefaults.mjs";
import { actorOf, isUniqueViolation, sendError, tenantIdOf, text } from "./moduleHelpers.mjs";

const ID_PATTERN = /^[a-z0-9-]{1,40}$/;
/** Ids the form adds on its own: Equipment List rows, compartment inventory, and kit contents. */
const RESERVED_PREFIXES = ["equipment-", "inv-", "kit-"];
const MAX_SECTIONS = 40;
const MAX_ITEMS = 200;
const MAX_CHOICES = 20;

export const READING_KEYS = [
  ["mileage", "Mileage"],
  ["engineHours", "Engine Hours"],
  ["pumpHours", "Pump Hours"],
  ["generatorHours", "Generator Hours"],
  ["aerialHours", "Aerial Hours"],
];
export const READING_MODES = ["required", "optional", "hidden"];
/** Rows the form adds from the apparatus: Equipment List items, compartment inventory, and kit contents. */
export const EXTRA_KEYS = ["equipment", "inventory", "kits"];
export const DEFAULT_HEADER = Object.freeze({
  readings: Object.freeze({
    mileage: "required",
    engineHours: "required",
    pumpHours: "required",
    generatorHours: "optional",
    aerialHours: "hidden",
  }),
  extras: Object.freeze({ equipment: true, inventory: true, kits: false }),
});
export const DEFAULT_RIG_CHECK_HEADER = Object.freeze({
  readings: Object.freeze({
    mileage: "optional",
    engineHours: "optional",
    pumpHours: "hidden",
    generatorHours: "hidden",
    aerialHours: "hidden",
  }),
  extras: Object.freeze({ equipment: false, inventory: false, kits: true }),
});

/** The two kinds of apparatus check. Links to apparatus are ChecklistAssignment rows (targetKind apparatus) for both. */
export const CHECK_KINDS = Object.freeze({
  inspection: Object.freeze({
    key: "inspection",
    subjectKind: "apparatus",
    numberPrefix: "INS",
    defaultName: DEFAULT_INSPECTION_TEMPLATE_NAME,
    defaultHeader: DEFAULT_HEADER,
    seedItems: () => DEFAULT_INSPECTION_SECTIONS,
  }),
  rigCheck: Object.freeze({
    key: "rigCheck",
    subjectKind: "rigcheck",
    numberPrefix: "RIG",
    defaultName: DEFAULT_RIG_CHECK_TEMPLATE_NAME,
    defaultHeader: DEFAULT_RIG_CHECK_HEADER,
    seedItems: () => ({ sections: DEFAULT_RIG_CHECK_SECTIONS, header: DEFAULT_RIG_CHECK_HEADER }),
  }),
});
export const CHECK_SUBJECT_KINDS = Object.values(CHECK_KINDS).map((kind) => kind.subjectKind);

/** "rigCheck" picks daily rig checks; anything else is an apparatus inspection. */
export function checkKind(raw) {
  return raw === "rigCheck" ? CHECK_KINDS.rigCheck : CHECK_KINDS.inspection;
}

export function kindOfSubject(subjectKind) {
  return Object.values(CHECK_KINDS).find((kind) => kind.subjectKind === subjectKind) ?? CHECK_KINDS.inspection;
}

export function cleanHeader(raw, fallback = DEFAULT_HEADER) {
  const source = raw && typeof raw === "object" ? raw : {};
  const sourceReadings = source.readings && typeof source.readings === "object" ? source.readings : {};
  const sourceExtras = source.extras && typeof source.extras === "object" ? source.extras : {};
  const readings = {};
  for (const [key] of READING_KEYS) {
    readings[key] = READING_MODES.includes(sourceReadings[key]) ? sourceReadings[key] : fallback.readings[key];
  }
  const extras = {};
  for (const key of EXTRA_KEYS) {
    extras[key] = typeof sourceExtras[key] === "boolean" ? sourceExtras[key] : fallback.extras[key];
  }
  return { readings, extras };
}

/** { sections, header } for any version, old (plain array) or new. */
export function versionContent(version, kind = CHECK_KINDS.inspection) {
  const raw = version?.itemsJson;
  if (Array.isArray(raw)) return { sections: raw, header: cleanHeader(kind.defaultHeader, kind.defaultHeader) };
  if (raw && typeof raw === "object") {
    return { sections: Array.isArray(raw.sections) ? raw.sections : [], header: cleanHeader(raw.header, kind.defaultHeader) };
  }
  return { sections: [], header: cleanHeader(kind.defaultHeader, kind.defaultHeader) };
}

/**
 * One template item. "status" items (the default, saved without a type) are answered OK, X, O or N/A.
 * "level" and "select" items are answered by picking a choice; choices in failOptions count as Repair Needed.
 */
function cleanItem(item, title, cleanId) {
  const label = text(item?.label, 300);
  if (!label) throw new PublicError(`Every item in "${title}" needs a label.`);
  const id = cleanId(item?.id, "item");
  const type = item?.type === "level" || item?.type === "select" ? item.type : "status";
  if (type === "status") return { id, label };
  const options =
    type === "level"
      ? [...LEVEL_OPTIONS]
      : [...new Set((Array.isArray(item?.options) ? item.options : []).map((option) => text(option, 100)).filter(Boolean))];
  if (type === "select" && options.length < 2) throw new PublicError(`Give "${label}" at least two choices.`);
  if (options.length > MAX_CHOICES) throw new PublicError(`"${label}" can have at most ${MAX_CHOICES} choices.`);
  const failOptions = [...new Set((Array.isArray(item?.failOptions) ? item.failOptions : []).map((option) => text(option, 100)))].filter(
    (option) => options.includes(option),
  );
  return { id, label, type, options, failOptions };
}

/** Sections with stable ids: { id, title, defaultNa, items: [{ id, label, type?, options?, failOptions? }] }. Throws a PublicError when unusable. */
export function cleanApparatusSections(raw) {
  if (!Array.isArray(raw) || raw.length === 0) throw new PublicError("Add at least one section.");
  if (raw.length > MAX_SECTIONS) throw new PublicError(`A template can have at most ${MAX_SECTIONS} sections.`);
  const used = new Set();
  const cleanId = (value, what) => {
    const id = String(value ?? "").trim().toLowerCase();
    if (!ID_PATTERN.test(id) || RESERVED_PREFIXES.some((prefix) => id.startsWith(prefix))) {
      throw new PublicError(`A ${what} has an id the server cannot use. Reload the page and try again.`);
    }
    if (used.has(id)) throw new PublicError(`Two ${what}s share the id ${id}. Reload the page and try again.`);
    used.add(id);
    return id;
  };
  let itemCount = 0;
  const sections = raw.map((section, index) => {
    const title = text(section?.title, 200);
    if (!title) throw new PublicError(`Give section ${index + 1} a title.`);
    const items = (Array.isArray(section?.items) ? section.items : []).map((item) => cleanItem(item, title, cleanId));
    if (items.length === 0) throw new PublicError(`Add at least one item to "${title}".`);
    itemCount += items.length;
    return { id: cleanId(section?.id, "section"), title, defaultNa: section?.defaultNa === true, items };
  });
  if (itemCount > MAX_ITEMS * MAX_SECTIONS) throw new PublicError("That template has too many items.");
  return sections;
}

async function latestVersion(prisma, tenantId, templateId) {
  return prisma.checklistTemplateVersion.findFirst({ where: { tenantId, templateId }, orderBy: { version: "desc" } });
}

/**
 * The department's default template of a kind, seeded on first use. A department seeded before 3.1 has the
 * inspection default under the old name; it is renamed to Default Engine Inspection and keeps every saved version.
 */
export async function ensureDefaultTemplate(prisma, tenantId, kind = CHECK_KINDS.inspection) {
  const find = () =>
    prisma.checklistTemplate.findFirst({ where: { tenantId, subjectKind: kind.subjectKind, isSystem: true, deletedAt: null } });
  let template = await find();
  if (!template) {
    try {
      template = await prisma.$transaction(async (tx) => {
        const created = await tx.checklistTemplate.create({
          data: { tenantId, name: kind.defaultName, subjectKind: kind.subjectKind, isSystem: true, createdBy: "system" },
        });
        await tx.checklistTemplateVersion.create({
          data: { tenantId, templateId: created.id, version: 1, itemsJson: kind.seedItems(), createdBy: "system" },
        });
        return created;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      template = await find();
      if (!template) {
        throw new PublicError(`Another template is already named "${kind.defaultName}". Rename it so the default can be created.`);
      }
    }
  } else if (kind === CHECK_KINDS.inspection && template.name === LEGACY_INSPECTION_TEMPLATE_NAME) {
    try {
      await prisma.checklistTemplate.updateMany({
        where: { id: template.id, tenantId },
        data: { name: DEFAULT_INSPECTION_TEMPLATE_NAME, updatedBy: "system" },
      });
      template = { ...template, name: DEFAULT_INSPECTION_TEMPLATE_NAME };
    } catch (error) {
      // A department that already named another template "Default Engine Inspection" keeps the old name.
      if (!isUniqueViolation(error)) throw error;
    }
  }
  return { template, version: await latestVersion(prisma, tenantId, template.id) };
}

const LINK_KIND = "apparatus";
const MAX_LINKS = 200;

/** Apparatus linked to each template of a kind, as unit ids. Links are ChecklistAssignment rows (targetKind apparatus). */
async function linkedUnits(prisma, tenantId, kind) {
  const templates = await prisma.checklistTemplate.findMany({
    where: { tenantId, subjectKind: kind.subjectKind, deletedAt: null },
    select: { id: true },
  });
  const ids = templates.map((row) => row.id);
  if (ids.length === 0) return new Map();
  const links = await prisma.checklistAssignment.findMany({
    where: { tenantId, deletedAt: null, targetKind: LINK_KIND, templateId: { in: ids } },
  });
  const byTemplate = new Map();
  for (const link of links) byTemplate.set(link.templateId, [...(byTemplate.get(link.templateId) ?? []), link.targetRef]);
  return byTemplate;
}

function cleanUnitIds(raw) {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.map((value) => text(value, 60)).filter(Boolean))].slice(0, MAX_LINKS);
}

/** Links the template to exactly these apparatus. Each apparatus has one template per kind, so other templates of the kind lose them. */
async function saveLinks(tx, { tenantId, templateId, unitIds, actor, kind }) {
  const removed = { deletedAt: new Date(), updatedBy: actor };
  await tx.checklistAssignment.updateMany({ where: { tenantId, deletedAt: null, targetKind: LINK_KIND, templateId }, data: removed });
  if (unitIds.length === 0) return;
  const others = await tx.checklistTemplate.findMany({
    where: { tenantId, subjectKind: kind.subjectKind, id: { not: templateId } },
    select: { id: true },
  });
  if (others.length > 0) {
    await tx.checklistAssignment.updateMany({
      where: { tenantId, deletedAt: null, targetKind: LINK_KIND, targetRef: { in: unitIds }, templateId: { in: others.map((row) => row.id) } },
      data: removed,
    });
  }
  const startsOn = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  for (const unitId of unitIds) {
    await tx.checklistAssignment.create({
      data: { tenantId, templateId, targetKind: LINK_KIND, targetRef: unitId, frequency: "once", startsOn, createdBy: actor, updatedBy: actor },
    });
  }
}

/** The template of a kind for an apparatus: the in-use template linked to it, otherwise the kind's default. */
export async function templateForUnit(prisma, tenantId, unitId, kind = CHECK_KINDS.inspection) {
  const ref = text(unitId, 60);
  if (ref) {
    const links = await prisma.checklistAssignment.findMany({ where: { tenantId, deletedAt: null, targetKind: LINK_KIND, targetRef: ref } });
    for (const link of links) {
      const template = await prisma.checklistTemplate.findFirst({
        where: { id: link.templateId, tenantId, subjectKind: kind.subjectKind, deletedAt: null },
      });
      if (!template || template.enabled === false) continue;
      const version = await latestVersion(prisma, tenantId, template.id);
      if (version) return { template, version, kind };
    }
  }
  return { ...(await ensureDefaultTemplate(prisma, tenantId, kind)), kind };
}

/** A template by id, of the given kind (or either kind when none is given), or the kind's default when no id is given. */
export async function loadTemplate(prisma, tenantId, templateId, { requireEnabled = false, kind = null } = {}) {
  const id = text(templateId, 60);
  if (!id) return { ...(await ensureDefaultTemplate(prisma, tenantId, kind ?? CHECK_KINDS.inspection)), kind: kind ?? CHECK_KINDS.inspection };
  const template = await prisma.checklistTemplate.findFirst({
    where: { id, tenantId, subjectKind: kind ? kind.subjectKind : { in: CHECK_SUBJECT_KINDS }, deletedAt: null },
  });
  if (!template) throw new PublicError("That template was not found.");
  if (requireEnabled && template.enabled === false) throw new PublicError("That template is turned off.");
  const version = await latestVersion(prisma, tenantId, template.id);
  if (!version) throw new PublicError("That template has no items yet.");
  return { template, version, kind: kindOfSubject(template.subjectKind) };
}

export function serializeTemplate({ template, version, kind }, apparatus = []) {
  const resolved = kind ?? kindOfSubject(template.subjectKind);
  const { sections, header } = versionContent(version, resolved);
  return {
    templateId: template.id,
    versionId: version.id,
    version: version.version,
    kind: resolved.key,
    name: template.name,
    enabled: template.enabled !== false,
    isSystem: template.isSystem === true,
    apparatus,
    sections,
    header,
  };
}

function readTemplateBody(body, kind) {
  const name = text(body?.name, 200);
  if (!name) throw new PublicError("Enter a template name.");
  return {
    name,
    enabled: body?.enabled !== false,
    apparatus: cleanUnitIds(body?.apparatus),
    content: { sections: cleanApparatusSections(body?.sections), header: cleanHeader(body?.header, kind.defaultHeader) },
  };
}

function nameTaken(error) {
  return isUniqueViolation(error) ? new PublicError("Another template already uses that name. Pick a different name.") : error;
}

export function registerTemplateRoutes(app, prisma) {
  app.get("/api/inspections/template", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const kind = checkKind(request.query.kind);
      const loaded = request.query.templateId
        ? await loadTemplate(prisma, tenantId, request.query.templateId, { kind })
        : await templateForUnit(prisma, tenantId, request.query.subjectRef, kind);
      response.json({ ok: true, data: serializeTemplate(loaded) });
    } catch (error) {
      sendError(response, error, "Could not load the checklist.");
    }
  });

  app.get("/api/inspections/templates", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const kind = checkKind(request.query.kind);
      await ensureDefaultTemplate(prisma, tenantId, kind);
      const templates = await prisma.checklistTemplate.findMany({
        where: { tenantId, subjectKind: kind.subjectKind, deletedAt: null },
        orderBy: { name: "asc" },
      });
      const links = await linkedUnits(prisma, tenantId, kind);
      const rows = [];
      for (const template of templates) {
        const version = await latestVersion(prisma, tenantId, template.id);
        if (version) rows.push(serializeTemplate({ template, version, kind }, links.get(template.id) ?? []));
      }
      rows.sort((a, b) => Number(b.isSystem) - Number(a.isSystem) || a.name.localeCompare(b.name));
      response.json({ ok: true, data: rows });
    } catch (error) {
      sendError(response, error, "Could not load the templates.");
    }
  });

  app.post("/api/inspections/templates", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const kind = checkKind(request.body?.kind ?? request.query.kind);
      const input = readTemplateBody(request.body, kind);
      const actor = actorOf(request);
      const created = await prisma
        .$transaction(async (tx) => {
          const template = await tx.checklistTemplate.create({
            data: { tenantId, name: input.name, subjectKind: kind.subjectKind, enabled: input.enabled, createdBy: actor, updatedBy: actor },
          });
          const version = await tx.checklistTemplateVersion.create({
            data: { tenantId, templateId: template.id, version: 1, itemsJson: input.content, createdBy: actor },
          });
          await saveLinks(tx, { tenantId, templateId: template.id, unitIds: input.apparatus, actor, kind });
          return { template, version, kind };
        })
        .catch((error) => {
          throw nameTaken(error);
        });
      response.status(201).json({ ok: true, data: serializeTemplate(created, input.apparatus) });
    } catch (error) {
      sendError(response, error, "Could not save the template.");
    }
  });

  app.patch("/api/inspections/templates/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const current = await loadTemplate(prisma, tenantId, request.params.id);
      const { kind } = current;
      const input = readTemplateBody(request.body, kind);
      const actor = actorOf(request);
      if (current.template.isSystem && !input.enabled) throw new PublicError("The default template stays in use.");
      const changed = JSON.stringify(versionContent(current.version, kind)) !== JSON.stringify(input.content);
      const saved = await prisma
        .$transaction(async (tx) => {
          await tx.checklistTemplate.updateMany({
            where: { id: current.template.id, tenantId },
            data: { name: input.name, enabled: input.enabled, updatedBy: actor },
          });
          const version = changed
            ? await tx.checklistTemplateVersion.create({
                data: {
                  tenantId,
                  templateId: current.template.id,
                  version: current.version.version + 1,
                  itemsJson: input.content,
                  createdBy: actor,
                },
              })
            : current.version;
          await saveLinks(tx, { tenantId, templateId: current.template.id, unitIds: input.apparatus, actor, kind });
          return { template: { ...current.template, name: input.name, enabled: input.enabled }, version, kind };
        })
        .catch((error) => {
          throw nameTaken(error);
        });
      response.json({ ok: true, data: serializeTemplate(saved, input.apparatus) });
    } catch (error) {
      sendError(response, error, "Could not save the template.");
    }
  });

  app.delete("/api/inspections/templates/:id", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const { template } = await loadTemplate(prisma, tenantId, request.params.id);
      if (template.isSystem) throw new PublicError("The default template cannot be deleted.");
      const removed = { deletedAt: new Date(), updatedBy: actorOf(request) };
      await prisma.$transaction(async (tx) => {
        await tx.checklistTemplate.updateMany({ where: { id: template.id, tenantId }, data: removed });
        await tx.checklistAssignment.updateMany({ where: { tenantId, deletedAt: null, targetKind: LINK_KIND, templateId: template.id }, data: removed });
      });
      response.json({ ok: true });
    } catch (error) {
      sendError(response, error, "Could not delete the template.");
    }
  });
}
