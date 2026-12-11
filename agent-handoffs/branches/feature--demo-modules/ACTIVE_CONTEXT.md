# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-11 (America/Chicago) — Kelly 3.6 built (code `3e5ee32`), waiting for the kankakee staging click check. Next = 3.6 click check, then Groups Stage 10.

---

## Current branch
- `feature/demo-modules` (from `submenu/neris-golive-cifpd`).
- After lint/build/test: commit + push this branch, then fetch `submenu/neris-golive-cifpd`, merge this branch in (FF if possible), and **push staging**. No PR unless asked.

## Staging tip
- Before 3.6: `11b36f1` (Kelly 3.5 passed). 3.6 code: `3e5ee32` on `feature/demo-modules`, merged to `submenu/neris-golive-cifpd` after push (see session note for the final hash). Always fetch and quote the latest tip after pushing.
- **Next:** operator click check of **Kelly 3.6** on kankakee staging (Trades page → "Enter a Trade for Members"). Then complete remaining Kelly items before **Groups Stage 10** (schema approved; apply `20261206100000_add_conversations` to staging **before** merging Stage 10 code).

## Active plan
- Kelly canvas (3.6 **Updated**, click check pending; next Kelly step after it is the operator's call): `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`
- Groups canvas (after Kelly; Next = Stage 10): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`

## Do not re-do
- Kelly Batch 1, tweaks, Batch 2, Batch 3.1–3.5 + 3.5 follow-ups (3.2 dropped). Stages 0–9. Old `kellyRotations` ignored. Always fetch staging before merging.
- 3.6 admin trade entry: admin entries skip accept/approval and save as approved; no trade alert yet (later: notify both people).

## Hard rules
- Schedule/Kelly click tests only on `https://kankakee.staging.fireultimate.app`. 24-hour time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit approval.
- Staging reset: superadmin + `*.staging.fireultimate.app` + non-demo only (never production).
- `npm test`: 2 known local-Postgres failures OK.

## Open decisions / Later
- CT hours reporting (start/end already stored on Kelly `comp_time` segment).
- CT on extra (non-required) seats: `seatsForPerson` still refuses extra seats; ask if CT should split them too.
- Vacation remove leaves seat open (operator OK for now).
- Live Twilio test. Groups Stage 10 migration before code merge. EMS / other: see archive.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then merge/push staging.
