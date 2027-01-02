# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2027-01-01 night (America/Chicago). Latest note: `sessions/2027-01-01-a2-a3-qualifications.md`.

## Tip
- Work on `feature/demo-modules`; staging is `staging/staging-checks`.
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: `MESSAGING_MODE=log`.

## Active plan and Next
- **Kankakee sprint, Lane A:** `docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx`. A0 to A3 done. **Click session A-1 waiting (A2+A3). Next: A4.**
- Sprint pages start off per department (HQ > Menus). Edit shared files only inside `// --- Lane A additions ---`. Do not republish weblinks.

### Shared foundations
- Done: 2.1, 4.2, 8.1 and all of 5.2 (a to d).

## Hard rules
- Session start: fetch, pull, merge `origin/staging/staging-checks`. After changes: commit + push, then staging. No PR unless asked. Never force-push. `main` only with written OK.
- Conflict: stop and name the files. Standing OK: if the ONLY conflict is the `package.json` test list, keep both lists and rerun lint, build, tests.
- No Prisma schema, migration or auth change without explicit OK.
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- Click tests on `*.staging.fireultimate.app`. `npm test` has 2 known failures that need a local Postgres.

## Do not re-do
- The 5.2b backfill was applied once more before the switch (0 differences). Do not run `--apply` again: the tables are now the source and the old lists are stale.
- A1 tables (`20270101120000_sprint_tables`) and approval 26 (`20270101180000_keep_history_after_user_delete`), both on staging. Do not add more sprint tables. Write `userName` on every `OtEqualizationCharge`, `PpeItem` and `ReportPullLog` row.

## Open decisions / Later
- A3 reading: an expired holder is marked red only on seats that need a qualification.
- Per-seat dropdowns now list only people who fit the seat (plus anyone an override rule lets ask).
- Old qualification lists stay in `payloadJson` as a read-only fallback for one release; remove later.
- Production still needs both sprint migrations later, with written OK, before any `main` merge.
