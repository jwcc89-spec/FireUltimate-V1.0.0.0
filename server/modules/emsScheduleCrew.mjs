/**
 * Who was on a unit at a given time, read from Personnel > Schedule.
 *
 * The chart's Personnel table can be filled from this. It uses the same day the schedule calendar shows:
 * saved days win, days nobody edited come from Personnel seats, and Kelly Day people are off their seats
 * (rotation plus accepted Kelly day trades). Read only; nothing here changes the schedule.
 */
import { materializeDay, shiftEntryFor, shiftOccursOnDate } from "../trades/scheduleDefaults.mjs";

const AT_PATTERN = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/;
const TRADE_IN_EFFECT = ["accepted", "cancel_requested", "cancel_awaiting_admin"];

function trim(value) {
  return String(value ?? "").trim();
}

function pad(value) {
  return String(value).padStart(2, "0");
}

/** "2026-12-10T09:30" -> minutes since the Unix epoch, treating the clock as local wall time. */
export function parseAt(value) {
  const match = AT_PATTERN.exec(trim(value));
  if (!match) return null;
  const [, year, month, day, hour, minute] = match.map(Number);
  const minutes = Date.UTC(year, month - 1, day, hour, minute) / 60000;
  return Number.isFinite(minutes) ? minutes : null;
}

function dateKeyOf(minutes) {
  const date = new Date(minutes * 60000);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/**
 * The shift days that cover `at`: a shift that starts at 07:00 for 24 hours covers 03:00 the next morning too,
 * so look at the call's own date and the day before. Shifts with no start time cover their whole calendar day.
 */
export function shiftDaysCovering(payload, at) {
  const atMinutes = parseAt(at);
  if (atMinutes === null) return [];
  const entries = Array.isArray(payload?.shiftInformationEntries) ? payload.shiftInformationEntries : [];
  const found = [];
  for (const entry of entries) {
    const shiftType = trim(entry?.shiftType);
    if (!shiftType) continue;
    const start = /^(\d{2}):(\d{2})$/.exec(trim(entry.startTime));
    const startOffset = start ? Number(start[1]) * 60 + Number(start[2]) : 0;
    const duration = start ? Math.max(1, Number(entry.shiftDuration) || 24) * 60 : 24 * 60;
    for (const back of [0, 1]) {
      const dayStart = Math.floor(atMinutes / 1440) * 1440 - back * 1440;
      const shiftStart = dayStart + startOffset;
      if (atMinutes < shiftStart || atMinutes >= shiftStart + duration) continue;
      const dateKey = dateKeyOf(dayStart);
      const [year, month, day] = dateKey.split("-").map(Number);
      if (!shiftOccursOnDate(shiftEntryFor(payload, shiftType), new Date(year, month - 1, day), shiftType)) continue;
      found.push({ shiftType, dateKey });
    }
  }
  return found;
}

/** Names on `unitId` for one shift day, in seat order, without blanks or repeats. */
export function namesOnUnit({ payload, assignmentsJson, shiftType, dateKey, kellyTrades = [], unitId }) {
  const day = materializeDay(payload, assignmentsJson, shiftType, dateKey, kellyTrades);
  const slots = Array.isArray(day.assignments?.[unitId]) ? day.assignments[unitId] : [];
  const seen = new Set();
  const names = [];
  for (const value of slots) {
    const name = trim(typeof value === "string" ? value : value?.name);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    names.push(name);
  }
  return names;
}

function kellyTradeKind(historyJson) {
  const history = Array.isArray(historyJson) ? historyJson : [];
  return history[0]?.tradeKind === "kelly" ? "kelly" : "hours";
}

/**
 * Crew for a unit at a time. `levels` is [{ name, level }] from Personnel Management.
 * Returns { found, shiftType, dateKey, unitId, people: [{ name, level }] }.
 */
export async function scheduleCrew(prisma, tenantId, { unitId, at, levels = [] }) {
  const unit = trim(unitId);
  const payload = (await loadPayload(prisma, tenantId)) ?? {};
  const days = shiftDaysCovering(payload, at);
  if (!unit || days.length === 0) return { found: false, unitId: unit, shiftType: "", dateKey: "", people: [] };
  const dateKeys = [...new Set(days.map((day) => day.dateKey))];
  const [stored, trades] = await Promise.all([
    prisma.scheduleAssignments.findMany({
      where: { tenantId, dateKey: { in: dateKeys } },
      select: { shiftType: true, dateKey: true, assignmentsJson: true },
    }),
    prisma.tradeRequest.findMany({
      where: { tenantId, status: { in: TRADE_IN_EFFECT }, OR: [{ tradeDate: { in: dateKeys } }, { paybackDate: { in: dateKeys } }] },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const levelByName = new Map(levels.map((entry) => [trim(entry.name).toLowerCase(), trim(entry.level)]));
  for (const day of days) {
    const existing = stored.find((row) => row.shiftType === day.shiftType && row.dateKey === day.dateKey);
    const kellyTrades = trades.filter((row) => kellyTradeKind(row.historyJson) === "kelly" && row.shiftType === day.shiftType);
    const names = namesOnUnit({ payload, assignmentsJson: existing?.assignmentsJson, ...day, kellyTrades, unitId: unit });
    if (names.length === 0) continue;
    return {
      found: true,
      unitId: unit,
      shiftType: day.shiftType,
      dateKey: day.dateKey,
      people: names.map((name) => ({ name, level: levelByName.get(name.toLowerCase()) ?? "" })),
    };
  }
  return { found: false, unitId: unit, shiftType: days[0].shiftType, dateKey: days[0].dateKey, people: [] };
}

async function loadPayload(prisma, tenantId) {
  const details = await prisma.departmentDetails.findUnique({ where: { tenantId }, select: { payloadJson: true } });
  const payload = details?.payloadJson;
  return payload && typeof payload === "object" ? payload : null;
}
