# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-22 (America/Chicago) — Amazon S3 chosen for Shared foundations Stage 1. Tip: see latest commit on this branch. Detail: `sessions/2026-12-22-amazon-s3-recorded.md`.

---

## Current branch
- `feature/demo-modules` only. Session start: fetch, pull this branch, then merge `origin/staging/staging-checks`. After changes: commit + push → pull/merge/push `staging/staging-checks` → switch back. If Git reports a conflict, stop and name the files; do not edit those files or pick a side. **No PR unless asked. Never force-push. Never create/switch branches unless operator says so.** Production: merge staging → `main` only with written OK.
- Stage 12 migration `20261216180000_add_maintenance_assigned_user_id` is applied on staging Neon. **Production Neon not applied** — needs written OK before any main merge.

## Staging / production tip
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: Resend/Twilio vars present; `MESSAGING_MODE=log`. Staging branch tip includes Logistics 1.1 and NEMSIS lock/meds fixes from `418d112`.

## Active plan
- Shared foundations: `docs/plans/canvases/shared-foundations-plan.canvas.tsx`. Weblink: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/a312ce1c-798b-43e1-8220-9ced9d20c1c8`. **Next: mutual-aid responder question, then Stage 5.1 person-field table** (no code). Stage 1 waits until the operator creates a private Amazon S3 bucket. Auth code for the Superadmin role change waits for written OK.
- FirstDue intake: `docs/plans/canvases/firstdue-intake-plan.canvas.tsx`. **1.2 order and lanes still open** unless the operator confirms recording. 1.3 screenshots still open.
- Other plans: Cursor weblinks in `docs/plans/canvases/README.md`. After a plan change, republish the same weblink and update the repo copy. Merge staging before plan edits.

## Hard rules
- Plan updates: repo copy + same Cursor weblink. Merge staging first; stop on conflict; do not pick a side.
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit OK.
- Stay on operator-named branch. Staging click tests on `*.staging.fireultimate.app`. Staging stays `MESSAGING_MODE=log` unless deliberately testing live.
- Amazon S3 keys stay in Render env. Bucket stays private. AWS BAA before any real patient file.

## Do not re-do
- Groups plan Stages 0–12 and G: Done. Custom roles (old Stages 13–14): dropped for now (2026-12-17).
- FirstDue 1.1 answers recorded. Amazon S3, Superadmin reserved for Fire Ultimate HQ, and Admin access tools recorded 2026-12-22. Do not start NEMSIS 13.10 without go.

## Open decisions / Later
- Mutual-aid responders: how a partner's units appear in the phone app.
- Operator creates the S3 bucket when Stage 1 starts. Written auth OK before Superadmin role code.
- FirstDue 1.2 waves/lanes and 1.3 screenshots.
- Production migration `20261216180000_add_maintenance_assigned_user_id`: needs written OK.
