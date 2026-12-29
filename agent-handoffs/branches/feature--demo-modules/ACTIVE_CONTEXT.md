# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-29 (America/Chicago). Latest note: `sessions/2026-12-29-sprint-a0-shared-skeleton.md`.

## Tip
- Work on `feature/demo-modules`; staging is `staging/staging-checks`. Both were in sync at session close.
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: `MESSAGING_MODE=log`.

## Active plan and Next
- **Kankakee sprint, Lane A (overrides every other "Next"):** `docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx`. A0 done. **Next: A1** (one schema batch; approvals 1 and 21 are answered). Stop after A1 for the operator's staging SQL; merge to staging only after they say it is applied. Then A2+A3.
- Sprint pages start off per department (HQ > Menus). After A0, edit shared files only inside `// --- Lane A additions ---`. Do not republish weblinks (one cloud agent does it daily).

### Shared foundations (5.2c is sprint batch A2)
- Plan: `docs/plans/canvases/shared-foundations-plan.canvas.tsx` (repo copy) + live file `~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/shared-foundations-plan.canvas.tsx`. Keep them identical. The Cursor weblink in the README is an older copy; the 2026-12-29 session had no tool to republish it.
- Done: 2.1, 4.2, 8.1, 5.2a, 5.2b.
- 5.2c — schedule, trades and overrides use the new tables, and Scheduler Settings gets a per-seat "accepts" list.
  - Screens still save qualifications to `payloadJson`, so the tables go stale. Rerun `node scripts/qualifications-backfill.mjs` (dry run by default, `--apply` saves) right before switching. It only adds rows and stops if saved rows no longer match the old lists.
  - Approved Dec 29 (sprint approvals 2 and 3): the rerun with `--apply`, `userId` next to names in the schedule JSON, and `QualificationOverrideRequest.personUserId`.

## Hard rules
- Session start: fetch, pull, merge `origin/staging/staging-checks`. After changes: commit + push, then pull/merge/push staging and switch back. No PR unless asked. Never force-push. No new or switched branches otherwise. `main` only with written OK.
- Conflict: stop and name the files. Standing OK (2026-12-24): if the ONLY conflict is the `package.json` test list, keep both lists and rerun lint, build, tests.
- No Prisma schema, migration or auth change without explicit OK. A migration that adds a column to an existing table stays off staging until the operator applies its SQL on staging Neon.
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- Click tests on `*.staging.fireultimate.app`. `npm test` has 2 known failures that need a local Postgres.
- Amazon S3 keys stay in Render env. Bucket stays private. AWS BAA before any real patient file.

## Do not re-do
- Groups plan Stages 0–12 and G: Done. Custom roles: dropped for now.
- FirstDue 1.1 answers, Stage 5.1 table, and the 2.1, 4.2, 5.2, 6.1, 8.1 approvals are recorded in the plan.
- Staging superadmin accounts stay; the operator removes them later.

## Open decisions / Later
- Operator: 1.1 packet (AWS steps), rest of 7.1, FirstDue 1.2 order and 1.3 screenshots, phone plan 3.0 click-check (last known waiting).
- Production Neon still needs, with written OK, before any `main` merge: `20261216180000_add_maintenance_assigned_user_id`, `20261224150000_add_job_run`, `20261224200000_add_tenant_disabled_menus`, `20261224210000_add_qualifications`.
- Parked: Admin Functions > Customization rework.
