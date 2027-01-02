# 2027-01-01 — A0/A1 check and approval 26 (keep history)

- Checked A0 and A1 against the sprint plan: correct. Staging (read-only): 21 tables, 55 indexes and 38 links match the migration; all empty; every department has no menu switches saved, so sprint pages are off.
- Found: deleting a user deleted their overtime charges, PPE gear and events, and report log.
- Operator approved a follow-up migration (approval 26): `20270101180000_keep_history_after_user_delete`. `OtEqualizationCharge`, `PpeItem` and `ReportPullLog` drop the user link and add `userName`. sha256 `8b1ff8b36c486bb0cb4a8ed53e3d2530d0759cb36f4b1ba9b22093e9ff91fed6`; `_prisma_migrations` row id `59c3d47e-cacf-49d9-9c3c-4e392224dfcf`.
- Tested the exact paste SQL in an in-memory database: those rows stay after a user is deleted. Time-off requests, availability, callout contacts, sign-ups and vacation picks still go with the account.
- C1 must hide supply items, not delete them: a delete erases the stock ledger.
- After merging, each worktree needs `npx prisma generate`.
- Operator applied the SQL on staging Neon at 18:04 Central. Read-only check: `userName` on all 3 tables, user links gone, tables empty, checksum matches, no repo migration missing on staging. Then merged to staging.
