# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-14 (America/Chicago) — Groups Stage 11 Done. Production smoke passed (`bfa9a46`).

---

## Current branch
- `feature/demo-modules` (from `staging/staging-checks`).
- After lint/build/test: commit + push this branch, then fetch `staging/staging-checks`, merge this branch in (FF if possible, else `--no-ff`), and **push staging**. No PR unless asked. Never force-push. Production cuts: merge `staging/staging-checks` → `main` when operator says yes.

## Staging / production tip
- **Production:** `main` `bfa9a46` (PR #75). Groups/messaging live. `MESSAGING_MODE=log`. **No** Resend/Twilio env vars on production yet.
- **Next:** Operator choice — optional Stage 11 **G** (copy Resend/Twilio from staging → production, then one test live send), or other parked work. Maps: if blank, fix Google key website referrers to `https://*.fireultimate.app/*` (and staging twin).

## Active plan
- Groups canvas (**Stage 11 Done**; optional G parked): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`
- Kelly canvas (**All Done**, 3.6 passed 2026-12-11): `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`

## Do not re-do
- Groups Stages 0–11 (through production smoke). Decisions: all-channel `message.new`; no groups+people mix.
- Mac `.env.server` is staging (`ep-delicate-bar`); production migrate uses Render production `DATABASE_URL`.

## Hard rules
- 24-hour time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit approval.
- Staging reset: superadmin + `*.staging.fireultimate.app` + non-demo only (never production).
- `npm test`: 2 known local-Postgres failures OK.

## Open decisions / Later
- Section G: copy Resend/Twilio vars to production, then one live department (optional).
- Parked: groups+people in one conversation; Twilio webhooks. EMS / other: see archive / NEMSIS plan.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then merge/push staging.
