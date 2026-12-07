# Active Context Snapshot (feature/demo-modules)

## Current branch
- `feature/demo-modules`, created 2026-11-25 from `submenu/neris-golive-cifpd` at `18a3567`.
- Each finished step is merged into `submenu/neris-golive-cifpd` (the staging branch) after lint and build pass.
- **Staging tip (2026-12-07 late, America/Chicago):** Stage 6 click check **passed**. Stage 6b settings gears, `+ Add Vendor` in the Add Part dialog, and Access/Restrictions moved to Personnel Management are on `feature/demo-modules` and pushed to `submenu/neris-golive-cifpd`. **Operator click check for 6b pending. Next: Stage 7 notifications (needs migration approval).** Session note `sessions/2026-12-07-stage6b-settings-gears.md`.

## Plans
- **Demo week plan (work from this):** `docs/plans/demo-week-build-plan.md`. Read "Handoff for the next agent" first, then the step marked next. Each finished step has an "as built" note that overrides the plan text.
- **Full operations plan:** `docs/plans/operations-modules-plan.md`. Section 2 has the file and line references for how the app is wired today.

## Status (updated 2026-11-27, America/Chicago)
- **W0–W4 done and on staging.** All **23** migrations applied (`prisma migrate status` after W4).
- **W1 Maintenance** (+ polish, apparatus rounds 2–3, parts, inspections). See plan "as built" notes.
- **W2 Maps** (+ follow-up: road default, Google Layer off, Places autocomplete, last-call + 500' radius, FULL SCREEN). Incident list sample cards removed (Dashboard reminder parked).
- **W3 Display board** (+ follow-up: 8×8 layout editor, pulse, on-screen directions, banner `   --   `, incident number header, Section 7 equipment).
- **W4 Checklists** at File Center > Checklists. Migration `20261127100000_add_checklists` (`ChecklistAssignment`, `Kit`). Templates/versions/submissions reuse checklist tables with `subjectKind = "checklist"`.
- **Operator evening follow-up (2026-11-26, no schema, merge `70781fa`):**
  - Takeover pulse every **1 second** (not 4).
  - Takeover length already admin-settable **10–600 seconds** per board.
  - CallMap / takeover directions map default **roadmap** (not satellite).
  - Breadcrumb: Incidents / Mapping > Incidents > Incident Detail.
  - Inspection **Save** = Draft; **Submit** = full validation; Continue on list.
  - Equipment maintenance OOS syncs Equipment List status (and clears when last open OOS ticket is gone).
  - Sidebar collapse on the active menu sticks.
  - Checklists: Templates, Assignments, Kits are **admin-only**; users only see Checklists. Mark Reviewed is admin-only.

### Staging Google key (operator)
- `VITE_GOOGLE_MAPS_API_KEY` on the Render staging build.
- Enable **Places API (New)** for map search suggestions.
- Enable **Routes API** for on-screen directions.

### Waiting on operator approval (schema / out of pure demo rush)
- **Units** page: In Reserve status + apparatus profile (IDs, specs, fluids, tire pressures, sticker photo, directory). Needs `ApparatusProfile` (or similar) approval.
- **Maintenance labor** tab: pay rates + labor lines. Demo-sized "Maintenance labor" list OK; full Groups/permissions system is **out of demo rush**.
- **Groups / committees** for routing flagged checklists (EMS, TRT, etc.) — Later; Mark Reviewed stays admin-only for now.
- **Later (no code yet):** SSE/WebSocket for true instant takeover; auto-assign daily apparatus checks to the crew on that unit for the day; Dashboard "checks due" widget (fits W5).

### Operator verification
- **2026-11-26 (America/Chicago):** operator confirmed remaining W4 work and the evening follow-up **click checks passed**.

### W5 Dashboard (done, on staging)
- Operator approved the `DashboardLayout` table and asked for two extra widgets: **Trades - Active Requests** and **Calendar**.
- Migration `20261128100000_add_dashboard_layout` applied to staging (**24** migrations). Merged as `a06595f`. **Operator confirmed all W5 click checks passed (2026-11-27).**
- Routes: `server/modules/dashboard.mjs` (`/api/dashboard/layout`, `/layout/default` = `displays.manage`, `/summary`). Page: `src/pages/dashboard/`. Details in the plan's "W5 as built".
- 12 widgets: Clock, Call Stats, Incidents, Last Call Map, On Duty, Apparatus Status, Open Maintenance, Checks Due, Trades - Active Requests, Calendar (DisplayEvent events), Quick Links, DTB's Due (placeholder until W6).

### W6 Policies (done, on staging)
- Operator approved the seven tables and said: publishing assigns to everyone; make `/policies` the Lexipol-style home.
- Migration `20261129100000_add_policies` applied to staging (**25** migrations). Merged as `a173c43`. **Operator confirmed W6 click checks passed (2026-11-27)**; some changes will come later (not demo-blocking, not yet specified).
- Server: `server/modules/policies.mjs` + `policies.test.mjs` (in `npm test`); permission lines in `permissionForRequest`.
- Pages: `src/pages/policies/` (home, Manual/DTB's library, Policy Builder with TipTap editor, assignments/templates/random rules). Dashboard DTB's widget is real now. Menu items `isBuilt: true`.
- PDF attachments capped at **2.5 MB** (4 MB request limit). Details in the plan's "W6 as built".

### W7 Fire Prevention (in progress)
- Operator approved the 4 tables (`Property`, `PropertyContact`, `PrePlan`, `Inspection`) on 2026-11-27. One migration for all of W7: `20261130100000_add_fire_prevention` (**written, NOT applied**; makes 26).
- Decisions: fixed type lists for the demo; Schedules tab = upcoming list; **anyone** completes inspections; NERIS picker always adds a **Person** (role → affiliation); keep the property name field.
- **7a built** (properties list + map, create/edit with Street View / Aerial / draggable pin / thumbnail / Take Photo, property screen, contacts). Routes `server/modules/prevention.mjs` (reads `incidents.view`, writes `prevention.manage`). Properties menu item `isBuilt: true`. Details in the plan's "W7 as built".
- **Live Street View / Aerial load only while adding or editing** (operator, to save Google cost). The saved property screen shows the thumbnail and "Open in Google Maps".
- **7b built** (no new migration): CSV Import with template and preview (`preventionImport.mjs`), Incidents tab (call history by cleaned address), Basic/Complex pre-plans (`preventionPrePlans.mjs`, fields in `src/pages/prevention/prePlanTemplates.ts`), Pre-Plans page (`isBuilt: true`), geofence property/pre-plan dropdowns (`src/pages/maps/GeofenceLinkFields.tsx`).

- **Migration 26 applied to staging and 7a/7b merged (2026-11-28).** Operator tested on `kankdemo.staging.fireultimate.app`; the feedback round (menu order, Fire Department occupancy, address suggestions, one tab row, collapsible/pinned pre-plan, dropdown fix, geofence Pre-Plan tab) is on `feature/demo-modules`, see the plan's "Staging feedback round".
- Parked in the plan's "What is deferred": Display Board rig iPad / clickable takeover screen; Prisma 8 upgrade.
- **7c + 7d built (2026-11-28, no new migration):** CSV import fills blank fields on existing properties (default); pinned pre-plan header fixed; Mark Reviewed Today; Inspections page (`preventionInspections.mjs`, `InspectionsPage`, `isBuilt: true`); property Inspections tab; NERIS "Add from Properties" (`/api/prevention/properties/match`). See the plan's "7c and 7d round".

- **Operator passed every 7c/7d click check (2026-11-28 evening).** Follow-up fixes on the branch (not yet merged): headers-only CSV template, address in Schedules rows, Mark Unchecked as OK, equal OK/Fail/N/A widths, separate equal Passed/Failed buttons.

### EMS reporting / EHR (E0–E2 built 2026-11-27, NOT merged)
- "E0/E1/E2" means the steps in **`docs/plans/ems-ehr-build-plan.md`** (Kankakee FD EHR, NEMSIS 3.5.1 element IDs, Region VII lists). Read its "As built" notes first.
- Branch check before starting: `feature/demo-modules` = origin at `986cd41`; `submenu/neris-golive-cifpd` had every demo-modules change (24 merge-only commits ahead, no file diff).
- Operator's "start and complete E0 E1 & E2" was taken as approval for the 4 EMS tables and `ems.write` / `ems.review` / `ems.manage`.
- Migration **`20261201100000_add_ems_reports`** (makes **27**) is written, **NOT applied**. Order: Neon backup → `migrate deploy` → merge into `submenu/neris-golive-cifpd`.
- Server `server/modules/ems.mjs` + `ems.test.mjs` (8 tests); pages `src/pages/ems/`; form config `src/ems/emsForm.ts`; dictionary `src/ems/nemsisElements.generated.ts`; Reporting > EMS `isBuilt: true`; Start EHR panel on incident detail.
- Waiting on operator: ESO screenshots of the Incident, Patient and Vitals tabs (E2 detail pass, E3), KFD IDPH agency ID, KFD unit list.

- **2026-11-29 ESO-style chart (Incident + Patient, review batch):** app sidebar and top bar hidden while an EHR is open (`body.ems-ehr-open` class, CSS only, the stored sidebar setting is untouched); top tab bar; sticky sub-section menu with scroll tracking; struck-through "Not Applicable" fields (`applies` on fields and groups, replaces `visible`); quick buttons + "Other"; Times intervals card; Mileage; Fire Incident link; autosave 1.5 s after typing stops (`expectedUpdatedAt`, keepalive save on leave, no browser storage); Patient Lookup `GET /api/ems/patients?lastName&dob[&firstName][&exclude]` (same department, demographics/history keys only). Operator approved the look 2026-11-29.
- **2026-11-29 E3–E7 demo build:** every EHR tab is built (Vitals, Flowchart, Assessments, Narrative, Forms, Billing, Signatures, Review). New routes: `POST /api/ems/reports/:id/status`, `GET/POST /api/ems/reports/:id/comments`; PATCH accepts `reportNumber` (reviewer only); settings `reportNumberDigits`. Procedures default list added. Details in the EMS plan's "As built". No schema/migration/auth change.
- **2026-11-29 evening, ESO feedback batch:** one-row buttons that collapse to dropdowns, Age Units = Years, ESO-style vitals editor, flowchart timeline list + bottom bar, signature folding, EMS Settings page (`/reporting/ems/settings`) with pick-list editor and hidden fields, MVC/OB/Outbreak/Sepsis forms, supplies, condition codes, UTO, draft NEMSIS XML export (`GET /api/ems/reports/:id/nemsis.xml`). No schema/migration/auth change. `npm test` 135/137 (2 known local-Postgres tests).

### 2026-11-29 night — production release and CAD (session note `sessions/2026-11-29-production-cad-release.md`)
- **Production `main` = `076b5ba`.** PR #47 (CAD/NERIS work from staging `18a3567`, migration `20261123160000_add_cad_incident_update_flag` applied to production first), PR #48 (incident number table fixes), PR #49 (`{yyyy}` and `{seq:N}` format tokens). PR #48 and #49 are cherry-picked onto this branch (`1778104`, `670d12b`); not yet merged into `submenu/neris-golive-cifpd`.
- **EMS UI fixes (same day, on this branch, merged to staging `314de62`):** collapsible procedure groups, Ground-Ambulance first, Lights and Sirens order, no legend on Vitals, one-line timeline rows, Forms/Billing collapsed, dropdown open-upward fix in `NerisFlatSelects.tsx`.
- **CAD Worker → production: not confirmed.** First test email had no production Raw Email row. Next agent: walk the operator through `EMAIL_AND_CAD_SETUP.md` § B9 (Worker logs, exact-email allowed sender, curl with the production secret).
- **Personnel Management additions: waiting on operator.** Decided fields are in `docs/agent-execution-contract.md` § 4.2 and the 2026-11-29 personnel bullet in `docs/plans/task-2-multitenant-domain-plan.md`. Still needs the operator's yes on the new personnel details table (schema change) and on who can read license numbers through the API.

### Next
0. Operator: merge the Stage 5 PR (`feature/demo-modules` into `submenu/neris-golive-cifpd`, no migration), wait for Render, then run the click checks in `sessions/2026-12-07-stage5-edit-access.md` (maintenance parts/PM rules, Personnel Management side bar with User Type, Edit Access lock on the Fire Recovery button, audit rows).
1. If it passes, start Stage 6 (gates on every page) from the groups-permissions canvas.
2. Keep EMS E0–E2 staging migration/check flow and remaining E3+ work queued behind the groups plan unless the operator reprioritizes.

### Groups, Permissions & Messaging (plan started 2026-12-05)
- **Plan (live canvas):** [Groups, Permissions & Messaging](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/eb11eb44-feb6-44ea-befc-ffbaad8e3130). Repo copy: `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`. Each stage card lists the files, the "done when" check and the best agent for the job.
- **Stage 0 done (docs only, no app change):** canvas and README row, decision bullet in `docs/plans/task-2-multitenant-domain-plan.md`, "Email and text messaging" section in `docs/integrations.md`, PRIORITY F7 note, planned env var names in `.env.server.example`. Session note `sessions/2026-12-05-groups-permissions-stage0.md`.
- **Operator is doing:** Twilio account + A2P 10DLC registration (1–3 weeks), Resend domain verification in Cloudflare DNS, Render staging env vars with `MESSAGING_MODE=log`.
- **Twilio A2P public pages (2026-12-05):** `public/privacy-policy.html`, `public/terms.html`, `public/sms-opt-in.html` (+ `sms-opt-in-screenshot.png`, `legal.css`). Static files, no login, served on every tenant host. Cherry-picked to staging (`fb6d3fc`); production was tracked in [PR #51](https://github.com/jwcc89-spec/FireUltimate-V1.0.0.0/pull/51) and that PR is now closed. **Stage 8's Settings > Notifications screen must use the exact consent text and confirmation/HELP/STOP/START messages on `sms-opt-in.html`.**
- **Branches synced 2026-12-06:** staging merged into this branch and fast-forwarded back; both were at `6522f91` before Stage 1. The `cursor/sms-compliance-pages-acde`, `cursor/legal-entity-name-acde` and `cursor/business-website-acde` branches are deleted.
- **Stage 1 on staging 2026-12-06 (commits `f6e3c11`, `738c931`, `c532058`).** Operator applied migration `20261202100000_add_personnel_details` to staging Neon through the SQL Editor (table + `_prisma_migrations` row, same checksum, after backup branch `backup-2026-12-06-personnel-details`); staging has **28**. Merged (fast-forward) into `submenu/neris-golive-cifpd` at `d252a63`. Click checks passed (including the Kenny Baier repair flow). Production needs the migration before this reaches `main`. Session note `sessions/2026-12-06-stage1-personnel-details.md` has the details and click-check record.
- **Stage 1 click check round 1 (2026-12-06):** operator feedback fixed in `0e29075` + `8231fdc` and merged to staging (no migration): rename now follows the schedule (`server/personnelRename.mjs`), Account Audit Log page, User Entry pop-ups/layout, Personnel menu opens Schedule, modern search/select styles, CSV conflict rows, EMS Units from Department Apparatus. Details and the Kenny Baier repair steps: `sessions/2026-12-06-stage1-personnel-details.md`. Re-check is complete and passed.
- **Stage 2 on staging 2026-12-06 (commit `3aa9bfb`, PR #54):** `server/auth/accessCatalog.mjs`, `server/auth/access.mjs`, migration `20261203100000_add_groups_access`, `/api/access/catalog`, `/api/access/grants`, and `server/auth/access.test.mjs` are merged into `submenu/neris-golive-cifpd`. Operator applied the migration in staging Neon SQL Editor, merged PR #54, and confirmed the staging checks passed (`/api/permissions` returns superadmin grants; new access endpoints are live). Session note: `sessions/2026-12-06-stage2-access-foundation.md`.
- **Stage 3 merged to staging (2026-12-07, PR #57):** Manage Groups is live on `submenu/neris-golive-cifpd` via merge commit `4dba6d5`. Built files: `src/pages/groups/GroupsPage.tsx`, `src/api/groups.ts`, route wiring in `src/App.tsx`, and `src/appData.ts` (`isBuilt: true`). Server: `server/modules/groups.mjs` + `groups.test.mjs`, route registration, `groups.manage` access key, and permission mapping lines. Leader no-escalation guard remains: leaders can only add/remove members on groups whose allowed permissions they already hold without that group's own grants. Next required check is operator staging click-through.
- **Wrap-up note:** `sessions/2026-12-07-pr57-merge-wrap.md` (includes copy/paste start prompt for next agent).
- **Stage 3 click check round 1 (2026-12-07): failed, fixed in `e99858d`.** Tim (standard user, Leader of Maintenance) had no way to open Manage Groups: the sidebar hid the whole admin-only Admin Functions menu. The route itself already allowed non-admins. Fix (UI only, no server/auth change): `ShellLayout` calls `GET /api/groups/mine` for non-admins; if they lead a group, the sidebar shows Admin Functions with only Manage Groups, and the header link goes straight to `/admin-functions/manage-groups` (bare `/admin-functions` stays admin-only). Merged to staging as `ca5ebcc` (PR #58). **Operator re-check passed (2026-12-07). Stage 3 is done.** Operator decided leaders may mark other members as Leader (keep current behavior). Session note `sessions/2026-12-07-stage3-leader-menu-fix.md`.
- **Stage 4 built (2026-12-07, UI only, no schema/migration/server/auth change):** `src/access/AccessSettingsPage.tsx` (section list with search on the left, collapsible section cards, each row has description, kind chip, "Builds on"/"Default" hints, role-minimum dropdown, and a `Groups / People (n)` link; Recent account changes is a collapsible card), `src/access/AccessGrantDrawer.tsx` (group overrides through `PUT /api/groups/:id/permissions`, which keeps the "only grant what you hold" rule; person overrides through `PUT /api/access/grants`, superadmin only), `src/access/accessDescriptions.ts` (help text per permission key — add a line when a key is added to `server/auth/accessCatalog.mjs`), `src/api/access.ts`. `src/RolePermissionsPanel.tsx` is now a thin wrapper. Styles at the end of `src/App.css` (`access-*`, container queries for the narrow Setup column). Merged as PR #59; operator said Stage 4 is complete. Session note `sessions/2026-12-07-stage4-access-sections.md`.
- **Stage 5 batch built (2026-12-07, no schema/migration/auth-flow change; operator approved the server changes):**
  - **Maintenance:** `maintenance.manage` now also covers the Parts Log (`POST /api/maintenance/parts` maps to manage; Add Part button needs manage) and preventive maintenance logging (Log Oil Change, PM Work Order, PM tasks on a ticket). The server refuses `pmPerformed` on create, and changes to it on edit, without manage. Using parts on your own ticket stays `maintenance.submit`.
  - **Personnel Management:** the User Type card moved out of Access/Restrictions into Admin Functions > Personnel Management, which now uses the Setup/Configuration side bar layout (Users, User Type) with the editor inline on the right.
  - **Audit:** `PUT /api/access/grants` and `PUT /api/groups/:id/permissions` write `AccountAuditLog` rows (action `access`, target is the username or `Group: <name>`, detail names the permission label and Allow/Deny/Removed).
  - **Edit Access mode:** `whoHasAccess()` in `server/auth/access.mjs` (same precedence as `resolveAccess`, test checks they agree) and `GET /api/access/who?permission=` (superadmin only, one department). Client: `src/access/accessEditContext.ts`, `AccessEditProvider.tsx` (wraps the shell, holds the mode and the drawer), `AccessGate.tsx` (`AccessGate`, `AccessPageBar`, `EditAccessToggle`). The drawer now has an editable role minimum (edit mode) and "Who has access now" (superadmins). First gates: the Fire Recovery buttons on Reporting > NERIS and View Exports (`billing.view`), Not sent / Preview & Send / Update billing status (`billing.submit`), and the page bar on the Fire Recovery page.
  - Session note `sessions/2026-12-07-stage5-edit-access.md`.
- **Stage 5 merged (PR #60). UI and maintenance follow-ups built (2026-12-07, no schema/migration/auth change):** Admin Functions side box (`src/components/AdminSideLayout.tsx`, 25% narrower, rounded) on Customization, Hydrants, Displays, Manage Groups and placeholder pages; main sidebar default 269px; Maintenance status **Scheduled** (Due Date required, pinned to the top, dashboard widget count); completion fields and new **Labor Hours** (On Shift / Overtime / Comp Time, in `detailsJson.laborHours`) only when Completed, reported in Analytics > Cost and Downtime; Users table columns fit content (preference key `userTableColumnWidthsV2`); Account Audit Log hides superadmin rows from viewers below superadmin. **Backlog (operator deciding):** custom user types in Access/Restrictions vs Groups. Session note `sessions/2026-12-07-ui-maintenance-scheduled.md`.
- **Stage 6 page access (2026-12-07, pushed straight to staging):** a `page.<id>.view` key for every menu page (defaults equal the old admin-only flags), sidebar, menu cards and page guard follow grants; Edit Access locks on sidebar items, a View/Edit bar per page and key buttons. Checklist `docs/plans/access-gates-checklist.md`; `scripts/check-access-keys.mjs` in `npm test`. Also: maintenance Performed By defaults to the signed-in member; `+ Add Vendor/Part` shows on partial matches. Session note `sessions/2026-12-07-stage6-page-access.md`. **Operator click check passed (2026-12-07).**
- **Stage 6b settings gears + follow-ups (2026-12-07 late, pushed straight to staging, no schema/migration/server/auth change):**
  - Gear after the page name in the top bar and on hover on sidebar menu headings (`src/access/ModuleSettingsGear.tsx`, `ModuleSettingsDrawer.tsx`, `moduleSettingsMap.ts`, wired in `ShellLayout`). Each link needs the module's **existing** manage key plus the right to open its page; no new `settings.<module>` keys (a new key could not save anything without a server change). One link goes straight there; more open a drawer; Edit Access mode always opens the drawer.
  - `src/useTabParam.ts`: `?tab=` switches tabs on Maintenance, Checklists, Fire Prevention Inspections, Policy Builder.
  - `src/access/moduleSettingsMap.test.ts` in `npm test`; `check-access-keys` also scans the map (169 references).
  - `+ Add Vendor` in the Add Part dialog's Vendor search (from a ticket and from the Parts Log), manage only.
  - Access/Restrictions moved from Setup/Configuration to Personnel Management (`/admin-functions/personnel-management/access-restrictions`); the old address redirects.
  - Session note `sessions/2026-12-07-stage6b-settings-gears.md`.

## Rules that matter here
- **Push straight to staging (operator, 2026-12-07).** After lint/build/test pass, commit and push `feature/demo-modules`, then fetch `submenu/neris-golive-cifpd`, merge `feature/demo-modules` into it and push it, so the operator does not have to merge. No pull request unless asked. Steps in `sessions/2026-12-07-stage6-page-access.md`.
- **The operator tests on staging, not locally.** Click checks target `https://cifpdil.staging.fireultimate.app` after a merge into `submenu/neris-golive-cifpd` and a Render redeploy. Don't ask for `npm run dev` or `localhost` unless there is no other way.
- **The operator is often remote and Neon-only.** For migration or verification instructions, default to beginner-friendly, click-by-click steps that can be done in Neon or the browser only; do not require local terminal access unless the operator asks for terminal steps.
- Keep demo menu items at `isBuilt: false` until their real page lands (Manage Groups is now built and should stay true).
- Never change the NERIS export or the `NerisDraft` payload. Never change sign-in or session code. Every query filters by `request.tenant.id`.
- Do **not** modify Prisma schema / migrations / auth without explicit approval. Apply migrations to staging **before** merging code that needs them.
- The local `.env.server` points at the Neon staging database. Do not run migrations or test writes from a local server unless the user asks. Load it with `node --env-file=.env.server ./node_modules/prisma/build/index.js …` (do not `source` the file; it can fail to parse).
- `npm test` has two tests that need a local Postgres on 127.0.0.1:5432 (`server sign-in passes`, `fake vendor proves one bill per incident`). They fail without local Postgres; the other tests pass (as of Stage 6b: 193/195; only those 2 fail without local Postgres).
- Never add per-column filter boxes back to `ModuleTable`; the operator doesn't want them. Pass filter chips through its `toolbarStart` prop.
- Reuse `src/components/ModuleTable.tsx` for module lists and `useModuleLookups()` (`src/moduleLookups.ts`) for apparatus, stations and personnel.
- Match Claude W0/W1 style: page-section, panel, EditDialog, useDialogSave, ModuleTable, maintenance-tabs, lucide icons.
- End every response with: **Agent used for this response:** Claude Opus 5.5 (unless the user named a different agent for that chat).
