# 2026-12-11 — Kelly 3.5: Schedule/Kelly polish + plan updates

Branch: `feature/demo-modules` · No schema / migration / auth.

## Built
- **Info dedup:** Non-OT segmented apparatus seats no longer duplicate in Info (`HEIA: 7P-7A`).
- **Compact seat clock:** `formatCompactScheduleClock` formats whole hours as `7a`/`10a`/`7p` and non-whole hours without colon (`1030`/`1930`).
- **24h green tracking:** `assignedOnDay` merges intervals across apparatus + support personnel rows, ignoring the underlying unsegmented slot when a seat is segmented (green at >= full shift duration).
- **Non-required apparatus segments:** Segment checkbox + grid display enabled for all apparatus seats (not only `slotIdx < minimumPersonnel`).
- **Auto-segment prompt:** When assigning/dragging a person from an unsegmented apparatus seat into a partial segment, the conflict notice offers **"Auto-segment"** (splits source seat with that window open and assigns the person to the target segment).
- **Plans updated:** Added 3.5 (Done) and 3.6 Admin / Shift Commander Manual Trade Entry (Next) to `kelly-vacation-plan.canvas.tsx`; noted in `groups-permissions-messaging-plan.canvas.tsx` that all Kelly items finish before Stage 10.

## Verified
- `npm run lint`: 0 errors, 0 warnings.
- `npm run build`: clean.
- `npm test`: 279/281 (2 known local-Postgres failures).
- Pushed `feature/demo-modules` (`6e3839c`) and merged/pushed staging `submenu/neris-golive-cifpd` (`995c29e`).

## Operator click-check findings (fix next)
Everything else passed; 3 bugs to fix:
1. **Auto-segment drops original 19:00–07:00 seat:** `setSegmentsForSlot` in `src/PersonnelSchedulePage.tsx` reads closure `scheduleSlotSegments` instead of a functional `setScheduleSlotSegments((prev) => ...)` update, so the second call in `autoSegmentAndAssign` overwrites the split.
2. **Non-required seat checkbox doesn't segment when clicked:** Remaining `slotIdx < row.minimumPersonnel` checks in `PersonnelScheduleDayBlockModal.tsx` / `PersonnelSchedulePage.tsx` still gate rendering/toggling segments on extra apparatus seats.
3. **Auto-segment skips OOR qualification prompt (shows red instead of green):** `autoSegmentAndAssign` placed the person directly without running `apparatusSeatQualificationMessage` → "Place in seat" (which records the approved OOR override that turns the seat green). Chain auto-segment into the normal qualification prompt (and undo the split if the user cancels the qualification prompt).
