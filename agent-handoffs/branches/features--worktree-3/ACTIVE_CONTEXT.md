# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-29 12:45 (Chicago). C0 built, tested and merged to staging; not click-checked. Tip: see `git log -1 --oneline`.

## Branch / tip
- `features/worktree-3` = sprint **Lane C** (Logistics + Analytics). Session start: `git fetch origin`, `git pull --ff-only`, merge `origin/staging/staging-checks`. On conflict, stop and name the files. Never force-push.
- After lint/build/test: commit + push this branch, then pull/merge/push `staging/staging-checks`, switch back. No PR to `main`.

## Active plan / Next
- Run first: `docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx` (demo 2027-01-06 on `https://kankakee.staging.fireultimate.app`). Weblink: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/697e0281-b406-48b9-aa1c-183019c1404b` (in the README). Republish to that same id; never create another.
- Lanes: A `feature/demo-modules` (V1.0.0.0) A0→A1 (SQL)→A2+A3→A4+A5→A6+A7→A8+A9→A10 stretch; B `NEMSIS/compliance` (worktree2) B0→B1+B2→B-R (Kelly, Dec 30)→B3+B4→B5→B6; C here.
- C0 Done: Sealed kit checkbox and one-request Drug box save on Assets > Kits; count engine `server/analytics/incidentCounts.mjs` (no page or route yet; C4 uses `incidentCounts` / `loadCalls`). Click steps and definitions: `sessions/2026-12-29-sprint-c0.md`.
- **Next (Lane C): C1**, but only after the A1 tables are applied on staging and merged.
- The published sprint weblink still shows C0 as Next until the daily republish.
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
- All sprint Day 1 approvals answered (Dec 29). 2.5 flow change (seal-only daily check) was already built Dec 24; accept after click session C-1.
- Kankakee staging has no NERIS entity ID; operator is contacting the NERIS helpdesk (Software Vendor Request). KANCOMM emails still reach kankakee.
- 2.5: should "Seal found broken or missing" still need an explanation and save flagged?
