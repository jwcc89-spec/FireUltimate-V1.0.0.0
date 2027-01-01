# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2027-01-01 (America/Chicago). Latest note: `sessions/2027-01-01-a1-check-and-keep-history.md`.

## Tip
- Work on `feature/demo-modules`; staging is `staging/staging-checks`.
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: `MESSAGING_MODE=log`.

## Active plan and Next
- **Kankakee sprint, Lane A:** `docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx`. A0 and A1 done (staging SQL applied 2027-01-01 13:50 Central). **Next: A2+A3.** Wait for operator go.
- Sprint pages start off per department (HQ > Menus). Edit shared files only inside `// --- Lane A additions ---`. Do not republish weblinks.

### Shared foundations (5.2c is sprint batch A2)
- Done: 2.1, 4.2, 8.1, 5.2a, 5.2b. Approvals 2 and 3 for 5.2c are answered.

## Hard rules
- Session start: fetch, pull, merge `origin/staging/staging-checks`. After changes: commit + push, then staging. No PR unless asked. Never force-push. `main` only with written OK.
- Conflict: stop and name the files. Standing OK: if the ONLY conflict is the `package.json` test list, keep both lists and rerun lint, build, tests.
- No Prisma schema, migration or auth change without explicit OK.
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- Click tests on `*.staging.fireultimate.app`. `npm test` has 2 known failures that need a local Postgres.

## Do not re-do
- A1 tables and migration `20270101120000_sprint_tables`. Do not add more sprint tables.

## Open decisions / Later
- **Waiting on operator:** approval 26 SQL (`20270101180000_keep_history_after_user_delete`) on staging Neon. It is pushed to this branch only. After the operator confirms: read-only check, then merge to staging. Needed before A8, C2 and C4; A2+A3 do not need it, but do not merge this branch to staging before the SQL is applied.
- Production still needs both sprint migrations later, with written OK, before any `main` merge.
