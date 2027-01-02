import {
  hideKellyDayWhenRotationOff,
  kellyRotationEnabledFromDraft,
  parseQualificationColorMap,
  parseQualificationOverrides,
} from "./scheduleUtils";
import {
  parseKellyAssignments,
  parseKellyShiftSettings,
  type KellyAssignment,
  type KellyShiftSetting,
} from "./kellyDays";
import type { SeatAccepts } from "./seatRules";

export type ScheduleSupportValueMode = "text" | "personnel";

export interface PersonnelScheduleRow {
  id: string;
  label: string;
  rowType: "apparatus" | "support";
  unitId: string;
  unitType: string;
  slotCount: number;
  /** Additional fields: how many rows show before any are filled. */
  rowsVisible?: number;
  /** Additional fields: the most rows a day can open. */
  maximumRows?: number;
  minimumPersonnel: number;
  /** One label per required seat, in seat order; "" means anyone. */
  requiredQualifications: string[];
  /** One entry per required seat, in seat order; null means anyone. */
  seatAccepts?: SeatAccepts[];
  stationName?: string;
  supportValueMode?: ScheduleSupportValueMode;
  /** When true (UI: "Apparatus override"), support row removes/conflicts with apparatus coverage for that person. */
  personnelOverride?: boolean;
  supportSegmentedMode?: boolean;
  /** Where timed pieces from this additional field are copied: none, info, or trades. */
  segmentDisplayIn?: "none" | "info" | "trades";
  /** Apparatus only: Admin-chosen schedule label icon. */
  scheduleLabelIcon?: string;
  /** Apparatus only: Admin-chosen schedule label color id. */
  scheduleLabelColor?: string;
}

export interface PersonnelScheduleData {
  stations: Array<{
    name: string;
    address: string;
    city: string;
    state: string;
    phone: string;
    mobilePhone: string;
  }>;
  apparatus: Array<{
    apparatus: string;
    minimumPersonnel: number;
    maximumPersonnel: number;
    personnelRequirements: string[];
    seatQualificationIds?: string[][];
    seatAccepts?: SeatAccepts[];
    station: string;
    /** Schedule left-label icon: engine, ambulance, maltese, medic, info, trades, sick. */
    scheduleLabelIcon?: string;
    /** Schedule left-label soft color id from Admin color swatches. */
    scheduleLabelColor?: string;
  }>;
  additionalFields: Array<{
    id: string;
    fieldName: string;
    numberOfSlots: number;
    rowsVisible: number;
    maximumRows: number;
    valueMode: ScheduleSupportValueMode;
    /** Stored as personnelOverride; admin UI label: Apparatus override. */
    personnelOverride: boolean;
    segmentedModeEnabled: boolean;
    hidden: boolean;
    segmentDisplayIn: "none" | "info" | "trades";
  }>;
  standardOvertimeSlot: number;
  /** When false, day-block segment cards do not show the OT checkbox. */
  allowScheduledOvertime: boolean;
  /** Where a segmented shift's hours are listed. Overtime hours use overtimeSummaryTarget. */
  segmentSummaryTarget: "info" | "trades";
  /** Where overtime hours are listed. A segmented shift does not follow this. */
  overtimeSummaryTarget: "info" | "trades";
  /** When true, a regular user can ask to work part of an open seat. */
  allowPartialShift: boolean;
  /** When false, a regular user can only view the schedule. */
  allowSelfSchedule: boolean;
  /** Calendar view the schedule opens in for everyone in the department. */
  defaultCalendarView: "week" | "month";
  personnel: Array<{
    name: string;
    shift: string;
    apparatusAssignment: string;
    station: string;
    userType: string;
    qualifications: string[];
    userId?: string;
    qualificationExpires?: Record<string, string>;
    seatRole?: PersonnelSeatRole;
    assignmentHistory?: PersonnelAssignmentHistoryEntry[];
  }>;
  personnelQualifications: string[];
  personnelQualificationColors: Record<string, string>;
  kellyShiftSettings: KellyShiftSetting[];
  kellyAssignments: KellyAssignment[];
  personnelQualificationOverrides: Record<string, { enabled: boolean; lowerQualification: string }>;
  shiftEntries: Array<{
    shiftType: string;
    shiftDuration: number;
    recurrence: string;
    recurrenceCustomValue?: string;
    recurrenceCustomMode?: string;
    recurrenceWeekdays?: number[];
    rotationStartsOn?: string;
    startTime?: string;
    shiftColor?: string;
  }>;
}

interface LoadScheduleDeps {
  readDepartmentDetailsDraft: () => Record<string, unknown>;
  normalizeDepartmentDraft: (raw: Record<string, unknown>) => Record<string, unknown>;
  normalizeAdditionalFields: (
    raw: unknown,
  ) => PersonnelScheduleData["additionalFields"];
}

