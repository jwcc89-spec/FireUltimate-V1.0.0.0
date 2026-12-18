# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-17 late (America/Chicago). Pivoted from Logistics to Maintenance Logs: backlog plan Stage 5 (5.1–5.4, incl. Labor tab) built, waiting on the staging migration and operator click-check.

---

## Current branch
- `features/worktree-3`. Fetch at session start. Merge latest `staging/staging-checks` in before code (other worktrees push staging often).
- `npm ci` was run 2026-12-17; rerun it if `package-lock.json` changes after a staging merge.
- After lint/build/test (if code): pull this branch, commit + push, then fetch `staging/staging-checks`, merge this branch in (FF if possible, else `--no-ff`), and **push staging**. Switch back. Never force-push. No PR unless asked.

## Staging tip
- 2026-12-17 late: Stage 5 merged to staging. **Migration `20261218030000_add_apparatus_inventory` is not applied on staging yet.** Until it is, inspections work but the Compartment Inventory tab errors on save.
- `npm test`: 2 tests (`server/auth/sessions.test.mjs`, `server/fireRecovery.test.mjs`) need a local Postgres on 5432 and fail without it; the rest pass.

## Active plans / Next
- **Agent Next:** backlog plan Stage 5 fixes from the operator's click-check (`docs/plans/canvases/backlog-integration-plan.canvas.tsx`, Stage 5). After that, ask the operator: back to Logistics Stage 1.1 or more Maintenance.
- **Operator Next:** apply the migration on staging Neon, then click-check Stage 5 (steps in the Dec 17 late chat).
- Logistics Stage 1.1 (`logistics-plan.canvas.tsx`) is paused, not cancelled. Logistics Stage 3 (templates) must keep the Stage 5 result control and work-order dialog.
- Phone plan operator steps unchanged (`mobile-response-plan.canvas.tsx` 1.1, 1.2, 1.6).

## Stage 5 map (for fixes)
- Server: `server/modules/apparatusInventory.mjs` (new), `inspections.mjs` (work orders on submit), `maintenance.mjs` (`createInspectionWorkOrder`, opening/completion readings).
- Client: `src/pages/maintenance/InspectionsPage.tsx`, `CompartmentInventoryPanel.tsx` (new), `EquipmentListPage.tsx`, `MaintenanceRecordForm.tsx` (shared by Maintenance Logs and Equipment Maintenance).
- Tests: `server/modules/inspections.test.mjs`.

## Do not re-do
- Stage 0 handoff folder, canvases, README rows, Dec 17 review pass, backlog Stage 5 build.

## Hard rules
- Operator click tests only on `https://cifpdil.staging.fireultimate.app`, not local, unless there is no other way.
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; 24-hour time; no secrets in `payloadJson`; demo tenant persistent.
- End responses with **Agent used for this response:** and the **model actually used**.

## Open decisions
- Each canvas's Decisions tab > Still open table is the source of truth.
