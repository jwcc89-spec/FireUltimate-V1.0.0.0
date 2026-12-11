# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-11 (America/Chicago) — Groups Stage 10 (conversations) built and pushed on `feature/demo-modules`; **not merged to staging** until the migration is applied there.

---

## Current branch
- `feature/demo-modules` (from `submenu/neris-golive-cifpd`).
- After lint/build/test: commit + push this branch, then fetch `submenu/neris-golive-cifpd`, merge this branch in (FF if possible), and **push staging**. No PR unless asked.

## Staging tip
- `submenu/neris-golive-cifpd` does **not** have Stage 10 yet (held on purpose). Always fetch and quote the latest tip after pushing.
- **Next:** operator applies `20261211180000_add_conversations` to the staging DB (renamed from the planned 20261206100000; same approved tables, additive only). Then the agent merges `feature/demo-modules` into staging and pushes, then click check on kankakee staging (Stage 10 "Done when").

## Active plan
- Groups canvas (**Next = Stage 10**: built; staging migration, merge, click check): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`
- Kelly canvas (**All Done**, 3.6 passed 2026-12-11): `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`

## Do not re-do
- Groups Stage 10 code (session `sessions/2026-12-11-groups-stage10-conversations.md`). Kelly Batch 1, tweaks, Batch 2, Batch 3.1–3.5 + 3.5 follow-ups (3.2 dropped). Stages 0–9. Old `kellyRotations` ignored. Always fetch staging before merging.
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
- Live Twilio test. Stage 10: message.new channel defaults (email/text on) and groups+people in one message (needs schema flag) are open in the canvas. EMS / other: see archive.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then merge/push staging.
