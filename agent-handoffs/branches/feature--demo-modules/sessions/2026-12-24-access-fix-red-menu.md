# 2026-12-24 — Superadmin-only page fix, red menu items, User Entry autofill

Operator: 2.1a and 2.1b click-checks passed; HQ department set up. Leave current staging superadmins for now.

## Fixed / built
- **Bug:** a page a superadmin set to superadmin-only (e.g. Dispatch Parsing Settings) still showed for admins. Cause: `withoutHiddenPermissions` dropped the key from `/api/permissions`, and `canOpenSubmenu` falls back to role rules when a key is missing. Now hidden keys are sent as `false`.
- **Red menu items:** `/api/permissions` returns `superadminOnlyKeys` (superadmin viewers only); `useSuperadminOnlyKeys` in `src/useMyPermissions.ts`; sidebar class `submenu-link-superadmin-only` in `src/App.css`.
- **User Entry popup:** username `autoComplete="off"`, password `autoComplete="new-password"` so the browser stops filling the operator's saved sign-in.
- **Parked:** revisit Admin Functions > Customization (Shared foundations Parked tab).

## Verified
- `npm run lint`, `npm run build`, `npm test` (438/440; the two local-Postgres tests fail as before).
