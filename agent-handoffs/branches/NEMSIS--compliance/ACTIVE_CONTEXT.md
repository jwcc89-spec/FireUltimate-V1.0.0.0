# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-13 (America/Chicago). Stages 0–6b.1, 8.1, and 9.2 done on staging. Operator click-tested OK 2026-12-13: Step 3.3 (IDPH Vehicle # + File Check), Stage 4 polish (scroll-to-error + collapsed Station name), and the ESO-style Filters panel. Next is Stage 11 (11.1 + 11.2). IDPH and NEMSIS replies in `docs/ems/correspondence.md`.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance` in worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2` (never edit `feature/demo-modules` in the main folder). Staging branch `submenu/neris-golive-cifpd` (Render auto-deploys; operator tests only there).
- Session start: `git fetch origin && git pull --ff-only` on `NEMSIS/compliance`. Every change: lint/build/test if code → `git pull --ff-only` → commit + push `NEMSIS/compliance` → check out staging, `git pull --ff-only` (other worktrees push staging too) → merge `NEMSIS/compliance` (FF if possible, else `--no-ff`) → `npm run build` if code changed → push staging → check out `NEMSIS/compliance`.
- Plan canvas edits: update the repo copy AND the live Cursor canvas (`~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/nemsis-compliance-plan.canvas.tsx`), then `cmp` them. The live copy is not in git. Never force-push; stop and ask on conflicts in files you did not touch. No PR unless asked.

## Table views (done 2026-12-10, migration approved and applied to staging)
- Every `ModuleTable` has a 3-gear Configure Table dialog and an ESO-style Filters panel (Cancel/Apply; date presets + start/end; dropdown or text). Saved per member + table in `UserTablePreference`. EMS Report # and NERIS Onset Date start hidden. Click-tested OK 2026-12-13 (including Filters retest).

## Tip
- Staging includes this branch through 8.1 / 9.2 (`ciems.staging.fireultimate.app`; all 6 TAC files `valid=true`).

## Plan and Next
- Canvas (repo copy is source of truth): `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`. Stages 0–10 plus 6b.
- Done: 0.1-0.4, 1.1, 1.2, 2.1, 2.2, 3.3, 4.1, 4.1b, 4.2, 5.1, 5.2, 6.1, 6b.1, 8.1, 9.2. No pending click tests.
- Added 2026-12-13 afternoon: Stage 11 (11.1–11.12 chart fixes from the operator review) and Stage 12 (admin Edit Fields, linking custom fields between NERIS and NEMSIS). Operator decisions are in canvas Decisions ("Stage 11/12 decisions"): top-bar Lock button (grey open padlock, blue closed padlock) replaces Validate/Approve and Lock; 11.9 locked-chart view limits approved; Stage 12 uses new tables (migration to be reviewed before applying). Stage 13 (QM submenu under Reporting + ESO-style print view redesign) added from ESO screenshots; decisions in canvas "QM (2026-12-13)"; QM tables need migration review; new "EMS Quality Management" permission approved.
- **Next:** 11.1 quick chart fixes and 11.2 time-then-date with time-order checks (waiting for operator "go"), then 11.6 multiple assessments + Quick Ax (ESO layout, 2026-12-14). 11.13 Anatomical body picture is nice-to-have, near the end. 9.3 data handling review continues alongside. Operator in parallel: 9.1 BAAs (Neon signed; Render pending; Cloudflare check), all ESO screenshots received. 8.2 waits for Kelly's credentials. `EMS_TEST_IMPORT_SLUGS=ciems` stays on staging until closer to go-live. Deferred: 3.1/3.2 STATE-1, 6b.2 production, optional TAC XML attributes, Stage 7.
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
