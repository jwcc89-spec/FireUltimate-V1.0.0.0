# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-10 (America/Chicago) — Kelly Batch 1 passed; operator queued 4 Kelly/schedule tweaks (below, not started); Next = those, then Batch 2 (2.1–2.2).

---

## Current branch
- `feature/demo-modules` (from `submenu/neris-golive-cifpd`).
- After lint/build/test: commit + push this branch, then fetch `submenu/neris-golive-cifpd`, merge this branch in (FF if possible), and **push staging**. No PR unless asked.

## Staging tip
- `origin/submenu/neris-golive-cifpd` @ **`5f889a6`** (Kelly Batch 1 + UI polish merged). Quote this when asking the operator to wait for a deploy.
- Stages 0–9 (groups/messaging) click-checked previously on cifpdil/kankakee as noted in archive + `sessions/`.
- **Next (Kelly tweaks, operator-requested, NOT started — wait for go):** see "Queued Kelly tweaks" below.
- **Then (Kelly):** Batch 2 — step **2.1** year view (read-only) on Kelly Rotation page, then **2.2** Vacation/Kelly button on Personnel > Schedule. Plan: `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`. Close-out: `sessions/2026-12-10-kelly-batch1-click-check-passed.md`.
- **Next (Groups):** Stage 10 (group conversations) when operator switches — schema approved; apply `20261206100000_add_conversations` to staging **before** merging that code.

## Active plan
- Kelly canvas (Next = **2.1**): `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`
- Groups canvas (Next = Stage 10): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`

## Do not re-do
- Kelly Batch 1 (1.1–1.4) or Batch 1 staging click check.
- Stages 0–9 (page access / gears / notifications / texting / alert hooks).
- Kelly: old per-person `kellyRotations` ignored; no Multi-Add.
- Always fetch staging before merging (parallel agents).

## Hard rules
- Operator tests on staging (`cifpdil` for Kelly/groups; `kankakee` for KANCOMM). 24-hour time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit approval.
- `npm test`: 2 known local-Postgres failures OK.
- Match page-section / panel / ModuleTable / AccessGate patterns.

## Read only when needed
- This file + Kelly canvas **Batch 2** tab for implement work.
- Session detail under `sessions/` when debugging a past stage.

## Queued Kelly tweaks (not started)
1. Set Personnel Rotation + Kelly Personnel sections: collapsed by default.
2. KDT label on schedule = original Kelly-day owner + current worker, regardless of who initiated: Jeremy's day traded to Chris = `WICJ KDT WULC`; Chris's day traded to Jeremy = `WULC KDT WICJ`. Chained trade (Chris's day -> Jeremy -> Adam) shows `WULC KDT WICJ` then `WICJ KDT HEIA`. (Previously showed initiator/acceptor.)
3. Remove the "Remove" button from the Kelly Personnel section.
4. If D Shift Kelly is disabled, hide it by default on the schedule view.

## Open decisions / Later
- Live Twilio test (operator when ready).
- Groups Stage 10 migration on staging before code merge.
- EMS / other parked items: see archive.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then merge/push staging.