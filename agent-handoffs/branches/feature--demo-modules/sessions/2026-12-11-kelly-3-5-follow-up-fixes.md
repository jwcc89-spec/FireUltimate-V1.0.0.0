# 2026-12-11 — Kelly 3.5 follow-up fixes (click-check findings)

Branch: `feature/demo-modules` · No schema / migration / auth.

## Built
1. **Auto-segment keeps the original seat:** `setSegmentsForSlot` (`src/PersonnelSchedulePage.tsx`) now uses `setScheduleSlotSegments((prev) => ...)`, so the source split and the target assignment in one click no longer overwrite each other.
2. **Extra (non-required) apparatus seats segment:** removed the `slotIdx < row.minimumPersonnel` guard on `isSegmentModeAtSlot` in `src/PersonnelScheduleDayBlockModal.tsx`. The calendar already showed segments on extra seats. Other `minimumPersonnel` checks (required-seat qualifications, red/HIRE, staffing counts) left as is.
3. **Auto-segment runs the OOR prompt:** `autoSegmentAndAssign` checks `apparatusSeatQualificationMessage` for the target seat. If under-qualified, it opens the normal "Place in seat" / "Request Admin Permission" notice with `placeInSegment` = split + assign, so the override is recorded first and the seat turns green. Cancel = no split happens (nothing to undo).

## Verified
- `npm run lint`: clean. `npm run build`: clean. `npm test`: 279/281 (2 known local-Postgres failures).

## Re-check round 2 (operator: other click checks passed)
4. **Extra seat vanished on the calendar** when seat 1 or 2 was emptied, or when a seat's people live only in segments (June 1 Allen). Calendar seat count is now `max(required, filled count, last seat holding anyone + 1)`, counting segment names.
5. **Open time on an extra seat** shows `--` instead of `OPEN` (OT pieces still show `HIRE`).
6. **Red day-block background** (`personnel-schedule-day-block-invalid`) ignored approved out-of-rank placements; seats held only by approved OOR people are now left out of that check. Empty or unapproved under-qualified required seats still turn it red.

## Open
- CT (`seatsForPerson`) still refuses people in extra seats ("cannot be split"). Ask operator whether CT should split extra seats now.
