# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-14 (America/Chicago) — Stage 10 Done on kankakee (messaging + UI polish). Next = Groups Stage 11 Release.

---

## Current branch
- `feature/demo-modules` (from `staging/staging-checks`).
- After lint/build/test: commit + push this branch, then fetch `staging/staging-checks`, merge this branch in (FF if possible, else `--no-ff`), and **push staging**. No PR unless asked. Never force-push.

## Staging tip
- Always fetch and quote the latest tip after pushing. Stage 10 migration is on staging Neon.
- **Next:** Groups Stage 11 (Release) in `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx` — full staging checklist, then production order (backup → migrations → env with MESSAGING_MODE=log → merge → one live department after a test text). Docs: data_model, system_architecture, integrations, handoff.

## Active plan
- Groups canvas (**Next = Stage 11** Release): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`
- Kelly canvas (**All Done**, 3.6 passed 2026-12-11): `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`

## Do not re-do
- Groups Stages 0–10 (incl. migrate + UI polish). Kelly all items. Old `kellyRotations` ignored. Always fetch staging before merging.

## Hard rules
- Click tests only on `https://kankakee.staging.fireultimate.app`. 24-hour time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit approval.
- Staging reset: superadmin + `*.staging.fireultimate.app` + non-demo only (never production).
- `npm test`: 2 known local-Postgres failures OK.

## Open decisions / Later
- Stage 10 leftovers (ask before Stage 11 if you want them now): message.new default channels (bell-only vs email/text on); groups+people in one message (needs schema flag).
- Live Twilio test. CT hours reporting; CT on extra seats; vacation remove leaves seat open (OK for now). EMS / other: see archive.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then merge/push staging.
