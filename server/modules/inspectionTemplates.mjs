/**
 * Apparatus inspection templates (Logistics 3.1 and 3.2). Templates share the ChecklistTemplate tables,
 * told apart by subjectKind "apparatus". A version's itemsJson is either the original plain sections
 * array (seeded versions) or { sections, header }, where header says which readings the template shows
 * and which are required. Old versions keep today's readings: mileage, engine hours, and pump hours required.
 *
 * Reads are open to any signed-in member; creating, editing, and deleting templates needs maintenance.manage.
 */
import { PublicError } from "../http/publicError.mjs";
import { DEFAULT_INSPECTION_SECTIONS, DEFAULT_INSPECTION_TEMPLATE_NAME, LEGACY_INSPECTION_TEMPLATE_NAME } from "./inspectionDefaults.mjs";
import { actorOf, isUniqueViolation, sendError, tenantIdOf, text } from "./moduleHelpers.mjs";

const SUBJECT_KIND = "apparatus";
const ID_PATTERN = /^[a-z0-9-]{1,40}$/;
/** Ids the inspection adds on its own: Equipment List rows and compartment inventory. */
const RESERVED_PREFIXES = ["equipment-", "inv-"];
const MAX_SECTIONS = 40;
const MAX_ITEMS = 200;

export const READING_KEYS = [
  ["mileage", "Mileage"],
  ["engineHours", "Engine Hours"],
  ["pumpHours", "Pump Hours"],
  ["generatorHours", "Generator Hours"],
  ["aerialHours", "Aerial Hours"],
];
export const READING_MODES = ["required", "optional", "hidden"];
export const DEFAULT_HEADER = Object.freeze({
  readings: Object.freeze({
    mileage: "required",
    engineHours: "required",
    pumpHours: "required",
    generatorHours: "optional",
    aerialHours: "hidden",
  }),
});

export function cleanHeader(raw) {
  const source = raw && typeof raw === "object" && raw.readings && typeof raw.readings === "object" ? raw.readings : {};
  const readings = {};
  for (const [key] of READING_KEYS) {
    readings[key] = READING_MODES.includes(source[key]) ? source[key] : DEFAULT_HEADER.readings[key];
  }
  return { readings };
}

/** { sections, header } for any version, old (plain array) or new. */
export function versionContent(version) {
  const raw = version?.itemsJson;
  if (Array.isArray(raw)) return { sections: raw, header: cleanHeader(DEFAULT_HEADER) };
  if (raw && typeof raw === "object") {
    return { sections: Array.isArray(raw.sections) ? raw.sections : [], header: cleanHeader(raw.header) };
  }
  return { sections: [], header: cleanHeader(DEFAULT_HEADER) };
}

/** Sections with stable ids: { id, title, defaultNa, items: [{ id, label }] }. Throws a PublicError when unusable. */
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
    const items = (Array.isArray(section?.items) ? section.items : []).map((item) => {
      const label = text(item?.label, 300);
      if (!label) throw new PublicError(`Every item in "${title}" needs a label.`);
      return { id: cleanId(item?.id, "item"), label };
    });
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
 * The department's default apparatus template, seeded on first use. A department seeded before 3.1 has it
 * under the old name; it is renamed to Default Engine Inspection and keeps every saved version.
 */
