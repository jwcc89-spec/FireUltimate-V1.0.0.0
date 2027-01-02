# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2027-01-01 evening (Chicago). C1 and C2 are built and on staging. Click session C-1 is waiting. Tip: see `git log -1 --oneline`.

## Branch / tip
- `features/worktree-3` = sprint **Lane C**. Session start: `git fetch origin`, `git pull --ff-only`, merge `origin/staging/staging-checks`. On conflict, stop and name the files. Never force-push.
- After lint/build/test: commit, push, merge and push `staging/staging-checks`, switch back. No PR to `main`.

## Active plan / Next
- Sprint canvas: `docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx`. Weblink in the README. Do not republish unless asked.
- C0, C1 and C2 Done. C-1 click-check waiting.
- **Next: C3 and C4** after C-1 passes.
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
- C1 supplies ledger and C2 PPE / kit-seal split. Do not rebuild them.

## Open decisions (operator)
- Kankakee staging has no NERIS entity ID.
- 2.5: should "Seal found broken or missing" still need an explanation and save flagged?
