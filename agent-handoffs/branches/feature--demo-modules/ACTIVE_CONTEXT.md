# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-17 (America/Chicago) — Groups plan closed and archived. Operator keeps the four built-in roles (no custom roles for now). No active plan on this branch; operator names the next task. Branch + staging tip at `986a73f` before session-close commit. Detail: `sessions/2026-12-17-groups-plan-closed.md`.

---

## Current branch
- `feature/demo-modules` only. After changes: commit + push → pull/merge/push `staging/staging-checks` → switch back. **No PR unless asked. Never force-push. Never create/switch branches unless operator says so.** Production: merge staging → `main` only with written OK.
- Stage 12 migration `20261216180000_add_maintenance_assigned_user_id` is applied on staging Neon. **Production Neon not applied** — needs written OK before any main merge.

## Staging / production tip
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: Resend/Twilio vars present; `MESSAGING_MODE=log`.

## Active plan
- None on this branch. Groups plan archived: `docs/completed/groups-permissions-messaging-plan.canvas.tsx`
- Backlog (holds old Stages 13–14, Stage 12 production migration, settings keys, other parked): `docs/plans/canvases/backlog-integration-plan.canvas.tsx` — tab "Parked from other plans". Live canvas: `~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/backlog-integration-plan.canvas.tsx` (worktree-3 also edits Stage 5; pull before syncing).

## Hard rules
- Every plan update goes to BOTH the repo copy and the live canvas file under `~/.cursor/projects/<workspace>/canvases/` (operator plans from the live canvas). cursor.com canvas links cannot be written by agents.
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit OK.
- Stay on operator-named branch. Staging click tests on `*.staging.fireultimate.app`. Staging stays `MESSAGING_MODE=log` unless deliberately testing live.

## Do not re-do
- Groups plan Stages 0–12 and G: Done. Stage 12 detail: `sessions/2026-12-17-stage12-done.md`.
- Custom roles (old Stages 13–14): dropped for now (operator, 2026-12-17). Do not start unless named.

## Open decisions / Later
- FirstDue demo notes Part 1 recorded verbatim: `docs/meetings/2026-12-17-firstdue-demo-notes.md`. Part 2 pending from operator; then question round, map items to canvases or new plans, then prioritize.
- Production migration `20261216180000_add_maintenance_assigned_user_id`: needs written OK (backup Neon, apply, then main merge). Tracked on backlog plan.
- Backlog: custom User Types as roles; separate `settings.<module>` keys; Twilio webhooks; SSE; attachments; push; digests; group membership audit; mixed conversations.
