# 2026-12-23 — 14.1 EMS|MC billing research (NEMSIS/compliance)

## What changed
- New `docs/ems/emsmc-billing-research.md`: what EMS|MC needs (from public bid documents), what Fire Ultimate already has, what to build, and 8 questions for the operator to ask EMS|MC.
- Canvas repo copy: 14.1 Done, new step 14.2 (billing hand-off, waits on EMS|MC answers), 14b.1 Next, timeline and Still open rows updated. README row updated.

## Not changed
- No app code, schema, migration or auth. No contact with EMS|MC.
- Live canvas weblink not republished: no canvas publish tool in this session. It was already one phrase behind from 12-22.

## Next
- 14b.1 Physio cloud research, after operator go. Republish the canvas when a session has the tool.

## Later the same day (operator approved the full batch)
- Logged the EMS|MC contact-form request in `docs/ems/correspondence.md`.
- 14b.1 done: `docs/ems/physio-lifenet-research.md` (Stryker LIFENET; 6 questions). New step 14b.2 waits on answers.
- 15.1 built: "No delays" box in Incident > Delays (`src/ems/noDelays.ts`, `NoDelaysToggle` in `EmsSummaries.tsx`).
- 15.2 built: Required Fields pill in the chart header (`src/ems/requiredOnly.ts`, `EmsReportFormPage.tsx`). Keeps filled fields visible.
- Lint, build pass. `npm test` 382/384; the 2 failures are local Postgres (ECONNREFUSED 5432).
- No schema, migration or auth change. Canvas weblink still not republished (no tool).

## Click-check result (afternoon)
- Operator: all 15.1 / 15.2 checks passed except Required Fields still showed Not Applicable fields. Fixed: the switch now hides N/A fields until a choice makes them apply (`requiredOnlyFields` takes an `applies` check). Staging merge conflict in `package.json` test list was resolved with operator OK (kept all four test files).

## 15.3 part 1 and 15.4 part 1 (late afternoon)
- Draft Region VII doses (29 meds) in `server/modules/emsDefaults.mjs` → `details.dose`; `cleanDose` keeps admin edits; existing departments backfilled once in `ensureDefaultLists`. Pick Lists dialog has Default dose fields; table has Default Dose column. Review doc `docs/ems/region7-default-doses.md`.
- CMS rules `src/ems/cmsServiceLevels.ts`, doc `docs/ems/cms-service-levels.md`, new ePCR Settings > Billing tab (`EmsBillingSettings.tsx`), read-only.
- Known existing issue (not changed): editing a Destination pick-list item saves details without address fields (server `cleanListItem` keeps only group/routes/dose).

## 15.3–15.6 batch (evening)
- Operator answers: doses as-is; ALS assessment = ALS1; emergency from eResponse.23; manual defib + billable-only unsure; restock = crew reminder on Review with Send to crew text, no billing; workflows require fields + procedures + meds and block Lock.
- 15.3: `defaultDoseValues`/`doseOutOfRange` (`src/ems/medDose.ts`), fill in `addTreatments`, `DoseCheck` in `EmsFlowchart.tsx`, `custom.doseConfirm` pending → missing item; settings `defaultDoses` (Pick Lists > Medications switch).
- 15.4: `suggestCmsLevel` + `CmsLevelCard` (Billing > Payment, admin-field viewers).
- 15.5: `details.restock` (`cleanRestock`, drafts in `emsDefaults.mjs`, backfilled once), `src/ems/restock.ts` + `server/modules/emsRestock.mjs`, Review > Restock (`EmsBillingPanels.tsx`), `POST /api/ems/reports/:id/restock/send` → `notifyEvent` `ems.restock` (direct-only, default on).
- 15.6: settings `workflows` (`cleanWorkflows`), `src/ems/workflows.ts` into `isAgencyRequired` and `missingRequired`; `EmsWorkflowSettings.tsx` tab.
