/**
 * Hourly scan: tells the right people when a date-based preventive maintenance (PM) schedule is due within 7 days or overdue.
 * One alert per schedule per due date. We remember it by the alert's link (it carries the schedule id and due date),
 * so no new table is needed. Every query is tenant-scoped. Never throws.
 */
import { notifyEvent } from "./dispatch.mjs";

const DAYS_AHEAD = 7;
const DAY_MS = 86_400_000;

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

export async function scanPmDue(prisma, { now = new Date() } = {}) {
  let sent = 0;
  try {
    const horizon = new Date(`${dateKey(new Date(now.getTime() + DAYS_AHEAD * DAY_MS))}T00:00:00.000Z`);
    const schedules = await prisma.pmSchedule.findMany({
      where: { deletedAt: null, active: true, trackingBasis: "date", nextDueAt: { not: null, lte: horizon } },
      orderBy: [{ tenantId: "asc" }, { nextDueAt: "asc" }],
      take: 500,
    });
    const today = dateKey(now);
    for (const schedule of schedules) {
      const due = dateKey(schedule.nextDueAt);
      const path = schedule.assetKind === "equipment" ? "/apparatus/equipment-maintenance" : "/apparatus/maintenance-logs";
      const linkPath = `${path}?tab=pm&pm=${schedule.id}&due=${due}`;
      const already = await prisma.notification.findFirst({
        where: { tenantId: schedule.tenantId, eventKey: "maintenance.pmDue", linkPath },
        select: { id: true },
      });
      if (already) continue;
      const overdue = due < today;
      const result = await notifyEvent(prisma, {
        tenantId: schedule.tenantId,
        eventKey: "maintenance.pmDue",
        title: `${overdue ? "PM overdue" : "PM due"}: ${schedule.name}${schedule.assetRef ? ` - ${schedule.assetRef}` : ""}`,
        body: `${overdue ? "Was due" : "Due"} ${due}.`,
        linkPath,
        now,
      });
      sent += result?.notified ?? 0;
    }
  } catch (error) {
    console.error("[notifications] PM due scan failed:", error?.message ?? error);
  }
  return { sent };
}
