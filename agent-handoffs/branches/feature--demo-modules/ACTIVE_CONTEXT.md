# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-11 (America/Chicago) — Kelly 3.4 on staging. Next = operator re-check on `kankakee`.

---

## Current branch
- `feature/demo-modules` tip `34dfb3b` (from `submenu/neris-golive-cifpd`).
- After lint/build/test: commit + push this branch, then fetch `submenu/neris-golive-cifpd`, merge this branch in (FF if possible), and **push staging**. No PR unless asked.

## Staging tip
- `650fb61` on `submenu/neris-golive-cifpd` (Kelly 3.4 + session-end handoff; parallel NEMSIS under it). Always fetch and quote the latest tip after pushing.
- **Next:** operator re-check on `https://kankakee.staging.fireultimate.app` — Heid CT day block (Car6 open piece + Kelly split), Wulff double-book blocked, Heid into 19:00–07:00, staging reset (superadmin only). Details: `sessions/2026-12-11-kelly-3-4-ct-conflicts-reset.md`.
- **Then (Kelly):** parked only (CT hours reporting; vacation remove seat refill).
- **Next (Groups):** Stage 10 when operator switches — schema approved; apply `20261206100000_add_conversations` to staging **before** merging that code.

## Active plan
- Kelly canvas (3.4 Next = re-check): `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`
- Groups canvas (Next = Stage 10): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`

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
