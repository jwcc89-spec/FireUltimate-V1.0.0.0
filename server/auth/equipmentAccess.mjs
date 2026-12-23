import { resolveAccess } from "./access.mjs";

/**
 * Equipment List items fall into three groups by their type: Hose, SCBA, or other equipment.
 * Each group has its own view key (the Assets page key) and manage key, so the Hose and SCBA
 * committees can run their own items and the maintenance committee does not manage them by default.
 */
export const EQUIPMENT_CATEGORY_KEYS = {
  equipment: { view: "page.equipmentList.view", manage: "equipment.manage" },
  hose: { view: "page.hose.view", manage: "hose.manage" },
  scba: { view: "page.scba.view", manage: "scba.manage" },
};

/** Same rule as the Assets pages: a type that includes SCBA or Hose belongs to that page. */
export function equipmentCategory(equipmentType) {
  const type = String(equipmentType ?? "").toLowerCase();
  if (type.includes("scba")) return "scba";
  if (type.includes("hose")) return "hose";
  return "equipment";
}

/** The signed-in member's view and manage rights per category, resolved once per request. */
export async function equipmentAccess(prisma, request) {
  const { grants } = await resolveAccess(prisma, request);
  const allowed = (category, action) => Boolean(grants[EQUIPMENT_CATEGORY_KEYS[category]?.[action]]);
  return {
    canView: (category) => allowed(category, "view"),
    canManage: (category) => allowed(category, "manage"),
  };
}

/** Category of each Equipment List id (deleted items included, so old records keep their group). */
export async function equipmentCategories(prisma, tenantId, ids) {
  const wanted = [...new Set((ids ?? []).filter(Boolean))];
  if (wanted.length === 0) return new Map();
  const rows = await prisma.equipment.findMany({ where: { tenantId, id: { in: wanted } }, select: { id: true, equipmentType: true } });
  return new Map(rows.map((row) => [row.id, equipmentCategory(row.equipmentType)]));
}
