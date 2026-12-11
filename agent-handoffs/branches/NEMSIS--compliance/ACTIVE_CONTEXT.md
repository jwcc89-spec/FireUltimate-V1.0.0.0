# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-11 (America/Chicago). Stages 0-2, 3.3, 4, 5, 6.1, and 6b.1 (`ciems.staging.fireultimate.app`) done and verified on staging (all 6 TAC files `valid=true`, 0 errors; 4/4 fail files rejected). Steps 8.1 + 9.2 **Done** 2026-12-11 (migration `20261211150000_add_ems_submission_and_access_log` applied on staging; click checks passed). IDPH and NEMSIS replies in `docs/ems/correspondence.md`.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance` in worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2` (never edit `feature/demo-modules` in the main folder). Staging branch `submenu/neris-golive-cifpd` (Render auto-deploys; operator tests only there).
- Session start: `git fetch origin && git pull --ff-only` on `NEMSIS/compliance`. Every change: lint/build/test if code → `git pull --ff-only` → commit + push `NEMSIS/compliance` → check out staging, `git pull --ff-only` (other worktrees push staging too) → merge `NEMSIS/compliance` (FF if possible, else `--no-ff`) → `npm run build` if code changed → push staging → check out `NEMSIS/compliance`.
- Plan canvas edits: update the repo copy AND the live Cursor canvas (`~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/nemsis-compliance-plan.canvas.tsx`), then `cmp` them. The live copy is not in git. Never force-push; stop and ask on conflicts in files you did not touch. No PR unless asked.

## Table views (done 2026-12-10, migration approved and applied to staging)
- Every `ModuleTable` has a 3-gear Configure Table dialog (show/hide + reorder) and an ESO-style right-side Filters panel (Cancel/Apply; date sections with presets + start/end, then dropdown or text per column). Saved per member + table in `UserTablePreference` (`/api/table-prefs/:tableId`). Columns opt in with `filterType` ("select" | "date" | "none"; default text). EMS Report # and NERIS Onset Date start hidden. First version click-tested OK; ESO-style panel needs a retest.

## Tip
- Staging includes this branch through Stage 6.1 (`ciems.staging.fireultimate.app` live; all 6 TAC files `valid=true`, 0 errors; see `git log origin/submenu/neris-golive-cifpd`).

## Plan and Next
- Canvas (repo copy is source of truth): `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`. Stages 0–10 plus 6b.
- Done: 0.1-0.4, 1.1, 1.2, 2.1, 2.2, 3.3, 4.1, 4.1b, 4.2, 5.1, 5.2, 6.1, 6b.1 (no migration). Details in the archive, `sessions/`, and `docs/ems/README.md`.
- **Pending click tests:** Step 3.3 (Units IDPH Vehicle #, chart File Check); Stage 4 final polish (scroll-to-error + collapsed Station name).
- **Next:** Stage 9.3 data handling review (first pass started 2026-12-11: no patient values in new server logs; no SSN field found in EMS chart code yet, still to confirm) (agent: logs/alerts for patient data, SSN ePatient.12 encryption decision). Operator in parallel: 9.1 BAAs (Neon signed; Render pending; Cloudflare check). 8.2 IDPH client waits for Kelly's credentials. `EMS_TEST_IMPORT_SLUGS=ciems` stays on staging until closer to go-live. Deferred: 3.1/3.2 STATE-1, 6b.2 production (waits for Stages 8–9), optional TAC XML attributes, Stage 7.
- Findings to remember: Mandatory elements cannot be Not Recorded (crew must fill them); pertinent negatives on non-nillable elements (e.g. eExam.07) are dropped on export (decided in Stage 5: hidden on non-nillable elements); the IDPH 3.5.0 Schematron XPTY0004 is rule 200 (fixed in our copy; tell Kelly with the rule 3 typo and rules 39/42 having no level).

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
- Decided 2026-12-11: EmsSubmission/EmsAccessLog use onDelete Restrict (kept if a department is deleted); 15-min idle sign-out on `/reporting/ems` pages (client side; server session stays 60 min). BAAs: Neon BAA signed 2026-12-11; Render BAA pending (AWS App Runner / GCP Cloud Run noted as cheaper alternatives); HHS SRA Excel workbook downloaded.
- Kelly (IDPH) 2026-12-10: no vendor compliance testing required; credentials ~2 weeks before go-live → Stage 7 TAC optional for Illinois. Sent IDPH memo + 3.5.1 rules list (filed in `docs/ems/illinois/`). Draft reply to her in `docs/ems/correspondence.md` (operator sends). Crescent-Iroquois not signed yet.
- Illinois Fatal rules (built in 3.3): agency ID 6773 in dAgency.01/.02 and eResponse.01; "Illinois EMS System Number" = 0746 in every record. Crescent-Iroquois real IDPH vehicle numbers still unknown (ask the agency; settings accept 2 digits, NT, or 6773 + 2 digits).
- NEMSIS vendor accounts (VSA + Okta) requested 2026-12-10 as Vendor "Fire Ultimate HQ" / Software "Fire Ultimate"; waiting.
