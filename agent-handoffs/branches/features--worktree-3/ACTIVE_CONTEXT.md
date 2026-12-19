# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-18. Stage 5 click-check follow-up: Labor tab matches Costs and Parts. Repair Made stays Draft until the record has a cost, a part and an attachment.

---

## Current branch
- `features/worktree-3`. Fetch at session start. Merge latest `staging/staging-checks` in before code.
- After lint/build/test: pull this branch, commit + push, then pull `staging/staging-checks` and merge this branch in. Never force-push.

## Staging tip
- **Migration `20261218030000_add_apparatus_inventory` still needs applying on staging** before compartment inventory saves.
- `npm test`: `sessions.test.mjs` and `fireRecovery.test.mjs` need local Postgres and fail without it.

## Active plans / Next
- **Operator Next:** click-check the Labor tab and Repair Made draft rule on `https://cifpdil.staging.fireultimate.app`.
- **Agent Next:** fix anything that click-check finds. Then ask: back to Logistics Stage 1.1 or more Maintenance.
- Logistics Stage 1.1 is paused. Logistics Stage 3 must keep the inspection result control and work-order dialog.

## Hard rules
- Operator click tests only on staging.
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; 24-hour time; no secrets in `payloadJson`; demo tenant stays.
- End responses with **Agent used for this response:** and the model actually used.

## Open decisions
- Repair Made completion currently requires a cost, a part and an attachment. Say so if a repair with no part should still be allowed to complete.
- Pay types stay On Shift / Overtime / Comp Time.
