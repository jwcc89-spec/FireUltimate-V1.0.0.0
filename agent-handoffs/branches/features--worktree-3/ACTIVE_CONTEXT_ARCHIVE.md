# Active Context Archive (features/worktree-3)

Finished history moved out of `ACTIVE_CONTEXT.md`. Do not read at session start; open it only when a task needs older history.

## Finished work, moved 2026-12-29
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

## Moved from ACTIVE_CONTEXT on 2026-12-29 (older open decisions)
- Production database after PR 77 is unconfirmed.
- Repair Made completion currently requires a cost, a part and an attachment.
- Pay types stay On Shift / Overtime / Comp Time.
- NERIS Non FD direction and named private EMS agencies stay local (department fields / draft); not exported yet.
- Property/content loss stays a department field until Incident Analysis UI exists.
- Logistics canvas weblink: https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/cfae4239-7169-4719-999c-6851c6faab5c (README has it too).

## Moved from ACTIVE_CONTEXT on 2027-01-01 (C0–C2)
- C0 click-checks passed January 1, including the kit dialog layout recheck. 2.5 accepted.
- C1 supplies and C2 PPE / kit-seal split built January 1; C-1 click-check waiting.
