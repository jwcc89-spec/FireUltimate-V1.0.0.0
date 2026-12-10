# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-10 (America/Chicago). Stages 0-2 built and on staging. Operator click test of Stage 1.2 pending. Next: Stage 3.1 (needs storage OK).

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance` in worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2` (never edit `feature/demo-modules` in the main folder). Staging branch `submenu/neris-golive-cifpd` (Render auto-deploys; operator tests only there).
- lint/build/test if code changed → commit + push `NEMSIS/compliance` → `git fetch origin` → check out staging, `git pull --ff-only` → merge `NEMSIS/compliance` (FF if possible, else `--no-ff`) → `npm run build` if code changed → push staging → check out `NEMSIS/compliance`. Never force-push; stop and ask on conflicts in files you did not touch. No PR unless asked.

## Tip
- Staging tip `b1138ea` includes this branch through Stage 2.2.

## Plan and Next
- Canvas (repo copy is source of truth): `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`. Stages 0–10 plus 6b.
- Done: 0.1-0.4, 1.1, 1.2, 2.1, 2.2 (no migration). Details in the archive and `docs/ems/README.md`.
- **Pending:** operator click test of Review > NEMSIS File Check on staging (list given 2026-12-09).
- **Next: Stage 3.1** — import StateDataSet (`2026-STATE-1`). Storage needs operator OK: `EmsAgencySettings` JSON (no migration, recommended) or a new table. Then 3.2 custom elements, Stage 4 DEM screens/XML, Stage 5 chart gaps (126 elements; 20 on the Illinois list, mostly eOutcome).
- Findings to remember: Mandatory elements cannot be Not Recorded (crew must fill them); pertinent negatives on non-nillable elements (e.g. eExam.07) are dropped on export (decide in Stage 5); Illinois 3.5.0 Schematron raises XPTY0004 on some files (shown as a warning; tell Kelly).

## Hard rules
- Never end a session with uncommitted files: run `git status`; commit everything or ask the operator.
- Staging-only click tests with numbered steps. No local `npm run dev` unless no other way.
- No Prisma schema / migration / auth / sign-in changes without explicit approval; apply migrations to staging before merging code that needs them.
- Never change NERIS export or `NerisDraft`. Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only until HIPAA sign-off.
- No calls to NEMSIS/IDPH services without approval. Do not submit the NEMSIS Compliance Application (90-day clock) until Stage 6 passes.
- `npm test`: 2 known local-Postgres failures OK. Dev Mac disk was ~99% full on 2026-12-09 (tell operator on ENOSPC).
- End responses with **Agent used for this response:** + the model actually used. Build default: Sonnet + medium unless the operator says Opus.

## Open decisions
- State-data storage (3.1). Software identity (2.1 follow-up): Creator = legal business name (operator to confirm), Name = FireUltimate, Version = real release number (package.json is 0.0.0).
- Later: migrations EmsSubmission (8.1) / EmsAccessLog (9.2), BAAs.
- Waiting: Kelly/IDPH reply (endpoint, test credentials, 3.5.1 Illinois Schematron + StateDataSet); NEMSIS Okta/CTA vendor login. Operator uploaded `August_reminder_NEMSIS_3.5.1_memo_BV_8.13.2026.pdf` (not yet read or filed).
