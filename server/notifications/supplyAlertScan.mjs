/**
 * Hourly scan: supplies below minimum, and lots that expire within the department's warning days.
 * One alert per item per day. We remember it by the alert's link (item id and the date), so no new table is needed.
 * Every query is tenant-scoped. Never throws.
 */
import { supplyExpiring, supplyReorder } from "../modules/supplies.mjs";
import { notifyEvent } from "./dispatch.mjs";

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

async function sendOnce(prisma, { tenantId, eventKey, title, body, linkPath, now }) {
  const already = await prisma.notification.findFirst({
    where: { tenantId, eventKey, linkPath },
    select: { id: true },
  });
  if (already) return 0;
  const result = await notifyEvent(prisma, { tenantId, eventKey, title, body, linkPath, now });
  return result?.notified ?? 0;
}

export async function scanSupplyAlerts(prisma, { now = new Date() } = {}) {
  let sent = 0;
  try {
    const tenants = await prisma.supplyItem.findMany({
      where: { active: true },
      select: { tenantId: true },
      distinct: ["tenantId"],
      take: 500,
    });
    const today = dateKey(now);
    for (const { tenantId } of tenants) {
      const low = await supplyReorder(prisma, tenantId);
      for (const item of low) {
        sent += await sendOnce(prisma, {
          tenantId,
          eventKey: "supply.belowMinimum",
          title: `Supply below minimum: ${item.name}`,
          body: `${item.onHand} on hand; minimum is ${item.minimum}.`,
          linkPath: `/e-checks/supplies?tab=reorder&item=${item.id}&day=${today}`,
          now,
        });
      }
      const expiring = await supplyExpiring(prisma, tenantId, { now });
      const byItem = new Map();
      for (const lot of expiring) {
        const list = byItem.get(lot.itemId) ?? [];
        list.push(lot);
        byItem.set(lot.itemId, list);
      }
      for (const [itemId, lots] of byItem) {
        const expired = lots.some((lot) => lot.status === "expired");
        sent += await sendOnce(prisma, {
          tenantId,
          eventKey: "supply.expiring",
          title: `${expired ? "Supply expired" : "Supply expiring"}: ${lots[0].itemName}`,
          body: lots.map((lot) => `${lot.lotNumber || "lot"} at ${lot.locationId}: ${lot.expiration}`).join("; ").slice(0, 500),
          linkPath: `/e-checks/supplies?tab=expiring&item=${itemId}&day=${today}`,
          now,
        });
      }
    }
  } catch (error) {
    console.error("[notifications] supply alert scan failed:", error?.message ?? error);
  }
  return { sent };
}
