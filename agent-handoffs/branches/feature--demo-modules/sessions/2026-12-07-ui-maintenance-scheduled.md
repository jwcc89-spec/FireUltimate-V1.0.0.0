# 2026-12-07 — Admin side boxes, Maintenance Scheduled / labor hours, Users table widths, audit filter

Branch `feature/demo-modules` → PR into `submenu/neris-golive-cifpd`. Merged staging first (PR #61 KANCOMM CAD parsing came in). No Prisma schema, migration or sign-in change. Labor hours are stored in the existing maintenance record `detailsJson`.

## What changed
1. **Admin Functions side box.** New `src/components/AdminSideLayout.tsx` (same look as Schedule Settings). Used by Customization (Dispatch Workflow States, Incidents Display Settings, Incident Call Field Visibility & Row Order, Submenu Display Settings — Save still saves all), Hydrants (Records, CSV Upload, Map Editing), Displays (Boards, Messages, Events), Manage Groups (group list moved into the side box) and placeholder Admin Functions pages. The side box is about 25% narrower (`.reporting-admin-layout` 158–195px) with 16px rounded corners.
2. **Main sidebar** default width 269px (was 316px, 15% less). A width someone dragged and saved before still wins.
3. **Maintenance**
   - New status **Scheduled** (an open status). Due Date is required to save it (form and server, POST and PATCH). Scheduled records are pinned to the top of the table (`ModuleTable` `pinTop`) and have a "Scheduled" filter chip.
   - Mileage, engine and pump hours, location, location details, performed by type, performed by and the new **Labor Hours** only show when the status is **Completed**.
   - Labor hours: lines of person (optional), hours, pay type On Shift / Overtime / Comp Time (`detailsJson.laborHours`, max 50 lines, cleaned in `cleanLaborHours`).
   - Analytics > Cost and Downtime: Labor Hours card (per pay type) and "Labor Hours by Person" table.
   - Dashboard Open Maintenance widget: Scheduled count (part of Open, like Overdue and Out of Service) and Scheduled rows first, by due date.
4. **Personnel Management > Users table**: columns fit their content by default. Widths a person drags are saved under the new preference key `userTableColumnWidthsV2`; the old `userTableColumnWidths` value (saved for everyone at the old wide defaults) is ignored.
5. **Account Audit Log**: viewers below superadmin no longer get rows where a department superadmin is the actor or the target (`GET /api/account-audit`, still tenant-scoped).
6. **Backlog (operator deciding):** custom user types from Personnel Management > User Types do not show as roles in Access/Restrictions (only Superadmin/Admin/Subadmin/User). Support them there, or use Groups instead.

## Verified
- `npm run lint` clean, `npm run build` passes, `npm test` 184/186 (2 known local-Postgres tests).
- Mocked browser walkthrough (`/tmp/pwcheck/ui4.mjs`): side boxes 195px with 16px corners on Customization, Hydrants, Displays, Manage Groups; main sidebar 269px; dashboard widget shows Scheduled 1 and the Scheduled row first; Users table 755px with no clipped text; Scheduled record first in the maintenance table; Completion section hidden until Completed; Save without Due Date shows "Enter a Due Date to schedule this record."; labor line added; Analytics shows Labor Hours by Person.
- Audit filter not exercised against a database here (needs Postgres); verify on staging.

## Staging click check (operator)
1. Admin Functions > Customization, Hydrants, Displays, Manage Groups: each has the rounded side box on the left.
2. Apparatus > Maintenance Logs: open a record, pick Scheduled, clear Due Date, Save → message asks for the Due Date. Add a date and Save → the record sits at the top of the table.
3. Pick Completed → readings, location, performed by and Labor Hours appear; add 2 h Overtime, Save. Analytics > Cost and Downtime shows it under Labor Hours by Person.
4. Dashboard: Open Maintenance shows a Scheduled count and the Scheduled record first.
5. Personnel Management > Users: columns are compact.
6. Sign in as wicj (admin) → Audit Logs > Account Audit Log: no rows by or about a superadmin.
