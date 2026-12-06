// Server copy of the schedule page's default day (src/PersonnelSchedulePage.tsx buildDefaultAssignmentsForDate).
// A day nobody has edited is not saved, so trades must build it the same way the calendar does.
// scheduleDefaults.test.mjs checks this against the client helpers.

import { getRecurrenceIntervalDays, isKellyRotationDay, parseRecurrenceWeekdays } from "./kellyDays.mjs";

export const KELLY_ROW_ID = "support-kelly-day";

function trim(value) {
  return String(value ?? "").trim();
}

function shiftStartOffsetDays(shiftType) {
  const normalized = trim(shiftType).toUpperCase();
  if (normalized.startsWith("C SHIFT")) return 0;
  if (normalized.startsWith("A SHIFT")) return 1;
  if (normalized.startsWith("B SHIFT")) return 2;
  return 0;
}

function parseRotationStart(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trim(value));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day };
}

export function shiftEntryFor(payload, shiftType) {
  const entries = Array.isArray(payload?.shiftInformationEntries) ? payload.shiftInformationEntries : [];
  return entries.find((entry) => trim(entry?.shiftType) === trim(shiftType));
}

/** True when this shift works on that day. Mirrors scheduleUtils.shiftOccursOnDate. */
export function shiftOccursOnDate(entry, date, shiftType) {
  const weekdays = parseRecurrenceWeekdays(entry);
  if (weekdays) return weekdays.includes(date.getDay());
  const intervalDays = getRecurrenceIntervalDays(entry);
  if (intervalDays <= 1) return true;
  const explicit = parseRotationStart(entry?.rotationStartsOn);
  const anchorUtc = explicit
    ? Date.UTC(explicit.year, explicit.month - 1, explicit.day)
    : Date.UTC(2026, 0, 1 + shiftStartOffsetDays(shiftType));
  const dateUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const dayDiff = Math.floor((dateUtc - anchorUtc) / (24 * 60 * 60 * 1000));
  return dayDiff >= 0 && dayDiff % intervalDays === 0;
}

function seatRole(raw) {
  return raw === "officer" || raw === "driver" || raw === "backstep" ? raw : "";
}

/** The person's shift, station, apparatus and seat on `dateKey`. Mirrors scheduleDomain.personnelOnDate. */
function personOnDate(record, dateKey) {
  const history = (Array.isArray(record?.assignmentHistory) ? record.assignmentHistory : [])
    .filter((entry) => entry && /^\d{4}-\d{2}-\d{2}$/.test(trim(entry.endsOn)))
    .map((entry) => ({
      endsOn: trim(entry.endsOn),
      shift: String(entry.shift ?? ""),
      station: String(entry.station ?? ""),
      apparatusAssignment: String(entry.apparatusAssignment ?? ""),
      seatRole: seatRole(entry.seatRole),
    }))
    .sort((left, right) => left.endsOn.localeCompare(right.endsOn));
  const entry = history.find((item) => dateKey < item.endsOn);
  if (!entry) return record;
  return { ...record, ...entry };
}

/** Mirrors scheduleDomain.placePersonnelBySeatRole. */
export function placeBySeatRole(people, slotCount) {
  const seats = Array.from({ length: Math.max(0, slotCount) }, () => "");
  const leftover = [];
  const placeAt = (index, name) => {
    if (index < seats.length && !seats[index]) {
      seats[index] = name;
      return true;
    }
    return false;
  };
  for (const person of people) {
    const role = seatRole(person.seatRole);
    if (role === "officer" && placeAt(0, person.name)) continue;
    if (role === "driver" && placeAt(1, person.name)) continue;
    if (role === "backstep") {
      let placed = false;
      for (let index = 2; index < seats.length && !placed; index += 1) placed = placeAt(index, person.name);
      if (placed) continue;
    }
    leftover.push(person.name);
  }
  for (const name of leftover) {
    const open = seats.findIndex((value) => !value);
    if (open >= 0) seats[open] = name;
  }
  return seats;
}

export function apparatusUnits(payload) {
  const records = Array.isArray(payload?.schedulerApparatusRecords) ? payload.schedulerApparatusRecords : [];
  return records
    .map((record) => ({
      unitId: trim(record?.apparatus),
      slotCount: Math.max(1, Math.floor(Number(record?.maximumPersonnel ?? record?.minimumPersonnel ?? 0) || 0)),
    }))
    .filter((unit) => unit.unitId);
}

function kellyRowShown(payload) {
  if (payload?.kellyRotationEnabled === false) return false;
  const fields = Array.isArray(payload?.additionalFields) ? payload.additionalFields : [];
  const field = fields.find((entry) => trim(entry?.id) === KELLY_ROW_ID);
  return !(field && field.hidden === true);
}

function shiftPeople(payload, shiftType, dateKey) {
  const records = Array.isArray(payload?.schedulerPersonnelRecords) ? payload.schedulerPersonnelRecords : [];
  return records
    .map((record) => personOnDate(record, dateKey))
    .filter((person) => String(person?.shift ?? "").includes(shiftType))
    .map((person) => ({
      name: String(person?.name ?? ""),
      apparatusAssignment: String(person?.apparatusAssignment ?? ""),
      seatRole: person?.seatRole,
    }));
}

