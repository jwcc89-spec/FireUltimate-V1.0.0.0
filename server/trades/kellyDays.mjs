// Server copy of src/kellyDays.ts isKellyRotationDay. kellyDays.test.mjs checks the two agree.

const DAY_MS = 24 * 60 * 60 * 1000;

export function parseRecurrenceWeekdays(entry) {
  const recurrence = String(entry?.recurrence ?? "").trim().toLowerCase();
  if (!recurrence.includes("custom")) return null;
  if (String(entry?.recurrenceCustomMode ?? "").trim().toLowerCase() !== "weekdays") return null;
  const days = [
    ...new Set(
      (Array.isArray(entry?.recurrenceWeekdays) ? entry.recurrenceWeekdays : [])
        .map((day) => Math.floor(Number(day)))
        .filter((day) => day >= 0 && day <= 6),
    ),
  ].sort((left, right) => left - right);
  return days.length > 0 ? days : null;
}

export function getRecurrenceIntervalDays(entry) {
  const recurrence = String(entry?.recurrence ?? "").trim().toLowerCase();
  if (!recurrence || recurrence === "daily") return 1;
  if (recurrence.includes("every other")) return 2;
  if (recurrence.includes("every 2")) return 2;
  if (recurrence.includes("every 3")) return 3;
  if (recurrence.includes("custom")) {
    const raw = Number(String(entry?.recurrenceCustomValue ?? "").trim());
    return Number.isFinite(raw) && raw > 0 ? raw : 1;
  }
  return 1;
}

export function isKellyRotationDay(rotation, shiftEntry, dayDate) {
  if (!rotation?.personnel || !rotation?.startsOn) return false;
  const startsOnDate = new Date(`${rotation.startsOn}T00:00:00`);
  if (Number.isNaN(startsOnDate.getTime()) || Number.isNaN(dayDate.getTime())) return false;
  const dayDiff = Math.floor(
    (Date.UTC(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate()) -
      Date.UTC(startsOnDate.getFullYear(), startsOnDate.getMonth(), startsOnDate.getDate())) /
      DAY_MS,
  );
  if (dayDiff < 0) return false;
  const interval = Math.max(1, Number(rotation.repeatsEveryValue) || 1);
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

/** True when `dateKey` (YYYY-MM-DD) is one of this person's Kelly days on their shift. */
export function isKellyDayForPerson(payload, personName, shiftName, dateKey) {
  const target = String(personName ?? "").trim().toLowerCase();
  const rotations = Array.isArray(payload?.kellyRotations) ? payload.kellyRotations : [];
  const rules = rotations.filter(
    (rotation) => String(rotation?.personnel ?? "").trim().toLowerCase() === target,
  );
  if (!target || rules.length === 0) return false;
  const shiftEntries = Array.isArray(payload?.shiftInformationEntries)
    ? payload.shiftInformationEntries
    : [];
  const shiftEntry = shiftEntries.find(
    (entry) =>
      String(entry?.shiftType ?? "").trim().toLowerCase() ===
      String(shiftName ?? "").trim().toLowerCase(),
  );
  const dayDate = new Date(`${dateKey}T00:00:00`);
  return rules.some((rule) =>
    isKellyRotationDay(
      {
        personnel: String(rule.personnel ?? ""),
        repeatsEveryValue: Number(rule.repeatsEveryValue) || 1,
        repeatsEveryUnit: String(rule.repeatsEveryUnit ?? "Shifts"),
        startsOn: String(rule.startsOn ?? ""),
      },
      shiftEntry,
      dayDate,
    ),
  );
}
