# 2026-12-11 — Kelly 3.5 follow-up fixes (click-check findings)

Branch: `feature/demo-modules` · No schema / migration / auth.

## Built
1. **Auto-segment keeps the original seat:** `setSegmentsForSlot` (`src/PersonnelSchedulePage.tsx`) now uses `setScheduleSlotSegments((prev) => ...)`, so the source split and the target assignment in one click no longer overwrite each other.
2. **Extra (non-required) apparatus seats segment:** removed the `slotIdx < row.minimumPersonnel` guard on `isSegmentModeAtSlot` in `src/PersonnelScheduleDayBlockModal.tsx`. The calendar already showed segments on extra seats. Other `minimumPersonnel` checks (required-seat qualifications, red/HIRE, staffing counts) left as is.
3. **Auto-segment runs the OOR prompt:** `autoSegmentAndAssign` checks `apparatusSeatQualificationMessage` for the target seat. If under-qualified, it opens the normal "Place in seat" / "Request Admin Permission" notice with `placeInSegment` = split + assign, so the override is recorded first and the seat turns green. Cancel = no split happens (nothing to undo).

## Verified
- `npm run lint`: clean. `npm run build`: clean. `npm test`: 279/281 (2 known local-Postgres failures).

## Open
- CT (`seatsForPerson`) still refuses people in extra seats ("cannot be split"). Ask operator whether CT should split extra seats now.
