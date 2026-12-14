import {
  getRecurrenceIntervalDays,
  parseRecurrenceWeekdays,
  toDateKey,
  type ScheduleShiftEntryLike,
} from "./scheduleUtils";

export type KellyRotationUnit = "Days" | "Shifts";

/** Kelly rotation for one shift. Row 1 of the rotation falls on `startsOn`. */
export interface KellyShiftSetting {
  shiftType: string;
  enabled: boolean;
  repeatsEveryValue: number;
  repeatsEveryUnit: KellyRotationUnit;
  slotsPerShift: number;
  startsOn: string;
}

/** One person in one rotation slot from `startDate` through `endDate` (blank = no end). */
export interface KellyAssignment {
  id: string;
  shiftType: string;
  rotationIndex: number;
  slotIndex: number;
  personnel: string;
  startDate: string;
  endDate: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAY_LABELS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function sameText(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

function wholeNumber(value: unknown, fallback: number): number {
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

function dateKeyOrBlank(value: unknown): string {
  const text = String(value ?? "").trim();
  return DATE_KEY_PATTERN.test(text) ? text : "";
}

export function parseKellyShiftSettings(raw: unknown): KellyShiftSetting[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object")
    .map((entry) => ({
      shiftType: String(entry.shiftType ?? "").trim(),
      enabled: entry.enabled === true,
      repeatsEveryValue: wholeNumber(entry.repeatsEveryValue, 14),
      repeatsEveryUnit: entry.repeatsEveryUnit === "Days" ? "Days" : "Shifts",
      slotsPerShift: wholeNumber(entry.slotsPerShift, 2),
      startsOn: dateKeyOrBlank(entry.startsOn),
    }) satisfies KellyShiftSetting)
    .filter((entry) => entry.shiftType.length > 0);
}

export function parseKellyAssignments(raw: unknown): KellyAssignment[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object")
    .map((entry, index) => ({
      id: String(entry.id ?? "").trim() || `kelly-${index + 1}`,
      shiftType: String(entry.shiftType ?? "").trim(),
      rotationIndex: Math.max(0, Math.floor(Number(entry.rotationIndex) || 0)),
      slotIndex: Math.max(0, Math.floor(Number(entry.slotIndex) || 0)),
      personnel: String(entry.personnel ?? "").trim(),
      startDate: dateKeyOrBlank(entry.startDate),
      endDate: dateKeyOrBlank(entry.endDate),
    }) satisfies KellyAssignment)
    .filter((entry) => entry.shiftType.length > 0 && entry.personnel.length > 0);
}

export function kellySettingForShift(
  settings: KellyShiftSetting[],
  shiftType: string,
): KellyShiftSetting | undefined {
  return settings.find((setting) => sameText(setting.shiftType, shiftType));
}

/** Which rotation row (0-based) this day is for the shift, or null when it is not a Kelly shift day. */
export function kellyRotationIndexForDate(
  setting: KellyShiftSetting | undefined,
  shiftEntry: ScheduleShiftEntryLike | undefined,
  dayDate: Date,
): number | null {
  if (!setting?.enabled || !setting.startsOn) return null;
  const startDate = new Date(`${setting.startsOn}T00:00:00`);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(dayDate.getTime())) return null;
  const dayDiff = Math.round(
    (Date.UTC(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate()) -
      Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate())) /
      DAY_MS,
  );
  if (dayDiff < 0) return null;
  const length = Math.max(1, setting.repeatsEveryValue);
  const weekdays = parseRecurrenceWeekdays(shiftEntry);
  if (weekdays) {
    if (!weekdays.includes(dayDate.getDay())) return null;
    if (setting.repeatsEveryUnit === "Days") return dayDiff % length;
    let workedDays = 0;
    const cursor = new Date(startDate);
    while (cursor <= dayDate) {
      if (weekdays.includes(cursor.getDay())) workedDays += 1;
      cursor.setDate(cursor.getDate() + 1);
    }
    return workedDays > 0 ? (workedDays - 1) % length : null;
  }
  const step = Math.max(1, getRecurrenceIntervalDays(shiftEntry));
  if (dayDiff % step !== 0) return null;
  return setting.repeatsEveryUnit === "Days" ? dayDiff % length : (dayDiff / step) % length;
}

/** The assignment covering this slot on `dateKey`; the latest start wins when two overlap. */
export function kellyAssignmentOn(
  assignments: KellyAssignment[],
  shiftType: string,
  rotationIndex: number,
  slotIndex: number,
  dateKey: string,
): KellyAssignment | undefined {
  let found: KellyAssignment | undefined;
  for (const assignment of assignments) {
    if (assignment.rotationIndex !== rotationIndex || assignment.slotIndex !== slotIndex) continue;
    if (!sameText(assignment.shiftType, shiftType)) continue;
    if (assignment.startDate && dateKey < assignment.startDate) continue;
    if (assignment.endDate && dateKey > assignment.endDate) continue;
    if (!found || assignment.startDate > found.startDate) found = assignment;
  }
  return found;
}

/** The rotation row for this day and who holds each of its slots ("" = empty). */
export function kellySlotsForDate(
  settings: KellyShiftSetting[],
  assignments: KellyAssignment[],
  shiftType: string,
  shiftEntry: ScheduleShiftEntryLike | undefined,
  dateKey: string,
): { rotationIndex: number; slots: string[] } | null {
  const setting = kellySettingForShift(settings, shiftType);
  const rotationIndex = kellyRotationIndexForDate(setting, shiftEntry, new Date(`${dateKey}T00:00:00`));
  if (!setting || rotationIndex === null) return null;
  const slots = Array.from(
    { length: setting.slotsPerShift },
    (_, slotIndex) =>
      kellyAssignmentOn(assignments, setting.shiftType, rotationIndex, slotIndex, dateKey)?.personnel ?? "",
  );
  return { rotationIndex, slots };
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

/**
 * Puts `personnel` (or nobody when blank) in a rotation slot from `effectiveDate` on. The person there
 * before ends the day before, or is replaced outright when their assignment had not started yet.
 * A later assignment already planned for the slot is kept, and the new one ends the day before it.
 */
export function setKellySlotPerson(
  assignments: KellyAssignment[],
  shiftType: string,
  rotationIndex: number,
  slotIndex: number,
  personnel: string,
  effectiveDate: string,
  newId: string,
): KellyAssignment[] {
  const name = personnel.trim();
  const current = kellyAssignmentOn(assignments, shiftType, rotationIndex, slotIndex, effectiveDate);
  if (sameText(current?.personnel ?? "", name)) return assignments;
  const sameSlot = (assignment: KellyAssignment) =>
    assignment.rotationIndex === rotationIndex &&
    assignment.slotIndex === slotIndex &&
    sameText(assignment.shiftType, shiftType);
  const nextPlannedStart = assignments
    .filter((assignment) => sameSlot(assignment) && assignment.startDate > effectiveDate)
    .map((assignment) => assignment.startDate)
    .sort()[0];
  let next = assignments;
  if (current) {
    next =
      current.startDate && current.startDate >= effectiveDate
        ? next.filter((assignment) => assignment.id !== current.id)
        : next.map((assignment) =>
            assignment.id === current.id
              ? { ...assignment, endDate: addDaysToDateKey(effectiveDate, -1) }
              : assignment,
          );
  }
  if (!name) return next;
  return [
    ...next,
    {
      id: newId,
      shiftType,
      rotationIndex,
      slotIndex,
      personnel: name,
      startDate: effectiveDate,
      endDate: nextPlannedStart ? addDaysToDateKey(nextPlannedStart, -1) : "",
    },
  ];
}

/** First date of each rotation row, used for the row labels ("" when it cannot be worked out). */
export function kellyRotationRowDates(
  setting: KellyShiftSetting | undefined,
  shiftEntry: ScheduleShiftEntryLike | undefined,
): string[] {
  if (!setting?.startsOn) return [];
  const length = Math.max(1, setting.repeatsEveryValue);
  const rowDates = Array.from({ length }, () => "");
  const probe = { ...setting, enabled: true };
  const cursor = new Date(`${setting.startsOn}T00:00:00`);
  let found = 0;
  for (let guard = 0; guard < 800 && found < length; guard += 1) {
    const index = kellyRotationIndexForDate(probe, shiftEntry, cursor);
    if (index !== null && !rowDates[index]) {
      rowDates[index] = toDateKey(cursor);
      found += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return rowDates;
}

/** "1 SAT A": row number, weekday, and A/B/C for the first, second, third time that weekday comes up. */
export function kellyRotationRowLabels(rowDates: string[]): string[] {
  const seen = new Map<number, number>();
  return rowDates.map((dateKey, index) => {
    if (!dateKey) return String(index + 1);
    const weekday = new Date(`${dateKey}T00:00:00`).getDay();
    const count = seen.get(weekday) ?? 0;
    seen.set(weekday, count + 1);
    return `${index + 1} ${WEEKDAY_LABELS[weekday]} ${String.fromCharCode(65 + count)}`;
  });
}

/** Kelly days for one person from `from` through `daysAhead` days later, before trades, as YYYY-MM-DD. */
export function kellyDaysForPerson(
  settings: KellyShiftSetting[],
  assignments: KellyAssignment[],
  personName: string,
  shiftType: string,
  shiftEntry: ScheduleShiftEntryLike | undefined,
  from: Date,
  daysAhead = 365,
): string[] {
  const target = personName.trim();
  if (!target || !assignments.some((assignment) => sameText(assignment.personnel, target))) return [];
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const days: string[] = [];
  for (let offset = 0; offset <= daysAhead; offset += 1) {
    const day = new Date(start);
    day.setDate(start.getDate() + offset);
    const dateKey = toDateKey(day);
    const result = kellySlotsForDate(settings, assignments, shiftType, shiftEntry, dateKey);
    if (result?.slots.some((name) => name && sameText(name, target))) days.push(dateKey);
  }
  return days;
}

/**
 * A person's Kelly days once Kelly day trades in effect are applied, in the order they were made.
 * The requester gives up the trade date and takes the payback date; the counterpart does the reverse.
 */
export function kellyDaysAfterTrades(
  rotationDays: string[],
  personName: string,
  trades: ScheduleTradeLike[],
): string[] {
  const days = new Set(rotationDays);
  for (const trade of trades) {
    if (trade.kind !== "kelly") continue;
    if (sameText(trade.requesterName, personName)) {
      days.delete(trade.tradeDate);
      if (trade.paybackDate) days.add(trade.paybackDate);
    } else if (sameText(trade.counterpartName, personName)) {
      if (trade.paybackDate) days.delete(trade.paybackDate);
      days.add(trade.tradeDate);
    }
  }
  return [...days].sort();
}
export interface ScheduleTradeLike {
  kind?: string;
  shiftType?: string;
  requesterName: string;
  counterpartName: string;
  tradeDate: string;
  paybackRequired?: boolean;
  paybackDate: string;
  startTime?: string;
  endTime?: string;
}

/**
 * Kelly day trades that touch this day. `working` was on the Kelly row and now works in `off`'s seat;
 * `off` takes the Kelly day instead. The trade date is the requester's Kelly day and the payback date
 * is the counterpart's Kelly day.
 */
export function kellyTradeSwapsForDate(
  trades: ScheduleTradeLike[],
  dateKey: string,
): Array<{ working: string; off: string }> {
  const swaps: Array<{ working: string; off: string }> = [];
  for (const trade of trades) {
    if (trade.kind !== "kelly") continue;
    if (trade.tradeDate === dateKey) {
      swaps.push({ working: trade.requesterName.trim(), off: trade.counterpartName.trim() });
    } else if (trade.paybackDate === dateKey) {
      swaps.push({ working: trade.counterpartName.trim(), off: trade.requesterName.trim() });
    }
  }
  return swaps;
}

/** Replaces `working` with `off` on the Kelly row for each swap where `working` was on Kelly that day. */
export function applyKellyTradesToKellyList(
  kellyNames: string[],
  swaps: Array<{ working: string; off: string }>,
): { names: string[]; applied: Array<{ working: string; off: string }> } {
  let names = [...kellyNames];
  const applied: Array<{ working: string; off: string }> = [];
  for (const swap of swaps) {
    if (!names.includes(swap.working)) continue;
    names = names.filter((name) => name !== swap.working);
    if (!names.includes(swap.off)) names.push(swap.off);
    applied.push(swap);
  }
  return { names, applied };
}

/** Names that should show blue on this day because they are part of an accepted trade. */
export function tradeNamesForDate(trades: ScheduleTradeLike[], dateKey: string): Set<string> {
  const names = new Set<string>();
  for (const trade of trades) {
    const onPayback = (trade.kind === "kelly" || trade.paybackRequired) && trade.paybackDate === dateKey;
    if (trade.tradeDate !== dateKey && !onPayback) continue;
    names.add(trade.requesterName.trim());
    names.add(trade.counterpartName.trim());
  }
  return names;
}
