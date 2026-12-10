# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-10 (America/Chicago). Stages 0-2 built and on staging. Operator click test of Stage 1.2 pending. 2.1 click-test fixes built 2026-12-10 (retest on staging). Next: Step 3.3 (Illinois must-pass rules), then Stage 4, Illinois part of 5, 6b. IDPH and NEMSIS replies logged in `docs/ems/correspondence.md`.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance` in worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2` (never edit `feature/demo-modules` in the main folder). Staging branch `submenu/neris-golive-cifpd` (Render auto-deploys; operator tests only there).
- lint/build/test if code changed → commit + push `NEMSIS/compliance` → `git fetch origin` → check out staging, `git pull --ff-only` → merge `NEMSIS/compliance` (FF if possible, else `--no-ff`) → `npm run build` if code changed → push staging → check out `NEMSIS/compliance`. Never force-push; stop and ask on conflicts in files you did not touch. No PR unless asked.

## Table views (2026-12-10, operator-approved migration)
- Shared `ModuleTable` now has a 3-gear Configure Table dialog (show/hide + reorder columns) and a Filters dialog. Saved per member and table in new `UserTablePreference` (migration `20261210100000_add_user_table_preferences`, routes `/api/table-prefs/:tableId`, open to signed-in members). EMS "Report #" column is hidden by default. Applies to every `ModuleTable` (NERIS incidents, EMS, etc.).
- **Staging merge waits for the operator to run `prisma migrate deploy` on the staging DB.** Without it the table falls back to the browser-only layout (no crash). Click test pending.

## Tip
- Staging tip `b1138ea` includes this branch through Stage 2.2.

## Plan and Next
- Canvas (repo copy is source of truth): `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`. Stages 0–10 plus 6b.
- Done: 0.1-0.4, 1.1, 1.2, 2.1, 2.2 (no migration). Details in the archive and `docs/ems/README.md`.
- **Pending:** operator click test of Review > NEMSIS File Check on staging (list given 2026-12-09).
- **Next: Step 3.3** Illinois must-pass rules (System Number 0746, IDPH unit numbers, ePatient.25 default, rules-list diff). Then Stage 4 DEM, Illinois-list part of Stage 5 (20 elements, mostly eOutcome), 6b. Deferred: 3.1/3.2 STATE-1, TAC-only gaps, Stage 6, Stage 7.
- Findings to remember: Mandatory elements cannot be Not Recorded (crew must fill them); pertinent negatives on non-nillable elements (e.g. eExam.07) are dropped on export (decide in Stage 5); Illinois 3.5.0 Schematron raises XPTY0004 on some files (shown as a warning; tell Kelly).

## Hard rules
- Never end a session with uncommitted files: run `git status`; commit everything or ask the operator.
- Staging-only click tests with numbered steps. No local `npm run dev` unless no other way.
- No Prisma schema / migration / auth / sign-in changes without explicit approval; apply migrations to staging before merging code that needs them.
- Legal name is "Fire Ultimate HQ" (a DBA). Never write the parent company name anywhere (software identity, exports, docs, screens).
- Never change NERIS export or `NerisDraft`. Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only until HIPAA sign-off.
- No calls to NEMSIS/IDPH services without approval. Do not submit the NEMSIS Compliance Application (90-day clock) until Stage 6 passes.
- `npm test`: 2 known local-Postgres failures OK. Dev Mac disk was ~99% full on 2026-12-09 (tell operator on ENOSPC).
- End responses with **Agent used for this response:** + the model actually used. Build default: Sonnet + medium unless the operator says Opus.

## Open decisions
- Decided 2026-12-10: per-department settings in `EmsAgencySettings.detailsJson` (no migration); statewide IL lists stay as server data files. Software identity (2.1 follow-up): Creator = legal business name (operator to confirm), Name = FireUltimate, Version = real release number (package.json is 0.0.0).
- Later: migrations EmsSubmission (8.1) / EmsAccessLog (9.2), BAAs.
- Kelly (IDPH) 2026-12-10: no vendor compliance testing required; credentials ~2 weeks before go-live → Stage 7 TAC optional for Illinois. Sent IDPH memo + 3.5.1 rules list (filed in `docs/ems/illinois/`). Draft reply to her in `docs/ems/correspondence.md` (operator sends). Crescent-Iroquois not signed yet.
- Illinois Fatal rules: agency ID 6773 in dAgency.01/.02 and eAgency.01; custom "Illinois EMS System Number" = 0746 in every record. eResponse.13 must be 2-digit/NT/6-digit unit number (chart stores names). → Step 3.3.
- NEMSIS vendor accounts (VSA + Okta) requested 2026-12-10 as Vendor "Fire Ultimate HQ" / Software "Fire Ultimate"; waiting.
- New canvas step 5.2 Crew from the schedule (not built; operator asked 2026-12-06 and 2026-12-10).
