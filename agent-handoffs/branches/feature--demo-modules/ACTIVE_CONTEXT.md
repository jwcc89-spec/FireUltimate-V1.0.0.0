# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-14 (America/Chicago) — Stage 11 section C smoke passed. Next = production D–E, then written OK for F.

---

## Current branch
- `feature/demo-modules` (from `staging/staging-checks`).
- After lint/build/test: commit + push this branch, then fetch `staging/staging-checks`, merge this branch in (FF if possible, else `--no-ff`), and **push staging**. No PR unless asked. Never force-push.

## Staging tip
- Always fetch and quote the latest tip after pushing. Stage 10 migration is on staging Neon. Stage 11 checklist tip was `14f8203` (re-fetch after next push).
- **Next:** Operator runs checklist **D–E** (Neon production backup + migrate including `20261211180000_add_conversations`, Render `MESSAGING_MODE=log`). Then say **yes** in writing for **F** (merge to `main`). Do not merge production without that OK. Optional **G** (one live department) after F smoke.

## Active plan
- Groups canvas (**Next = Stage 11** Release, C done): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`
- Kelly canvas (**All Done**, 3.6 passed 2026-12-11): `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`

## Do not re-do
- Groups Stages 0–10 (incl. migrate + UI polish). Kelly all items. Stage 11 section C smoke. Always fetch staging before merging.
- Stage 11 decisions locked: `message.new` defaults to all channels; no groups+people in one conversation.

## Hard rules
- Click tests only on `https://kankakee.staging.fireultimate.app` (production smoke only after F). 24-hour time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit approval.
- Staging reset: superadmin + `*.staging.fireultimate.app` + non-demo only (never production).
- `npm test`: 2 known local-Postgres failures OK.

## Open decisions / Later
- Live Twilio test / one live department (section G) after production smoke.
- Parked: groups+people in one conversation; Twilio webhooks; CT hours reporting; CT on extra seats. EMS / other: see archive.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then merge/push staging.
