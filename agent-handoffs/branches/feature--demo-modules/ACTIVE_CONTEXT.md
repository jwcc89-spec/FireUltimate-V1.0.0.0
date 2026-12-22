# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-22 (America/Chicago) — FirstDue 1.1 recorded. Tip: `214aa3c` plus this plan commit. Detail: `sessions/2026-12-22-firstdue-1.1-recorded.md`.

---

## Current branch
- `feature/demo-modules` only. Session start: fetch, pull this branch, then merge `origin/staging/staging-checks`. After changes: commit + push → pull/merge/push `staging/staging-checks` → switch back. If Git reports a conflict, stop and name the files; do not edit those files or pick a side. **No PR unless asked. Never force-push. Never create/switch branches unless operator says so.** Production: merge staging → `main` only with written OK.
- Stage 12 migration `20261216180000_add_maintenance_assigned_user_id` is applied on staging Neon. **Production Neon not applied** — needs written OK before any main merge.

## Staging / production tip
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: Resend/Twilio vars present; `MESSAGING_MODE=log`. Staging branch tip includes `214aa3c` (NERIS Aid Given/Received and EMS-style Edit Fields).

## Active plan
- FirstDue intake: `docs/plans/canvases/firstdue-intake-plan.canvas.tsx`. Weblink: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/4695b09a-79d0-41bf-83e1-b7fea8a114fd`. **Next: 1.2 approve order and worktree lanes.** Wait for go. 1.3 screenshots still open. Routes work only; build steps live on owning plans.
- Other plans: Cursor weblinks in `docs/plans/canvases/README.md`. After a plan change, republish the same weblink and update the repo copy. Merge staging before plan edits.

## Hard rules
- Plan updates: repo copy + same Cursor weblink. Merge staging first; stop on conflict; do not pick a side.
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit OK.
- Stay on operator-named branch. Staging click tests on `*.staging.fireultimate.app`. Staging stays `MESSAGING_MODE=log` unless deliberately testing live.

## Do not re-do
- Groups plan Stages 0–12 and G: Done. Custom roles (old Stages 13–14): dropped for now (2026-12-17).
- FirstDue notes Part 1+2 recorded and mapped (2026-12-20). FirstDue 1.1 answers recorded (2026-12-21/22): SuperAdmin menu switches, seat qualifications, exposure privacy, voice/SFTP OK, AI later, Shift Board on Shared 11, reminders vs OT callout separate. Do not start 1.2 or NEMSIS 13.10 without go.

## Open decisions / Later
- FirstDue 1.2 waves/lanes still need operator answers. 1.3 screenshots still open.
- Shared foundations 0.2 still open: storage provider, HQ tenant, mutual-aid responders.
- Production migration `20261216180000_add_maintenance_assigned_user_id`: needs written OK. Tracked on backlog plan.
- Backlog parked: custom User Types as roles; `settings.<module>` keys; Twilio webhooks; SSE; attachments; push; digests; group membership audit; mixed conversations.
