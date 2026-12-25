# 2026-12-24 — Shared foundations 5.2a (seat qualification tables + dry run)

## Built (feature/demo-modules only; NOT on staging yet)
- `prisma/schema.prisma`: `Qualification` (tenant list, `@@unique([tenantId,name])`, sortOrder keeps today's order), `PersonQualification` (userId + qualificationId, optional `issuedOn`/`expiresOn` dates), `QualificationOverrideRequest.personUserId` (nullable).
- Migration `prisma/migrations/20261224210000_add_qualifications/migration.sql`. sha256 `dbff984d6432c8dbb7772d2aa07a2b7e4cf191d598c08f39ecaf7810a88cb682`; `_prisma_migrations` row id `eb0e50bd-6742-42fb-a953-8f5311eb0155`.
- `server/qualifications/backfillPlan.mjs` (pure): builds the move plan from payloadJson + accounts. Seat lists copy today's ranking exactly (rule `rank` = that qualification and every one above it; `notOnList` = any listed; blank = anyone). Tests: `backfillPlan.test.mjs` (5), including old-rule vs new-rule equality against `assignPeopleToSeats`.
- `scripts/qualifications-report.mjs`: read-only report (`BEGIN READ ONLY` … `ROLLBACK`). `--full` prints every person; a slug argument limits to one department.

## Dry run on staging (2026-12-24)
- kankakee: 14 qualifications, 49/49 people matched, 87 person-qualification rows, 30 future schedule days, nothing unmatched.
- ciems: 2 qualifications, 7/7 matched, 5 rows. watsekademo: 3 qualifications, 8/8, 4 rows. cifpdil: no qualifications, 5/5. Others: nothing.
- Copied lists keep the ranking, e.g. Kankakee Ambulance seat 1 accepts Lead Paramedic and everything ranked above it (Chief … Engine 6 Driver). Admins trim per seat in 5.2c.

## Verification
- lint clean, build ok, `npm test` 475/477 (2 known local-Postgres failures).
- Merged staging `af8d90e`; `package.json` test list conflict resolved by union (standing OK).

## Next
- Operator: Neon backup `backup-2026-12-24-seat-qualifications`, then run the SQL. Agent: read-only verify, merge to staging, check deploy. Then 5.2b after operator go.
