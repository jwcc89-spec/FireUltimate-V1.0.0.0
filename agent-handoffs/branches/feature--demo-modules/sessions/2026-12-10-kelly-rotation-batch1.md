# 2026-12-10 — Kelly Rotation redesign, Batch 1

## Why
Stage 9 click check found Trades still offered Jeremy his original Kelly day (1/8/27) after a completed Kelly day trade with Chris (12/30/26). Operator then asked to replace the Kelly setup with the Excel-style per-shift rotation (plan: `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`).

## What changed
- Data (payloadJson only, no schema): `kellyShiftSettings` (per shift: enabled, repeatsEveryValue/Unit, slotsPerShift, startsOn) and `kellyAssignments` (shiftType, rotationIndex, slotIndex, personnel, startDate, endDate). Old `kellyRotations` no longer read.
- `src/kellyDays.ts`: parsing, rotation day for a date, slot holders, row labels ("1 SAT A"), `kellyDaysForPerson`, `kellyDaysAfterTrades`, `setKellySlotPerson`. Server copy in `server/trades/kellyDays.mjs`.
- `server/trades/scheduleDefaults.mjs`: Kelly row from slots; `isKellyDayForPerson` applies trades in effect.
- `server/neris-proxy.mjs`: Kelly trade create checks ownership after trades in effect (re-trading allowed); clash check only against waiting trades and pending cancellations; cancel request blocked while a later Kelly trade re-trades one of its days; department-details POST keeps the two new keys when a save omits them; in-effect trades ordered by createdAt.
- `src/KellyRotationEditor.tsx` (new): Kelly Settings (collapsed), Set Personnel Rotation, Kelly Personnel. Wired into `App.tsx`; old per-person editor + Multi-Add removed.
- Schedule page and Trades page read the new layout; Trades applies `/api/trades/schedule` trades.
- `personnelRename.mjs` renames inside `kellyAssignments`.

## Verified
- `npm run lint` clean, `npm run build` clean.
- `npm test`: 203 pass, 2 known local-Postgres failures.
- New tests in `server/trades/kellyDays.test.mjs` (server/client parity, labels, start/end dates, trades swap, server ownership, slot changes).

## Operator note
Kelly days on staging are empty until Kelly Settings + Set Personnel Rotation are filled for the tenant.
