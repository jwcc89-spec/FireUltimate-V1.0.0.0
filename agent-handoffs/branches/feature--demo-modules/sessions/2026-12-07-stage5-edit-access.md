# 2026-12-07 — Maintenance scope, Personnel Management layout, access audit, Stage 5 Edit Access

Branch `feature/demo-modules` → PR into `submenu/neris-golive-cifpd`. No Prisma schema, migration or sign-in change. Operator approved the server changes in chat ("Make the small server change to access routes and then complete stage 5").

## What changed
1. **Maintenance (`maintenance.manage`)** now also covers the Parts Log and preventive maintenance logging.
   - Server: `POST /api/maintenance/parts` needs manage (`server/auth/permissions.mjs`). `server/modules/maintenance.mjs` returns 403 when someone without manage sends `pmPerformed` on create, or changes it on edit.
   - UI: Add Part, Log Oil Change and Work Order buttons need manage; the PM checklist on a ticket is read-only without manage, and oil types no longer auto-add PM tasks for them.
   - Label: "Manage maintenance records, types, vendors, parts and preventive maintenance".
   - Effect: regular users lose Add Part and Log Oil Change unless a group or person Allow gives them `maintenance.manage`.
2. **Personnel Management**: the User Type card left Access/Restrictions. Admin Functions > Personnel Management now has a side bar (Users, User Type) like Setup/Configuration and Schedule Settings; the chosen editor shows on the right.
3. **Audit**: `PUT /api/access/grants` (person overrides) and `PUT /api/groups/:id/permissions` (group overrides) write `AccountAuditLog` rows: action `access`, target username or `Group: <name>`, detail like `Set "View billing information" to Deny.` or `Removed override for "...".`
4. **Stage 5 Edit Access mode**
   - `whoHasAccess(prisma, tenantId, permission)` in `server/auth/access.mjs`; `GET /api/access/who?permission=` in `server/neris-proxy.mjs` (superadmin only, tenant-scoped, maps to `settings.department`). Test in `server/auth/access.test.mjs` checks it agrees with `resolveAccess` for every person and lists no one from another department.
   - `src/access/AccessEditProvider.tsx` wraps the shell; `EditAccessToggle` sits in the top bar for superadmins.
   - `AccessGate permission="..."`: hides children when the person lacks the key; in edit mode outlines them with an orange lock that opens the drawer.
   - `AccessPageBar view="..." edit="..."`: page-level View / Edit buttons, edit mode only (on the Fire Recovery page).
   - Drawer: editable role minimum (edit mode) and "Who has access now" (superadmins), refreshed after each change.
   - First gates: Fire Recovery buttons (Reporting > NERIS, View Exports) = `billing.view`; Not sent, Preview & Send, Update billing status = `billing.submit`.

## Verified
- `npm run lint` clean, `npm run build` passes, `npm test` 178/180 (2 known local-Postgres tests).
- Mocked browser walkthrough: Personnel Management side bar (Users, User Type); no User Type card on Access/Restrictions; Edit Access toggle → lock on Fire Recovery → Deny Tim → "Who has access now" shows Tim "Person Deny / No access"; Tim no longer sees the Fire Recovery button or the toggle and `/api/fire-recovery/incidents` returns 403.

## Staging click check (operator)
1. Admin Functions > Personnel Management: side bar shows Users and User Type; User Type list edits and saves.
2. Setup/Configuration > Access/Restrictions: no User Type card at the bottom.
3. As a standard user without a Maintenance Allow: Parts Log has no Add Part; PM tab has no Log Oil Change / Work Order.
4. As superadmin: top bar **Edit Access** → Reporting > NERIS → orange lock on **Fire Recovery** → Person overrides: Tim = Deny → Tim shows "No access" under Who has access now.
5. Sign in as Tim: no Fire Recovery button. Remove the Deny afterwards.
6. Access/Restrictions > Recent account changes shows the access rows.

## Now vs Later
- Now: done above.
- Later: audit rows for group create/rename/delete and membership changes; Stage 6 gates on every page (`page.<id>.view`), Stage 6b settings gears.
