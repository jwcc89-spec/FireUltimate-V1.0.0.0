# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-11 (America/Chicago) — Kelly 3.5 polish on staging. Next = operator click check on `kankakee`, then Kelly 3.6 (Admin Manual Trade Entry).

---

## Current branch
- `feature/demo-modules` (from `submenu/neris-golive-cifpd`).
- After lint/build/test: commit + push this branch, then fetch `submenu/neris-golive-cifpd`, merge this branch in (FF if possible), and **push staging**. No PR unless asked.

## Staging tip
- Kelly 3.5 polish + plan updates pushed to `submenu/neris-golive-cifpd`. Always fetch and quote the latest tip after pushing.
- **Next:** operator click check on `https://kankakee.staging.fireultimate.app` (Info dedup, compact `7p-7a`/`1030` times, 24h green tracking, non-required seat segmenting, auto-segment prompt), then **Kelly 3.6: Admin / Shift Commander Manual Trade Entry**.
- **Sequencing:** Complete all Kelly items in `kelly-vacation-plan` before continuing with **Groups Stage 10** (schema approved; apply `20261206100000_add_conversations` to staging **before** merging Stage 10 code).

## Active plan
- Kelly canvas (3.5 Done; **Next = 3.6 Admin Manual Trade Entry**): `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`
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
