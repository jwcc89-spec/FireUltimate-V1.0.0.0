# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-10 (America/Chicago). Stages 0-2 and Step 3.3 built and on staging; earlier click checks passed (operator 2026-12-10). Step 3.3 click test pending. Steps 4.1 (click test passed), 4.1b and 4.2 built 2026-12-10 (4.1b/4.2 click test pending). Next: Stage 5 (5.1, Illinois-list elements first), Illinois part of 5, 6b. IDPH and NEMSIS replies logged in `docs/ems/correspondence.md`.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance` in worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2` (never edit `feature/demo-modules` in the main folder). Staging branch `submenu/neris-golive-cifpd` (Render auto-deploys; operator tests only there).
- lint/build/test if code changed → commit + push `NEMSIS/compliance` → `git fetch origin` → check out staging, `git pull --ff-only` → merge `NEMSIS/compliance` (FF if possible, else `--no-ff`) → `npm run build` if code changed → push staging → check out `NEMSIS/compliance`. Never force-push; stop and ask on conflicts in files you did not touch. No PR unless asked.

## Table views (done 2026-12-10, migration approved and applied to staging)
- Every `ModuleTable` has a 3-gear Configure Table dialog (show/hide + reorder) and an ESO-style right-side Filters panel (Cancel/Apply; date sections with presets + start/end, then dropdown or text per column). Saved per member + table in `UserTablePreference` (`/api/table-prefs/:tableId`). Columns opt in with `filterType` ("select" | "date" | "none"; default text). EMS Report # and NERIS Onset Date start hidden. First version click-tested OK; ESO-style panel needs a retest.

## Tip
- Staging includes this branch through the table views work (see `git log origin/submenu/neris-golive-cifpd`).

## Plan and Next
- Canvas (repo copy is source of truth): `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`. Stages 0–10 plus 6b.
- Done: 0.1-0.4, 1.1, 1.2, 2.1, 2.2, 3.3 (no migration). Details in the archive and `docs/ems/README.md` (section "Illinois must-pass rules").
- 3.3 summary: `server/modules/emsIllinois.mjs` (custom element "Illinois EMS System Number", IDPH Vehicle # per unit as eResponse.13, app checks); Illinois Schematron is now the working copy `docs/ems/illinois/IL_v3.5.1_FireUltimate.sch` (diff in `rules-3.5.1-vs-3.5.0.md`; rerun `npm run ems:compile-schematron` after editing it and commit only the changed `.sef.json`, the others change from build noise).
- **Pending:** operator click test of 3.3 on staging (EMS Settings > Units IDPH Vehicle #, File Check on a chart).
- 4.1 built (EMS Settings > Demographics tab; `src/pages/ems/EmsDemEditor.tsx`, `server/modules/emsDem.mjs`, structure from `npm`-less script `node scripts/ems/build-dem-structure.mjs`; stored in `detailsJson.dem`; DEM-1 test values all store). **Pending click test.** Parked: import vehicles/people/facilities from Apparatus/Personnel/destinations (4.1b, person fields need OK); XML needs city names -> GNIS and locked dAgency.01-.03 from Agency tab.
- 4.1b: Import buttons on Vehicles/Stations/Personnel/Facilities (`src/ems/demImport.ts`; phone/email not imported). 4.2: `server/modules/emsDemXml.mjs`, GET /api/ems/dem.xml + POST /api/ems/dem/validate (ems.manage checked in the handler); DEM-1 test case round-trips and passes XSD + national rules (`emsDemXml.test.mjs`). Illinois has no DEM-specific Schematron in our copy.
- **Next: Stage 5** (5.1), Illinois-list part of Stage 5 (20 elements, mostly eOutcome), 6b. Deferred: 3.1/3.2 STATE-1, TAC-only gaps, Stage 6, Stage 7.
- Findings to remember: Mandatory elements cannot be Not Recorded (crew must fill them); pertinent negatives on non-nillable elements (e.g. eExam.07) are dropped on export (decide in Stage 5); the IDPH 3.5.0 Schematron XPTY0004 is rule 200 (fixed in our copy; tell Kelly with the rule 3 typo and rules 39/42 having no level).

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
- Illinois Fatal rules (built in 3.3): agency ID 6773 in dAgency.01/.02 and eResponse.01; "Illinois EMS System Number" = 0746 in every record. Crescent-Iroquois real IDPH vehicle numbers still unknown (ask the agency; settings accept 2 digits, NT, or 6773 + 2 digits).
- NEMSIS vendor accounts (VSA + Okta) requested 2026-12-10 as Vendor "Fire Ultimate HQ" / Software "Fire Ultimate"; waiting.
- New canvas step 5.2 Crew from the schedule (not built; operator asked 2026-12-06 and 2026-12-10).
