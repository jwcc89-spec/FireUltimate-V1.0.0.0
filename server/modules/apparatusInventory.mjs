/**
 * Equipment carried on each apparatus, grouped by compartment and subheader. Every inspection of the unit
 * adds one check row per item. Reading is open to any signed-in member; saving needs maintenance.manage
 * (PUT /api/equipment/inventory is covered by the /api/equipment rule in permissionForRequest).
 */
import { PublicError } from "../http/publicError.mjs";
import { actorOf, canManage, sendError, tenantIdOf, text } from "./moduleHelpers.mjs";

/** Inspection item ids for inventory rows start with this, so they never collide with template items. */
export const INVENTORY_ITEM_PREFIX = "inv-";
const INVENTORY_SECTION_PREFIX = "inv-";
const MAX_COMPARTMENTS = 60;
const MAX_SUBHEADERS = 40;
const MAX_ITEMS = 200;

function cleanId(raw, used, prefix) {
  const candidate = String(raw ?? "").trim();
  const id = /^[A-Za-z0-9_-]{1,40}$/.test(candidate) && !used.has(candidate) ? candidate : "";
  const finalId = id || `${prefix}${Math.random().toString(36).slice(2, 10)}`;
  used.add(finalId);
  return finalId;
}

/** Cleans the compartment layout sent by the editor. Ids are kept when valid so saved inspections still match. */
export function cleanCompartments(raw) {
  if (!Array.isArray(raw)) return [];
  const used = new Set();
  const compartments = [];
  for (const compartment of raw.slice(0, MAX_COMPARTMENTS)) {
    const title = text(compartment?.title, 120);
    const subheaders = [];
    for (const subheader of (Array.isArray(compartment?.subheaders) ? compartment.subheaders : []).slice(0, MAX_SUBHEADERS)) {
      const items = [];
      for (const item of (Array.isArray(subheader?.items) ? subheader.items : []).slice(0, MAX_ITEMS)) {
        const label = text(item?.label, 200);
        if (!label) continue;
        const quantity = Number(item?.quantity);
        items.push({
          id: cleanId(item?.id, used, "i"),
          label,
          quantity: Number.isInteger(quantity) && quantity > 0 && quantity <= 9999 ? quantity : null,
        });
      }
      const subTitle = text(subheader?.title, 120);
      if (!subTitle && items.length === 0) continue;
      subheaders.push({ id: cleanId(subheader?.id, used, "s"), title: subTitle, items });
    }
    if (!title && subheaders.length === 0) continue;
    if (!title) throw new PublicError("Every compartment needs a name.");
    compartments.push({ id: cleanId(compartment?.id, used, "c"), title, subheaders });
  }
  return compartments;
}

/** The unit's compartments as inspection sections. Item labels show the expected quantity. */
export function inventorySections(compartments) {
  return (Array.isArray(compartments) ? compartments : []).map((compartment) => ({
    id: `${INVENTORY_SECTION_PREFIX}${compartment.id}`,
    title: compartment.title,
    compartment: true,
    defaultNa: false,
    items: (compartment.subheaders ?? []).flatMap((subheader) =>
      (subheader.items ?? []).map((item) => ({
        id: `${INVENTORY_ITEM_PREFIX}${item.id}`,
        label: item.quantity ? `${item.label} (${item.quantity})` : item.label,
        ...(subheader.title ? { group: subheader.title } : {}),
      })),
    ),
  }));
}

export async function loadInventory(prisma, tenantId, unitRef) {
  if (!unitRef) return null;
  return prisma.apparatusInventory.findFirst({ where: { tenantId, unitRef, deletedAt: null } });
}

/** Inspections keep working with no compartment rows if the ApparatusInventory migration hasn't been applied yet. */
export async function unitInventorySections(prisma, tenantId, unitRef) {
  try {
    const row = await loadInventory(prisma, tenantId, unitRef);
    return inventorySections(row?.compartmentsJson);
  } catch (error) {
    if (error?.code === "P2021") return [];
    throw error;
  }
}

function serialize(row, unitRef) {
  return {
    unitRef: row?.unitRef ?? unitRef,
    compartments: Array.isArray(row?.compartmentsJson) ? row.compartmentsJson : [],
    updatedAt: row ? row.updatedAt.toISOString() : "",
    updatedBy: row?.updatedBy ?? "",
  };
}

export function registerInventoryRoutes(app, prisma) {
  app.get("/api/equipment/inventory", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      const unitRef = text(request.query.unit, 200);
      if (unitRef) {
        response.json({ ok: true, data: serialize(await loadInventory(prisma, tenantId, unitRef), unitRef) });
        return;
      }
      const rows = await prisma.apparatusInventory.findMany({ where: { tenantId, deletedAt: null }, orderBy: { unitRef: "asc" } });
      response.json({ ok: true, data: rows.map((row) => serialize(row, row.unitRef)) });
    } catch (error) {
      sendError(response, error, "Could not load the compartment inventory.");
    }
  });

  app.put("/api/equipment/inventory", async (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    try {
      if (!(await canManage(prisma, request))) {
        response.status(403).json({ ok: false, code: "FORBIDDEN", message: "Only people who manage maintenance can change a unit's inventory." });
        return;
      }
      const body = request.body ?? {};
      const unitRef = text(body.unitRef, 200);
      if (!unitRef) throw new PublicError("Pick an apparatus.");
      const compartments = cleanCompartments(body.compartments);
      const actor = actorOf(request);
      const existing = await loadInventory(prisma, tenantId, unitRef);
      if (existing) {
        await prisma.apparatusInventory.updateMany({
          where: { id: existing.id, tenantId },
          data: { compartmentsJson: compartments, updatedBy: actor },
        });
      } else {
        await prisma.apparatusInventory.create({
          data: { tenantId, unitRef, compartmentsJson: compartments, createdBy: actor, updatedBy: actor },
        });
      }
      response.json({ ok: true, data: serialize(await loadInventory(prisma, tenantId, unitRef), unitRef) });
    } catch (error) {
      sendError(response, error, "Could not save the compartment inventory.");
    }
  });
}
