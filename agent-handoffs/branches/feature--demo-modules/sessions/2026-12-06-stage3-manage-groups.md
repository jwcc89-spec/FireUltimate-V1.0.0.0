# 2026-12-06 — Stage 3 Manage Groups implementation

**Agent:** Codex 5.3 (Cloud Agent)  
**Branch:** `feature/demo-modules`  
**Base/staging branch:** `submenu/neris-golive-cifpd`

## Request handled
- Continue after Stage 2 and implement Stage 3 (Manage Groups page) with tenant-safe server routes, UI wiring, and verification.
- Keep tenant isolation, avoid schema/migration/auth architecture changes, and keep 24-hour format standard.

## What changed

### Server
- Added `groups.manage` permission key:
  - `server/auth/accessCatalog.mjs`
  - `server/auth/access.test.mjs` baseline snapshot updated.
- Added permission route mapping for groups routes:
  - `server/auth/permissions.mjs`
- Added new groups module and route registration:
  - `server/modules/groups.mjs` (new)
  - `server/modules/registerModuleRoutes.mjs`
- Added groups route test coverage:
  - `server/modules/groups.test.mjs` (new)
- Added tests list entry:
  - `package.json` (`server/modules/groups.test.mjs`)

### Frontend
- Added Manage Groups API client:
  - `src/api/groups.ts` (new)
- Added Manage Groups page:
  - `src/pages/groups/GroupsPage.tsx` (new)
- Wired route:
  - `src/App.tsx` (`/admin-functions/manage-groups`)
- Marked submenu built:
  - `src/appData.ts` (`Manage Groups` `isBuilt: true`)

### Behavior implemented
- Admin flows:
  - Create, rename, delete groups.
  - Add/remove members, set leader flag.
  - Set group permission overrides (Allow/Deny/Inherit) by section.
- Leader flows:
  - `/api/groups/mine` returns led groups.
  - Leaders can add/remove members only when they already hold each allowed permission on that group without that same group's own grants (no privilege escalation).
- Tenant isolation:
  - All group/member/grant reads and writes are filtered by `tenantId` from request context.

## Verification run
- `npm run lint` ✅ pass
- `npm run build` ✅ pass
- `npm test` ⚠️ expected known failures only:
  - `server sign-in passes`
  - `fake vendor proves one bill per incident`
  - both failed with `ECONNREFUSED 127.0.0.1:5432` (local Postgres missing)
- Targeted changed-area checks:
  - `node --import tsx/esm --test server/modules/groups.test.mjs server/auth/access.test.mjs` ✅ 9/9 passing

## Docs and plan updates
- Updated Stage 3 status/details in:
  - `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`
  - `docs/plans/task-2-multitenant-domain-plan.md`
- Updated branch active context:
  - `agent-handoffs/branches/feature--demo-modules/ACTIVE_CONTEXT.md`

## Blockers / assumptions
- Live canvas sync call was attempted with a file-reference shortcut, but `WriteCanvas` requires full inline source and does not resolve `$file:` content. Repo canvas copy is updated and committed; live canvas should be updated with the same source in a follow-up `WriteCanvas` call using full inline contents.

## Now vs Later

### Now (next action)
1. Merge `feature/demo-modules` into `submenu/neris-golive-cifpd`.
2. Operator runs Stage 3 staging click checks:
   - create group,
   - add leader,
   - verify leader cannot add members on over-privileged groups.

### Later
- Stage 4: replace RolePermissionsPanel with sectioned Access settings UI + group/person drawer.

## Commit / push
- Commit: `6512808` (Stage 3 manage groups page and group access routes)
