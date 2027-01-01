# 2027-01-01 — Kankakee sprint A1 (sprint tables)

- Added the approved tables only. Migration `prisma/migrations/20270101120000_sprint_tables/migration.sql`. No column on an existing table.
- Prisma lists on `Tenant` and `User` are relation names only. The SQL does not alter those tables.
- TimeOffType is not a table. `TimeOffRequest.typeName` stores the Scheduler Settings name. `decidedAsSeat` is nullable.
- `AnalyticsDashboard.menuPath` is nullable. Postgres unique allows more than one board with no menu.
- Not merged to staging. Waiting for the operator SQL.
- Verified: `npx prisma validate`, lint, build, tests.
