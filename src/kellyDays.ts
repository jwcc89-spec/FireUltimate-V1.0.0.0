import {
  getRecurrenceIntervalDays,
  parseRecurrenceWeekdays,
  toDateKey,
  type ScheduleShiftEntryLike,
} from "./scheduleUtils";

export interface KellyRotationRule {
  personnel: string;
  repeatsEveryValue: number;
  repeatsEveryUnit: string;
  startsOn: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function isKellyRotationDay(
  rotation: KellyRotationRule,
  shiftEntry: ScheduleShiftEntryLike | undefined,
  dayDate: Date,
): boolean {
  if (!rotation.personnel || !rotation.startsOn) return false;
  const startsOnDate = new Date(`${rotation.startsOn}T00:00:00`);
  if (Number.isNaN(startsOnDate.getTime()) || Number.isNaN(dayDate.getTime())) return false;
  const dayDiff = Math.floor(
    (Date.UTC(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate()) -
      Date.UTC(startsOnDate.getFullYear(), startsOnDate.getMonth(), startsOnDate.getDate())) /
      DAY_MS,
  );
  if (dayDiff < 0) return false;
  const interval = Math.max(1, rotation.repeatsEveryValue);
  const weekdays = parseRecurrenceWeekdays(shiftEntry);
  if (weekdays) {
    if (!weekdays.includes(dayDate.getDay())) return false;
    if (rotation.repeatsEveryUnit === "Days") return dayDiff % interval === 0;
    let workingDays = 0;
    const cursor = new Date(startsOnDate);
    while (cursor <= dayDate) {
      if (weekdays.includes(cursor.getDay())) workingDays += 1;
      cursor.setDate(cursor.getDate() + 1);
    }
    return workingDays > 0 && (workingDays - 1) % interval === 0;
  }
  const recurrenceDays = Math.max(1, getRecurrenceIntervalDays(shiftEntry));
  return rotation.repeatsEveryUnit === "Days"
    ? dayDiff % interval === 0
    : dayDiff % (interval * recurrenceDays) === 0;
}

/** Kelly days for one person from `from` through `daysAhead` days later, as YYYY-MM-DD. */
export function kellyDaysForPerson(
  rotations: KellyRotationRule[],
  personName: string,
  shiftEntry: ScheduleShiftEntryLike | undefined,
  from: Date,
  daysAhead = 365,
): string[] {
  const target = personName.trim().toLowerCase();
  const rules = rotations.filter((rotation) => rotation.personnel.trim().toLowerCase() === target);
  if (!target || rules.length === 0) return [];
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const days: string[] = [];
  for (let offset = 0; offset <= daysAhead; offset += 1) {
    const day = new Date(start);
    day.setDate(start.getDate() + offset);
    if (rules.some((rule) => isKellyRotationDay(rule, shiftEntry, day))) days.push(toDateKey(day));
  }
  return days;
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
