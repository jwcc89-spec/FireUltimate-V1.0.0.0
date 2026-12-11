/**
 * Kelly year view edits that change a saved schedule day: Vacation picks and Comp Time (CT).
 *
 * CT goes into an open Kelly slot. The person is saved on the Kelly row with one `comp_time`
 * segment holding the exact start and end minutes (kept for hours reporting). Their own apparatus
 * seat is split so the CT hours are open and they stay in the seat for the rest of the shift.
 * Everything here works on one saved day (assignments, overtime flags, slot segments).
 */
import type { ScheduleSegment } from "./scheduleStorage";

export const KELLY_ROW_ID = "support-kelly-day";
export const VACATION_ROW_ID = "support-vacation";
export const COMP_TIME_SOURCE = "comp_time" as const;

const TIME_24H = /^([01]\d|2[0-3]):[0-5]\d$/;
const OT_DELIMITER = "||OT||";

export interface DayParts {
  assignments: Record<string, string[]>;
  overtimeSplit: Record<string, boolean[]>;
  slotSegments: Record<string, ScheduleSegment[][]>;
}

export interface CompTimeSeat {
  unitId: string;
  slotIndex: number;
}

export type DayEdit = { ok: true; day: DayParts } | { ok: false; message: string };

function sameName(left: string, right: string): boolean {
  return String(left ?? "").trim().toLowerCase() === String(right ?? "").trim().toLowerCase();
}

export function isTime24h(value: string): boolean {
  return TIME_24H.test(String(value ?? "").trim());
}

/** "0700" or "7:00" becomes "07:00". Anything else is returned as typed. */
export function normalizeTimeText(value: string): string {
  const text = value.trim();
  const compact = /^(\d{1,2}):?(\d{2})$/.exec(text);
  return compact ? `${compact[1]!.padStart(2, "0")}:${compact[2]}` : text;
}

function timeToMinutes(value: string): number {
  const [hours, minutes] = String(value).trim().split(":");
  return Number(hours) * 60 + Number(minutes);
}

/**
 * CT hours on the shift's clock. Returns minutes in the same scale as the shift window
 * (a 07:00 shift runs 420 to 1860). 02:00-05:00 on a 07:00 shift is the next morning.
 * An end at or before the start runs into the next day (19:00-07:00). Hours outside the shift are cut off.
 */
export function compTimeInterval(
  startTime: string,
  endTime: string,
  windowStart: number,
  windowEnd: number,
): { start: number; end: number } | null {
  if (!isTime24h(startTime) || !isTime24h(endTime)) return null;
  let start = timeToMinutes(startTime);
  let end = timeToMinutes(endTime);
  if (end <= start) end += 1440;
  if (end <= windowStart) {
    start += 1440;
    end += 1440;
  }
  const clippedStart = Math.max(start, windowStart);
  const clippedEnd = Math.min(end, windowEnd);
  return clippedEnd > clippedStart ? { start: clippedStart, end: clippedEnd } : null;
}

function cloneDay(day: DayParts): DayParts {
  return structuredClone({
    assignments: day.assignments ?? {},
    overtimeSplit: day.overtimeSplit ?? {},
    slotSegments: day.slotSegments ?? {},
  });
}

function padTo<T>(list: T[], length: number, fill: () => T): void {
  while (list.length < length) list.push(fill());
}

function isRealSegment(segment: ScheduleSegment): boolean {
  const name = String(segment?.personnelName ?? "").trim();
  return (
    name.length > 0 &&
    name.toUpperCase() !== "HIRE" &&
    name.toUpperCase() !== "OPEN" &&
    segment.assigneeType !== "hire" &&
    segment.source !== "auto_hire" &&
    segment.endMinutes > segment.startMinutes
  );
}

function mergePieces(segments: ScheduleSegment[]): ScheduleSegment[] {
  const sorted = segments
    .filter((segment) => segment.endMinutes > segment.startMinutes)
    .sort((left, right) => left.startMinutes - right.startMinutes || left.endMinutes - right.endMinutes);
  const merged: ScheduleSegment[] = [];
  for (const segment of sorted) {
    const last = merged[merged.length - 1];
    if (
      last &&
      sameName(last.personnelName, segment.personnelName) &&
      last.source === segment.source &&
      last.overtime === segment.overtime &&
      last.endMinutes === segment.startMinutes
    ) {
      last.endMinutes = segment.endMinutes;
      continue;
    }
    merged.push({ ...segment });
  }
  return merged;
}

