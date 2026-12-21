# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-21 (America/Chicago) — Caught up: merged staging `b6c4813` (fast-forward; NEMSIS 13.9, canvas weblinks). Branch + staging tip: `b6c4813` plus this session-close commit. Detail: `sessions/2026-12-21-caught-up-staging-b6c4813.md`. FirstDue notes recorded and mapped 2026-12-20; planning only, no code.

---

## Current branch
- `feature/demo-modules` only. Session start: fetch, pull this branch, then merge `origin/staging/staging-checks`. After changes: commit + push → pull/merge/push `staging/staging-checks` → switch back. If Git reports a conflict, stop and name the files; do not edit those files or pick a side. **No PR unless asked. Never force-push. Never create/switch branches unless operator says so.** Production: merge staging → `main` only with written OK.
- Stage 12 migration `20261216180000_add_maintenance_assigned_user_id` is applied on staging Neon. **Production Neon not applied** — needs written OK before any main merge.

## Staging / production tip
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: Resend/Twilio vars present; `MESSAGING_MODE=log`.

## Active plan
- FirstDue intake and priorities: `docs/plans/canvases/firstdue-intake-plan.canvas.tsx`. Weblink: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/4695b09a-79d0-41bf-83e1-b7fea8a114fd`. **Next: 1.1 operator answers (Still open), then 1.2 approve order and worktree lanes.** It routes work to other plans; build steps live on those plans.
- Other plans use the Cursor weblinks in `docs/plans/canvases/README.md`. After a plan change, republish the same weblink and update the repo copy.
- Groups plan archived: `docs/completed/groups-permissions-messaging-plan.canvas.tsx`
- Backlog (holds old Stages 13–14, Stage 12 production migration, settings keys, other parked): `docs/plans/canvases/backlog-integration-plan.canvas.tsx` — tab "Parked from other plans". Weblink: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/f0c37ac5-609e-4a27-af2b-c337ad901635` (worktree-3 also edits Stage 5; merge staging before republishing).

## Hard rules
- Every plan update goes to BOTH the repo copy and the same Cursor weblink in `docs/plans/canvases/README.md`. Staging is the GitHub view. Merge staging before plan edits. If Git reports a conflict, stop and name the files; do not edit those files or pick a side.
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit OK.
- Stay on operator-named branch. Staging click tests on `*.staging.fireultimate.app`. Staging stays `MESSAGING_MODE=log` unless deliberately testing live.

## Do not re-do
- Groups plan Stages 0–12 and G: Done. Stage 12 detail: `sessions/2026-12-17-stage12-done.md`.
- Custom roles (old Stages 13–14): dropped for now (operator, 2026-12-17). Do not start unless named.

## Open decisions / Later
- FirstDue demo notes (verbatim, both parts, with mapping in section 5): `docs/meetings/2026-12-17-firstdue-demo-notes.md`. Proposed waves/lanes on the intake canvas need operator approval before any build starts.
- Production migration `20261216180000_add_maintenance_assigned_user_id`: needs written OK (backup Neon, apply, then main merge). Tracked on backlog plan.
- Backlog: custom User Types as roles; separate `settings.<module>` keys; Twilio webhooks; SSE; attachments; push; digests; group membership audit; mixed conversations.
