# 2026-12-07 — Maintenance Performed By / Add Vendor, Stage 6 page access gates

Branch `feature/demo-modules`, then **merged and pushed straight to `submenu/neris-golive-cifpd`** (operator request, see "Push rule" below). No Prisma schema, migration or sign-in change.

## Push rule (operator, 2026-12-07 — applies to every later session)
The operator asked: "from now on, commit and push, so I don't have to push it to staging." After lint, build and tests pass:
1. Commit on `feature/demo-modules` and `git push -u origin feature/demo-modules`.
2. `git fetch origin submenu/neris-golive-cifpd` (another agent pushes dispatch-parsing work there), then `git checkout submenu/neris-golive-cifpd && git merge --ff-only origin/submenu/neris-golive-cifpd && git merge feature/demo-modules`.
3. `git push origin submenu/neris-golive-cifpd`, then `git checkout feature/demo-modules`.
4. Tell the operator the staging commit. A pull request is not needed unless the operator asks for one. Schema or migration changes still wait for the operator to apply the migration in Neon first.

## What changed
1. **Maintenance Performed By.** When the status becomes Completed, or Performed By Type is switched to Personnel, an empty Performed By fills with the signed-in member's full name (`userFullNames` from department details). The drop-down still lets them pick someone else.
2. **Add Vendor / Add Part from the form.** `NerisFlatSingleOptionSelect` now shows `+ Add Vendor "xxx"` (or `+ Add Part`) below the matches whenever the typed text is not an exact match, not only when nothing matches. Adding a vendor needs `maintenance.manage` (server rule since Stage 5); Add Part from a ticket is now also hidden without it, so it no longer fails with a 403.
3. **Stage 6, page access.**
   - 48 new `page.<id>.view` keys in `server/auth/accessCatalog.mjs`, one per menu page. Incidents uses `incidents.view`.
   - Defaults equal the old admin-only flags; a test checks every page for user, subadmin and admin.
   - `src/appData.ts`: each `NavSubmenu` has an `accessKey` and, where the page saves something, an `editKey`.
   - `getVisibleMenus(role, grants)`, `getDisplayCardOptions(role, grants)`, `canOpenSubmenu` and `canOpenPath` drive the sidebar, the menu cards and the page guard. A person granted one Admin Functions page sees Admin Functions with only that page, and its header opens that page.
   - `RouteResolver` sends blocked people to `/access-denied` and shows "Checking access..." until grants load.
   - Edit Access mode: a lock on every sidebar item; a View/Edit bar at the top of every menu page; locks on the key buttons listed in `docs/plans/access-gates-checklist.md`.
   - `scripts/check-access-keys.mjs` runs first in `npm test` and fails on unknown keys.
   - View keys are checked in the browser only. Saving still needs the module key, which the server enforces.

## Verified
- `npm run lint` clean, `npm run build` passes, `npm test` 185/187 (2 known local-Postgres tests). The key check reports 147 references, all known.
- Mocked browser runs (`/tmp/pwcheck/vendor2.mjs`, `/tmp/pwcheck/stage6.mjs`):
  - Performed By fills "Jason Wichtner" on Completed, and both names stay in the list.
  - Typing "NAPA" with "NAPA Auto Parts" listed offers `+ Add Vendor "NAPA"`, and saving the dialog selects the new vendor.
  - Superadmin edit mode: 48 sidebar locks, the Page access View/Edit bar, and a lock on New Maintenance. The drawer shows "Open Apparatus > Maintenance Logs".
  - The Access page lists the new sections.
  - User Bob, granted Hydrants and Policy Builder and denied Maintenance Logs: Admin Functions shows only Hydrants, which opens; Maintenance Logs and Customization go to Access denied.
  - Admin Tim, denied Hydrants: Hydrants is hidden, the page is denied, and Customization still shows.

## Staging click check (operator)
1. Apparatus > Maintenance Logs: open a record, set Completed. Performed By shows your name. Pick another name from the list.
2. Switch Performed By Type to Vendor, type part of an existing vendor's name, click `+ Add Vendor "..."`, save. The new vendor is selected.
3. As superadmin, turn on Edit Access: every sidebar item has a lock, and each page has a Page access bar (View / Edit).
4. Admin Functions > Setup/Configuration > Access/Restrictions > Admin Functions section: set "Open Admin Functions > Hydrants" Person override for a standard user = Allow. Sign in as that user: Admin Functions shows only Hydrants. Remove the override afterwards.
5. Set "Open Apparatus > Maintenance Logs" Person override for a test user = Deny. That user no longer sees Maintenance Logs, and typing the address shows Access denied. Remove it afterwards.
