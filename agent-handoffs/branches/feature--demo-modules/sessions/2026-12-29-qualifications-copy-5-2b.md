# 2026-12-29 — Shared foundations 5.2b (qualification data copy)

- New `scripts/qualifications-backfill.mjs`: one transaction for all departments, inserts missing rows only, rolls back on any unmatched person, leftover row or rule difference. Dry run unless `--apply`.
- New `compareSeatRules` in `server/qualifications/backfillPlan.mjs` (+1 test): every scheduler person against every seat, today's rank rule vs the ids read back from the tables.
- Applied on staging Neon after operator go:
  - ciems 2 qualifications / 5 person rows / 28 checks
  - kankakee 14 / 87 / 600 (now 50 scheduler people, was 49 on 2026-12-24)
  - watsekademo 3 / 4 / 16
  - cifpdil has no qualifications
  - Total 19 / 96 / 644, 0 differences. A second run added nothing.
- Nothing in the app reads these tables yet. `payloadJson`, schedules and override requests were not changed.
- Left for 5.2c (operator was not asked): `userId` in schedule JSON and `personUserId` on override requests.
- Verified: lint clean, build ok, `npm test` 476/478 (2 known local-Postgres failures).
- Weblink not republished: no publish tool in this session. Live file and repo copy match.
