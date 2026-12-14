// Server copy of the Kelly rotation helpers in src/kellyDays.ts. kellyDays.test.mjs checks the two agree.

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

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function sameText(left, right) {
  return String(left ?? "").trim().toLowerCase() === String(right ?? "").trim().toLowerCase();
}

function wholeNumber(value, fallback) {
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

function dateKeyOrBlank(value) {
  const text = String(value ?? "").trim();
  return DATE_KEY_PATTERN.test(text) ? text : "";
}

export function parseKellyShiftSettings(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry) => entry && typeof entry === "object")
    .map((entry) => ({
      shiftType: String(entry.shiftType ?? "").trim(),
      enabled: entry.enabled === true,
      repeatsEveryValue: wholeNumber(entry.repeatsEveryValue, 14),
      repeatsEveryUnit: entry.repeatsEveryUnit === "Days" ? "Days" : "Shifts",
      slotsPerShift: wholeNumber(entry.slotsPerShift, 2),
      startsOn: dateKeyOrBlank(entry.startsOn),
    }))
    .filter((entry) => entry.shiftType.length > 0);
}

export function parseKellyAssignments(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry) => entry && typeof entry === "object")
    .map((entry, index) => ({
      id: String(entry.id ?? "").trim() || `kelly-${index + 1}`,
      shiftType: String(entry.shiftType ?? "").trim(),
      rotationIndex: Math.max(0, Math.floor(Number(entry.rotationIndex) || 0)),
      slotIndex: Math.max(0, Math.floor(Number(entry.slotIndex) || 0)),
      personnel: String(entry.personnel ?? "").trim(),
      startDate: dateKeyOrBlank(entry.startDate),
      endDate: dateKeyOrBlank(entry.endDate),
    }))
    .filter((entry) => entry.shiftType.length > 0 && entry.personnel.length > 0);
}

export function kellySettingForShift(settings, shiftType) {
  return settings.find((setting) => sameText(setting.shiftType, shiftType));
}

export function kellyRotationIndexForDate(setting, shiftEntry, dayDate) {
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

export function kellyAssignmentOn(assignments, shiftType, rotationIndex, slotIndex, dateKey) {
  let found;
  for (const assignment of assignments) {
    if (assignment.rotationIndex !== rotationIndex || assignment.slotIndex !== slotIndex) continue;
    if (!sameText(assignment.shiftType, shiftType)) continue;
    if (assignment.startDate && dateKey < assignment.startDate) continue;
    if (assignment.endDate && dateKey > assignment.endDate) continue;
    if (!found || assignment.startDate > found.startDate) found = assignment;
  }
  return found;
}

/** The rotation row for this day and who holds each of its slots ("" = empty), from the department payload. */
export function kellySlotsForDate(payload, shiftType, shiftEntry, dateKey) {
  const settings = parseKellyShiftSettings(payload?.kellyShiftSettings);
  const assignments = parseKellyAssignments(payload?.kellyAssignments);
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
