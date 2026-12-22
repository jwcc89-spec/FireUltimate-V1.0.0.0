# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-22 (Chicago). Logistics Stage 1.1 click-check passed. Next is Stage 1.2; wait for go.

## Branch / tip
- `features/worktree-3`. Fetch at session start. Merge latest `staging/staging-checks` before code or plan edits.
- Confirm tip with `git log -1 --oneline` after pull.
- After lint/build/test: pull this branch (`--ff-only`), commit + push, then pull/merge/push `staging/staging-checks` and switch back. If Git reports a conflict, stop and name the files. Never force-push.
- Do not open a pull request from this branch into `main`. Staging stays the test branch.

## Active plan / Next
- Logistics canvas: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/cfae4239-7169-4719-999c-6851c6faab5c`. **Next after operator says go:** Stage 1.2 link kits, equipment, hose, and SCBA to an apparatus. Schema approval first if a new column or table is required. Stage 1.3 PIN still waits for auth approval.

## Hard rules
- Operator click tests only on `https://cifpdil.staging.fireultimate.app`.
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; 24-hour time; no secrets in `payloadJson`; demo tenant stays.
- End responses with **Agent used for this response:** and the model actually used.

## Do not re-do
- Logistics Stage 1.1 menus and the passed click-check, unless the operator reports a new bug.
- Stage 5 Labor tab, Repair Made Draft rule, and the passed click-check.
- NERIS Aid Given/Received, Edit Fields, and the Add Additional Aid trash cancel (unless the operator reports a new bug).

## Open decisions
- Production database after PR 77 is unconfirmed.
- Repair Made completion currently requires a cost, a part and an attachment.
- Pay types stay On Shift / Overtime / Comp Time.
- NERIS Non FD direction and named private EMS agencies stay local (department fields / draft); not exported yet.
- Property/content loss stays a department field until Incident Analysis UI exists.
- Stage 1.2: whether asset-to-apparatus links need a schema change.
