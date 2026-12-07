# 2026-12-07 — Stage 3 closed, Stage 4 Access page sections built

**Agent:** Claude Opus 5.5 (Cloud Agent)
**Branch:** `feature/demo-modules` (staging `ca5ebcc` merged back in so the PR shows only Stage 4)
**Stage 4 commit:** `00b009a`

## Stage 3 result (operator)
- PR #58 (leader menu fix) merged to staging as `ca5ebcc`. Operator re-ran the click check: **passed**.
- Decision: group leaders may mark other members as Leader (keep current behavior).

## Stage 4 — what was built (UI only)
No Prisma schema, migration, server, or auth change. Same API routes as before.

| File | What it does |
| --- | --- |
| `src/access/AccessSettingsPage.tsx` (new) | Section list with search on the left (chips when the column is narrow), collapsible section cards. Each row: label, kind chip (Page – View / Page – Edit / Action / Feature), help text, "Builds on" and "Default" hints, role-minimum dropdown (same rules as before: only your role or lower, only rows you hold), `Groups / People (n)` link. Recent account changes is a collapsible card. |
| `src/access/AccessGrantDrawer.tsx` (new) | Side drawer per permission. Group overrides (Inherited/Allow/Deny per group) save through `PUT /api/groups/:id/permissions`, which keeps the "you can only grant what you hold" rule. Person overrides (add, change, remove) save through `PUT /api/access/grants` and show only for department superadmins. |
| `src/access/accessDescriptions.ts` (new) | Help text per permission key, role labels, effect helpers. **Add a line here when a key is added to `server/auth/accessCatalog.mjs`.** |
| `src/api/access.ts` (new) | Client calls for catalog, my access, role-minimum save, audit, person grants. |
| `src/RolePermissionsPanel.tsx` | Thin wrapper around `AccessSettingsPage`. |
| `src/App.css` | `access-*` styles at the end; container queries for the narrow Setup/Configuration column. |

- Admins (not superadmin) see `Groups (n)` and a note that only a superadmin can set person overrides.
- "Access/Restrictions" name kept; the rename question is still open.
- "Who has access now" is Stage 5 (`GET /api/access/who`).

## Verified
- `npm run lint` clean, `npm run build` passes, `npm test` 177/179 (the two known local-Postgres tests).
- Headless browser with mocked API, superadmin and admin runs: 15 sections; one click on Apparatus & Maintenance shows "Manage maintenance records, types and vendors"; role minimum save sends `PUT /api/permissions/policy`; group Allow sends `PUT /api/groups/g1/permissions`; person Deny sends `PUT /api/access/grants`; link count updates; search "lock" finds the EMS review row; audit card opens with 24-hour time.

## Now vs Later
### Do now
1. Merge the Stage 4 PR into `submenu/neris-golive-cifpd` (no migration), wait for Render.
2. Run the Stage 4 click check on staging.
3. If it passes, start Stage 5 (Edit Access mode).

### Do later
- Grant and group-permission changes are not written to `AccountAuditLog` yet (the plan's Data safety rule says they should). That is a small server change in `server/neris-proxy.mjs` (`PUT /api/access/grants`) and `server/modules/groups.mjs`; it needs the operator's OK because it touches the access routes.
- Rename "Access/Restrictions" to "Access/Permissions" if the operator wants it.
