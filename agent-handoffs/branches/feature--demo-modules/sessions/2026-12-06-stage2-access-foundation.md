# 2026-12-06 — Stage 2 access foundation (catalog, resolver, grants)

**Agent:** Codex 5.3 (Cloud Agent). **Branch:** `feature/demo-modules`.

## Operator request and approvals
- Stage 1 re-check passed.
- Start Stage 2 (access foundation) on `feature/demo-modules`.
- Migration/auth/schema shape approved before implementation.
- EMS agency custom fields and crew-from-schedule can ship together (equal priority).
- PR #51 should be closed (already closed when checked).

## What was built
- New `server/auth/accessCatalog.mjs`:
  - Canonical catalog for existing permission keys with section/kind/minimum role metadata.
  - Exports `ACCESS_CATALOG`, `ACCESS_CATALOG_BY_KEY`, and `ACCESS_KEYS`.
- New `server/auth/access.mjs`:
  - `resolveAccess(prisma, request)` with request-level cache (`request.access`).
  - Access precedence: superadmin -> person deny -> person allow -> group deny -> group allow -> role minimum.
  - Tenant-scoped lookups for role overrides, group membership, and grants.
  - Safe fallback behavior for mock/test Prisma shapes that only expose `rolePermission.findUnique`.
  - `hasPermission(prisma, request, permission)` for route/module checks.
- `server/auth/permissions.mjs`:
  - `PERMISSIONS` now derived from `ACCESS_CATALOG`.
  - Added route mappings for:
    - `GET /api/access/catalog` -> `settings.department`
    - `GET/PUT /api/access/grants` -> `settings.department`
- `server/neris-proxy.mjs`:
  - Permission middleware switched to `hasPermission`.
  - `GET /api/permissions` now returns effective `grants` + `canEditAccess`.
  - Added routes:
    - `GET /api/access/catalog`
    - `GET /api/access/grants` (superadmin only)
    - `PUT /api/access/grants` (superadmin only; allow/deny/remove for user/group grant rows)
- Permission helper adoption in modules:
  - `server/modules/moduleHelpers.mjs`
  - `server/modules/policies.mjs`
  - `server/modules/ems.mjs`
  - `server/modules/dashboard.mjs`
  - `server/modules/personnel.mjs`
- Client role handling:
  - `src/appData.ts` `UserRole` includes `subadmin`.
  - `src/App.tsx` keeps `subadmin` in `roleFromServer`.
  - Admin-only schedule visibility checks now treat non-admins as `!isAdminOrHigher(role)` (so subadmin behavior is correct).

## Schema + migration
- `prisma/schema.prisma` adds:
  - `Group`
  - `GroupMember`
  - `AccessGrant`
  - plus tenant/user relations and indices/uniques.
- New migration:
  - `prisma/migrations/20261203100000_add_groups_access/migration.sql`
  - Creates Group/GroupMember/AccessGrant tables, tenant/user/group FKs, unique constraints, and check constraints (`effect` + single-subject rule).

## Tests
- New `server/auth/access.test.mjs`:
  - Snapshot baseline for current access behavior (no grants).
  - Role minimum override behavior.
  - Precedence ordering checks.
  - Tenant-isolation checks.
- `package.json` test script updated to include `server/auth/access.test.mjs`.

## Verification
- `npm run lint` -> pass.
- `npm run build` -> pass.
- `npm test` -> 172/174 passing; only the two known local-DB failures remain:
  - `server sign-in passes`
  - `fake vendor proves one bill per incident`
  - both fail with `connect ECONNREFUSED 127.0.0.1:5432` when local Postgres is not running.
- Targeted regression suite for changed auth/module behavior passed:
  - `server/auth/access.test.mjs`
  - `server/modules/dashboard.test.mjs`
  - `server/modules/personnel.test.mjs`
  - `server/modules/policies.test.mjs`
  - `server/modules/ems.test.mjs`
  - `server/modules/maintenance.test.mjs`

## Final outcome (same session)
- Operator applied migration `20261203100000_add_groups_access` in staging Neon SQL Editor.
- PR #54 merged to `submenu/neris-golive-cifpd`.
- Staging click checks passed:
  - `/api/permissions` returns expected superadmin grants from the deployed Stage 2 code.
  - `/api/access/catalog` and `/api/access/grants` are now available on staging after merge.
- Process reminder for follow-up agents: provide beginner-friendly, click-by-click remote steps first (Neon/browser), and only include local-terminal steps when the operator asks for them.
