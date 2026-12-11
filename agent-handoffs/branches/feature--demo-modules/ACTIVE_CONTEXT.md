# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-11 (America/Chicago) — Kelly 3.5 polish on staging (`995c29e`); 3 click-check follow-up bugs found (fix next).

---

## Current branch
- `feature/demo-modules` (from `submenu/neris-golive-cifpd`).
- After lint/build/test: commit + push this branch, then fetch `submenu/neris-golive-cifpd`, merge this branch in (FF if possible), and **push staging**. No PR unless asked.

## Staging tip
- `995c29e` on `submenu/neris-golive-cifpd` (Kelly 3.5 polish + plan updates). Always fetch and quote the latest tip after pushing.
- **Next:** Fix 3 Kelly 3.5 click-check findings (see `sessions/2026-12-11-kelly-3-5-schedule-polish.md`):
  1. Auto-segment drops person from original 19:00–07:00 seat (`setSegmentsForSlot` overwrites stale `scheduleSlotSegments` on back-to-back calls — use functional state update).
  2. Non-required apparatus seat segment checkbox doesn't segment when clicked (remaining `slotIdx < minimumPersonnel` guards).
  3. Auto-segment skips the normal OOR qualification prompt (leaves seat red instead of green); chain auto-segment → qualification prompt ("Place in seat") and undo split if canceled.
- **Then:** **Kelly 3.6** (Admin / Shift Commander Manual Trade Entry) — complete all Kelly items before **Groups Stage 10** (schema approved; apply `20261206100000_add_conversations` to staging **before** merging Stage 10 code).

## Active plan
- Kelly canvas (**Next = 3.5 follow-up fixes, then 3.6 Admin Manual Trade Entry**): `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`
- Groups canvas (after Kelly; Next = Stage 10): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`

## Do not re-do
- Kelly Batch 1, tweaks, Batch 2, Batch 3.1–3.3 (3.2 dropped). Stages 0–9. Old `kellyRotations` ignored. Always fetch staging before merging.

## Hard rules
- Schedule/Kelly click tests only on `https://kankakee.staging.fireultimate.app`. 24-hour time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit approval.
- Staging reset: superadmin + `*.staging.fireultimate.app` + non-demo only (never production).
- `npm test`: 2 known local-Postgres failures OK.

## Open decisions / Later
- CT hours reporting (start/end already stored on Kelly `comp_time` segment).
- Vacation remove leaves seat open (operator OK for now).
- Live Twilio test. Groups Stage 10 migration before code merge. EMS / other: see archive.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then merge/push staging.
