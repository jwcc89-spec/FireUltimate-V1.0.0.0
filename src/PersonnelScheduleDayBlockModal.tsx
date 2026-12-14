import { useCallback, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  clampDayMinutes,
  minutesToTimeValue,
  parseAssignedNames,
  parseTimeToMinutes,
  type ScheduleSegment,
} from "./scheduleStorage";
import {
  formatScheduleSegmentToken,
  mergeDynamicHireSegments,
  qualificationColorHex,
  visibleAdditionalRowCount,
} from "./scheduleUtils";
import { COMP_TIME_SOURCE, KELLY_ROW_ID, compTimeOpenGaps } from "./compTime";

type ModalRowType = "apparatus" | "support";
type ModalSupportValueMode = "text" | "personnel";

interface ModalScheduleRow {
  id: string;
  label: string;
  rowType: ModalRowType;
  unitId: string;
  slotCount: number;
  rowsVisible?: number;
  maximumRows?: number;
  minimumPersonnel: number;
  supportValueMode?: ModalSupportValueMode;
  supportSegmentedMode?: boolean;
}

interface ModalPersonnel {
  name: string;
  shift: string;
  apparatusAssignment: string;
  station: string;
  userType: string;
  qualifications: string[];
}

interface PersonnelScheduleDayBlockModalProps {
  date: Date;
  dateKey: string;
  scheduleRows: ModalScheduleRow[];
  shiftPersonnel: ModalPersonnel[];
  allPersonnel: ModalPersonnel[];
  /** OT segment dropdown: personnel with shift set in Schedule Settings (excludes incomplete records). */
  overtimeRosterPersonnel: ModalPersonnel[];
  personnelQualificationOrder: string[];
  personnelQualificationColors: Record<string, string>;
  effectiveShift: string;
  getAssignmentsForDay: (
    dateKey: string,
    unitId: string,
    slotCount: number,
    keepExtraSlots?: boolean,
    padToSlotCount?: boolean,
  ) => string[];
  assignPersonToSlot: (
    dateKey: string,
    unitId: string,
    slotIndex: number,
    personName: string,
    bypassQualification?: boolean,
  ) => void;
  clearSlotValue: (dateKey: string, unitId: string, slotIndex: number) => void;
  /** People a Kelly day trade brought back who have no seat yet. Listed first with a warning mark. */
  needsSeatNames?: string[];
  /** Sub admin and above can split seats. A regular user cannot. */
  canChangeSegments?: boolean;
  /** A regular user adds only themselves, through the fill dialog. */
  selfFillOnly?: boolean;
  onOpenSelfFill?: (unitId: string, slotIndex: number) => void;
  /** Names waiting on a partial-shift approval. The seat stays closed until an admin answers. */
  pendingHolds?: Array<{ unitId: string; slotIndex: number; personName: string }>;
  updateTextSlotValue: (dateKey: string, unitId: string, slotIndex: number, textValue: string) => void;
  revealNextSupportRow: (dateKey: string, unitId: string) => void;
  getCoverageLines: (
    dateKey: string,
    rowId: string,
  ) => Array<{ personnelName: string; text: string; overtime?: boolean }>;
  importAssignmentsForDay: (dateKey: string) => void;
  assignedOnDay: (dateKey: string) => Set<string>;
  isOvertimeEnabledForSlot: (dateKey: string, unitId: string, slotIndex: number) => boolean;
  toggleOvertimeForSlot: (
    dateKey: string,
    unitId: string,
    slotIndex: number,
    enabled: boolean,
  ) => void;
  overtimeSplitCount: number;
  allowScheduledOvertime: boolean;
  lastScheduleAction: string;
  onUndo: () => void;
  canUndo: boolean;
  sortPersonnel: (a: ModalPersonnel, b: ModalPersonnel, order: string[]) => number;
  getHighestQualificationLabel: (person: ModalPersonnel, order: string[]) => string;
  shiftWindowStartMinutes: number;
  shiftWindowEndMinutes: number;
  getSegmentsForSlot: (dateKey: string, unitId: string, slotIndex: number) => ScheduleSegment[];
  setSegmentsForSlot: (
    dateKey: string,
    unitId: string,
    slotIndex: number,
    segments: ScheduleSegment[],
    actionLabel: string,
  ) => void;
  /** When set, blocks same person on overlapping apparatus times (shows browser alert). */
  assertApparatusTimeOverlap?: (
    dateKey: string,
    personName: string,
    excludeUnitId: string,
    excludeSlotIndex: number,
    proposedStart: number,
    proposedEnd: number,
  ) => string | null;
  apparatusOverrideBlockMessage?: (
    dateKey: string,
    personName: string,
    startMinutes?: number,
    endMinutes?: number,
  ) => string | null;
  /** Comp Time into the open hours of a Kelly slot. Returns an error message, or "" when saved. */
  onAddKellyCompTime?: (
    dateKey: string,
    personName: string,
    startMinutes: number,
    endMinutes: number,
    slotIndex: number,
  ) => string;
  onRemoveKellyCompTime?: (dateKey: string, personName: string) => string;
  /** Opens the Comp Time prompt for someone dropped into an open Kelly slot. */
  onPromptKellyCompTime?: (personName: string) => void;
  apparatusSeatQualificationMessage?: (
    unitId: string,
    slotIndex: number,
    personName: string,
  ) => string | null;
  onScheduleNotice: (
    message: string,
    blocked?: {
      personName: string;
      unitId: string;
      slotIndex: number;
      /** Puts the person in the timed piece they were dropped on, after "Place in seat". */
      placeInSegment?: () => void;
    } | null,
    customAction?: { label: string; run: () => void } | null,
  ) => void;
  /** When segment count becomes 1, exit segment mode and store a single 24h assignment. */
  collapseSegmentModeToSingleSlot: (
    dateKey: string,
    unitId: string,
    slotIndex: number,
    remainingPersonName: string,
  ) => void;
  onClose: () => void;
}

