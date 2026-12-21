# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-21 (Chicago). NERIS Aid + Edit Fields wave built. Logistics 1.1 still waits for go after this.

---

## Current branch
- `features/worktree-3`. Fetch at session start. Merge latest `staging/staging-checks` in before code or plan edits.
- After lint/build/test: pull this branch, commit + push, then pull `staging/staging-checks` and merge this branch in. If Git reports a conflict, stop and name the files; do not edit those files or pick a side. Never force-push.
- Do not open a pull request from this branch into `main`. Staging stays the test branch. A `main` merge is a named production release.

## Tips
- Confirm tip with `git log -1 --oneline` after the NERIS wave push/staging merge.
- `main` and production already include PR 77 (merged 2026-12-18). Do not merge `main` again unless asked.
- Production Neon: confirm `20261216180000_add_maintenance_assigned_user_id` and `20261218030000_add_apparatus_inventory` before treating maintenance screens as safe. Apply only after backup and written OK.

## Active plan / Next
- Logistics plan weblink: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/cfae4239-7169-4719-999c-6851c6faab5c`. **Next after staging click-check of this NERIS wave:** Logistics Stage 1.1 (or more Maintenance) when operator says go.
- Just built (this session): NERIS Core Aid — Non FD Given/Received (local draft only), `EMS` in Non FD list, **Add Additional Aid** button, full EMS-style **Edit Fields** on NERIS (`nerisFieldLayout` in payloadJson, no schema). Property/content loss stays a department field until Incident Analysis UI exists.

## Do not re-do
- Stage 5 Labor tab, Repair Made Draft rule, and the passed click-check.
- Staging catch-up through earlier tips; re-merge staging at session start.

## Hard rules
- Operator click tests only on staging (`https://cifpdil.staging.fireultimate.app`).
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; 24-hour time; no secrets in `payloadJson`; demo tenant stays.
- End responses with **Agent used for this response:** and the model actually used.

## Open decisions
- Production database after PR 77 is unconfirmed.
- Repair Made completion currently requires a cost, a part and an attachment. Say so if a repair with no part should still be allowed to complete.
- Pay types stay On Shift / Overtime / Comp Time.
- NERIS Non FD direction and named private EMS agencies stay local (department fields / draft); not exported yet.