export async function ensureDefaultTemplate(prisma, tenantId) {
  const find = () =>
    prisma.checklistTemplate.findFirst({ where: { tenantId, subjectKind: SUBJECT_KIND, isSystem: true, deletedAt: null } });
  let template = await find();
  if (!template) {
    try {
      template = await prisma.$transaction(async (tx) => {
        const created = await tx.checklistTemplate.create({
          data: { tenantId, name: DEFAULT_INSPECTION_TEMPLATE_NAME, subjectKind: SUBJECT_KIND, isSystem: true, createdBy: "system" },
        });
        await tx.checklistTemplateVersion.create({
          data: { tenantId, templateId: created.id, version: 1, itemsJson: DEFAULT_INSPECTION_SECTIONS, createdBy: "system" },
        });
        return created;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      template = await find();
    }
  } else if (template.name === LEGACY_INSPECTION_TEMPLATE_NAME) {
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

/** Apparatus linked to each apparatus template, as unit ids. Links are ChecklistAssignment rows (targetKind apparatus). */
async function linkedUnits(prisma, tenantId) {
  const templates = await prisma.checklistTemplate.findMany({
    where: { tenantId, subjectKind: SUBJECT_KIND, deletedAt: null },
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

/** Links the template to exactly these apparatus. Each apparatus has one template, so other templates lose them. */
async function saveLinks(tx, { tenantId, templateId, unitIds, actor }) {
  const removed = { deletedAt: new Date(), updatedBy: actor };
  await tx.checklistAssignment.updateMany({ where: { tenantId, deletedAt: null, targetKind: LINK_KIND, templateId }, data: removed });
  if (unitIds.length === 0) return;
  const others = await tx.checklistTemplate.findMany({
    where: { tenantId, subjectKind: SUBJECT_KIND, id: { not: templateId } },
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

/** The template for an apparatus: the in-use template linked to it, otherwise Default Engine Inspection. */
export async function templateForUnit(prisma, tenantId, unitId) {
  const ref = text(unitId, 60);
  if (ref) {
    const links = await prisma.checklistAssignment.findMany({ where: { tenantId, deletedAt: null, targetKind: LINK_KIND, targetRef: ref } });
    for (const link of links) {
      const template = await prisma.checklistTemplate.findFirst({
        where: { id: link.templateId, tenantId, subjectKind: SUBJECT_KIND, deletedAt: null },
      });
      if (!template || template.enabled === false) continue;
      const version = await latestVersion(prisma, tenantId, template.id);
      if (version) return { template, version };
    }
  }
  return ensureDefaultTemplate(prisma, tenantId);
}

/** The template an inspection uses: the one asked for, or the default. */
export async function loadTemplate(prisma, tenantId, templateId, { requireEnabled = false } = {}) {
  const id = text(templateId, 60);
  if (!id) return ensureDefaultTemplate(prisma, tenantId);
  const template = await prisma.checklistTemplate.findFirst({
    where: { id, tenantId, subjectKind: SUBJECT_KIND, deletedAt: null },
  });
  if (!template) throw new PublicError("That inspection template was not found.");
  if (requireEnabled && template.enabled === false) throw new PublicError("That inspection template is turned off.");
  const version = await latestVersion(prisma, tenantId, template.id);
  if (!version) throw new PublicError("That inspection template has no items yet.");
  return { template, version };
}

export function serializeTemplate({ template, version }, apparatus = []) {
  const { sections, header } = versionContent(version);
  return {
    templateId: template.id,
    versionId: version.id,
    version: version.version,
    name: template.name,
    enabled: template.enabled !== false,
    isSystem: template.isSystem === true,
    apparatus,
    sections,
    header,
  };
}

function readTemplateBody(body) {
  const name = text(body?.name, 200);
  if (!name) throw new PublicError("Enter a template name.");
  return {
    name,
    enabled: body?.enabled !== false,
    apparatus: cleanUnitIds(body?.apparatus),
    content: { sections: cleanApparatusSections(body?.sections), header: cleanHeader(body?.header) },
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
      const loaded = request.query.templateId
        ? await loadTemplate(prisma, tenantId, request.query.templateId)
        : await templateForUnit(prisma, tenantId, request.query.subjectRef);
      response.json({ ok: true, data: serializeTemplate(loaded) });
    } catch (error) {
      sendError(response, error, "Could not load the inspection checklist.");
    }
  });

  app.get("/api/inspections/templates", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      await ensureDefaultTemplate(prisma, tenantId);
      const templates = await prisma.checklistTemplate.findMany({
        where: { tenantId, subjectKind: SUBJECT_KIND, deletedAt: null },
        orderBy: { name: "asc" },
      });
      const links = await linkedUnits(prisma, tenantId);
      const rows = [];
      for (const template of templates) {
        const version = await latestVersion(prisma, tenantId, template.id);
        if (version) rows.push(serializeTemplate({ template, version }, links.get(template.id) ?? []));
      }
      rows.sort((a, b) => Number(b.isSystem) - Number(a.isSystem) || a.name.localeCompare(b.name));
      response.json({ ok: true, data: rows });
    } catch (error) {
      sendError(response, error, "Could not load the inspection templates.");
    }
  });

  app.post("/api/inspections/templates", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const input = readTemplateBody(request.body);
      const actor = actorOf(request);
      const created = await prisma
        .$transaction(async (tx) => {
          const template = await tx.checklistTemplate.create({
            data: { tenantId, name: input.name, subjectKind: SUBJECT_KIND, enabled: input.enabled, createdBy: actor, updatedBy: actor },
          });
          const version = await tx.checklistTemplateVersion.create({
            data: { tenantId, templateId: template.id, version: 1, itemsJson: input.content, createdBy: actor },
          });
          await saveLinks(tx, { tenantId, templateId: template.id, unitIds: input.apparatus, actor });
          return { template, version };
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
      const input = readTemplateBody(request.body);
      const actor = actorOf(request);
      if (current.template.isSystem && !input.enabled) throw new PublicError("The default template stays in use.");
      const changed = JSON.stringify(versionContent(current.version)) !== JSON.stringify(input.content);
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
          await saveLinks(tx, { tenantId, templateId: current.template.id, unitIds: input.apparatus, actor });
          return { template: { ...current.template, name: input.name, enabled: input.enabled }, version };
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
