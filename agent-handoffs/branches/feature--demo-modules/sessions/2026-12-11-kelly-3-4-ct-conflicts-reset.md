# 2026-12-11 — Kelly 3.4: CT in day block, seat conflicts, staging reset

Branch: `feature/demo-modules` · Code commit `04c4504` · No schema, migration, or auth change.

## Operator click-check findings (Batch 3)
- Heid CT 07:00-19:00 from the open K: year view and calendar correct.
- Day block: Car6 showed only `HEIA 19:00-07:00`; the open 07:00-19:00 piece was missing. Kelly Day slot not split.
- Wulff (on E6) could be put into Car6 07:00-19:00 after the qualification "Place in seat" prompt (double-booked).
- After removing Heid from Car6, Heid could not go back into 19:00-07:00 because the Kelly row blocked him for the whole day.
- Removing a vacation leaves the seat open: operator OK for now.

## Operator answers (rules)
- One person never in two overlapping seats. Block on: same seat, other apparatus, Kelly/Vacation/Sick/override rows, pending trade.
- Message: `[user] already on [apparatus], remove or segment first`.
- Kelly slot with CT is split; someone else can take the remainder with CT. CT person = CT for those hours, on duty for the rest.
- Staging reset: all dates; clear trades, manual seats, everything not from Schedule Settings > Personnel / Kelly rotation; superadmin only.

## What changed
- `src/PersonnelScheduleDayBlockModal.tsx`: apparatus split seats fill unheld hours as open pieces (`mergeDynamicHireSegments`). Kelly slot with CT renders pieces (CT + open remainder; drag or dropdown gives CT via `onAddKellyCompTime`; trash removes CT). Conflict check (`segmentConflictMessage`) runs before the qualification prompt, OT pieces included. Segment editor: time before shift start = next morning.
- `src/PersonnelSchedulePage.tsx`: `apparatusOverrideBlockMessage(dateKey, name, start?, end?)` is time-aware for timed pieces on override rows and checks pending trades (`/api/trades`, status requested/awaiting_admin; worker = counterpart on trade date, requester on payback; Kelly trades reversed). `assignPersonToSlot` checks conflicts first (skipped for seat moves, which are still checked in the save step) and always shows the blocked reason. `assertApparatusTimeOverlap` uses the displayed seats. `yearViewEditor.addCompTimeAt` places CT into a given Kelly slot. Reset button + `resetStagingSchedule`.
- `src/compTime.ts`: `addCompTime` takes optional `slotIndex`; Kelly slot can hold two CT names (`||OT||`); `compTimeOpenGaps`; `removeCompTime` removes only that name.
- `src/KellyYearView.tsx`: Kelly names split on `||OT||`.
- `server/neris-proxy.mjs`: `POST /api/schedule/staging-reset` (host must end `.staging.fireultimate.app`, tenant not demo, superadmin) deletes tenant ScheduleAssignments, TradeRequest, QualificationOverrideRequest rows; audit row `schedule_reset`.
- `src/App.tsx`: Apparatus override hover text on the checkbox and table header.

## Verified
- `npm run lint` clean; `npm run build` OK; `npm test` 279/281 (2 known local-Postgres failures).
- New unit tests in `src/compTime.test.ts` (shared Kelly slot, overlap refusal).
- UI not click-tested locally (needs the kankakee data); operator re-check on staging.
