# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` (if present) unless you need older history.** Keep this file short; long finished history goes to the archive.

Updated: 2026-12-09 (America/Chicago) — plan created; XML packages approved; Stage 6b (ciems department) added. Stages 0-2 built; 1.2 awaits operator click test on staging. Next: Stage 3.1 (needs storage OK).

---

## Branch and push rule (every response)
- Work branch `NEMSIS/compliance`. Staging branch `submenu/neris-golive-cifpd` (Render auto-deploys; the operator tests only there).
- **After EVERY response that changes files:** lint/build/test if code changed → commit + push `NEMSIS/compliance` → `git fetch origin` → check out `submenu/neris-golive-cifpd`, `git pull --ff-only` → merge `NEMSIS/compliance` (FF if possible, else `--no-ff`) → `npm run build` if code changed → push staging → check out `NEMSIS/compliance`.
- Other agents push staging in parallel: always pull right before merging; never force-push; stop and ask on conflicts in files you did not touch. No PR unless asked.

## Tip
- Staging includes this branch through Stage 2.2 (validator, Review tab NEMSIS File Check, rebuilt XML export). Also committed the previously stray `website/` compliance page files.
- **Worktree:** `NEMSIS/compliance` is checked out in `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2` (the main folder is on `feature/demo-modules` — never edit that branch). Work in the worktree.

## Active plan
- Canvas (repo copy is source of truth): `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`. Stages 0–10 plus 6b.
- 0.1 DONE: official XSDs + national Schematron in `docs/ems/nemsis-3.5.1/` (public downloads, no login).
- 0.2 DONE: public IDPH files in `docs/ems/illinois/`. Newest IL Schematron is 3.5.0 (20231120); no public IL StateDataSet or 3.5.1 IL Schematron. OPERATOR to ask Kelly (agent cannot contact her).
- 0.3 DONE: `xmllint-wasm`, `saxon-js` (deps), `xslt3` (dev) installed. `npm run ems:compile-schematron` -> committed `server/nemsis/schematron/*.sef.json` (national EMS/DEM/State + Illinois 3.5.0). `npm run ems:smoke-xml` passes. Details in `docs/ems/README.md` (XML tools).
- **Finding:** Illinois 3.5.0 Schematron raises XPTY0004 (matches() on a repeating element) on some files; Stage 1.1 must catch per file and report. Tell Kelly.
- 0.4 DONE: `docs/ems/pretest-coverage.md` (regenerate: `npx tsx scripts/ems/build-field-map.mts`). EMS cases use 396 elements: 254 on form, 7 auto, 135 missing (126 -> Stage 5, 9 -> Stage 3). DEM uses 150: 147 missing -> Stage 4. Only 20 missing EMS elements are on the Illinois list (mostly eOutcome).
- 1.1, 1.2, 2.1, 2.2 DONE (no migration, no schema change): `server/modules/emsNemsisValidate*.mjs` (child process, ~0.5 s per check), `emsNemsisXml.mjs` (walks `server/nemsis/emsStructure.generated.json`), `POST /api/ems/reports/:id/validate`, Review tab "NEMSIS File Check" (`NemsisCheckPanel` in EmsReview.tsx), GNIS city list. Tests: `emsNemsisValidate.test.mjs`, `emsNemsisXml.test.mjs` (round trip of the 5 pre-test EMS cases passes XSD + national + pre-test rules).
- **Operator click test of 1.2 pending** (staging, Review > NEMSIS File Check). Findings: Mandatory elements cannot be Not Recorded; PN on non-nillable elements is dropped (decide in Stage 5); Illinois 3.5.0 rule raises a warning on some files.
- **Next: Stage 3.1** — import StateDataSet (STATE-1). Storage choice needs operator OK: EmsAgencySettings JSON (no migration, recommended) or a new table. Then 3.2 custom elements, Stage 4 DEM screens/XML.
- Machine note: the dev Mac disk was ~99% full (about 200 MB free) on 2026-12-09; tell the operator if builds fail with ENOSPC.
- Pre-Testing Package: `docs/ems/nemsis-pretesting/`. Draft export `server/modules/emsNemsisXml.mjs` is NOT validated.
- Background only if needed: `docs/plans/ems-ehr-build-plan.md` ("Later" §), `docs/ems/README.md`.

## Decided (2026-12-09)
- Full path incl. HIPAA; validation on our server; automatic IDPH web service submission + monthly catch-up + history.
- Packages approved: `xmllint-wasm`, `saxon-js` + `xslt3`.
- Crescent-Iroquois EMS (IDPH agency 6773) is its own department: `ciems.staging.fireultimate.app`, later `ciems.fireultimate.app` (Stage 6b).
- Software target 2026-12-24; approvals depend on NEMSIS/IDPH.
- Do **not** submit the formal NEMSIS Compliance Application (90-day clock) until Stage 6 passes. No calls to NEMSIS/IDPH services without approval.

## Hard rules
- **Never end a session with uncommitted files** (a prior session left website files uncommitted). Run `git status`; commit everything or ask the operator.
- Staging-only click tests with numbered steps. No local `npm run dev` unless there is no other way.
- No Prisma schema / migration / auth / sign-in changes without explicit approval; apply migrations to staging before merging code that needs them.
- Never change NERIS export or `NerisDraft`. Tenant isolation (`request.tenant.id`). 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only until HIPAA sign-off.
- `npm test`: 2 known local-Postgres failures OK.
- End responses with **Agent used for this response:** + the model actually used. Build default: Sonnet + medium unless the operator says Opus.

## Open decisions
- Software identity (Stage 2.1): recommended Creator = legal business name (operator to confirm), Name = FireUltimate, Version = real release number (package.json is 0.0.0).
- Addressed when reached: state-data storage (3.1), migrations EmsSubmission (8.1) / EmsAccessLog (9.2), BAAs.
- Waiting: Kelly/IDPH reply (endpoint, test credentials); NEMSIS Okta/CTA vendor login.
