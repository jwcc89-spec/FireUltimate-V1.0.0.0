# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-29 morning (Chicago). 2.5 sealed kits is built and on staging (no schema, no migration). The operator is trying the flow and says it does not fit how most departments work yet.

## Branch / tip
- `features/worktree-3`. Fetch at session start. Merge latest `staging/staging-checks` before code or plan edits.
- Confirm tip with `git log -1 --oneline` after pull.
- After lint/build/test: pull this branch (`--ff-only`), commit + push, then pull/merge/push `staging/staging-checks` and switch back. If Git reports a conflict, stop and name the files. Never force-push.
- Do not open a pull request from this branch into `main`. Staging stays the test branch.

## Kankakee demo sprint (from 2026-12-29, demo 2027-01-06 on kankakee staging)
- Plan to run first: `docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx`. This worktree is **Lane C** (Logistics + Analytics).
- **Next: C0** (2.5 flow changes from the operator's list + Analytics count engine), in parallel with Lane A's A0. Do not start C1 until A1's tables are applied on staging and merged.
- Follow the sprint File ownership tab; edit only Lane C batch status on the sprint canvas.

## Active plan / Next (Logistics plan detail)
- Logistics canvas: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/cfae4239-7169-4719-999c-6851c6faab5c` (repo copy `docs/plans/canvases/logistics-plan.canvas.tsx`).
- **Next: step 2.5.** Get the operator's list of flow changes, build them, then the final click-check (steps in `sessions/2026-12-24-logistics-2-5-sealed-kits.md`). Hold 4.1, 4.2 and 6.2 until 2.5 is accepted; 4.1 needs new tables and approval.
- To republish: start a **cloud** agent (Task) told to WriteCanvas the repo copy unchanged to canvas id `cfae4239-7169-4719-999c-6851c6faab5c`, and to stop if it would create a new link.

## Hard rules
- Operator click tests only on `https://cifpdil.staging.fireultimate.app`.
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; 24-hour time; no secrets in `payloadJson`; demo tenant stays.
- End responses with **Agent used for this response:** and the model actually used.

## Do not re-do
- Click-check passed: Logistics Stage 1 (1.1-1.3), Stage 2 (2.1-2.4), Stage 3 (3.1-3.6), Groups in Personnel Management, User Type for Super Admin only, Stage 5 Labor tab, NERIS aid fixes. Reopen only for a new bug. Code pointers are in the archive.
- 2.5 sealed kits is built, not yet accepted. Change it, do not rebuild it: `server/modules/kitSeals.mjs`, `src/pages/kits/`, seal row in `InspectionsPage.tsx`. Kit settings live in `Kit.detailsJson` (no schema).

## Open decisions
- 2.5 flow changes: waiting for the operator's list.
- 2.5: should the reason "Seal found broken or missing" still need an explanation and save flagged? It does today.
- Production database after PR 77 is unconfirmed.
- Repair Made completion currently requires a cost, a part and an attachment.
- Pay types stay On Shift / Overtime / Comp Time.
- NERIS Non FD direction and named private EMS agencies stay local (department fields / draft); not exported yet.
- Property/content loss stays a department field until Incident Analysis UI exists.