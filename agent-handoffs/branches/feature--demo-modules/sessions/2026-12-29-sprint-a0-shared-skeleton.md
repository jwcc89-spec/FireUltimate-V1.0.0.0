# 2026-12-29 — Kankakee sprint A0 (shared skeleton)

- 26 stub pages, 8 slots, 10 server modules with `GET /api/<module>/health`, 28 new module keys (`<module>.view` / `<module>.manage`) and 10 new `page.*` keys, menu entries, routes, lane sections. No schema.
- `menuSwitches.mjs`: single pages can now start off (`defaultOff`), menus with no pages have an `accessKey`, a route owned by two pages is blocked only when both are off, and a save that does not mention a starts-off page leaves it off. `src/appData.ts` marks the same entries `startsOff`; a test keeps the two in step.
- Choices worth knowing:
  - Existing pages (Supplies, PPE, Journal, Overtime Hiring) keep their old View keys and stay on. `supplies.view`, `ppe.view` and `journal.view` guard the APIs.
  - `timeOff.manage` defaults to Sub Admin (approve time off). `/api/person-hub` needs `users.manage` until A4.
  - `/admin-functions/reports` goes to Analytics only where Analytics is on; otherwise today's page stays.
  - `/personnel/ot-respond/<id>` has no menu, so no switch hides it. `/api/ot-callouts` has no switch either (Overtime Hiring is under Admin Functions).
  - `server/jobs/runner.mjs` got lane comment markers only.
- For Lane B (B1): `ReportingAdminPage` and `DepartmentDetailsPage` live in `src/App.tsx` and are not exported, so the NERIS Settings page cannot import them yet.
- Verified: lint, build, tests (only the 2 known local-Postgres failures). Before/after builds walked in headless Chrome with a mock session: 74 existing menu addresses identical for user, admin and superadmin.
