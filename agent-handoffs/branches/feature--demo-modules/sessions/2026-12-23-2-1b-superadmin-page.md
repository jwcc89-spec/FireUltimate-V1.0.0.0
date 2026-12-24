# 2026-12-23 — Hidden superadmin permissions, admin user types, 2.1b SuperAdmin page

Operator approved ("go") after the 2.1a click-check passed.

## Built
- **Hidden superadmin permissions.** `isHiddenPermission` / `withoutHiddenPermissions` in `server/auth/access.mjs`. Admin and below never see keys whose minimum role is superadmin (`neris.debug`, `page.superAdmin.view`) in `/api/permissions`, `/api/access/catalog`, `/api/access/grants`, `/api/access/who`, `/api/permissions/policy`, group permissions. Writes to those keys return 400 "Unknown permission."
- **User types for admins.** `getUserTypeChoices` in `src/App.tsx`: superadmin keeps the department's custom user types; everyone else picks User / Sub Admin / Admin at or below their own role (Add/Edit User, multi-add, users table). Custom user-type editor and "User Types: N" stay superadmin-only. `/api/users` returns standard labels to non-superadmin viewers; role label "Subadmin" became "Sub Admin".
- **2.1b.** `server/auth/platformHq.mjs` (`PLATFORM_HQ_TENANT_SLUG`), `GET /api/platform/context` (`isHq`), `GET /api/platform/tenants` (403 unless superadmin on the HQ department). Admin Functions > SuperAdmin (`PLATFORM_ADMIN_PATH`, `superadminOnly` submenu flag, catalog key `page.superAdmin.view`), hidden from menus, cards, and Customization unless HQ. Page `src/pages/platform/PlatformPage.tsx` (read-only list).

## Verified
- `npm run lint`, `npm run build`, `npm test` (436/438; the two local-Postgres tests fail as before).
- Staging merge: `package.json` test list conflict; operator chose keep both.

## Not done
- HQ department and HQ superadmin not created (needs operator OK). Render env `PLATFORM_HQ_TENANT_SLUG` not set.