export function PersonnelScheduleDayBlockModal({
  date,
  dateKey,
  scheduleRows,
  shiftPersonnel,
  needsSeatNames,
  allPersonnel,
  overtimeRosterPersonnel,
  personnelQualificationOrder,
  personnelQualificationColors,
  effectiveShift,
  getAssignmentsForDay,
  assignPersonToSlot,
  clearSlotValue,
  canChangeSegments = true,
  selfFillOnly = false,
  onOpenSelfFill,
  pendingHolds = [],
  updateTextSlotValue,
  revealNextSupportRow,
  getCoverageLines,
  importAssignmentsForDay,
  assignedOnDay,
  isOvertimeEnabledForSlot,
  toggleOvertimeForSlot,
  overtimeSplitCount,
  allowScheduledOvertime,
  lastScheduleAction,
  onUndo,
  canUndo,
  sortPersonnel,
  getHighestQualificationLabel,
  shiftWindowStartMinutes,
  shiftWindowEndMinutes,
  getSegmentsForSlot,
  setSegmentsForSlot,
  assertApparatusTimeOverlap,
  apparatusOverrideBlockMessage,
  apparatusSeatQualificationMessage,
  onScheduleNotice,
  collapseSegmentModeToSingleSlot,
  onAddKellyCompTime,
  onRemoveKellyCompTime,
  onPromptKellyCompTime,
  onClose,
}: PersonnelScheduleDayBlockModalProps) {
  const [draggedPerson, setDraggedPerson] = useState<string | null>(null);
  /** Set when the drag started on a seat instead of the personnel list. */
  const [dragSource, setDragSource] = useState<{ unitId: string; slotIndex: number; name: string } | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<{ unitId: string; slotIndex: number } | null>(
    null,
  );
  const [showAllPersonnel, setShowAllPersonnel] = useState(false);
  /** Phase 1: edit segment count/times before Apply (per-slot structure). */
  const [segmentLayoutEditor, setSegmentLayoutEditor] = useState<{
    unitId: string;
    slotIndex: number;
    draft: ScheduleSegment[];
  } | null>(null);
  const assigned = assignedOnDay(dateKey);
  const needsSeatKeys = useMemo(
    () => new Set((needsSeatNames ?? []).map((name) => name.trim().toLowerCase())),
    [needsSeatNames],
  );
  const visiblePersonnel = useMemo(() => {
    const base = showAllPersonnel ? allPersonnel : shiftPersonnel;
    const sorted = [...base].sort((a, b) => sortPersonnel(a, b, personnelQualificationOrder));
    if (needsSeatKeys.size === 0) return sorted;
    const pinned = allPersonnel.filter((person) => needsSeatKeys.has(person.name.trim().toLowerCase()));
    return [...pinned, ...sorted.filter((person) => !needsSeatKeys.has(person.name.trim().toLowerCase()))];
  }, [
    showAllPersonnel,
    allPersonnel,
    shiftPersonnel,
    personnelQualificationOrder,
    sortPersonnel,
    needsSeatKeys,
  ]);

  const moveFromSeat = useCallback(
    (source: { unitId: string; slotIndex: number; name: string }, unitId: string, slotIndex: number) => {
      const targetRow = scheduleRows.find((r) => r.unitId === unitId);
      const sourceRow = scheduleRows.find((r) => r.unitId === source.unitId);
      if (!targetRow || !sourceRow) return;
      const mover = source.name;
      const targetNames = parseAssignedNames(
        getAssignmentsForDay(dateKey, unitId, targetRow.slotCount)[slotIndex] ?? "",
      ).filter((entry) => entry.trim());
      const occupant = targetNames[0] ?? "";
      if (occupant && (sourceRow.rowType !== "apparatus" || targetRow.rowType !== "apparatus" || targetNames.length > 1)) {
        onScheduleNotice(`That seat is filled. Move ${occupant} out first.`);
        return;
      }
      if (targetRow.rowType === "apparatus") {
        if (apparatusSeatQualificationMessage?.(unitId, slotIndex, mover)) {
          onScheduleNotice(`${mover} does not meet the minimum qualifications for that seat, so they were not moved.`);
          return;
        }
        if (occupant && apparatusSeatQualificationMessage?.(source.unitId, source.slotIndex, occupant)) {
          onScheduleNotice(
            `${occupant} does not meet the minimum qualifications for ${mover}'s seat, so they were not swapped.`,
          );
          return;
        }
        clearSlotValue(dateKey, source.unitId, source.slotIndex);
        if (occupant) clearSlotValue(dateKey, unitId, slotIndex);
        assignPersonToSlot(dateKey, unitId, slotIndex, mover, true);
        if (occupant) assignPersonToSlot(dateKey, source.unitId, source.slotIndex, occupant, true);
        return;
      }
      clearSlotValue(dateKey, source.unitId, source.slotIndex);
      assignPersonToSlot(dateKey, unitId, slotIndex, mover);
    },
    [
      apparatusSeatQualificationMessage,
      assignPersonToSlot,
      clearSlotValue,
      dateKey,
      getAssignmentsForDay,
      onScheduleNotice,
      scheduleRows,
    ],
  );

  const handleDrop = useCallback(
    (unitId: string, slotIndex: number) => {
      if (!draggedPerson) return;
      if (unitId === KELLY_ROW_ID && onPromptKellyCompTime && !selfFillOnly) {
        const kellyRow = scheduleRows.find((r) => r.unitId === unitId);
        const current = (getAssignmentsForDay(dateKey, unitId, kellyRow?.slotCount ?? slotIndex + 1)[slotIndex] ?? "").trim();
        if (!current) {
          const personName = draggedPerson;
          setDraggedPerson(null);
          setDragSource(null);
          setDragOverSlot(null);
          onPromptKellyCompTime(personName);
          return;
        }
      }
      if (dragSource) {
        const source = dragSource;
        setDraggedPerson(null);
        setDragSource(null);
        setDragOverSlot(null);
        if (source.unitId === unitId && source.slotIndex === slotIndex) return;
        if (pendingHolds.some((item) => item.unitId === unitId && item.slotIndex === slotIndex)) {
          onScheduleNotice("That seat has a partial shift waiting for approval.");
          return;
        }
        moveFromSeat(source, unitId, slotIndex);
        return;
      }
      if (selfFillOnly) {
        setDraggedPerson(null);
        setDragOverSlot(null);
        const row = scheduleRows.find((r) => r.unitId === unitId);
        const current = (getAssignmentsForDay(dateKey, unitId, row?.slotCount ?? slotIndex + 1)[slotIndex] ?? "").trim();
        if (!current && onOpenSelfFill) onOpenSelfFill(unitId, slotIndex);
        return;
      }
      if (pendingHolds.some((item) => item.unitId === unitId && item.slotIndex === slotIndex)) {
        const held = pendingHolds.find((item) => item.unitId === unitId && item.slotIndex === slotIndex);
        setDraggedPerson(null);
        setDragOverSlot(null);
        if (held) {
          onScheduleNotice(`${held.personName} has a partial shift waiting for approval on this seat.`);
        }
        return;
      }
      const row = scheduleRows.find((r) => r.unitId === unitId);
      if (!row) return;
      const currentSlots = getAssignmentsForDay(dateKey, unitId, row.slotCount);
      const currentInSlot = currentSlots[slotIndex] ?? "";
      if (currentInSlot === draggedPerson) {
        setDraggedPerson(null);
        setDragOverSlot(null);
        return;
      }
      assignPersonToSlot(dateKey, unitId, slotIndex, draggedPerson);
      setDraggedPerson(null);
      setDragOverSlot(null);
    },
    [draggedPerson, dragSource, moveFromSeat, dateKey, scheduleRows, getAssignmentsForDay, assignPersonToSlot, selfFillOnly, onOpenSelfFill, onPromptKellyCompTime, pendingHolds, onScheduleNotice],
  );

  const handleRemoveFromSlot = useCallback(
    (unitId: string, slotIndex: number) => {
      const row = scheduleRows.find((r) => r.unitId === unitId);
      if (!row) return;
      const slots = getAssignmentsForDay(dateKey, unitId, row.slotCount);
      const name = slots[slotIndex] ?? "";
      if (name) {
        clearSlotValue(dateKey, unitId, slotIndex);
      }
    },
    [dateKey, scheduleRows, getAssignmentsForDay, clearSlotValue],
  );
  const buildDefaultSegments = useCallback(
    (unitId: string, slotIndex: number): ScheduleSegment[] => {
      const row = scheduleRows.find((entry) => entry.unitId === unitId);
      const segmentCount = row?.rowType === "apparatus" ? Math.max(1, overtimeSplitCount) : 1;
      const totalWindow = Math.max(15, shiftWindowEndMinutes - shiftWindowStartMinutes);
      const segmentLength = Math.max(15, Math.floor(totalWindow / segmentCount));
      const segments: ScheduleSegment[] = [];
      for (let index = 0; index < segmentCount; index += 1) {
        const startMinutes = shiftWindowStartMinutes + index * segmentLength;
        const endMinutes =
          index === segmentCount - 1
            ? shiftWindowEndMinutes
            : shiftWindowStartMinutes + (index + 1) * segmentLength;
        segments.push({
          id: `${dateKey}-${unitId}-${slotIndex}-default-${index}`,
          assigneeType: "personnel",
          personnelName: "",
          startMinutes,
          endMinutes,
          source: "manual",
          overtime: false,
        });
      }
      return segments;
    },
    [dateKey, overtimeSplitCount, scheduleRows, shiftWindowEndMinutes, shiftWindowStartMinutes],
  );
  const ensureSegmentRows = useCallback(
    (unitId: string, slotIndex: number): ScheduleSegment[] => {
      const existing = getSegmentsForSlot(dateKey, unitId, slotIndex).filter(
        (segment) => segment.source !== "auto_hire",
      );
      if (existing.length === 0) return buildDefaultSegments(unitId, slotIndex);
      const row = scheduleRows.find((entry) => entry.unitId === unitId);
      if (row?.rowType !== "apparatus") return existing;
      // Saved splits keep only the people (Comp Time cuts the person's hours out), so the hours
      // nobody holds come back as open pieces that can be filled.
      return mergeDynamicHireSegments(existing, shiftWindowStartMinutes, shiftWindowEndMinutes);
    },
    [buildDefaultSegments, dateKey, getSegmentsForSlot, scheduleRows, shiftWindowEndMinutes, shiftWindowStartMinutes],
  );
  const updateSegmentCollection = useCallback(
    (
      unitId: string,
      slotIndex: number,
      mutate: (segments: ScheduleSegment[]) => ScheduleSegment[],
      actionLabel: string,
    ) => {
      const base = ensureSegmentRows(unitId, slotIndex).map((segment) => ({ ...segment }));
      const next = mutate(base);
      if (next.length <= 1) {
        const p =
          next.length === 1 ? (next[0]?.personnelName?.trim() ?? "") : "";
        collapseSegmentModeToSingleSlot(dateKey, unitId, slotIndex, p);
        return;
      }
      setSegmentsForSlot(dateKey, unitId, slotIndex, next, actionLabel);
    },
    [collapseSegmentModeToSingleSlot, dateKey, ensureSegmentRows, setSegmentsForSlot],
  );
  const assignSegmentPersonnel = useCallback(
    (unitId: string, slotIndex: number, segmentId: string, personName: string) => {
      updateSegmentCollection(
        unitId,
        slotIndex,
        (segments) =>
          segments.map((segment) =>
            segment.id === segmentId
              ? {
                  ...segment,
                  personnelName: personName,
                  assigneeType: "personnel" as const,
                }
              : segment,
          ),
        "Assigned segment personnel.",
      );
    },
    [updateSegmentCollection],
  );
  /** Away rows, pending trades, and other seats are checked for every timed piece, OT included. */
  const segmentConflictMessage = useCallback(
    (unitId: string, slotIndex: number, personName: string, start: number, end: number): string | null => {
      const trimmed = personName.trim();
      if (!trimmed || trimmed.toUpperCase() === "HIRE") return null;
      return (
        apparatusOverrideBlockMessage?.(dateKey, trimmed, start, end) ??
        assertApparatusTimeOverlap?.(dateKey, trimmed, unitId, slotIndex, start, end) ??
        null
      );
    },
    [apparatusOverrideBlockMessage, assertApparatusTimeOverlap, dateKey],
  );
  /** If the person holds an unsegmented apparatus seat and the target piece is partial-shift, return that source seat for auto-segment. */
  const findAutoSegmentSource = useCallback(
    (
      personName: string,
      excludeUnitId: string,
      excludeSlotIndex: number,
      segStart: number,
      segEnd: number,
    ): { unitId: string; slotIndex: number } | null => {
      if (!canChangeSegments) return null;
      const trimmed = personName.trim();
      if (!trimmed || trimmed.toUpperCase() === "HIRE") return null;
      if (segStart <= shiftWindowStartMinutes && segEnd >= shiftWindowEndMinutes) return null;
      if (apparatusOverrideBlockMessage?.(dateKey, trimmed, segStart, segEnd)) return null;
      const lower = trimmed.toLowerCase();
      for (const row of scheduleRows) {
        if (row.rowType !== "apparatus") continue;
        const slots = getAssignmentsForDay(dateKey, row.unitId, row.slotCount);
        for (let slotIndex = 0; slotIndex < row.slotCount; slotIndex += 1) {
          if (row.unitId === excludeUnitId && slotIndex === excludeSlotIndex) continue;
          if (isOvertimeEnabledForSlot(dateKey, row.unitId, slotIndex)) continue;
          const names = parseAssignedNames(slots[slotIndex] ?? "");
          if (names.some((n) => n.trim().toLowerCase() === lower)) {
            return { unitId: row.unitId, slotIndex };
          }
        }
      }
      return null;
    },
    [
      apparatusOverrideBlockMessage,
      canChangeSegments,
      dateKey,
      getAssignmentsForDay,
      isOvertimeEnabledForSlot,
      scheduleRows,
      shiftWindowEndMinutes,
      shiftWindowStartMinutes,
    ],
  );
  const autoSegmentAndAssign = useCallback(
    (
      sourceUnitId: string,
      sourceSlotIndex: number,
      targetUnitId: string,
      targetSlotIndex: number,
      targetSegmentId: string,
      personName: string,
      segStart: number,
      segEnd: number,
    ) => {
      const splitAndAssign = () => {
        toggleOvertimeForSlot(dateKey, sourceUnitId, sourceSlotIndex, true);
        const nextSegments: ScheduleSegment[] = [];
        if (segStart > shiftWindowStartMinutes) {
          nextSegments.push({
            id: `${Date.now()}-${sourceUnitId}-${sourceSlotIndex}-pre`,
            assigneeType: "personnel",
            personnelName: personName,
            startMinutes: shiftWindowStartMinutes,
            endMinutes: segStart,
            source: "manual",
            overtime: false,
          });
        }
        nextSegments.push({
          id: `${Date.now()}-${sourceUnitId}-${sourceSlotIndex}-open`,
          assigneeType: "personnel",
          personnelName: "",
          startMinutes: segStart,
          endMinutes: segEnd,
          source: "manual",
          overtime: false,
        });
        if (segEnd < shiftWindowEndMinutes) {
          nextSegments.push({
            id: `${Date.now()}-${sourceUnitId}-${sourceSlotIndex}-post`,
            assigneeType: "personnel",
            personnelName: personName,
            startMinutes: segEnd,
            endMinutes: shiftWindowEndMinutes,
            source: "manual",
            overtime: false,
          });
        }
        setSegmentsForSlot(
          dateKey,
          sourceUnitId,
          sourceSlotIndex,
          nextSegments,
          "Auto-segmented apparatus seat.",
        );
        assignSegmentPersonnel(targetUnitId, targetSlotIndex, targetSegmentId, personName);
      };
      // Out-of-rank goes through "Place in seat" first; the source seat is split only once placed.
      const qualificationMsg = apparatusSeatQualificationMessage?.(targetUnitId, targetSlotIndex, personName);
      if (qualificationMsg) {
        onScheduleNotice(qualificationMsg, {
          personName,
          unitId: targetUnitId,
          slotIndex: targetSlotIndex,
          placeInSegment: splitAndAssign,
        });
        return;
      }
      splitAndAssign();
    },
    [
      apparatusSeatQualificationMessage,
      assignSegmentPersonnel,
      dateKey,
      onScheduleNotice,
      setSegmentsForSlot,
      shiftWindowEndMinutes,
      shiftWindowStartMinutes,
      toggleOvertimeForSlot,
    ],
  );
  /** A clock time before the shift starts belongs to the next morning (02:00 on a 07:00 shift). */
  const onShiftClock = useCallback(
    (minutes: number): number => (minutes < shiftWindowStartMinutes ? minutes + 1440 : minutes),
    [shiftWindowStartMinutes],
  );
  const normalizeTypedTime = useCallback((value: string): string => {
    const raw = value.trim();
    if (/^\d{2}:\d{2}$/.test(raw)) return raw;
    if (/^\d{4}$/.test(raw)) return `${raw.slice(0, 2)}:${raw.slice(2, 4)}`;
    return "";
  }, []);
  const rebalanceApparatusForSupportSegment = useCallback(
    (personName: string, supportStart: number, supportEnd: number) => {
      scheduleRows
        .filter((row) => row.rowType === "apparatus")
        .forEach((row) => {
          const slots = getAssignmentsForDay(dateKey, row.unitId, row.slotCount);
          slots.forEach((slotValue, slotIndex) => {
            if (!parseAssignedNames(slotValue).includes(personName)) return;
            if (!isOvertimeEnabledForSlot(dateKey, row.unitId, slotIndex)) {
              toggleOvertimeForSlot(dateKey, row.unitId, slotIndex, true);
            }
            const nextSegments: ScheduleSegment[] = [];
            if (supportStart > shiftWindowStartMinutes) {
              nextSegments.push({
                id: `${Date.now()}-${row.unitId}-${slotIndex}-pre`,
                assigneeType: "personnel",
                personnelName: personName,
                startMinutes: shiftWindowStartMinutes,
                endMinutes: supportStart,
                source: "manual",
                overtime: false,
              });
            }
            if (supportEnd < shiftWindowEndMinutes) {
              nextSegments.push({
                id: `${Date.now()}-${row.unitId}-${slotIndex}-post`,
                assigneeType: "personnel",
                personnelName: personName,
                startMinutes: supportEnd,
                endMinutes: shiftWindowEndMinutes,
                source: "manual",
                overtime: false,
              });
            }
            setSegmentsForSlot(
              dateKey,
              row.unitId,
              slotIndex,
              nextSegments,
              "Adjusted apparatus for segmented support assignment.",
            );
          });
        });
    },
    [
      dateKey,
      getAssignmentsForDay,
      isOvertimeEnabledForSlot,
      scheduleRows,
      setSegmentsForSlot,
      shiftWindowEndMinutes,
      shiftWindowStartMinutes,
      toggleOvertimeForSlot,
    ],
  );
  const assignDraggedPersonToSegment = useCallback(
    (
      unitId: string,
      slotIndex: number,
      targetSegmentId: string,
      supportRowType: ModalRowType,
      supportValueMode?: ModalSupportValueMode,
    ) => {
      if (!draggedPerson) return;
      const segmentRows = ensureSegmentRows(unitId, slotIndex);
      const targetSeg = segmentRows.find((s) => s.id === targetSegmentId);
      if (!targetSeg) return;
      if (supportRowType === "apparatus") {
        const conflict = segmentConflictMessage(
          unitId,
          slotIndex,
          draggedPerson,
          targetSeg.startMinutes,
          targetSeg.endMinutes,
        );
        if (conflict) {
          const personName = draggedPerson;
          const autoSource = findAutoSegmentSource(
            personName,
            unitId,
            slotIndex,
            targetSeg.startMinutes,
            targetSeg.endMinutes,
          );
          if (autoSource) {
            onScheduleNotice(`${conflict}. Do you want to auto-segment?`, null, {
              label: "Auto-segment",
              run: () =>
                autoSegmentAndAssign(
                  autoSource.unitId,
                  autoSource.slotIndex,
                  unitId,
                  slotIndex,
                  targetSegmentId,
                  personName,
                  targetSeg.startMinutes,
                  targetSeg.endMinutes,
                ),
            });
          } else {
            onScheduleNotice(conflict);
          }
          setDraggedPerson(null);
          setDragOverSlot(null);
          return;
        }
      }
      if (supportRowType === "apparatus" && apparatusSeatQualificationMessage) {
        const qualificationMsg = apparatusSeatQualificationMessage(
          unitId,
          slotIndex,
          draggedPerson,
        );
        if (qualificationMsg) {
          const personName = draggedPerson;
          onScheduleNotice(qualificationMsg, {
            personName,
            unitId,
            slotIndex,
            placeInSegment: () =>
              assignSegmentPersonnel(unitId, slotIndex, targetSegmentId, personName),
          });
          setDraggedPerson(null);
          setDragOverSlot(null);
          return;
        }
      }
      const trimmedDrag = draggedPerson.trim();
      const assignedOnAnotherSegment =
        trimmedDrag.length > 0 &&
        trimmedDrag !== "HIRE" &&
        segmentRows.some(
          (s) =>
            s.id !== targetSegmentId &&
            s.personnelName.trim() === trimmedDrag,
        );
      if (!targetSeg.overtime && assignedOnAnotherSegment) {
        onScheduleNotice(
          "That person is already assigned in another segment of this slot. Enable OT on this segment to pick from the full roster, or choose someone else.",
        );
        setDraggedPerson(null);
        setDragOverSlot(null);
        return;
      }
      const targetSupportStart = targetSeg.startMinutes;
      const targetSupportEnd = targetSeg.endMinutes;
      assignSegmentPersonnel(unitId, slotIndex, targetSegmentId, draggedPerson);
      if (supportRowType === "support" && supportValueMode === "personnel") {
        rebalanceApparatusForSupportSegment(
          draggedPerson,
          targetSupportStart,
          targetSupportEnd,
        );
      }
      setDraggedPerson(null);
      setDragOverSlot(null);
    },
    [
      apparatusSeatQualificationMessage,
      autoSegmentAndAssign,
      draggedPerson,
      ensureSegmentRows,
      findAutoSegmentSource,
      assignSegmentPersonnel,
      onScheduleNotice,
      rebalanceApparatusForSupportSegment,
      segmentConflictMessage,
    ],
  );

  const openSegmentLayoutEditor = useCallback(
    (unitId: string, slotIndex: number) => {
      const draft = ensureSegmentRows(unitId, slotIndex).map((s) => ({ ...s }));
      setSegmentLayoutEditor({ unitId, slotIndex, draft });
    },
    [ensureSegmentRows],
  );

  const applySegmentLayoutEditor = useCallback(() => {
    if (!segmentLayoutEditor) return;
    const sorted = [...segmentLayoutEditor.draft]
      .map((s) => ({ ...s }))
      .filter((s) => s.endMinutes > s.startMinutes)
      .sort((a, b) => a.startMinutes - b.startMinutes);
    if (sorted.length === 0) {
      onScheduleNotice("Add at least one valid segment (end time after start time).");
      return;
    }
    if (sorted.length === 1) {
      collapseSegmentModeToSingleSlot(
        dateKey,
        segmentLayoutEditor.unitId,
        segmentLayoutEditor.slotIndex,
        sorted[0]?.personnelName?.trim() ?? "",
      );
      setSegmentLayoutEditor(null);
      return;
    }
    setSegmentsForSlot(
      dateKey,
      segmentLayoutEditor.unitId,
      segmentLayoutEditor.slotIndex,
      sorted,
      "Applied segment layout.",
    );
    setSegmentLayoutEditor(null);
  }, [collapseSegmentModeToSingleSlot, segmentLayoutEditor, dateKey, setSegmentsForSlot, onScheduleNotice]);

  const addSegmentLayoutDraftRow = useCallback(() => {
    setSegmentLayoutEditor((prev) => {
      if (!prev) return prev;
      const last = prev.draft[prev.draft.length - 1];
      const start = last ? last.endMinutes : shiftWindowStartMinutes;
      let end = shiftWindowEndMinutes;
      if (start >= end) {
        end = Math.min(shiftWindowEndMinutes, start + 60);
      }
      return {
        ...prev,
        draft: [
          ...prev.draft,
          {
            id: `draft-${Date.now()}-${Math.random().toString(16).slice(2)}`,
            assigneeType: "personnel" as const,
            personnelName: "",
            startMinutes: clampDayMinutes(start),
            endMinutes: clampDayMinutes(end),
            source: "manual" as const,
            overtime: false,
          },
        ],
      };
    });
  }, [shiftWindowStartMinutes, shiftWindowEndMinutes]);

  const removeSegmentLayoutDraftRow = useCallback((segmentId: string) => {
    setSegmentLayoutEditor((prev) => {
      if (!prev || prev.draft.length <= 1) return prev;
      return { ...prev, draft: prev.draft.filter((s) => s.id !== segmentId) };
    });
  }, []);

  const updateSegmentLayoutDraft = useCallback(
    (segmentId: string, patch: Partial<ScheduleSegment>) => {
      setSegmentLayoutEditor((prev) =>
        prev
          ? {
              ...prev,
              draft: prev.draft.map((s) => (s.id === segmentId ? { ...s, ...patch } : s)),
            }
          : null,
      );
    },
    [],
  );

  const segmentLayoutEditorPortal =
    segmentLayoutEditor === null ? null : (
      <div
        className="personnel-schedule-segment-builder-backdrop"
        role="presentation"
        onClick={() => setSegmentLayoutEditor(null)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setSegmentLayoutEditor(null);
        }}
      >
        <div
          className="personnel-schedule-segment-builder"
          role="dialog"
          aria-modal="true"
          aria-labelledby="segment-builder-title"
          onClick={(e) => e.stopPropagation()}
        >
          <h4 id="segment-builder-title">Segment layout</h4>
          <p className="field-hint">
            Set start/end for each slice (24-hour HH:MM). Apply saves this structure; assign people in
            the main day block.
          </p>
          <div className="personnel-schedule-segment-builder-rows">
            {segmentLayoutEditor.draft.map((seg, idx) => (
              <div key={seg.id} className="personnel-schedule-segment-builder-row">
                <span className="field-hint">#{idx + 1}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  className="personnel-schedule-segment-builder-time"
                  defaultValue={minutesToTimeValue(seg.startMinutes)}
                  placeholder="HH:MM"
                  aria-label={`Segment ${idx + 1} start`}
                  onBlur={(event) => {
                    const nextStart = normalizeTypedTime(event.currentTarget.value);
                    if (!nextStart) return;
                    updateSegmentLayoutDraft(seg.id, {
                      startMinutes: clampDayMinutes(onShiftClock(parseTimeToMinutes(nextStart))),
                    });
                  }}
                />
                <span className="field-hint">→</span>
                <input
                  type="text"
                  inputMode="numeric"
                  className="personnel-schedule-segment-builder-time"
                  defaultValue={minutesToTimeValue(seg.endMinutes)}
                  placeholder="HH:MM"
                  aria-label={`Segment ${idx + 1} end`}
                  onBlur={(event) => {
                    const nextEnd = normalizeTypedTime(event.currentTarget.value);
                    if (!nextEnd) return;
                    const parsedEnd = onShiftClock(parseTimeToMinutes(nextEnd));
                    const startM = seg.startMinutes;
                    updateSegmentLayoutDraft(seg.id, {
                      endMinutes: clampDayMinutes(parsedEnd <= startM ? parsedEnd + 1440 : parsedEnd),
                    });
                  }}
                />
                <button
                  type="button"
                  className="personnel-schedule-segment-builder-remove"
                  disabled={segmentLayoutEditor.draft.length <= 1}
                  title="Remove this segment"
                  aria-label="Remove this segment"
                  onClick={() => removeSegmentLayoutDraftRow(seg.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <div className="personnel-schedule-segment-builder-toolbar">
            <button type="button" className="secondary-button compact-button" onClick={addSegmentLayoutDraftRow}>
              Add segment
            </button>
          </div>
          <div className="personnel-schedule-segment-builder-actions">
            <button
              type="button"
              className="secondary-button compact-button"
              onClick={() => setSegmentLayoutEditor(null)}
            >
              Cancel
            </button>
            <button type="button" className="primary-button compact-button" onClick={applySegmentLayoutEditor}>
              Apply
            </button>
          </div>
        </div>
      </div>
    );

  return (
    <>
      {createPortal(
    <div
      className="personnel-schedule-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="personnel-schedule-modal">
        <div className="personnel-schedule-modal-header">
          <div className="personnel-schedule-modal-title-row">
            <h2>Assign Personnel</h2>
            <div className="personnel-schedule-modal-date-chip" aria-label={date.toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}>
              <span className="personnel-schedule-modal-date-dow">
                {date.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase()}
              </span>
              <span className="personnel-schedule-modal-date-md">
                {`${date.toLocaleDateString("en-US", { month: "short" }).toUpperCase()} ${date.getDate()}`}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="secondary-button compact-button"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <div className="personnel-schedule-modal-body">
          <div className="personnel-schedule-modal-day-block">
            <div className="personnel-schedule-modal-day-block-header">
              <h3>Day Block</h3>
              <div className="personnel-schedule-modal-day-block-actions">
                <button
                  type="button"
                  className="secondary-button compact-button"
                  onClick={onUndo}
                  disabled={!canUndo}
                >
                  Undo
                </button>
                <button
                  type="button"
                  className="secondary-button compact-button"
                  onClick={() => importAssignmentsForDay(dateKey)}
                >
                  Import Assignments
                </button>
              </div>
            </div>
            <p
              className={
                lastScheduleAction.startsWith("Cannot assign")
                  ? "auth-error"
                  : "field-hint"
              }
              style={{ margin: "-0.35rem 0 0.5rem" }}
            >
              Previous action: {lastScheduleAction}
            </p>
            {scheduleRows.map((row) => {
              const storedSlots =
                row.rowType === "support"
                  ? getAssignmentsForDay(
                      dateKey,
                      row.unitId,
                      row.maximumRows ?? row.slotCount,
                      true,
                      false,
                    )
                  : getAssignmentsForDay(dateKey, row.unitId, row.slotCount);
              const visibleCount =
                row.rowType === "support"
                  ? visibleAdditionalRowCount(
                      storedSlots,
                      row.rowsVisible ?? 1,
                      row.maximumRows ?? row.slotCount,
                    )
                  : storedSlots.length;
              const slots =
                row.rowType === "support"
                  ? Array.from({ length: visibleCount }, (_, index) => storedSlots[index] ?? "")
                  : storedSlots;
              const coverageLines = getCoverageLines(dateKey, row.id);
              const colorForPersonnelName = (name: string): string | undefined => {
                const person = allPersonnel.find((entry) => entry.name === name);
                if (!person) return undefined;
                const qualification = getHighestQualificationLabel(person, personnelQualificationOrder);
                return qualificationColorHex(personnelQualificationColors[qualification]);
              };
              return (
                <div key={row.id} className="personnel-schedule-modal-apparatus">
                  <strong>{row.label}</strong>
                  {(row.id === "support-info" || row.id === "support-trade") &&
                  coverageLines.length > 0 ? (
                    <div className="personnel-schedule-coverage-info">
                      {coverageLines.map((line) => (
                        <div
                          key={`${line.personnelName}-${line.text}-${line.overtime ? "ot" : "shift"}`}
                          className={line.overtime ? "personnel-schedule-overtime-name" : undefined}
                          style={
                            line.overtime
                              ? undefined
                              : { color: colorForPersonnelName(line.personnelName) }
                          }
                        >
                          {line.text}
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <div className="personnel-schedule-modal-slots">
                    {slots.map((name, slotIdx) => {
                      const heldName =
                        pendingHolds.find((item) => item.unitId === row.unitId && item.slotIndex === slotIdx)
                          ?.personName ?? "";
                      const isRequired = slotIdx < row.minimumPersonnel;
                      const isEmpty = !name.trim() && !heldName;
                      const isRed = isRequired && isEmpty;
                      const isTextRow =
                        row.rowType === "support" && row.supportValueMode === "text";
                      const isAdditionalSegmentCapable =
                        row.rowType === "support" &&
                        row.supportValueMode === "personnel" &&
                        Boolean(row.supportSegmentedMode);
                      const isSegmentModeAtSlot =
                        row.rowType === "apparatus" &&
                        isOvertimeEnabledForSlot(dateKey, row.unitId, slotIdx) ||
                        (isAdditionalSegmentCapable &&
                          isOvertimeEnabledForSlot(dateKey, row.unitId, slotIdx));
                      const seatNames = parseAssignedNames(name).filter((entry) => entry.trim());
                      const seatDragName =
                        !selfFillOnly && !isTextRow && !isSegmentModeAtSlot && seatNames.length === 1
                          ? seatNames[0]!.trim()
                          : "";
                      const kellyCompTimePieces =
                        row.unitId === KELLY_ROW_ID
                          ? getSegmentsForSlot(dateKey, row.unitId, slotIdx).filter(
                              (segment) => segment.source === COMP_TIME_SOURCE,
                            )
                          : [];
                      if (kellyCompTimePieces.length > 0) {
                        const fillGap = (personName: string, start: number, end: number) => {
                          if (!personName.trim() || !onAddKellyCompTime) return;
                          const message = onAddKellyCompTime(dateKey, personName, start, end, slotIdx);
                          if (message) onScheduleNotice(message);
                        };
                        const kellyCards = [
                          ...kellyCompTimePieces.map((piece) => ({ kind: "ct" as const, piece, start: piece.startMinutes, end: piece.endMinutes })),
                          ...compTimeOpenGaps(kellyCompTimePieces, shiftWindowStartMinutes, shiftWindowEndMinutes).map((gap) => ({
                            kind: "open" as const,
                            piece: null,
                            start: gap.start,
                            end: gap.end,
                          })),
                        ].sort((left, right) => left.start - right.start);
                        return (
                          <div key={slotIdx} className="personnel-schedule-modal-slot-row">
                            <span className="personnel-schedule-modal-ot-spacer" />
                            <div className="personnel-schedule-modal-slot personnel-schedule-modal-slot-segmented">
                              <div className="personnel-schedule-modal-segments-wrap">
                                <div className="personnel-schedule-modal-segments personnel-schedule-modal-segments--horizontal">
                                  {kellyCards.map((card) => (
                                    <div
                                      key={`${card.kind}-${card.start}`}
                                      className="personnel-schedule-modal-segment-card"
                                      onDragOver={
                                        card.kind === "open" && canChangeSegments
                                          ? (event) => {
                                              event.preventDefault();
                                              setDragOverSlot({ unitId: row.unitId, slotIndex: slotIdx });
                                            }
                                          : undefined
                                      }
                                      onDrop={
                                        card.kind === "open" && canChangeSegments
                                          ? (event) => {
                                              event.preventDefault();
                                              const person = dragSource ? "" : (draggedPerson ?? "");
                                              setDraggedPerson(null);
                                              setDragSource(null);
                                              setDragOverSlot(null);
                                              fillGap(person, card.start, card.end);
                                            }
                                          : undefined
                                      }
                                    >
                                      {card.kind === "ct" && canChangeSegments && onRemoveKellyCompTime ? (
                                        <button
                                          type="button"
                                          className="personnel-schedule-segment-trash"
                                          title="Remove comp time"
                                          aria-label="Remove comp time"
                                          onClick={(event) => {
                                            event.stopPropagation();
                                            const message = onRemoveKellyCompTime(dateKey, card.piece.personnelName);
                                            if (message) onScheduleNotice(message);
                                          }}
                                        >
                                          <span className="personnel-schedule-segment-trash-icon" aria-hidden>
                                            ×
                                          </span>
                                        </button>
                                      ) : null}
                                      <div className="personnel-schedule-modal-segment-assignee">
                                        {card.kind === "ct" ? (
                                          <span>{`${formatScheduleSegmentToken(card.piece.personnelName)} CT`}</span>
                                        ) : canChangeSegments && onAddKellyCompTime ? (
                                          <select
                                            className="personnel-schedule-modal-segment-select"
                                            value=""
                                            title="Give comp time for these hours"
                                            onChange={(event) => fillGap(event.target.value, card.start, card.end)}
                                          >
                                            <option value="">Open (comp time)</option>
                                            {shiftPersonnel.map((person) => (
                                              <option key={`kelly-ct-${slotIdx}-${card.start}-${person.name}`} value={person.name}>
                                                {person.name}
                                              </option>
                                            ))}
                                          </select>
                                        ) : (
                                          <span>Open</span>
                                        )}
                                        <div className="personnel-schedule-modal-segment-time-display">
                                          {minutesToTimeValue(card.start)}
                                          {"–"}
                                          {minutesToTimeValue(card.end)}
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div key={slotIdx} className="personnel-schedule-modal-slot-row">
                          {(canChangeSegments &&
                            (row.rowType === "apparatus" ||
                              isAdditionalSegmentCapable)) ? (
                            <label
                              className="field-hint personnel-schedule-modal-ot-toggle"
                              title={
                                row.rowType === "apparatus"
                                  ? `Split this slot into timed segments (default count from shift length ÷ standard OT slot, e.g. ${overtimeSplitCount}). Mark OT per segment when hiring back.`
                                  : "Enable segmented entry for this additional field slot"
                              }
                            >
                              <input
                                type="checkbox"
                                aria-label={
                                  row.rowType === "apparatus"
                                    ? "Enable timed segments for this slot"
                                    : "Enable segmented entry for this additional field slot"
                                }
                                checked={isOvertimeEnabledForSlot(dateKey, row.unitId, slotIdx)}
                                onChange={(event) =>
                                  toggleOvertimeForSlot(
                                    dateKey,
                                    row.unitId,
                                    slotIdx,
                                    event.target.checked,
                                  )
                                }
                              />
                            </label>
                          ) : (
                            <span className="personnel-schedule-modal-ot-spacer" />
                          )}
                          <div
                            className={`personnel-schedule-modal-slot${
                              isTextRow ? " personnel-schedule-modal-slot-text" : ""
                            }${
                              isSegmentModeAtSlot ? " personnel-schedule-modal-slot-segmented" : ""
                            }${isRed ? " personnel-schedule-slot-required-empty" : ""}${
                              dragOverSlot?.unitId === row.unitId &&
                              dragOverSlot?.slotIndex === slotIdx
                                ? " personnel-schedule-slot-drag-over"
                                : ""
                            }${seatDragName ? " personnel-schedule-modal-slot-draggable" : ""}`}
                            draggable={Boolean(seatDragName)}
                            onDragStart={
                              seatDragName
                                ? (event) => {
                                    event.dataTransfer.effectAllowed = "move";
                                    setDraggedPerson(seatDragName);
                                    setDragSource({ unitId: row.unitId, slotIndex: slotIdx, name: seatDragName });
                                  }
                                : undefined
                            }
                            onDragEnd={
                              seatDragName
                                ? () => {
                                    setDraggedPerson(null);
                                    setDragSource(null);
                                    setDragOverSlot(null);
                                  }
                                : undefined
                            }
                            onDragOver={
                              isTextRow || isSegmentModeAtSlot
                                ? undefined
                                : (e) => {
                                    e.preventDefault();
                                    setDragOverSlot({ unitId: row.unitId, slotIndex: slotIdx });
                                  }
                            }
                            onDragLeave={
                              isTextRow || isSegmentModeAtSlot
                                ? undefined
                                : () => setDragOverSlot(null)
                            }
                            onDrop={
                              isTextRow || isSegmentModeAtSlot
                                ? undefined
                                : () => handleDrop(row.unitId, slotIdx)
                            }
                            onClick={
                              isTextRow || isSegmentModeAtSlot
                                ? undefined
                                : () => {
                                    if (heldName && !name.trim()) return;
                                    if (selfFillOnly && !name.trim()) {
                                      onOpenSelfFill?.(row.unitId, slotIdx);
                                      return;
                                    }
                                    if (name) handleRemoveFromSlot(row.unitId, slotIdx);
                                  }
                            }
                            title={
                              isTextRow
                                ? "Type note (max 25 chars)"
                                : selfFillOnly && !name.trim()
                                  ? "Add yourself to this open seat"
                                  : name
                                    ? `Drag to move ${name}, or click to remove`
                                    : "Drag personnel here"
                            }
                          >
                            {isTextRow ? (
                              <>
                                <input
                                  type="text"
                                  maxLength={25}
                                  value={name}
                                  className="personnel-schedule-info-input"
                                  placeholder="Type info..."
                                  onChange={(event) =>
                                    updateTextSlotValue(
                                      dateKey,
                                      row.unitId,
                                      slotIdx,
                                      event.target.value,
                                    )
                                  }
                                  onBlur={() => revealNextSupportRow(dateKey, row.unitId)}
                                  onKeyDown={(event) => {
                                    if (event.key !== "Enter") return;
                                    event.preventDefault();
                                    revealNextSupportRow(dateKey, row.unitId);
                                  }}
                                />
                              </>
                            ) : (() => {
                              const names = parseAssignedNames(name);
                              const isSegmentMode = isSegmentModeAtSlot;
                              const segmentRowsForSlot = ensureSegmentRows(row.unitId, slotIdx);
                              return (
                                <div>
                                  {isSegmentMode ? (
                                    <div className="personnel-schedule-modal-segments-wrap">
                                      <div className="personnel-schedule-modal-segments personnel-schedule-modal-segments--horizontal">
                                        {segmentRowsForSlot.map((segment) => {
                                          const dropdownPersonnel =
                                            row.rowType === "apparatus" && segment.overtime
                                              ? overtimeRosterPersonnel
                                              : shiftPersonnel;
                                          const isAssignedOnOtherSegment = (personName: string) =>
                                            segmentRowsForSlot.some(
                                              (s) =>
                                                s.id !== segment.id &&
                                                s.personnelName.trim() === personName.trim() &&
                                                personName.trim() !== "" &&
                                                personName.trim() !== "HIRE",
                                            );
                                          return (
                                            <div
                                              key={segment.id}
                                              className={`personnel-schedule-modal-segment-card ${
                                                segment.overtime
                                                  ? "personnel-schedule-modal-segment-card--ot"
                                                  : ""
                                              }`}
                                              onDragOver={(event) => {
                                                event.preventDefault();
                                                setDragOverSlot({
                                                  unitId: row.unitId,
                                                  slotIndex: slotIdx,
                                                });
                                              }}
                                              onDrop={(event) => {
                                                event.preventDefault();
                                                if (dragSource) {
                                                  onScheduleNotice(
                                                    `Click ${dragSource.name} to take them out of their seat, then drag them into a timed piece.`,
                                                  );
                                                  setDraggedPerson(null);
                                                  setDragSource(null);
                                                  setDragOverSlot(null);
                                                  return;
                                                }
                                                assignDraggedPersonToSegment(
                                                  row.unitId,
                                                  slotIdx,
                                                  segment.id,
                                                  row.rowType,
                                                  row.supportValueMode,
                                                );
                                              }}
                                            >
                                              <button
                                                type="button"
                                                className="personnel-schedule-segment-trash"
                                                title="Remove segment"
                                                aria-label="Remove segment"
                                                onClick={(event) => {
                                                  event.stopPropagation();
                                                  updateSegmentCollection(
                                                    row.unitId,
                                                    slotIdx,
                                                    (existing) =>
                                                      existing.filter((entry) => entry.id !== segment.id),
                                                    "Removed timed segment.",
                                                  );
                                                }}
                                              >
                                                <span
                                                  className="personnel-schedule-segment-trash-icon"
                                                  aria-hidden
                                                >
                                                  ×
                                                </span>
                                              </button>
                                              {row.rowType === "apparatus" && allowScheduledOvertime ? (
                                                <label className="personnel-schedule-modal-segment-ot field-hint">
                                                  <input
                                                    type="checkbox"
                                                    checked={Boolean(segment.overtime)}
                                                    onChange={(event) =>
                                                      updateSegmentCollection(
                                                        row.unitId,
                                                        slotIdx,
                                                        (existing) =>
                                                          existing.map((entry) =>
                                                            entry.id === segment.id
                                                              ? {
                                                                  ...entry,
                                                                  overtime: event.target.checked,
                                                                }
                                                              : entry,
                                                          ),
                                                        "Updated segment OT flag.",
                                                      )
                                                    }
                                                  />
                                                  OT
                                                </label>
                                              ) : null}
                                              <div className="personnel-schedule-modal-segment-assignee">
                                                <select
                                                  className="personnel-schedule-modal-segment-select"
                                                  value={segment.personnelName}
                                                  onChange={(event) => {
                                                    const nextName = event.target.value;
                                                    if (row.rowType === "apparatus" && nextName.trim()) {
                                                      const conflict = segmentConflictMessage(
                                                        row.unitId,
                                                        slotIdx,
                                                        nextName,
                                                        segment.startMinutes,
                                                        segment.endMinutes,
                                                      );
                                                      if (conflict) {
                                                        const autoSource = findAutoSegmentSource(
                                                          nextName,
                                                          row.unitId,
                                                          slotIdx,
                                                          segment.startMinutes,
                                                          segment.endMinutes,
                                                        );
                                                        if (autoSource) {
                                                          onScheduleNotice(`${conflict}. Do you want to auto-segment?`, null, {
                                                            label: "Auto-segment",
                                                            run: () =>
                                                              autoSegmentAndAssign(
                                                                autoSource.unitId,
                                                                autoSource.slotIndex,
                                                                row.unitId,
                                                                slotIdx,
                                                                segment.id,
                                                                nextName,
                                                                segment.startMinutes,
                                                                segment.endMinutes,
                                                              ),
                                                          });
                                                        } else {
                                                          onScheduleNotice(conflict);
                                                        }
                                                        return;
                                                      }
                                                    }
                                                    if (
                                                      row.rowType === "apparatus" &&
                                                      nextName.trim() &&
                                                      apparatusSeatQualificationMessage
                                                    ) {
                                                      const qualificationMsg = apparatusSeatQualificationMessage(
                                                        row.unitId,
                                                        slotIdx,
                                                        nextName,
                                                      );
                                                      if (qualificationMsg) {
                                                        onScheduleNotice(qualificationMsg, {
                                                          personName: nextName,
                                                          unitId: row.unitId,
                                                          slotIndex: slotIdx,
                                                          placeInSegment: () =>
                                                            assignSegmentPersonnel(
                                                              row.unitId,
                                                              slotIdx,
                                                              segment.id,
                                                              nextName,
                                                            ),
                                                        });
                                                        return;
                                                      }
                                                    }
                                                    updateSegmentCollection(
                                                      row.unitId,
                                                      slotIdx,
                                                      (existing) =>
                                                        existing.map((entry) =>
                                                          entry.id === segment.id
                                                            ? {
                                                                ...entry,
                                                                personnelName: nextName,
                                                                assigneeType: "personnel",
                                                              }
                                                            : entry,
                                                        ),
                                                      "Updated timed segment.",
                                                    );
                                                  }}
                                                  onBlur={() => {
                                                    if (
                                                      row.rowType === "support" &&
                                                      row.supportValueMode === "personnel" &&
                                                      segment.personnelName.trim().length > 0
                                                    ) {
                                                      rebalanceApparatusForSupportSegment(
                                                        segment.personnelName,
                                                        segment.startMinutes,
                                                        segment.endMinutes,
                                                      );
                                                    }
                                                  }}
                                                >
                                                  <option value="">Select personnel</option>
                                                  {dropdownPersonnel.map((person) => {
                                                    const greyOutInShiftList =
                                                      !segment.overtime &&
                                                      isAssignedOnOtherSegment(person.name);
                                                    return (
                                                      <option
                                                        key={`${segment.id}-${person.name}`}
                                                        value={person.name}
                                                        disabled={greyOutInShiftList}
                                                        title={
                                                          greyOutInShiftList
                                                            ? row.rowType === "apparatus"
                                                              ? "Already assigned in another segment of this slot. Enable OT on this segment to use the full roster."
                                                              : "Already assigned in another segment of this slot."
                                                            : undefined
                                                        }
                                                      >
                                                        {person.name}
                                                      </option>
                                                    );
                                                  })}
                                                </select>
                                                <div className="personnel-schedule-modal-segment-time-display">
                                                  {minutesToTimeValue(segment.startMinutes)}
                                                  {"–"}
                                                  {minutesToTimeValue(segment.endMinutes)}
                                                </div>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                      <button
                                        type="button"
                                        className="personnel-schedule-segment-layout-add"
                                        title="Edit segment count and times (Apply in popup)"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          openSegmentLayoutEditor(row.unitId, slotIdx);
                                        }}
                                      >
                                        +
                                      </button>
                                    </div>
                                  ) : heldName && names.length === 0 ? (
                                    `${heldName} (Pending)`
                                  ) : names.length > 0 ? (
                                    names.map((personName, personIndex) => (
                                      <span key={`${personName}-${personIndex}`}>
                                        {names.length > 1
                                          ? formatScheduleSegmentToken(personName)
                                          : personName}
                                        {personIndex < names.length - 1 ? " / " : ""}
                                      </span>
                                    ))
                                  ) : (
                                    "—"
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="personnel-schedule-modal-personnel">
            <h3>Personnel ({effectiveShift})</h3>
            <button
              type="button"
              className="neris-link-button"
              onClick={() => setShowAllPersonnel((previous) => !previous)}
            >
              {showAllPersonnel ? "Hide All Personnel" : "Show All Personnel -> RL"}
            </button>
            <ul className="personnel-schedule-modal-personnel-list">
              {visiblePersonnel.map((p) => (
                <li
                  key={p.name}
                  className={`personnel-schedule-modal-personnel-item ${
                    assigned.has(p.name) ? "personnel-schedule-personnel-assigned" : ""
                  }`}
                  draggable={!selfFillOnly}
                  onDragStart={() => {
                    if (selfFillOnly) return;
                    setDragSource(null);
                    setDraggedPerson(p.name);
                  }}
                  onDragEnd={() => {
                    setDraggedPerson(null);
                    setDragSource(null);
                    setDragOverSlot(null);
                  }}
                >
                  <span>
                    {needsSeatKeys.has(p.name.trim().toLowerCase()) ? (
                      <strong
                        className="personnel-schedule-needs-seat-mark"
                        title="Kelly day trade: needs a seat they are qualified for"
                        aria-label="Needs a seat"
                      >
                        !{" "}
                      </strong>
                    ) : null}
                    {p.name}
                  </span>
                  <small className="personnel-schedule-modal-personnel-qualification">
                    {getHighestQualificationLabel(p, personnelQualificationOrder) ||
                      "No qualification"}
                  </small>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>,
        document.body,
      )}
      {segmentLayoutEditor
        ? createPortal(segmentLayoutEditorPortal, document.body)
        : null}
    </>
  );
}
