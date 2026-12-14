# Access gates checklist (Stage 6)

Every menu page has a **View** key in `server/auth/accessCatalog.mjs` (`page.<id>.view`, or `incidents.view` for Incidents). The key decides whether the page shows in the sidebar, in the menu overview cards and on the Edit My Display cards, and whether the page opens. A blocked person who types the address lands on `/access-denied`.

Defaults match the old admin-only flags (`server/auth/access.test.mjs` checks it), so nobody gained or lost a page when this shipped. A department changes them on Admin Functions > Personnel Management > Access/Restrictions (moved from Setup/Configuration on 2026-12-07; the old address redirects) or with Edit Access mode.

**What the View key does not do:** it is checked in the browser only. Saving still needs the module's own key, and the server enforces that one (for example `maintenance.manage`). Someone granted an admin page without its Edit key can open it, but their saves are refused. Mapping each page's data reads (GET routes) to its View key on the server is listed under Later.

## How it is wired

| Piece | Where |
| --- | --- |
| View key and Edit key per menu page | `src/appData.ts` (`accessKey`, `editKey` on each `NavSubmenu`) |
| Sidebar, menu cards, Edit My Display cards | `getVisibleMenus`, `getDisplayCardOptions`, `canOpenSubmenu` in `src/appData.ts` |
| Page guard | `canOpenPath` in `RouteResolver` (`src/App.tsx`). It shows "Checking access..." until `/api/permissions` answers. |
| Edit Access mode: lock on each sidebar item | `ShellLayout` sidebar (`src/App.tsx`) |
| Edit Access mode: View / Edit bar at the top of each menu page | `ShellLayout` main area (`AccessPageBar`) |
| Group leaders | Still see Manage Groups without the key (`GET /api/groups/mine`) |
| Unknown-key check | `scripts/check-access-keys.mjs`, first step of `npm test` |

## Key buttons gated (lock in Edit Access mode)

| Page | Button | Key |
| --- | --- | --- |
| Apparatus > Maintenance Logs / Equipment Maintenance | New Maintenance | `maintenance.submit` |
| Apparatus > Inspections | New Inspection | `maintenance.submit` |
| Apparatus > Equipment List | Add Equipment | `maintenance.manage` |
| File Center > Checklists | New Template, Add Assignment, Add Kit | `inventory.manage` |
| Fire Prevention > Inspections | Schedule Inspection, New Inspection, New Template | `prevention.manage` |
| Fire Prevention > Properties | Import, Add Property | `prevention.manage` |
| Incidents / Mapping > Map Markers | Add marker type | `maps.manage` |
| Admin Functions > Displays | Add board / message / event | `displays.manage` |
| Reporting > EMS | EMS Settings | `ems.manage` |
| Reporting > NERIS, View Exports, Fire Recovery (Stage 5) | Fire Recovery buttons and page bar | `billing.view`, `billing.submit` |

## Settings gears (Stage 6b)

`src/access/moduleSettingsMap.ts` lists each module's settings screens and the key each one needs (the module's existing manage key). `ModuleSettingsGear` shows after the page name in the top bar and on hover on sidebar menu headings, only when the person holds a link's key and may open its page. One link goes straight there; more open `ModuleSettingsDrawer` (Edit Access mode always opens the drawer, with a lock per link). Links with `?tab=` work on pages that call `useTabParam` (`src/useTabParam.ts`). `src/access/moduleSettingsMap.test.ts` checks the pages, links and admin-only defaults.

To add a gear: add an entry to the map (pages, links with `path` and `permission`), call `useTabParam` on the target page if a link uses `?tab=`, and run `npm test`.

## Adding a page or button later

1. Add the key to `server/auth/accessCatalog.mjs`. A page uses `kind: "page-view"` with the same default as its old admin-only flag.
2. Set `accessKey` (and `editKey` if the page saves anything) on the menu item in `src/appData.ts`.
3. For a button, wrap the existing check in `<AccessGate permission="..." label="...">`.
4. Run `npm test`. The key check fails on a typo, and the access test fails if a page has no key or a default changed.
