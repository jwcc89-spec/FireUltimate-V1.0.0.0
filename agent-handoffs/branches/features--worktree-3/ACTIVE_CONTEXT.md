# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-24 evening (Chicago). Stage 2, 3.3 and 3.4 passed click-check. 2.5 sealed kits built as one batch (no schema, no migration) and pushed to staging; waiting for the operator click-check.

## Branch / tip
- `features/worktree-3`. Fetch at session start. Merge latest `staging/staging-checks` before code or plan edits.
- Confirm tip with `git log -1 --oneline` after pull.
- After lint/build/test: pull this branch (`--ff-only`), commit + push, then pull/merge/push `staging/staging-checks` and switch back. If Git reports a conflict, stop and name the files. Never force-push.
- Do not open a pull request from this branch into `main`. Staging stays the test branch.

## Active plan / Next
- Logistics canvas: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/cfae4239-7169-4719-999c-6851c6faab5c`. **Next:** operator is trying the 2.5 flow and will list changes; build them, then final click-check of 2.5 on staging (steps in `sessions/2026-12-24-logistics-2-5-sealed-kits.md`); fix anything reported. Expiration warning is one department number (per-kit override parked). Local sessions have no canvas publish tool and the Publish button needs a Teams/Enterprise plan; to republish, start a **cloud** agent (Task, environment cloud) told to WriteCanvas the repo copy to canvas id `cfae4239-7169-4719-999c-6851c6faab5c` and stop if it would create a new link. Do not hand-edit the store files.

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
- Groups in Personnel Management (`PERSONNEL_GROUPS_PATH`, `GroupsPage embedded`) and User Type gated by `showUserType` (`isSuperadmin`, class `superadmin-only-text`) in `DepartmentDetailsPage`.
- Logistics 3.3 rest + 3.4 (no schema): rig checks reuse the inspection engine with subjectKind `rigcheck` (`CHECK_KINDS` in `inspectionTemplates.mjs`); kit contents in `Kit.detailsJson.contents`; kit sections `kit-<kitId>` added by `unitKitSections`.
- Logistics Stage 2 (schema approved 2026-12-23): `server/modules/controlled.mjs`, `src/pages/controlled/ControlledSubstancesPage.tsx`; append-only ledger, two PIN signers, alert key `controlled.discrepancy`; drug boxes = `Kit.detailsJson.drugBox`.
- Logistics 2.5 sealed kits (no schema): `server/modules/kitSeals.mjs` (routes `/api/kit-seals/*`), `server/notifications/kitExpirationScan.mjs` (job `kitExpirationScan`), kit `seal`/`signers` in `Kit.detailsJson`, reseals = ControlledEvent `reseal` (CS- drug box, KIT- other kits), seal row item type `kitSeal` compared on submit only, alert keys `kit.sealProblem` and `kit.expiring`. UI: `src/pages/kits/`, shared fields in `src/pages/controlled/controlledFields.tsx`. Test fake shared in `server/modules/controlledTestKit.mjs`.
- Stage 5 Labor tab, Repair Made Draft rule, and the passed click-check.
- NERIS Aid Given/Received, Edit Fields, and the Add Additional Aid trash cancel (unless the operator reports a new bug).

## Open decisions
- Production database after PR 77 is unconfirmed.
- Repair Made completion currently requires a cost, a part and an attachment.
- Pay types stay On Shift / Overtime / Comp Time.
- NERIS Non FD direction and named private EMS agencies stay local (department fields / draft); not exported yet.
- Property/content loss stays a department field until Incident Analysis UI exists.