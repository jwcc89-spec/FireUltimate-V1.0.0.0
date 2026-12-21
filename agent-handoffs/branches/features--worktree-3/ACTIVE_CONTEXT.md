# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-21 (Chicago). Caught up with staging `b6c4813`. Waiting for go.

---

## Current branch
- `features/worktree-3`. Fetch at session start. Merge latest `staging/staging-checks` in before code or plan edits.
- After lint/build/test: pull this branch, commit + push, then pull `staging/staging-checks` and merge this branch in. If Git reports a conflict, stop and name the files; do not edit those files or pick a side. Never force-push.
- Do not open a pull request from this branch into `main`. Staging stays the test branch. A `main` merge is a named production release.

## Tips
- Feature and staging tip: latest commit on `features/worktree-3` after the 2026-12-21 catch-up that merged staging `b6c4813`. Confirm with `git log -1 --oneline`.
- `main` and production already include PR 77 (merged 2026-12-18). Do not merge `main` again unless asked.
- Production Neon: confirm `20261216180000_add_maintenance_assigned_user_id` and `20261218030000_add_apparatus_inventory` before treating maintenance screens as safe. Apply only after backup and written OK.

## Active plan / Next
- Plan: `docs/plans/canvases/backlog-integration-plan.canvas.tsx`. Weblink: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/f0c37ac5-609e-4a27-af2b-c337ad901635`. Logistics weblink: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/cfae4239-7169-4719-999c-6851c6faab5c`. Stage 5 click-check passed. After a plan change, republish the same weblink from `docs/plans/canvases/README.md`.
- **Next:** wait for go. Then either Logistics Stage 1.1 or more Maintenance.
- Logistics Stage 3 must keep the inspection result control and work-order dialog.

## Do not re-do
- Stage 5 Labor tab, Repair Made Draft rule, and the passed click-check.
- Staging catch-up through `b6c4813`.

## Hard rules
- Operator click tests only on staging (`https://cifpdil.staging.fireultimate.app`).
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; 24-hour time; no secrets in `payloadJson`; demo tenant stays.
- End responses with **Agent used for this response:** and the model actually used.

## Open decisions
- Production database after PR 77 is unconfirmed.
- Repair Made completion currently requires a cost, a part and an attachment. Say so if a repair with no part should still be allowed to complete.
- Pay types stay On Shift / Overtime / Comp Time.
