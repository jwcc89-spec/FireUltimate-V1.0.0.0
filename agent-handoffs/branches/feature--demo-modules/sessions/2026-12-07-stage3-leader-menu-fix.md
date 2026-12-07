# 2026-12-07 — Stage 3 click check round 1: leader menu fix

**Agent:** Claude Opus 5.5 (Cloud Agent)
**Branch:** `feature/demo-modules`
**Fix commit:** `e99858d`

## Click check result (operator)
- Tim is marked Leader of Maintenance and has a standard User role.
- Tim could not see Admin Functions, so he had no way to open Manage Groups to add or remove members. **Failed.**

## Cause
- `/admin-functions/manage-groups` was already allowed for non-admins in `RouteResolver` (`src/App.tsx`), and the server routes (`GET /api/groups/mine`, `POST/DELETE /api/groups/:groupId/members`) already let leaders in.
- The sidebar (`getVisibleMenus` in `src/appData.ts`) hides every `adminOnly` main menu from non-admins, so the link never appeared. Opening `/admin-functions` itself would also send a non-admin to Access Denied.

## Fix (UI only; no schema, migration, server or auth change)
- `ShellLayout` in `src/App.tsx` calls `GET /api/groups/mine` once for non-admins. If any returned group has `mine.isLeader`, the sidebar adds Admin Functions (same position) with only Manage Groups, and the header link points at `/admin-functions/manage-groups`.
- Added `MANAGE_GROUPS_PATH` constant, used by the route check too.
- Non-leaders see no change. Admins see no change.

## Verified
- `npm run lint` clean, `npm run build` passes, `npm test` 177/179 (the two known local-Postgres tests).
- Headless browser with mocked API: leader user sees Admin Functions > Manage Groups, page shows "My groups" with Add member and Remove; non-leader user sees no Admin Functions.

## Now vs Later
### Do now
1. Merge `feature/demo-modules` into `submenu/neris-golive-cifpd`, wait for Render.
2. Re-run the Stage 3 click check as Tim (sign out and back in after being made Leader).
3. If it passes, start Stage 4.

### Do later
- Stage 6 replaces this special case with real `page.<id>.view` gates.
- Open question for the operator: leaders can currently tick the Leader box on other members (promote/demote). The decision says "Group Leaders only add and remove members" — confirm whether leaders may promote others.
