/**
 * Scan for kit items that expire within the department's warning days, or have expired (Logistics 2.5).
 * One alert per kit per earliest expiration date. We remember it by the alert's link (it carries the kit id
 * and the date), like the PM due scan, so no new table is needed. Every query is tenant-scoped. Never throws.
 */
import { loadSettings } from "../modules/controlled.mjs";
import { kitExpirations } from "../modules/kitSeals.mjs";
import { notifyEvent } from "./dispatch.mjs";

export async function scanKitExpirations(prisma, { now = new Date() } = {}) {
  let sent = 0;
  try {
    const kits = await prisma.kit.findMany({ where: { deletedAt: null }, orderBy: { tenantId: "asc" }, take: 2000 });
    const byTenant = new Map();
    for (const kit of kits) byTenant.set(kit.tenantId, [...(byTenant.get(kit.tenantId) ?? []), kit]);
    for (const [tenantId, tenantKits] of byTenant) {
      const settings = await loadSettings(prisma, tenantId);
      const rows = await kitExpirations(prisma, tenantId, tenantKits, { warningDays: settings.expirationWarningDays, now });
      for (const kit of tenantKits) {
        const due = rows.filter((row) => row.kitId === kit.id && (row.status === "soon" || row.status === "expired"));
        if (due.length === 0) continue;
        const linkPath = `/assets/kits?tab=expirations&kit=${kit.id}&exp=${due[0].expiresOn}`;
        const already = await prisma.notification.findFirst({ where: { tenantId, eventKey: "kit.expiring", linkPath }, select: { id: true } });
        if (already) continue;
        const expired = due.some((row) => row.status === "expired");
        const result = await notifyEvent(prisma, {
          tenantId,
          eventKey: "kit.expiring",
          title: `${expired ? "Expired in" : "Expiring soon in"} ${kit.name}`,
          body: due.map((row) => `${row.label}: ${row.expiresOn}`).join("; ").slice(0, 500),
          linkPath,
          now,
        });
        sent += result?.notified ?? 0;
      }
    }
  } catch (error) {
    console.error("[notifications] kit expiration scan failed:", error?.message ?? error);
  }
  return { sent };
}
