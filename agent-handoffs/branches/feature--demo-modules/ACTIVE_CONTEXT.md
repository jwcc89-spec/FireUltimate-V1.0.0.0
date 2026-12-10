# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-10 (America/Chicago) — Kelly tweaks passed; Kelly Batch 2 (2.1–2.2) + Excel layout + Shift Color picker + 70% zoom + bold blue KDT names built; Next = staging click check on `kankakee`, then Batch 3 (3.1–3.3).

---

## Current branch
- `feature/demo-modules` (from `submenu/neris-golive-cifpd`).
- After lint/build/test: commit + push this branch, then fetch `submenu/neris-golive-cifpd`, merge this branch in (FF if possible), and **push staging**. No PR unless asked.

## Staging tip
- `origin/submenu/neris-golive-cifpd` @ **`3f5d60c`** (our latest code; parallel NEMSIS agent merged `44ea644` after). Always quote the latest staging tip after pushing.
- **Next:** operator click check of Batch 2 polish (Shift Color picker, shift-colored month headers with auto contrast, 70% zoom, bold blue KDT names) on `https://kankakee.staging.fireultimate.app`.
- **Then (Kelly):** Batch 3 — **3.1** vacation picks, **3.2** Kelly overrides ("remainder of the year?"), **3.3** comp time (CT). Plan: `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`.
- **Next (Groups):** Stage 10 (group conversations) when operator switches — schema approved; apply `20261206100000_add_conversations` to staging **before** merging that code.

## Active plan
- Kelly canvas (Next = **Batch 3 / 3.1** after Batch 2 polish click check): `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`
- Groups canvas (Next = Stage 10): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`

## Do not re-do
- Kelly Batch 1 (1.1–1.4), Kelly tweaks, or Kelly Batch 2 (2.1–2.2).
- Stages 0–9 (page access / gears / notifications / texting / alert hooks).
- Kelly: old per-person `kellyRotations` ignored; no Multi-Add.
- Always fetch staging before merging (parallel agents).

## Hard rules
- Operator tests schedule/Kelly on `https://kankakee.staging.fireultimate.app` (no schedule testing on `cifpdil`). 24-hour time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit approval.
- `npm test`: 2 known local-Postgres failures OK.
- Match page-section / panel / ModuleTable / AccessGate patterns.

## Read only when needed
- This file + Kelly canvas **Batch 3** tab for implement work.
- Session detail under `sessions/` when debugging a past stage.

## Open decisions / Later
- Batch 3 storage: one-day Kelly change + CT record (confirm before editing).
- Live Twilio test (operator when ready).
- Groups Stage 10 migration on staging before code merge.
- EMS / other parked items: see archive.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then merge/push staging.
