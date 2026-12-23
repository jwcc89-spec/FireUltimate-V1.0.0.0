# 2026-12-23 — Groups into Personnel Management; User Type Super Admin only

Operator: 3.3 apparatus links and 3.6 permissions click-checks passed. Requested Groups under Personnel Management and User Type visible only to Super Admin, in red.

## Changed (no schema, no auth logic)
- `src/App.tsx`: `PERSONNEL_GROUPS_PATH` (`/admin-functions/personnel-management/groups`); `DepartmentDetailsPage` `showGroupsPanel` renders `GroupsPage embedded`; sidebar "Groups" under Access/Restrictions (shown when `page.manageGroups.view` is not denied). Admins no longer see Manage Groups in Admin Functions; `/admin-functions/manage-groups` redirects admins to the new path; non-admin group leaders keep that page (menu label "Groups").
- User Type (sidebar card, header count, users-table column, search hint, add/edit select, multi-add default and columns) shows only when `isSuperadmin`, labelled red via `.superadmin-only-text` in `src/App.css`. Data and defaults unchanged.
- Labels: GroupsPage title "Groups"; hints say "Personnel Management > Groups"; catalog label for `page.manageGroups.view`; moduleSettingsMap label.

## Verified
- `npm run lint`, `npm run build` pass; `npm test` only the two known Postgres-only failures.

## Staging click-check
1. As admin: Admin Functions > Personnel Management. Side menu shows Users, then Access/Restrictions, then Groups. No User Type entry or column.
2. Click Groups: the groups list opens inside Personnel Management with heading "Groups"; add/edit a group works.
3. Admin Functions menu no longer lists Manage Groups. Opening `/admin-functions/manage-groups` lands on Personnel Management > Groups.
4. As Super Admin: User Type side entry, column, header count and form field show in red.
5. As a non-admin group leader: Admin Functions > Groups still opens their groups.