/** Writes one seat back: open, one person for the whole shift, or split pieces. */
function writeSeat(
  day: DayParts,
  seat: CompTimeSeat,
  segments: ScheduleSegment[],
  windowStart: number,
  windowEnd: number,
): void {
  const { unitId, slotIndex } = seat;
  if (!Array.isArray(day.assignments[unitId])) day.assignments[unitId] = [];
  if (!Array.isArray(day.slotSegments[unitId])) day.slotSegments[unitId] = [];
  if (!Array.isArray(day.overtimeSplit[unitId])) day.overtimeSplit[unitId] = [];
  padTo(day.assignments[unitId]!, slotIndex + 1, () => "");
  padTo(day.slotSegments[unitId]!, slotIndex + 1, () => []);
  padTo(day.overtimeSplit[unitId]!, slotIndex + 1, () => false);
  const merged = mergePieces(segments);
  const real = merged.filter(isRealSegment);
  if (real.length === 0) {
    day.assignments[unitId]![slotIndex] = "";
    day.slotSegments[unitId]![slotIndex] = [];
    day.overtimeSplit[unitId]![slotIndex] = false;
    return;
  }
  const wholeShift =
    merged.length === 1 && merged[0]!.startMinutes <= windowStart && merged[0]!.endMinutes >= windowEnd;
  if (wholeShift) {
    day.assignments[unitId]![slotIndex] = merged[0]!.personnelName;
    day.slotSegments[unitId]![slotIndex] = [];
    day.overtimeSplit[unitId]![slotIndex] = false;
    return;
  }
  day.assignments[unitId]![slotIndex] = real[0]!.personnelName;
  day.slotSegments[unitId]![slotIndex] = merged;
  day.overtimeSplit[unitId]![slotIndex] = true;
}

/** Pieces already saved on a seat, or the person for the whole shift when it was never split. */
function seatPieces(
  day: DayParts,
  seat: CompTimeSeat,
  personName: string,
  windowStart: number,
  windowEnd: number,
): ScheduleSegment[] {
  const stored = day.slotSegments[seat.unitId]?.[seat.slotIndex];
  if (Array.isArray(stored) && stored.some(isRealSegment)) return stored.map((segment) => ({ ...segment }));
  return [
    {
      id: `ct-base-${seat.unitId}-${seat.slotIndex}`,
      assigneeType: "personnel",
      personnelName: personName,
      startMinutes: windowStart,
      endMinutes: windowEnd,
      source: "manual",
      overtime: false,
    },
  ];
}

function cutPerson(
  pieces: ScheduleSegment[],
  personName: string,
  cutStart: number,
  cutEnd: number,
): ScheduleSegment[] {
  const next: ScheduleSegment[] = [];
  for (const piece of pieces) {
    const overlaps = Math.max(piece.startMinutes, cutStart) < Math.min(piece.endMinutes, cutEnd);
    if (!sameName(piece.personnelName, personName) || !overlaps) {
      next.push(piece);
      continue;
    }
    if (piece.startMinutes < cutStart) {
      next.push({ ...piece, id: `${piece.id}-a`, endMinutes: cutStart });
    }
    if (piece.endMinutes > cutEnd) {
      next.push({ ...piece, id: `${piece.id}-b`, startMinutes: cutEnd });
    }
  }
  return next;
}

function namesIn(slot: unknown): string[] {
  return String(slot ?? "")
    .split(OT_DELIMITER)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return Math.max(aStart, bStart) < Math.min(aEnd, bEnd);
}

/**
 * Open hours left in one Kelly slot that holds Comp Time, so someone else can take the rest
 * of that Kelly slot with CT (Heid CT 07:00-19:00 leaves 19:00-07:00 open).
 */
export function compTimeOpenGaps(
  pieces: ScheduleSegment[],
  windowStart: number,
  windowEnd: number,
): Array<{ start: number; end: number }> {
  const sorted = pieces
    .filter((piece) => piece.source === COMP_TIME_SOURCE && piece.endMinutes > piece.startMinutes)
    .sort((left, right) => left.startMinutes - right.startMinutes);
  const gaps: Array<{ start: number; end: number }> = [];
  let cursor = windowStart;
  for (const piece of sorted) {
    if (piece.startMinutes > cursor) gaps.push({ start: cursor, end: Math.min(piece.startMinutes, windowEnd) });
    cursor = Math.max(cursor, piece.endMinutes);
  }
  if (cursor < windowEnd) gaps.push({ start: cursor, end: windowEnd });
  return gaps.filter((gap) => gap.end > gap.start);
}

/** Saved Kelly row index holding this person's CT, or -1. */
function compTimeSlotIndex(day: DayParts, personName: string): number {
  const rows = day.slotSegments[KELLY_ROW_ID];
  if (!Array.isArray(rows)) return -1;
  return rows.findIndex(
    (segments) =>
      Array.isArray(segments) &&
      segments.some((segment) => segment.source === COMP_TIME_SOURCE && sameName(segment.personnelName, personName)),
  );
}

