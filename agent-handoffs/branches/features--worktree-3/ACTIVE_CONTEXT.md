# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2027-01-01 13:35 (Chicago). C0 click-checks passed. Kit dialog checkbox layout fix built; waiting for staging recheck. Tip: see `git log -1 --oneline`.

## Branch / tip
- `features/worktree-3` = sprint **Lane C** (Logistics + Analytics). Session start: `git fetch origin`, `git pull --ff-only`, merge `origin/staging/staging-checks`. On conflict, stop and name the files. Never force-push.
- After lint/build/test: commit + push this branch, then pull/merge/push `staging/staging-checks`, switch back. No PR to `main`.

## Active plan / Next
- Sprint canvas: `docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx`. Weblink: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/697e0281-b406-48b9-aa1c-183019c1404b`. Do not republish unless the operator asks; Lane A owns the header.
- C0 Done and click-checked January 1. Kit dialog: Drug box and Sealed kit sit beside their wording (`src/pages/checklists/ChecklistsPage.tsx`, `checklists.css`).
- **Next (Lane C): C1**, but only after the A1 tables are applied on staging and merged. C1 is still New on the canvas; A1 is Next.
- Edit only Lane C batch statuses on the sprint canvas.

## Hard rules
- Click tests on staging (kankakee for the demo, cifpdil for regression). Agents run lint, build, tests.
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; 24-hour time; no secrets in `payloadJson`; demo tenant stays; made-up patients only.
- Assets lists, E-Checks checks (incl. PPE checks and kit reseal), Maintenance fixes (work orders).
- End responses with **Agent used for this response:** and the model actually used.

## Do not re-do
- Logistics Stages 1, 2 (2.1–2.4), 3, Groups, Stage 5 Labor tab: click-checked. 2.5 sealed kits click-checked January 1: change it, do not rebuild (`server/modules/kitSeals.mjs`, `src/pages/kits/`, `src/pages/checklists/ChecklistsPage.tsx`).

## Open decisions (operator)
- Kankakee staging has no NERIS entity ID; operator is contacting the NERIS helpdesk.
- 2.5: should "Seal found broken or missing" still need an explanation and save flagged?
