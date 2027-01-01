# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2027-01-01 (America/Chicago). Latest note: `sessions/2027-01-01-sprint-a1-tables.md`.

## Tip
- Work on `feature/demo-modules`. Staging stays at A0 until the operator applies the A1 SQL.
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: `MESSAGING_MODE=log`.

## Active plan and Next
- **Kankakee sprint, Lane A:** `docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx`. A0 done. **A1 migration is written and waiting for staging SQL.** Do not merge A1 into `staging/staging-checks` until the operator says the SQL is applied. Then read-only verify, merge, check deploy. **Next after that: A2+A3.**
- Sprint pages start off per department (HQ > Menus). Edit shared files only inside `// --- Lane A additions ---`. Do not republish weblinks.

### Shared foundations (5.2c is sprint batch A2)
- Done: 2.1, 4.2, 8.1, 5.2a, 5.2b. 5.2c waits until A1 is on staging.

## Hard rules
- Session start: fetch, pull, merge `origin/staging/staging-checks`. After A1 SQL: commit + push, then staging. No PR unless asked. Never force-push. `main` only with written OK.
- Conflict: stop and name the files. Standing OK: if the ONLY conflict is the `package.json` test list, keep both lists and rerun lint, build, tests.
- No Prisma schema, migration or auth change without explicit OK.
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- Click tests on `*.staging.fireultimate.app`. `npm test` has 2 known failures that need a local Postgres.

## Do not re-do
- A1 tables and migration `20270101120000_sprint_tables`. Do not add more sprint tables.

## Open decisions / Later
- Operator: apply A1 SQL on staging Neon (backup `backup-2026-12-29-sprint-tables`).