/** Every CT piece saved on a day's Kelly row. */
export function compTimeSegmentsOnDay(slotSegments: Record<string, ScheduleSegment[][]> | undefined): ScheduleSegment[] {
  const rows = slotSegments?.[KELLY_ROW_ID];
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((segments) =>
    Array.isArray(segments) ? segments.filter((segment) => segment.source === COMP_TIME_SOURCE) : [],
  );
}

export function compTimeSegmentForName(
  slotSegments: Record<string, ScheduleSegment[][]> | undefined,
  personName: string,
): ScheduleSegment | undefined {
  return compTimeSegmentsOnDay(slotSegments).find((segment) => sameName(segment.personnelName, personName));
}

export interface AddCompTimeArgs {
  personName: string;
  /** Hours already lined up with the shift window (see compTimeInterval). */
  start: number;
  end: number;
  windowStart: number;
  windowEnd: number;
  /** The person's apparatus seats that day, as the calendar shows them. */
  seats: CompTimeSeat[];
  /** The seat rows as the calendar shows them, used when the day has nothing saved for a unit yet. */
  effectiveSeats: Record<string, string[]>;
  id: string;
  /**
   * Kelly slot to use. It must be empty, or hold only CT whose hours do not overlap these hours
   * (the open remainder of a split Kelly slot). Without it the first empty Kelly slot is used.
   */
  slotIndex?: number;
}

/** Puts the person in an open Kelly slot with CT hours and opens those hours on their seat. */
export function addCompTime(source: DayParts, args: AddCompTimeArgs): DayEdit {
  const { personName, start, end, windowStart, windowEnd, seats, effectiveSeats, id } = args;
  const day = cloneDay(source);
  const kelly = Array.isArray(day.assignments[KELLY_ROW_ID]) ? [...day.assignments[KELLY_ROW_ID]!] : [];
  if (kelly.some((slot) => namesIn(slot).some((name) => sameName(name, personName))) || compTimeSlotIndex(day, personName) >= 0) {
    return { ok: false, message: `${personName} is already on the Kelly row that day.` };
  }
  if (!Array.isArray(day.slotSegments[KELLY_ROW_ID])) day.slotSegments[KELLY_ROW_ID] = [];
  const kellySegments = day.slotSegments[KELLY_ROW_ID]!;
  let slotIndex: number;
  if (typeof args.slotIndex === "number" && args.slotIndex >= 0) {
    slotIndex = args.slotIndex;
    const names = namesIn(kelly[slotIndex]);
    const pieces = Array.isArray(kellySegments[slotIndex]) ? kellySegments[slotIndex]! : [];
    const ctNames = pieces.filter((piece) => piece.source === COMP_TIME_SOURCE).map((piece) => piece.personnelName);
    const holdsFullKelly = names.some((name) => !ctNames.some((ctName) => sameName(ctName, name)));
    if (holdsFullKelly) {
      return { ok: false, message: "That Kelly slot is taken for the whole shift." };
    }
    if (pieces.some((piece) => piece.source === COMP_TIME_SOURCE && overlaps(piece.startMinutes, piece.endMinutes, start, end))) {
      return { ok: false, message: "Those hours are already taken on that Kelly slot." };
    }
  } else {
    slotIndex = kelly.findIndex((name) => !String(name ?? "").trim());
    if (slotIndex < 0) slotIndex = kelly.length;
  }
  padTo(kelly, slotIndex + 1, () => "");
  kelly[slotIndex] = [...namesIn(kelly[slotIndex]), personName].join(OT_DELIMITER);
  day.assignments[KELLY_ROW_ID] = kelly;

  padTo(kellySegments, slotIndex + 1, () => []);
  kellySegments[slotIndex] = [
    ...(Array.isArray(kellySegments[slotIndex]) ? kellySegments[slotIndex]! : []).filter(
      (piece) => piece.source === COMP_TIME_SOURCE,
    ),
    {
      id,
      assigneeType: "personnel" as const,
      personnelName: personName,
      startMinutes: start,
      endMinutes: end,
      source: COMP_TIME_SOURCE,
      overtime: false,
      compTimeSeats: seats.map((seat) => ({ ...seat })),
    },
  ].sort((left, right) => left.startMinutes - right.startMinutes);

  for (const seat of seats) {
    if (!Array.isArray(day.assignments[seat.unitId])) {
      day.assignments[seat.unitId] = [...(effectiveSeats[seat.unitId] ?? [])];
    }
    const pieces = seatPieces(day, seat, personName, windowStart, windowEnd);
    writeSeat(day, seat, cutPerson(pieces, personName, start, end), windowStart, windowEnd);
  }
  return { ok: true, day };
}

