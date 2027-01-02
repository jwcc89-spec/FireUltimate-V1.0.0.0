# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2027-01-01 evening (Chicago). C0 and the kit dialog layout recheck passed. A1 tables and approval 26 SQL are on staging. Tip: see `git log -1 --oneline`.

## Branch / tip
- `features/worktree-3` = sprint **Lane C**. Session start: `git fetch origin`, `git pull --ff-only`, merge `origin/staging/staging-checks`. On conflict, stop and name the files. Never force-push.
- After lint/build/test: commit, push, merge and push `staging/staging-checks`, switch back. No PR to `main`.

## Active plan / Next
- Sprint canvas: `docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx`. Weblink in the README. Do not republish unless asked.
- C0 Done and click-checked January 1.
- **Next: C1 and C2.** Gates are met: A1 tables applied, approval 26 SQL applied. Click session C-1.
- Edit only Lane C batch statuses on the sprint canvas.

## Hard rules
- Click tests on staging (`https://kankakee.staging.fireultimate.app`). Agents run lint, build, tests.
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; 24-hour time; no secrets in `payloadJson`; demo tenant stays; made-up patients only.
- Assets lists, E-Checks checks (incl. PPE checks and kit reseal), Maintenance fixes.
- Write `userName` on every `PpeItem` and `ReportPullLog` row.
- End with **Agent used for this response:** and the model actually used.

## Do not re-do
- 2.5 sealed kits accepted January 1. Change the existing kit code; do not rebuild it.

## Open decisions (operator)
- Kankakee staging has no NERIS entity ID.
- 2.5: should "Seal found broken or missing" still need an explanation and save flagged?