/** Kelly names from rotations, before any Kelly day trade. */
export function rotationKellyNames(payload, shiftType, dateKey) {
  if (!kellyRowShown(payload)) return [];
  const rotations = Array.isArray(payload?.kellyRotations) ? payload.kellyRotations : [];
  const records = Array.isArray(payload?.schedulerPersonnelRecords) ? payload.schedulerPersonnelRecords : [];
  const entry = shiftEntryFor(payload, shiftType);
  const dayDate = new Date(`${dateKey}T00:00:00`);
  return rotations
    .filter((rotation) => {
      const rule = {
        personnel: String(rotation?.personnel ?? ""),
        repeatsEveryValue: Number(rotation?.repeatsEveryValue) || 1,
        repeatsEveryUnit: String(rotation?.repeatsEveryUnit ?? "Shifts"),
        startsOn: String(rotation?.startsOn ?? ""),
      };
      if (!isKellyRotationDay(rule, entry, dayDate)) return false;
      const person = records.find((record) => String(record?.name ?? "") === rule.personnel);
      return Boolean(person && String(personOnDate(person, dateKey)?.shift ?? "").includes(shiftType));
    })
    .map((rotation) => String(rotation.personnel));
}

/** Kelly day trades touching this day: `working` leaves the Kelly row, `off` goes on it. */
export function kellySwapsForDate(kellyTrades, dateKey) {
  const swaps = [];
  for (const trade of kellyTrades ?? []) {
    if (trade.tradeDate === dateKey) {
      swaps.push({ working: trim(trade.requesterName), off: trim(trade.counterpartName) });
    } else if (trade.paybackDate === dateKey) {
      swaps.push({ working: trim(trade.counterpartName), off: trim(trade.requesterName) });
    }
  }
  return swaps;
}

export function kellyNamesForDate(payload, shiftType, dateKey, kellyTrades = []) {
  let names = rotationKellyNames(payload, shiftType, dateKey);
  const applied = [];
  for (const swap of kellySwapsForDate(kellyTrades, dateKey)) {
    if (!names.includes(swap.working)) continue;
    names = names.filter((name) => name !== swap.working);
    if (!names.includes(swap.off)) names.push(swap.off);
    applied.push(swap);
  }
  return { names, applied };
}

/** Seats from Personnel before Kelly Day is taken out. */
export function defaultSeats(payload, shiftType, dateKey) {
  const people = shiftPeople(payload, shiftType, dateKey);
  const day = {};
  for (const unit of apparatusUnits(payload)) {
    const assigned = people.filter(
      (person) =>
        person.name.trim().length > 0 &&
        (person.apparatusAssignment.startsWith(unit.unitId) || person.apparatusAssignment.includes(unit.unitId)),
    );
    day[unit.unitId] = placeBySeatRole(assigned, unit.slotCount);
  }
  return day;
}

/** The day the calendar shows when nothing is saved: Personnel seats, Kelly Day people off their seats. */
export function defaultDay(payload, shiftType, dateKey, kellyTrades = []) {
  const day = defaultSeats(payload, shiftType, dateKey);
  if (!kellyRowShown(payload)) return day;
  const { names } = kellyNamesForDate(payload, shiftType, dateKey, kellyTrades);
  for (const unitId of Object.keys(day)) {
    day[unitId] = day[unitId].map((name) => (names.includes(name) ? "" : name));
  }
  day[KELLY_ROW_ID] = names;
  return day;
}

function unwrapStored(assignmentsJson) {
  const payload = assignmentsJson && typeof assignmentsJson === "object" ? structuredClone(assignmentsJson) : {};
  const assignments =
    payload.assignments && typeof payload.assignments === "object" ? payload.assignments : payload;
  const overtimeSplit =
    payload.overtimeSplit && typeof payload.overtimeSplit === "object" ? payload.overtimeSplit : {};
  const slotSegments =
    payload.slotSegments && typeof payload.slotSegments === "object" ? payload.slotSegments : {};
  if (assignments === payload) {
    delete assignments.overtimeSplit;
    delete assignments.slotSegments;
  }
  return { assignments, overtimeSplit, slotSegments };
}

/**
 * One saved day the way the calendar shows it: units nobody edited come from Personnel,
 * and Kelly Day people are off their seats and on the Kelly row.
 */
export function materializeDay(payload, assignmentsJson, shiftType, dateKey, kellyTrades = []) {
  const parts = unwrapStored(assignmentsJson);
  const defaults = defaultDay(payload, shiftType, dateKey, kellyTrades);
  for (const [unitId, slots] of Object.entries(defaults)) {
    if (!Array.isArray(parts.assignments[unitId])) parts.assignments[unitId] = [...slots];
  }
  if (kellyRowShown(payload)) {
    const { names, applied } = kellyNamesForDate(payload, shiftType, dateKey, kellyTrades);
    for (const unit of apparatusUnits(payload)) {
      const slots = parts.assignments[unit.unitId];
      if (!Array.isArray(slots)) continue;
      parts.assignments[unit.unitId] = slots.map((value) =>
        typeof value === "string" && names.includes(value.trim()) ? "" : value,
      );
    }
    let kelly = (Array.isArray(parts.assignments[KELLY_ROW_ID]) ? parts.assignments[KELLY_ROW_ID] : []).map(
      (value) => (applied.some((swap) => swap.working === trim(value)) ? "" : value),
    );
    for (const name of names) {
      if (kelly.some((value) => trim(value) === name)) continue;
      const empty = kelly.findIndex((value) => !trim(value));
      if (empty >= 0) kelly[empty] = name;
      else kelly = [...kelly, name];
    }
    parts.assignments[KELLY_ROW_ID] = kelly;
  }
  return parts;
}
