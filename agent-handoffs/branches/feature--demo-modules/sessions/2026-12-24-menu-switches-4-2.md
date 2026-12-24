# 2026-12-24 — 4.2 Department menu switches

## Built
- `Tenant.disabledMenusJson` (JSON list, default `[]`); migration `20261224200000_add_tenant_disabled_menus`, checksum `a4e36159e10c005102fa7439132d7ab8862276d62b1cc5e252713781ec32c272`, row id `df8cdae4-cce5-4361-8f28-ef3872e81637`.
- `server/auth/menuSwitches.mjs` (list of switchable menus/pages + API prefix owners, longest prefix wins), `menuSwitches.test.mjs` (8 tests incl. drift check against `src/appData.ts`).
- `neris-proxy.mjs`: `request.tenant.disabledMenus`; middleware answers 403 `MENU_OFF`; `/api/permissions` forces switched-off page View keys false; `GET/PUT /api/platform/tenants/:id/menus` (HQ superadmin only), audit `platform.menus` in the HQ department.
- Client: `TenantMenusPanel.tsx`, Menus button on SuperAdmin page; `canOpenPath` closes a menu overview when none of its pages are open.
- Brand-new modules start OFF (`defaultOff` flag + `+path` list entry); no module uses it yet.

## Verified
- lint, build, `npm test` (461/463; two local-Postgres tests fail as before).

## Waiting
- Operator: Neon backup `backup-2026-12-24-menu-switches` + SQL on staging. THEN agent merges feature into `staging/staging-checks` (Render would break before that).
- Not built: extra switches for CAD ingest / Dispatch Parsing; admin menus not switchable.
