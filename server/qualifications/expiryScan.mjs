/**
 * Qualification expiry alerts (Shared foundations 5.2d). 30 days before the last good day the member
 * and admins are told once; after it passes, admins are told once. Expiry comes from PersonQualification,
 * except Paramedic and EMT-B, which use the EMS license date on Personnel details.
 * We remember what was sent by the alert's link, so no new table is needed. Tenant-scoped. Never throws.
 */
import { notifyEvent } from "../notifications/dispatch.mjs";
import { dateOnly, usesEmsLicense } from "./effective.mjs";
import { loadQualificationTables } from "./store.mjs";

const WARN_DAYS = 30;
/** A date older than this is not announced again; the schedule still shows it red. */
const LOOK_BACK_DAYS = 30;

const ZONES = [
  ["eastern", "America/New_York"],
  ["mountain", "America/Denver"],
  ["pacific", "America/Los_Angeles"],
];

/** Today's date where the department is. Central unless Department Details says otherwise. */
export function departmentDateKey(timeZoneLabel, now) {
  const label = String(timeZoneLabel ?? "").toLowerCase();
  const timeZone = ZONES.find(([word]) => label.includes(word))?.[1] ?? "America/Chicago";
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function addDays(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function shortDate(dateKey) {
  const [year, month, day] = dateKey.split("-");
  return `${month}-${day}-${year.slice(2)}`;
}

/** What is due for an alert today: one entry per person and qualification. */
export function dueExpirations({ qualifications, holdings, users, details }, today) {
  const active = new Map(qualifications.filter((entry) => entry.active !== false).map((entry) => [entry.id, entry]));
  const accounts = new Set(users.map((user) => user.id));
  const detailsByUser = new Map(details.map((entry) => [entry.userId, entry]));
  const soonest = addDays(today, WARN_DAYS);
  const oldest = addDays(today, -LOOK_BACK_DAYS);
  return holdings.flatMap((holding) => {
    const qualification = active.get(holding.qualificationId);
    if (!qualification || !accounts.has(holding.userId)) return [];
    const person = detailsByUser.get(holding.userId);
    const expiresOn = dateOnly(usesEmsLicense(qualification.name) ? person?.emsLicenseExpiresOn : holding.expiresOn);
    if (!expiresOn || expiresOn > soonest || expiresOn < oldest) return [];
    return [{
      userId: holding.userId,
      qualificationId: qualification.id,
      qualification: qualification.name,
      expiresOn,
      expired: expiresOn < today,
    }];
  });
}

async function personName(prisma, tenantId, userId, { users, details }) {
  const person = details.find((entry) => entry.userId === userId);
  const full = `${person?.firstName ?? ""} ${person?.lastName ?? ""}`.trim();
  if (full) return full;
  const username = users.find((entry) => entry.id === userId)?.username ?? "";
  const department = await prisma.departmentDetails.findUnique({ where: { tenantId }, select: { payloadJson: true } });
  return department?.payloadJson?.userFullNames?.[username] || username;
}

export async function scanQualificationExpiry(prisma, { tenantId, now = new Date() }) {
  let sent = 0;
  try {
    if (!tenantId) return { sent };
    const tables = await loadQualificationTables(prisma, tenantId);
    if (tables.holdings.length === 0) return { sent };
    const department = await prisma.departmentDetails.findUnique({ where: { tenantId }, select: { payloadJson: true } });
    const today = departmentDateKey(department?.payloadJson?.departmentTimeZone, now);
    const admins = tables.users.filter((user) => user.role === "admin").map((user) => user.id);

    for (const item of dueExpirations(tables, today)) {
      const eventKey = item.expired ? "qualification.expired" : "qualification.expiring";
      const linkPath = `/personnel/schedule?qualification=${item.qualificationId}&person=${item.userId}&expires=${item.expiresOn}`;
      const already = await prisma.notification.findFirst({ where: { tenantId, eventKey, linkPath }, select: { id: true } });
      if (already) continue;
      const name = await personName(prisma, tenantId, item.userId, tables);
      const result = await notifyEvent(prisma, {
        tenantId,
        eventKey,
        title: `${item.expired ? "Qualification expired" : "Qualification expiring"}: ${item.qualification}, ${name}`,
        body: item.expired
          ? `Expired ${shortDate(item.expiresOn)}. Scheduled seats that need it are marked red on the schedule.`
          : `Good through ${shortDate(item.expiresOn)}.`,
        linkPath,
        directUserIds: item.expired ? admins : [item.userId, ...admins],
        now,
      });
      sent += result?.notified ?? 0;
    }
  } catch (error) {
    console.error("[notifications] qualification expiry scan failed:", error?.message ?? error);
  }
  return { sent };
}
