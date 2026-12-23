# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-23 afternoon (Chicago). Logistics 1.3, 3.1, 3.2, 3.5 click-checks passed. 3.3 (templates linked to apparatus, no picker) and 3.6 (equipment/hose/scba manage permissions; Hose/SCBA off the Equipment page) built with no schema and merged to staging; waiting for click-check (steps in `sessions/2026-12-23-logistics-3-3-links-3-6-permissions.md`). Staging DB migration history is clean through `20261223140000` (16th marked applied; 18th ApparatusInventory applied).

## Branch / tip
- `features/worktree-3`. Fetch at session start. Merge latest `staging/staging-checks` before code or plan edits.
- Confirm tip with `git log -1 --oneline` after pull.
- After lint/build/test: pull this branch (`--ff-only`), commit + push, then pull/merge/push `staging/staging-checks` and switch back. If Git reports a conflict, stop and name the files. Never force-push.
- Do not open a pull request from this branch into `main`. Staging stays the test branch.

## Active plan / Next
- Logistics canvas: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/cfae4239-7169-4719-999c-6851c6faab5c`. **Next:** operator click-check for 3.3 links + 3.6 permissions (session note above). After it passes, propose the next step (rest of 3.3: Daily Rig Checks and level/select answers, or Stage 2 schema approval); wait for go. Weblink still shows the December 22 copy until the operator republishes it; the repo copy and the live file `~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-worktree3/canvases/logistics-plan.canvas.tsx` are current. Agents cannot publish the weblink (the store bundle and checksum are written by Cursor).

## Hard rules
- Operator click tests only on `https://cifpdil.staging.fireultimate.app`.
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; 24-hour time; no secrets in `payloadJson`; demo tenant stays.
- End responses with **Agent used for this response:** and the model actually used.

## Do not re-do
- Logistics Stage 1.1 menus and the passed click-check, unless the operator reports a new bug.
- Logistics Stage 1.3 PIN build (approved 2026-12-23: four User fields, 5 tries → 15-minute lock, reset via users.manage). Code in `server/auth/pin.mjs`, `src/pages/profile/`.
- Logistics Stage 1.2 (no schema, click-check passed 2026-12-23): a link is an apparatus Location; Hose/SCBA are filtered Equipment pages; Apparatus page Linked Items panel. Helper `src/pages/assets/assetLinks.ts`.
- Logistics 3.1/3.2 (templates in `server/modules/inspectionTemplates.mjs`, header readings in the version's itemsJson `{ sections, header }`, editor `ApparatusTemplateEditor.tsx`) and 3.5 (bulk tests: `src/pages/assets/bulkTest.ts`, `BulkTestDialog.tsx`; one maintenance record per item).
- Logistics 3.3 links (ChecklistAssignment targetKind apparatus; `templateForUnit`) and 3.6 permissions (approved 2026-12-23: `server/auth/equipmentAccess.mjs`; view = existing page.equipmentList/hose/scba.view keys; manage = equipment/hose/scba.manage; maintenance.manage no longer covers equipment).
- Stage 5 Labor tab, Repair Made Draft rule, and the passed click-check.
- NERIS Aid Given/Received, Edit Fields, and the Add Additional Aid trash cancel (unless the operator reports a new bug).

## Open decisions
- Production database after PR 77 is unconfirmed.
- Repair Made completion currently requires a cost, a part and an attachment.
- Pay types stay On Shift / Overtime / Comp Time.
- NERIS Non FD direction and named private EMS agencies stay local (department fields / draft); not exported yet.
- Property/content loss stays a department field until Incident Analysis UI exists.