/** Takes the person off the Kelly row and gives the CT hours back to their seat. */
export function removeCompTime(
  source: DayParts,
  args: { personName: string; windowStart: number; windowEnd: number },
): DayEdit {
  const { personName, windowStart, windowEnd } = args;
  const day = cloneDay(source);
  const slotIndex = compTimeSlotIndex(day, personName);
  if (slotIndex < 0) return { ok: false, message: `${personName} has no Comp Time that day.` };
  const piece = day.slotSegments[KELLY_ROW_ID]![slotIndex]!.find(
    (segment) => segment.source === COMP_TIME_SOURCE && sameName(segment.personnelName, personName),
  )!;
  const seats = Array.isArray(piece.compTimeSeats) ? piece.compTimeSeats : [];

  const kelly = [...(day.assignments[KELLY_ROW_ID] ?? [])];
  kelly[slotIndex] = namesIn(kelly[slotIndex])
    .filter((name) => !sameName(name, personName))
    .join(OT_DELIMITER);
  day.assignments[KELLY_ROW_ID] = kelly;
  day.slotSegments[KELLY_ROW_ID]![slotIndex] = day.slotSegments[KELLY_ROW_ID]![slotIndex]!.filter(
    (segment) => segment !== piece && !(segment.source === COMP_TIME_SOURCE && sameName(segment.personnelName, personName)),
  );

  for (const seat of seats) {
    const stored = day.slotSegments[seat.unitId]?.[seat.slotIndex];
    const others = (Array.isArray(stored) ? stored : []).filter(isRealSegment);
    const clash = others.some(
      (other) => Math.max(other.startMinutes, piece.startMinutes) < Math.min(other.endMinutes, piece.endMinutes),
    );
    if (clash) continue;
    const pieces = others.length > 0 ? others.map((segment) => ({ ...segment })) : [];
    pieces.push({
      id: `ct-back-${seat.unitId}-${seat.slotIndex}-${piece.startMinutes}`,
      assigneeType: "personnel",
      personnelName: personName,
      startMinutes: piece.startMinutes,
      endMinutes: piece.endMinutes,
      source: "manual",
      overtime: false,
    });
    writeSeat(day, seat, pieces, windowStart, windowEnd);
  }
  return { ok: true, day };
}

/** Vacation names saved on a day, in order. */
export function vacationNames(day: Pick<DayParts, "assignments">): string[] {
  return (Array.isArray(day.assignments[VACATION_ROW_ID]) ? day.assignments[VACATION_ROW_ID]! : [])
    .map((name) => String(name ?? "").trim())
    .filter(Boolean);
}

/** Adds the person to the Vacation row and takes them off every apparatus seat that day. */
export function addVacation(
  source: DayParts,
  args: { personName: string; effectiveSeats: Record<string, string[]> },
): DayEdit {
  const { personName, effectiveSeats } = args;
  const day = cloneDay(source);
  const names = vacationNames(day);
  if (names.some((name) => sameName(name, personName))) {
    return { ok: false, message: `${personName} is already on Vacation that day.` };
  }
  day.assignments[VACATION_ROW_ID] = [...names, personName];
  for (const [unitId, effective] of Object.entries(effectiveSeats)) {
    if (unitId.startsWith("support-")) continue;
    const slots = Array.isArray(day.assignments[unitId]) ? day.assignments[unitId]! : [...effective];
    day.assignments[unitId] = slots.map((slot) =>
      namesIn(slot)
        .filter((name) => !sameName(name, personName))
        .join(OT_DELIMITER),
    );
    const rows = day.slotSegments[unitId];
    if (Array.isArray(rows)) {
      day.slotSegments[unitId] = rows.map((segments, slotIndex) => {
        if (!Array.isArray(segments)) return segments;
        const next = segments.map((segment) =>
          sameName(segment.personnelName, personName) ? { ...segment, personnelName: "" } : segment,
        );
        if (next.some(isRealSegment)) return next;
        if (segments.some((segment) => sameName(segment.personnelName, personName))) {
          if (Array.isArray(day.overtimeSplit[unitId])) day.overtimeSplit[unitId]![slotIndex] = false;
          return [];
        }
        return next;
      });
    }
  }
  return { ok: true, day };
}

/** Removes the person from the Vacation row. Their seat is left open for the schedule to refill. */
export function removeVacation(source: DayParts, personName: string): DayEdit {
  const day = cloneDay(source);
  const names = vacationNames(day);
  if (!names.some((name) => sameName(name, personName))) {
    return { ok: false, message: `${personName} is not on Vacation that day.` };
  }
  day.assignments[VACATION_ROW_ID] = names.filter((name) => !sameName(name, personName));
  return { ok: true, day };
}
