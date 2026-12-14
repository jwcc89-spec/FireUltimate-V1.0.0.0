# 2026-12-10 — Table views (Configure Table + Filters)

Operator click-test feedback on EMS: hide Report # by default, ESO-style column picker (3-gear icon) and Filters, saved per user, for NERIS and EMS.

## Built
- Migration `20261210100000_add_user_table_preferences` (operator approved; applied to staging DB): `UserTablePreference` (tenantId, userId, tableId, prefsJson). Unique per tenant+user+table.
- `server/modules/tablePrefs.mjs`: GET/PUT/DELETE `/api/table-prefs/:tableId`, own rows only, `readPrefs` cleans input. Tests in `tablePrefs.test.mjs`.
- `src/components/ModuleTable.tsx`: 3-gear Configure Table modal (checkbox show/hide, drag order, Reset to default); server-saved view replaces the old browser-only layout (old layout claimed once). Columns: `defaultHidden`, `filterType`.
- `src/components/TableFiltersPanel.tsx` + `tableFilters.ts` (+ test): right-side panel, Cancel/Apply, date sections (Today / Last 7 / 30 / 90 Days / This Year / Custom, start/end + Today), Details section with dropdowns (values from the rows) or text boxes. Presets keep rolling with today.
- EMS: Report # hidden; Date = date filter; Unit, Disposition, Provider, Status = dropdowns. NERIS: new hidden Onset Date column (date filter); Incident Type, Priority, Status = dropdowns. Incidents queue: dropdowns for code/priority/status.

## Verified
- lint, build, `npm test` (2 known local-Postgres failures). First version click-tested OK by operator; ESO-style panel awaiting retest.
