# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-29 11:15 (Chicago). Kankakee demo sprint plan written and approvals mostly answered. Tip: see `git log -1 --oneline` (last plan commit `c3b582a`, also on staging).

## Branch / tip
- `features/worktree-3` = sprint **Lane C** (Logistics + Analytics). Session start: `git fetch origin`, `git pull --ff-only`, merge `origin/staging/staging-checks`. On conflict, stop and name the files. Never force-push.
- After lint/build/test: commit + push this branch, then pull/merge/push `staging/staging-checks`, switch back. No PR to `main`.

## Active plan / Next
- Run first: `docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx` (demo 2027-01-06 on `https://kankakee.staging.fireultimate.app`). Weblink: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/697e0281-b406-48b9-aa1c-183019c1404b` (in the README). Republish to that same id; never create another.
- Lanes: A `feature/demo-modules` (V1.0.0.0) A0→A1 (SQL)→A2+A3→A4+A5→A6+A7→A8+A9→A10 stretch; B `NEMSIS/compliance` (worktree2) B0→B1+B2→B-R (Kelly, Dec 30)→B3+B4→B5→B6; C here.
- **Next (Lane C): C0** = Logistics 2.5 changes (needs operator list, approval 15) + Analytics count engine (`server/analytics/incidentCounts.mjs`). Can run now, in parallel with A0. C1 waits until A1 tables are applied on staging and merged.
- Edit only Lane C batch statuses on the sprint canvas; Lane A owns the header and README row. Follow the File ownership tab.

## Hard rules
- Click tests on staging (kankakee for the demo, cifpdil for regression). Agents run lint, build, tests.
- No Prisma schema / migration / auth without explicit approval (sprint tables are approved: approvals 1 and 21, all in A1 only).
- Tenant isolation; 24-hour time; no secrets in `payloadJson`; demo tenant stays; made-up patients only.
- Assets lists, E-Checks checks (incl. PPE checks and kit reseal), Maintenance fixes (work orders).
- After canvas edits: repo copy + local canvases folder + republish the same weblink via a cloud agent (once a day during the sprint).
- End responses with **Agent used for this response:** and the model actually used.

## Do not re-do
- Logistics Stages 1, 2 (2.1–2.4), 3, Groups, Stage 5 Labor tab: click-checked. 2.5 sealed kits is built, not accepted: change it, do not rebuild (`server/modules/kitSeals.mjs`, `src/pages/kits/`, seal row in `InspectionsPage.tsx`).

## Open decisions (operator)
- Sprint approvals still open: 15 Logistics 2.5 change list (asked back: what to change, or accept as is), 24 hire date/seniority in `PersonnelDetails.detailsJson`, 25 whether eligible members who do not answer are charged.
- Kankakee staging has no NERIS entity ID; operator is contacting the NERIS helpdesk (Software Vendor Request). KANCOMM emails still reach kankakee.
- 2.5: should "Seal found broken or missing" still need an explanation and save flagged?