export function loadPersonnelScheduleData({
  readDepartmentDetailsDraft,
  normalizeDepartmentDraft,
  normalizeAdditionalFields,
}: LoadScheduleDeps): PersonnelScheduleData {
  const raw = readDepartmentDetailsDraft();
  const d = normalizeDepartmentDraft(raw && typeof raw === "object" ? raw : {});
  const personnel = Array.isArray(d.schedulerPersonnelRecords)
    ? (d.schedulerPersonnelRecords as PersonnelScheduleData["personnel"])
    : [];
  const stations = Array.isArray(d.stationRecords)
    ? (d.stationRecords as PersonnelScheduleData["stations"])
    : [];
  const apparatus = Array.isArray(d.schedulerApparatusRecords)
    ? (d.schedulerApparatusRecords as PersonnelScheduleData["apparatus"])
    : [];
  const additionalFields = hideKellyDayWhenRotationOff(
    normalizeAdditionalFields(d.additionalFields),
    kellyRotationEnabledFromDraft(d.kellyRotationEnabled),
  );
  const standardOvertimeSlot = Math.max(
    1,
    Math.floor(Number(d.standardOvertimeSlot ?? 24) || 24),
  );
  const personnelQualifications = Array.isArray(d.personnelQualifications)
    ? (d.personnelQualifications as string[])
    : [];
  const shiftEntries = Array.isArray(d.shiftInformationEntries)
    ? (d.shiftInformationEntries as Array<Record<string, unknown>>).map((entry) => ({
        shiftType: String(entry.shiftType ?? ""),
        shiftDuration: Number(entry.shiftDuration ?? 0) || 0,
        recurrence: String(entry.recurrence ?? "Daily"),
        recurrenceCustomValue: String(entry.recurrenceCustomValue ?? ""),
        recurrenceCustomMode: String(entry.recurrenceCustomMode ?? ""),
        recurrenceWeekdays: Array.isArray(entry.recurrenceWeekdays)
          ? (entry.recurrenceWeekdays as unknown[]).map((day) => Math.floor(Number(day))).filter((day) => day >= 0 && day <= 6)
          : [],
        rotationStartsOn: /^\d{4}-\d{2}-\d{2}$/.test(String(entry.rotationStartsOn ?? "").trim())
          ? String(entry.rotationStartsOn).trim()
          : "",
        startTime: String(entry.startTime ?? ""),
        shiftColor: /^#[0-9a-fA-F]{6}$/.test(String(entry.shiftColor ?? "").trim())
          ? String(entry.shiftColor).trim().toLowerCase()
          : "",
      }))
    : [];
  return {
    stations,
    apparatus,
    additionalFields,
    standardOvertimeSlot,
    allowScheduledOvertime: d.allowScheduledOvertime === false ? false : true,
    segmentSummaryTarget: d.segmentSummaryTarget === "trades" ? "trades" : "info",
    overtimeSummaryTarget: d.overtimeSummaryTarget === "trades" ? "trades" : "info",
    allowPartialShift: d.allowPartialShift === true,
    allowSelfSchedule: d.scheduleSelfScheduleAllowed !== false,
    defaultCalendarView: parseDefaultCalendarView(d.scheduleDefaultCalendarView),
    personnel,
    personnelQualifications,
    personnelQualificationColors: parseQualificationColorMap(d.personnelQualificationColors),
    personnelQualificationOverrides: parseQualificationOverrides(d.personnelQualificationOverrides),
    kellyShiftSettings: parseKellyShiftSettings(d.kellyShiftSettings),
    kellyAssignments: parseKellyAssignments(d.kellyAssignments),
    shiftEntries,
  };
}

export function parseDefaultCalendarView(raw: unknown): "week" | "month" {
  return raw === "month" ? "month" : "week";
}

export function getSlotCountForApparatus(minimumPersonnel: number): number {
  return Math.max(1, Math.max(0, Math.floor(minimumPersonnel || 0)));
}

export function isSupportPersonnelRow(row: PersonnelScheduleRow): boolean {
  return row.rowType === "support" && row.supportValueMode === "personnel";
}

export function isOverrideSupportPersonnelRow(row: PersonnelScheduleRow): boolean {
  return isSupportPersonnelRow(row) && Boolean(row.personnelOverride);
}

export type PersonnelSeatRole = "" | "officer" | "driver" | "backstep";

export const PERSONNEL_SEAT_ROLE_OPTIONS: Array<{ value: PersonnelSeatRole; label: string }> = [
  { value: "officer", label: "Officer/Lead" },
  { value: "driver", label: "Operator/Driver" },
  { value: "backstep", label: "BackStep" },
];

