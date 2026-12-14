# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-14 (America/Chicago) — Session close. Stage 10 built on feature (`a57a722`); click checks still pending. Staging branch is `staging/staging-checks` (renamed from `submenu/neris-golive-cifpd`).

---

## Current branch
- `feature/demo-modules` (from `staging/staging-checks`).
- After lint/build/test: commit + push this branch, then fetch `staging/staging-checks`, merge this branch in (FF if possible, else `--no-ff`), and **push staging**. No PR unless asked. Never force-push.

## Staging tip
- Always fetch and quote the latest tip after pushing.
- **Next:** Apply `20261211180000_add_conversations` to staging DB if not done, then merge Stage 10 to `staging/staging-checks` (if not already), then Stage 10 click check on `https://kankakee.staging.fireultimate.app` (Groups canvas Done when).

## Active plan
- Groups canvas (**Next = Stage 10** click check): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`
- Kelly canvas (**All Done**, 3.6 passed 2026-12-11): `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`

## Do not re-do
- Groups Stage 10 code (`sessions/2026-12-11-groups-stage10-conversations.md`). Stages 0–9. Kelly all items. Old `kellyRotations` ignored. Always fetch staging before merging.

## Hard rules
- Click tests only on `https://kankakee.staging.fireultimate.app`. 24-hour time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit approval.
- Staging reset: superadmin + `*.staging.fireultimate.app` + non-demo only (never production).
- `npm test`: 2 known local-Postgres failures OK.

## Open decisions / Later
- Stage 10: message.new channel defaults (email/text on vs bell-only); groups+people in one message (needs schema flag).
- Live Twilio test. CT hours reporting; CT on extra seats; vacation remove leaves seat open (OK for now). EMS / other: see archive.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then merge/push staging.
