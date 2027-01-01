# 2027-01-01 — Kankakee sprint A1 (sprint tables)

- Added the approved tables only. Migration `prisma/migrations/20270101120000_sprint_tables/migration.sql`. No column on an existing table.
- Prisma lists on `Tenant` and `User` are relation names only. The SQL does not alter those tables.
- TimeOffType is not a table. `TimeOffRequest.typeName` stores the Scheduler Settings name. `decidedAsSeat` is nullable.
- `AnalyticsDashboard.menuPath` is nullable. Postgres unique allows more than one board with no menu.
- Operator applied the SQL on staging Neon at 13:50 Central, January 1. Read-only check: 21 tables, all empty; migration checksum matches; `decidedAsSeat` and `menuPath` nullable; no `TimeOffType` table; Tenant gained no column.
- Verified before the SQL: `npx prisma validate`, lint, build, tests. After the staging merge of later Lane B and C commits: lint, build, tests again (498 of 500; the 2 known local-Postgres failures).