export function parsePersonnelSeatRole(raw: unknown): PersonnelSeatRole {
  return raw === "officer" || raw === "driver" || raw === "backstep" ? raw : "";
}

export function personnelSeatRoleLabel(role: unknown): string {
  return PERSONNEL_SEAT_ROLE_OPTIONS.find((option) => option.value === role)?.label ?? "";
}

/** Values a person had before an Effective Date change. They apply on days before `endsOn`. */
export interface PersonnelAssignmentHistoryEntry {
  endsOn: string;
  shift: string;
  station: string;
  apparatusAssignment: string;
  seatRole: PersonnelSeatRole;
}

export function parsePersonnelAssignmentHistory(raw: unknown): PersonnelAssignmentHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const record = entry as Record<string, unknown>;
      const endsOn = String(record.endsOn ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(endsOn)) return null;
      return {
        endsOn,
        shift: String(record.shift ?? ""),
        station: String(record.station ?? ""),
        apparatusAssignment: String(record.apparatusAssignment ?? ""),
        seatRole: parsePersonnelSeatRole(record.seatRole),
      };
    })
    .filter((entry): entry is PersonnelAssignmentHistoryEntry => entry !== null)
    .sort((left, right) => left.endsOn.localeCompare(right.endsOn));
}

interface DatedPersonnelRecord {
  shift: string;
  station: string;
  apparatusAssignment: string;
  seatRole?: PersonnelSeatRole;
  assignmentHistory?: PersonnelAssignmentHistoryEntry[];
}

/** The person's shift, station, apparatus and seat as they were on `dateKey` (YYYY-MM-DD). */
export function personnelOnDate<T extends DatedPersonnelRecord>(person: T, dateKey: string): T {
  const history = person.assignmentHistory ?? [];
  const entry = history.find((item) => dateKey < item.endsOn);
  if (!entry) return person;
  return {
    ...person,
    shift: entry.shift,
    station: entry.station,
    apparatusAssignment: entry.apparatusAssignment,
    seatRole: entry.seatRole,
  } as T;
}

/**
 * Save a shift/station/apparatus/seat change that starts on `effectiveDate`.
 * Days before that date keep the values the person had then.
 */
export function withPersonnelEffectiveDate<T extends DatedPersonnelRecord>(
  previous: T,
  next: T,
  effectiveDate: string,
): T {
  const changed =
    previous.shift !== next.shift ||
    previous.station !== next.station ||
    previous.apparatusAssignment !== next.apparatusAssignment ||
    (previous.seatRole ?? "") !== (next.seatRole ?? "");
  const history = (previous.assignmentHistory ?? []).filter((item) => item.endsOn < effectiveDate);
  if (!changed || !/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)) {
    return { ...next, assignmentHistory: previous.assignmentHistory ?? [] };
  }
  const onEffectiveDay = personnelOnDate(previous, effectiveDate);
  history.push({
    endsOn: effectiveDate,
    shift: onEffectiveDay.shift,
    station: onEffectiveDay.station,
    apparatusAssignment: onEffectiveDay.apparatusAssignment,
    seatRole: onEffectiveDay.seatRole ?? "",
  });
  return { ...next, assignmentHistory: history };
}

/**
 * Default seats for one apparatus: Officer/Lead in seat 1, Operator/Driver in seat 2,
 * BackStep from seat 3. People with no seat set fill the open seats in list order.
 */
export function placePersonnelBySeatRole(
  people: Array<{ name: string; seatRole?: PersonnelSeatRole }>,
  slotCount: number,
): string[] {
  const seats: string[] = Array.from({ length: Math.max(0, slotCount) }, () => "");
  const leftover: string[] = [];
  const placeAt = (index: number, name: string) => {
    if (index < seats.length && !seats[index]) {
      seats[index] = name;
      return true;
    }
    return false;
  };
  people.forEach((person) => {
    if (person.seatRole === "officer" && placeAt(0, person.name)) return;
    if (person.seatRole === "driver" && placeAt(1, person.name)) return;
    if (person.seatRole === "backstep") {
      for (let index = 2; index < seats.length; index += 1) {
        if (placeAt(index, person.name)) return;
      }
    }
    leftover.push(person.name);
  });
  leftover.forEach((name) => {
    const open = seats.findIndex((value) => !value);
    if (open >= 0) seats[open] = name;
  });
  return seats;
}

export function personnelMatchesShift(
  personnel: { shift?: string },
  shiftType: string,
): boolean {
  return personnel.shift?.includes(shiftType) ?? false;
}
