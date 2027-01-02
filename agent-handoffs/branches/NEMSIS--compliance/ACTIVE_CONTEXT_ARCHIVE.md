# Archive (NEMSIS/compliance) — finished history. Do not read unless you need older detail.

## Stage 0 (2026-12-09)
- 0.1: official 3.5.1.251001CP2 XSDs + national Schematron in `docs/ems/nemsis-3.5.1/` (public downloads).
- 0.2: public IDPH files in `docs/ems/illinois/`. Newest IL Schematron is 3.5.0 (20231120); no public IL StateDataSet or 3.5.1 IL Schematron. Operator to ask Kelly Vrablic.
- 0.3: `xmllint-wasm`, `saxon-js` (deps), `xslt3` (dev). `npm run ems:compile-schematron` writes committed `server/nemsis/schematron/*.sef.json` (national EMS/DEM/State, Illinois 3.5.0, pre-test EMS/DEM). `npm run ems:smoke-xml`. Saxon-JS licence: own-server use OK, no redistribution.
- 0.4: `docs/ems/pretest-coverage.md` (regenerate: `npx tsx scripts/ems/build-field-map.mts`). EMS cases use 396 elements: 254 on form, 7 auto, 135 missing (126 -> Stage 5, 9 -> Stage 3). DEM uses 150: 147 missing -> Stage 4. Only 20 missing EMS elements are on the Illinois list (mostly eOutcome).

## Stages 1-2 (2026-12-09), no migration
- 1.1 `server/modules/emsNemsisValidate.mjs` (forks `emsNemsisValidateWorker.mjs` -> `emsNemsisValidateCore.mjs`; ~0.5 s, frees ~100 MB/rule file). XSD -> national -> Illinois (+ optional pre-test). Illinois XPTY0004 becomes a warning.
- 1.2 `POST /api/ems/reports/:id/validate`; Review tab "NEMSIS File Check" (`NemsisCheckPanel`, EmsReview.tsx).
- 2.1 `emsNemsisXml.mjs` walks `server/nemsis/emsStructure.generated.json` (`node scripts/ems/build-nemsis-structure.mjs`). Report UUID derived from tenant+report id (SHA-1).
- 2.2 Empty Required -> Not Recorded (7701003); stored 77xxxxx/88xxxxx -> NV/PN attributes; city names -> GNIS (`server/nemsis/gnis-cities.generated.json`, `node scripts/ems/build-gnis-cities.mjs`); states/counties already FIPS.
- Tests: `emsNemsisValidate.test.mjs`, `emsNemsisXml.test.mjs` (round trip of 5 pre-test EMS cases passes XSD + national + pre-test rules).

## Session 2026-12-13 afternoon / 2026-12-14 morning (plan only)
- Operator review list → Stages 11 (chart fixes), 12 (Edit Fields + NERIS/NEMSIS custom-field linking), 13 (QM under Reporting + ESO print view).
- Decisions recorded in canvas: Lock button (grey/blue padlock) replaces Validate; locked-chart view limits approved; Stage 12/13 new tables (migration review first); Groups & Permissions for admin-only fields and QM; Quick Ax early (11.6), Anatomical body picture late (11.13).
- No app code. ESO screenshots received (QM, Quick Ax, Anatomical). Staging branch name is `staging/staging-checks`.

## Session 2026-12-14 (Batch A + vitals polish)
- Batch A Done on staging: 11.1, 11.2, 11.3, 11.4, 11.5, 11.7, 11.11. Gender still exports ePatient.13 (Illinois). Migration draft written, not applied.
- Click-check follow-ups: weight/height layout, supervisor fields, required-vital field rules (BP/Pulse/Resp/SpO2/Temp/Scoring age), Pain Numeric/Faces/FLACC, Wong-Baker SVG faces, AVPU/Side/Position pickers, PTA timeline, colorful tiles, Now button visible, duplicate ECG label removed.
- Next left at 11.6 (Batch B). Session detail: `sessions/2026-12-14-batch-a-vitals.md`.

## Session 2026-12-14 (11.6 assessments + ESO UI polish)
- Built 11.6: multiple timed assessments (`eExam.AssessmentGroup`), Quick Ax, ongoing assessment, timeline/print/narrative; migrate flat exam into first row. No migration.
- Operator feedback same day: ESO list + area popup + findings side drawer; Length-Based Tape once per chart (XSD); list bleed/click-anywhere; Findings when Not Assessed; Flowchart bar slightly larger with soft colors; Abdomen/Back Add Location drafts + location picker.
- Stage 12+13 migration draft approved in principle (Neon backup, staging first; not applied). Next left at 11.8 Lock.
- Session detail: `sessions/2026-12-14-11-6-assessments.md`.

## Session 2026-12-14 (Batch B + click-test fixes)
- Built in one wave: 11.8 Lock, 11.9 locked-chart view, 11.10 admin-only fields (`ems.adminFields`), 11.13 Anatomical, 13.1 ESO-style print. No schema change.
- Click-test fixes: Clear on times; Lock shows/persists NEMSIS errors; home meds None Reported + Settings pick list; destination Clear wiped code/type; server fills `eDisposition.02` from Settings + backfill Riverside/Ascension codes; Lock only crew/reviewer/billing; locked charts read-only for admins until Unlock (admin-only fields still editable).
- Operator: Batch B click checks passed 2026-12-14 evening. Next left at Batch C / 13.2 migration.
- Session detail: `sessions/2026-12-14-batch-b.md`.

## Batch C (2026-12-14 evening)
- Built 12.1–12.3 + 13.3–13.6 on `NEMSIS/compliance`, merged to staging. 13.2 migration applied on staging earlier same day.
- Server: `emsQm.mjs`, `customFields.mjs`; client: `emsLayout.ts`, `EmsEditFields.tsx`, `EmsQmPanels.tsx`, `QmPages.tsx`, `QmSettingsPanel.tsx`, `NerisCustomFieldsCard.tsx`.
- Click-test fixes same session: long button labels kept; Edit Fields dialog layout; multi-select buttons stay/toggle; hidden cannot be required.
- Not built: QM Files tab (no chart attachments yet). Production migrate for 12/13 still pending.

## Moved from ACTIVE_CONTEXT 2026-12-29
- Passed on staging: 2.1.2 identity and lock fixes (12-22); 15.1–15.6, 16.1–16.2, 9.3 agent part, Patient Lookup POST, Destination address (12-24); State Submission (12-26); required dots (12-29).
- Lock behavior to keep: skips ePayment.01 / ePayment.50; History Medications required on patient contact (RxNorm or None Reported); Symptom Not Present needs an ICD-10 code (eSituation.10 PN); signature names; Numeric pain. Staging NERIS Edit Fields rewrite and NERIS card stay.
- Research done: 14.1 `docs/ems/emsmc-billing-research.md` (questions sent 12-23), 14b.1 `docs/ems/physio-lifenet-research.md`.
- Staging migrations applied: `20261214180000_add_custom_fields_and_ems_qm`, `20261224190000_add_ems_qm_review_score`. Production list: `docs/ems/production-rollout-checklist.md`.
- Workflow rules convert to the shared rule format when Shared foundations Stage 7 decides.

## 2027-01-01 NERIS Edit Fields follow-up
- Steps 1-4 built and merged to staging. Operator click-check still waiting. Next after that: B1 then B2.

## 2027-01-01 Lane B close
B1 and NERIS Settings restyle click-checks passed. Next is B2.
