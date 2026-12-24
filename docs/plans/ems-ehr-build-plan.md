# EMS Reporting (EHR) Build Plan

This plan works alongside [docs/plans/demo-week-build-plan.md](demo-week-build-plan.md). It uses the same style: todo list at the top, one step per session, "as built" notes that override the step text, and a handoff section. The working copy is this file.

## Status (update at the end of every step)
- [x] Plan saved in the repo (this file), linked from the demo-week plan
- [x] **E0** Research pack and foundation — built 2026-11-27, migration **not applied yet** (operator)
- [x] **E1** EMS list, New EHR, Start EHR on incident, link to incident, demo banner — built 2026-11-27
- [x] **E2** Form shell, Incident and Patient sections — built 2026-11-27 from NEMSIS fields; redo the details when the ESO Incident/Patient/Vitals screenshots arrive
- [x] **ESO-style chart** (full-screen, tabs, pinned sub-section menu, Not Applicable fields, autosave, Patient Lookup) — built 2026-11-29
- [x] **E3** Vitals and Assessments — demo version built 2026-11-29
- [x] **E4** Flowchart — demo version built 2026-11-29 (list editor deferred)
- [x] **E5** Narrative and Forms — CPR, Cincinnati, RACE built 2026-11-29 (MVC, OB, Outbreak, Sepsis forms deferred)
- [x] **E6** Billing and Signatures — demo version built 2026-11-29
- [x] **E7** Review, lock, print — built 2026-11-29; small EMS Settings dialog (full settings page deferred)
- [x] **ESO feedback batch** (one-row buttons, ESO vitals editor, flowchart list + bottom bar, signature folding) and the deferred items (Settings page, list editor, hidden fields, MVC/OB/Outbreak/Sepsis, supplies, condition codes, UTO, required legend, draft NEMSIS XML) — built 2026-11-29
- [ ] **Next:** operator demo review on staging; then validate the NEMSIS XML against the XSD and Illinois schematron (NEMSIS TAC tool)

## As built (these notes win over the step text below)

### E0 (2026-11-27)
- **Approval:** the operator said "start and complete E0 E1 & E2"; that was taken as approval for the four tables and the three `ems.*` keys.
- **Migration:** `prisma/migrations/20261201100000_add_ems_reports/migration.sql`, Prisma's own output, additive only (4 new tables, no changes to existing tables). **Not applied to staging.** The operator applies it after a Neon backup, before the merge into `staging/staging-checks`.
- **Tables:** `EmsReport`, `EmsReportChange`, `EmsListItem`, `EmsAgencySettings`, as in "Database approach" below.
- **Permissions** (`server/auth/permissions.mjs`): `ems.write` (user), `ems.review` (admin), `ems.manage` (admin).
  - Unlike most modules, **reading** EMS reports also needs `ems.write`, because they hold patient information.
  - DELETE a report: `ems.review`. Write settings or lists: `ems.manage`.
- **Server:** `server/modules/ems.mjs`, registered in `registerModuleRoutes.mjs`. Routes:
  - `GET/POST /api/ems/reports` (`?incidentId=`, `?status=`), `GET/PATCH/DELETE /api/ems/reports/:id`, `GET /api/ems/reports/:id/history`
  - `GET /api/ems/lists` (copies the Region VII defaults into the department the first time), `GET/PUT /api/ems/settings`
  - Only NEMSIS element keys (`ePatient.02`), group keys (`eCrew.CrewGroup`) and `custom.*` keys are stored; anything else is refused.
  - PATCH takes `expectedUpdatedAt`; a stale save gets 409 "X saved this report after you opened it".
  - Locked reports refuse saves. The change log stores field names only, never values.
  - Start from an incident copies the incident number, CAD number, address, CAD call type, units and call time.
- **Defaults** (`server/modules/emsDefaults.mjs`): the Region VII Appendix C medications with RxNorm codes and BLS/ILS/ALS routes; destinations Riverside Medical Center and Ascension Saint Mary - Kankakee.
- **NEMSIS dictionary:** `node scripts/ems/build-nemsis-elements.mjs` downloads every Illinois element (plus a few extras) from nemsis.org and writes `src/ems/nemsisElements.generated.ts` (names, usage, code lists, Not Values, pertinent negatives, patterns). It replaces the planned `src/emsMetadata.ts`.
- **Illinois list:** `docs/ems/illinois-351-elements.json` (189 elements, from the IDPH PDF plus the 2026-06-03 memo).
- **Field map:** `npx tsx scripts/ems/build-field-map.mts` writes `docs/ems/illinois-351-field-map.md`. After E2, 75 of 189 Illinois elements are on the form.
- **Tests:** `server/modules/ems.test.mjs` (in `npm test`): permissions, per-department numbering and isolation, start from incident (and refusal of another department's incident), save, change log without values, 409, locked, delete, list seeding once per department, settings cleaning.

### E1 (2026-11-27)
- `src/pages/ems/EmsReportsPage.tsx` at `/reporting/ems`; Reporting > EMS is now `isBuilt: true`.
  - Chips My Open (not Locked, and you created it or are the primary provider), Draft, In Review, Locked, All. Search covers report, incident, unit, patient, complaint and provider.
  - **New EHR** dialog with an optional incident picker.
- `src/pages/ems/IncidentEhrPanel.tsx` on the incident detail page: lists linked EHRs and has **Start EHR**. Hidden for users without `ems.write`.
- Red banner on the list and the form: "Demo: do not enter real patient information."
- Link / Change / unlink incident from the EHR header.

### E2 (2026-11-27)
- `src/pages/ems/EmsReportFormPage.tsx` at `/reporting/ems/:id`, using the NERIS classes (`neris-report-layout`, `neris-section-nav`, `neris-form-panel`).
  - Left nav: Incident, Patient, Vitals, Flowchart, Assessments, Narrative, Forms, Billing, Signatures, Review. Built sections show "filled/required" counts; the rest say "Coming" and list what step builds them.
  - Header: report number, status pill, "Unsaved changes", Open/Link Incident, Delete (`ems.review`), Back. Save sends `expectedUpdatedAt`. Leaving with unsaved changes asks first.
  - Change history (field names) in the sidebar.
- `src/ems/emsForm.ts` holds the sections, groups and fields (keyed by element ID), plus short local lists where NEMSIS only gives a pattern: states, nearby counties, Y92 location types, common ICD-10 history, common allergies.
- `src/pages/ems/EmsFields.tsx` renders fields: lists of 5 or fewer show as buttons (6 for multi-pick), longer lists as the searchable NERIS dropdowns; pertinent negatives (Refused, Unable to Complete, No Known Drug Allergy...) appear as extra choices.
  - Times: date + 24-hour HH:MM:SS text + **Now**. Stored as `YYYY-MM-DDTHH:MM:SS` local time; the NEMSIS export must add the UTC offset.
  - Unit pick fills Call Sign and Unit Level of Care (ambulance -> ALS transport, engine -> ALS non-transport) when empty.
  - Destination pick fills the address, county and destination type.
  - DOB fills Age and Age Units.
  - Crew rows (name from personnel, level, role) and home medication rows (free-text name, dose, unit, route).
- **Not done yet in E2:** Not Value buttons (Not Recorded / Not Applicable) — the export can fill them for blanks; agency fields (eResponse.01/02) come from the E7 settings page.

### ESO-style chart and E3–E7 (2026-11-29, demo versions)
- **Chart shell** (`EmsReportFormPage.tsx`): app sidebar and top bar hidden while an EHR is open (`body.ems-ehr-open`, CSS only). Sticky header (patient, EHR number, status, save state, Link Incident, Delete, Close), tab bar, pinned left sub-section menu with scroll tracking and required counts.
- **Not Applicable:** `applies` on fields and groups (replaces `visible`); fields stay visible with a dashed line.
- **Autosave:** 1.5 s after the last change, on tab switch, on Close; keepalive save on page close. `expectedUpdatedAt` conflict shows Reload. Nothing in browser storage.
- **Patient Lookup:** `POST /api/ems/patients/search` (body: lastName, dob, optional firstName, exclude; kept out of URLs so request logs never hold patient names), same department only, copies `ePatient.*`, `eHistory.*`, `eExam.01`.
- **Vitals:** rows in `eVitals.VitalGroup`; side-panel editor (BP, pulse, resp, SpO2/EtCO2, glucose/temp, GCS with auto total, AVPU, pain 0–10, ECG, stroke scale); table with out-of-range values in red; trend table with arrows.
- **Flowchart:** medication tiles (Region VII list) and procedure tiles (new `procedures` list in `emsDefaults.mjs`, SNOMED codes, grouped Cardiac/Airway/Vascular/Assessment/Trauma/Other; seeded automatically into existing departments). Rows in `eMedications.MedicationGroup` / `eProcedures.ProcedureGroup`; side panel with time, PTA, dose/units/route or attempts/success, response, complications, crew, authorization. Airway Confirmation (`eAirway.*`) applies after ETT/SGA. Timeline merges times, vitals, meds, procedures.
- **Assessments:** body regions (eExam.04–.20) with Normal / Not Assessed (`custom.examNotAssessed`) and findings; Chest/Lungs is `custom.examChest` (no 3.5.1 element).
- **Narrative:** chief complaint, impressions and symptoms (ICD-10 shortlists verified via NLM 2026-11-29), injury (applies when Possible Injury = Yes), protocols, narrative text with **Write Draft** (built from the chart, crew edits).
- **Forms:** Cardiac Arrest (eArrest, applies when arrest = Yes), Cincinnati (custom.cpss*) and RACE (custom.race*, 0–9, ≥5 suspect LVO) with **Record in Vitals**, Crew Safety & Registry (eOther).
- **Billing:** ePayment basics, insurance (applies for insurance/Medicare/Medicaid/workers' comp), next of kin, employer, PCS.
- **Signatures:** `eOther.SignatureGroup` rows; presets (Patient, Representative, Primary Provider, Receiving Facility, Refusal, Witness); canvas pad stores a PNG data URL in `eOther.18` (server allows 200,000 characters for that key); "not signed" reasons replace the pad.
- **Review:** missing Illinois-required fields with jump links; status `POST /api/ems/reports/:id/status` (`submit` any writer; `return`, `lock`, `unlock` need `ems.review`, checked in the handler); comments `GET/POST /api/ems/reports/:id/comments` (shared `Comment` table, ownerType `emsReport`); print view (`body.printing-ems`).
- **Report numbers:** `reportNumberDigits` (3–7, default 4) in EMS settings; EMS Settings dialog on the EMS Reports page (`ems.manage`). Reviewers can change a report's number on the Review tab (PATCH `reportNumber`, unique per department).
- **No schema, migration or auth change** in this batch. Tests: `ems.test.mjs` 12/12.
- **Deferred (built in the next batch below):** full EMS Settings page and list editor, MVC/OB/Outbreak/Sepsis forms, deep billing (supplies, condition codes), required-field polish, admin "hide fields", UTO toggles, NEMSIS XML export.

### ESO feedback batch and the deferred items (2026-11-29, evening)
- **Buttons vs dropdowns** (`buttonChoices` in `emsForm.ts`): an empty field shows buttons only if they fit on one row (5 buttons including Other, about 84 characters); `quickLabels` gives short button text. Once a value is picked the field becomes a single-line dropdown showing the full label (ESO "Level of Service" behavior). `dropdown: true` forces a dropdown. Yes is always first.
- **Age Units** (`ePatient.16`): always a dropdown, defaults to Years (2516009) on new reports (server) and when an age is typed with no units.
- **Dropdown position fix** (`NerisFlatSelects.tsx`): the multi-pick list now opens upward near the bottom of the screen, and narrow triggers get a list at least 260 px wide. This was the empty Stroke Scale Type list.
- **Vitals editor** (`EmsVitalsEditor.tsx`, replaces the side panel): top bar PTA, Date/Time, AVPU, Side, Position (`custom.vitalsSide/Position`), UTO (`custom.vitalsUto`), remove, green OK. Left tiles BP, Pulse, Respiration, SpO2/EtCO2/CO, Temp/Glucose, Scoring, ECG, Pain, Stroke, with values on the tiles and "Total N Vitals". Number pad types into the highlighted box. Calculated MAP, Shock Index, EtCO2 % and kPa; °F (`custom.tempF`) and °C (eVitals.24) convert both ways; glucose High/Low (`custom.glucoseFlag`). Scoring tabs: GCS (Min 3 / Max 15), Revised Trauma (eVitals.33, calculated), Pediatric Trauma (`custom.pts*`), APGAR (eVitals.32). ESO's "Activities" tab was not built (unclear what it holds).
- **Flowchart** (`EmsFlowchart.tsx`): Timeline is first and is the running list (HH:MM:SS, kind, summary, menu button opens the entry, "TOTAL: N TREATMENTS"). Medications, Procedures and Airway Confirmation start folded (`collapsed` on the group). Bottom bar Airway, Defib/Cardio, IV Therapy, Medication, Trauma, Other opens a tile picker (search, pick several, OK); one pick opens its editor.
- **Signatures:** a card folds to a green one-line summary after Accept Signature (with first and last name) or Done; the preset button turns green (`custom.signaturePreset`). Clicking a used preset opens its card.
- **Unable to Obtain:** `uto: true` groups (Patient demographics, contact, history, allergies, medications; Billing insurance, next of kin, employer) have a UTO pill; ids saved in `custom.unableToObtain`; those groups drop out of the missing list and counts.
- **Required polish:** legend under the demo banner; red count of missing required fields on each tab.
- **Forms:** MVC (`custom.mvc*`, applies when injury), OB/Childbirth (`custom.ob*`, not for male patients; APGAR on the vitals Scoring tab), Outbreak Screening (`custom.screen*`), Sepsis Screening (qSOFA and SIRS from the latest vital set, `custom.sepsis*`). All start folded.
- **Billing:** Supplies Used (`ePayment.SupplyItemGroup` rows, ePayment.55 name, .56 quantity, quick-add buttons); Condition Codes (`custom.conditionCodes`, demo CMS list; billing vendor confirms the real codes).
- **EMS Settings page** (`EmsSettingsPage.tsx`, `/reporting/ems/settings`, `ems.manage`): Agency (name, IDPH ID, number, state, EMS system, report number digits), Units, Crew Roster, Pick Lists, Hidden Fields. Replaces the small dialog.
- **List editor routes:** `GET /api/ems/lists?all=1` (includes turned-off items), `POST /api/ems/lists`, `PATCH /api/ems/lists/:id`, `DELETE /api/ems/lists/:id` (soft delete; a removed Region VII item is not copied back). All non-GET list routes were already mapped to `ems.manage`.
- **Hidden fields:** `hiddenFields` in EMS settings (field keys only). Charts skip those fields; Illinois-required fields can't be hidden.
- **NEMSIS XML (draft):** `GET /api/ems/reports/:id/nemsis.xml` (`server/modules/emsNemsisXml.mjs`), "NEMSIS XML" button in the chart header. Section order per the 3.5.1 EMSDataSet, repeated values as repeated elements, row groups as group elements, local times get the America/Chicago offset, `custom.*` keys left out, signature image without the data-URL prefix. **Not validated** yet: nested groups are flat and blanks have no Not Values.
- **No schema, migration or auth change.** Tests: `ems.test.mjs` 16/16; full `npm test` 135/137 (the 2 known local-Postgres tests).

### Operator click-check round (2026-11-29, night)
- **Procedures:** the tile groups (Airway, Cardiac, Vascular, Assessment, Trauma, Other) start folded with a count; typing in the search box opens every group with a match.
- **Disposition:** Transport Method lists Ground-Ambulance first; Additional Transport Mode lists Lights and Sirens, No Lights or Sirens, then Lights and No Sirens first (`first` on the field definition; the rest keep NEMSIS order).
- **Vitals:** the "Required by Illinois / Filled in" legend is hidden on the Vitals tab (still shown on the other tabs).
- **Flowchart timeline:** shorter rows; each row stays on one line (long text ends in "…"; hover shows the full text).
- **Forms and Billing:** every group starts folded. Jumping from Review > Missing Required Fields still opens the folded group.
- **Crew roster and Personnel Management:** see `docs/agent-execution-contract.md` § 4.2. Level, license number and expiration will come from Personnel Management once the operator approves the design (waiting).

## Next agent: start here (updated 2026-11-29, 5:40 PM Chicago)
- **Where things are:** work branch `feature/demo-modules`; staging branch `staging/staging-checks` (merge `c8da29f`, Render auto-deploys). Production `main` has no EMS code.
- **Merge flow:** commit on `feature/demo-modules` and push; then `git checkout staging/staging-checks && git pull --ff-only`, `git merge --no-ff feature/demo-modules`, `npm run build`, push, and check out `feature/demo-modules` again.
- **Operator is testing** the click-by-click list from the 2026-11-29 evening chat on `kankdemo.staging.fireultimate.app`. Expect feedback on the vitals editor, flowchart bar, one-row buttons and the Settings page first.
- **Now (open, small):**
  - ESO vitals "Activities" scoring tab: not built. Ask the operator what it holds.
  - Condition Codes (`custom.conditionCodes`) is a demo CMS list; the billing vendor confirms the real list before it maps to `ePayment.51`.
  - MVC, OB, Outbreak and Sepsis use `custom.*` keys (no 3.5.1 elements), so they are not in the NEMSIS XML.
- **Later:**
  - NEMSIS XML: nest the sub-groups (blood pressure, GCS, patient name and others), add Not Values and pertinent negatives for blank required elements, and validate with the NEMSIS TAC tool and the Illinois Schematron. Then IDPH submission (needs credentials and approval).
  - Hidden fields only hide fields in field groups. The vitals editor, flowchart editors and signatures are not hideable.
  - The UTO groups list is fixed in `emsForm.ts` (`uto: true`).
- **Rules that still apply:** no Prisma schema, migration or auth changes without operator approval; tenant isolation on every query; 24-hour time; made-up patients only; nothing in browser storage; run `npm run lint`, `npm run build` and `npm test` (2 known local-Postgres failures) after each batch.

## Goal
- **For the demo:** a complete-looking, working EHR for Kankakee Fire Department (KFD) on staging, using made-up patients only.
  - Crews create a report, fill every ESO-style tab, record timed vitals, meds and procedures, sign, and send it for review.
  - A reviewer checks it and locks it, and anyone can print it.
- **After the demo:** NEMSIS 3.5.1 certification, IDPH validation and state submission, so FireUltimate can fully replace ESO.

## Decisions from your answers (2026-11-27)
- **Format:** this plan is markdown, not a canvas.
- **Preplans:** they stay in W7. This plan covers EMS only.
- **Agency:** Kankakee Fire Department.
  - Ambulances: ALS transport.
  - Engines: ALS non-transport.
  - EMS System: Region VII, Riverside EMS System. The resource hospital is Riverside Medical Center, Kankakee (EMS office 815-935-9366).
- **Goal:** replace ESO completely.
- **Demo standard:** it must look and work like a full program. It does not need to be NEMSIS compliant or approved yet. No cardiac monitor import.
- **Patient data:** only made-up patients on staging, so no PHI. HIPAA work happens before production.
- **Lists:** the drug, procedure and protocol lists come from the Region VII Standing Medical Orders (revised 2024-12-01). The drug list is Appendix C, "Drug Index: Medication List per BLS / ILS / ALS".
- **Layout:** it flows like the NERIS report. The sections follow ESO's tabs. Detailed field-by-field screenshots come later, box by box.
- **Linking reports to calls (recommendation, replacing "one per call"):** Kankakee has no CAD email feed yet, so there are no calls to generate reports from. Instead:
  - Crews start an EHR from **New EHR** on the EMS list, or from **Start EHR** on any incident page (which fills in the call details).
  - One incident can have many EHRs: one per patient, per unit.
  - An EHR can exist without an incident and be linked to one later.
  - Once Kankakee's CAD feed exists, a per-department setting, "Create a draft EHR for every EMS-dispatched unit", can turn on automatic drafts. IDPH wants a record for every EMS response, including cancelled calls and no-patient calls, so automatic drafts fit that rule later.

## Research findings (who controls what)
- **IDPH Prehospital Data Program** (Division of EMS and Highway Safety) collects the reports.
  - Rule: 77 Ill. Adm. Code 515.350. Licensed transport providers must report every pre-hospital emergency call and inter-hospital transport, at least monthly.
  - Both an EMS dataset and an agency Demographic (DEM) dataset are required.
  - Reports are sent through IDPH's Secure Data Submission Portal or its web service.
- **Version:** Illinois only accepts **NEMSIS 3.5.1** since 2026-09-01. IDPH's June 3, 2026 memo adds `ePatient.25` Sex as required, plus `eVitals.34` Stroke Scale, `eScene.25`, `eProcedures.14` and `eProcedures.15`, `eMedications.13`, and others.
- **Approval path (after the demo):**
  1. NEMSIS TAC "Collect Data" compliance testing: test cases plus a web meeting with the NEMSIS team, repeated every two years.
  2. IDPH one-time validation against the Illinois Schematron, using test records.
  3. IDPH issues submission credentials.
- **Sources to save in the repo during E0:**
  - [Illinois NEMSIS Specifications](https://dph.illinois.gov/topics-services/emergency-preparedness-response/ems/prehospital-data-program/illinois-nemsis-specifications.html): the element list, agency, destination and EMS System codes, consistency rules, and the Schematron file.
  - [Illinois NEMSIS v3.5 dataset PDF](https://dph.illinois.gov/content/dam/soi/en/web/idph/resources/topics-services/emergency-preparedness-response/ems/prehospital-data-program/NEMSISV3.5Datasest_Illinois_20220616.pdf)
  - [NEMSIS Illinois state page](https://nemsis.org/state-data-managers/state-map-v3/illinois/)
  - [NEMSIS v3 compliance](https://nemsis.org/technical-resources/version-3/v3-compliance/)
  - [Region VII SMOs](https://regionviiems.com/smos/)

## Layout (NERIS-style form shell, ESO tabs as sections)
The form reuses the NERIS report layout from [src/pages/NerisReportFormPage.tsx](../../src/pages/NerisReportFormPage.tsx):
- a left section list (`neris-section-nav`)
- a header with the status and Save button
- Previous and Next buttons
- the required-field summary

Each left-side section is one ESO top tab. Its subsections, which are ESO's own left-side list, become anchor links inside the panel.

```mermaid
flowchart LR
  EmsList["Reporting > EMS list"] --> Form["EHR form, NERIS shell"]
  IncidentPage["Incident detail: Start EHR"] --> Form
  Form --> Sections["Incident, Patient, Vitals, Flowchart, Assessments, Narrative, Forms, Billing, Signatures, Review"]
  Form --> Api["server/modules/ems.mjs"]
  Api --> Tables["EmsReport, EmsReportChange, EmsListItem, EmsAgencySettings"]
  Tables -.-> Later["Later: NEMSIS XML, XSD and Schematron, IDPH submit"]
```

**Sections and the NEMSIS groups behind them:**
- **Incident:**
  - response: agency, unit, call sign, type of service, response mode (`eResponse`)
  - dispatch complaint (`eDispatch`)
  - times, from PSAP through back in service, typed as 24-hour HH:MM:SS (`eTimes`)
  - scene: location, number of patients, first unit on scene, transfer to or from another agency (`eScene`)
  - crew: members, level and role (`eCrew`)
  - disposition: the four 3.5 disposition fields and the destination (`eDisposition`)
- **Patient:**
  - name, address, date of birth and age, gender (`ePatient.13`) and sex (`ePatient.25`), race, preferred language (`ePatient`)
  - history, home medications, allergies, advance directives (`eHistory`)
- **Vitals:** timed rows: blood pressure, heart rate, respiratory rate, SpO2, ETCO2, glucose, GCS, pain, temperature, rhythm and stroke scale (`eVitals`). Shown as a table plus a simple trend.
- **Flowchart:** ESO-style tile grids for Medication, IV Therapy (Intraosseous, IV Bolus, IV Therapy), Airway, Cardiac and Other (12-Lead ECG, Bleeding Control, STEMI, Stroke and Trauma Alerts, Splints, Tourniquet, and so on).
  - Each tile opens a side panel: time and date, Prior to Arrival, the item's own fields, and a General block (provider, patient response, complication, medical control, physician).
  - This feeds `eMedications`, `eProcedures` and `eAirway`.
  - A combined timeline lists vitals, meds and procedures in time order.
- **Assessments:** timed exams by body region (Mental Status, Skin, HEENT, Chest, Abdomen, Back, Pelvis/GU/GI, Extremities, Neurological). Each region has "No Abnormalities" and "Not Assessed" buttons and a findings list. Assessment and Ongoing Assessment can be added (`eExam`).
- **Narrative:**
  - clinical impression and protocols (`eSituation`, `eProtocols`)
  - signs and symptoms, last known well and onset times, complaint, acuity
  - injuries (`eInjury`), factors affecting care, condition at destination
  - narrative text (`eNarrative`)
- **Forms:** Cincinnati Stroke Scale, CPR (`eArrest`), Motor Vehicle Collision, Obstetrical, Outbreak Screening, RACE, and Sepsis Screening.
- **Billing:** Payment, Contact for Payment, Billing Details, Medical Necessity, Transport, Work Related, Next of Kin, and Consumables (`ePayment`). The screens save their data. There is no billing export for the demo.
- **Signatures:**
  - billing authorization, Sections I, II and III (choose one)
  - Provider, Facility and Refusal signatures
  - Controlled Substances (a custom document)
  - drawn on a small in-house canvas signature pad, with no new library (`eOther` signatures)
- **Review:** a completeness check, the status, reviewer comments and a print view.

## Database approach (needs your approval at E0, like each W step)
These tables follow the demo-plan rule: real columns for anything the app searches or sorts on, plus a JSON payload for everything else. Every table has `id`, `tenantId` (indexed), audit columns, and `deletedAt` for soft delete.
- **`EmsReport`:**
  - Real columns:
    - `reportNumber`: `YY-NNNN` per department per year; this is `eRecord.01`
    - `incidentId?`, `dispatchNumber`, `unit`
    - `status`: Draft, In Review, Locked, and later Submitted
    - `serviceDate`, `patientLastName`, `patientFirstName`, `chiefComplaint`, `dispositionLabel`
    - `primaryProviderName`, `lockedAt`, `lockedBy`
  - `payload` Json: **keyed by NEMSIS element ID** (for example `"ePatient.02"`). Repeating groups such as vitals, meds, procedures, exams and signatures are arrays.
- **`EmsReportChange`:** an add-only log of who saved which field names. It copies `NerisReportChange`, so no old or new values are stored.
- **`EmsListItem`:**
  - Columns: `listKey` (medications, procedures, protocols, impressions, destinations, and so on), `code` (the NEMSIS, RxNorm, SNOMED or ICD-10 code where known), `label`, `levels` (BLS, ILS or ALS), `enabled`, `sortOrder`.
  - Region VII defaults are seeded into each department the first time it is used, the same way `maintenanceDefaults.mjs` seeds maintenance types.
- **`EmsAgencySettings`** (one row per department): a `detailsJson` with:
  - the agency's IDPH state ID and agency number, and the EMS System
  - each unit's transport capability (`eResponse.07`), set per ambulance or engine
  - each crew member's certification level and license number, keyed by personnel name until personnel IDs exist
  - Nothing is stored in `DepartmentDetails.payloadJson`.
- Signatures and attachments are stored inside the record for the demo, with size limits, until R2 storage exists.

## Steps (rough hours)

### E0. Research pack and foundation (about 2 hours)
- Save the sources above in `docs/ems/`.
- Write `docs/ems/illinois-351-field-map.md`. It lists every Illinois 3.5.1 element with its usage (Mandatory, Required, Recommended or Optional) and the section and field where it appears.
- Write `src/emsMetadata.ts`, modeled on [src/nerisMetadata.ts](../../src/nerisMetadata.ts): section and subsection list, field definitions with element ID, label, usage, input type and NEMSIS code options.
- Add the migration for the four tables. Show the SQL to the user and wait for approval before applying it.
- Add permission keys (each needs your approval, because they touch authorization):
  - `ems.write`: create and edit own reports (user)
  - `ems.review`: review, lock and unlock (admin)
  - `ems.manage`: EMS settings and lists (admin)
- Add `server/modules/ems.mjs`, registered from `server/modules/registerModuleRoutes.mjs`, and map every route in `permissionForRequest`.
- Add tenant-isolation tests in `server/modules/ems.test.mjs`.
- Reporting > EMS (`/reporting/ems`) already exists in [src/appData.ts](../../src/appData.ts). Leave `isBuilt` false until E1 works.

### E1. EMS list and creating a report (about 1.5 hours)
- Uses `ModuleTable` (`src/components/ModuleTable.tsx`).
  - Chips: My Open, Draft, In Review, Locked, All.
  - Columns: Report #, Date, Unit, Patient, Chief Complaint, Disposition, Provider, Status.
  - Search by number, patient or incident.
- **New EHR** opens a blank Draft.
- **Start EHR** on the incident detail page fills in the incident number, dispatch number, address, units and times.
- The incident page also lists its linked EHRs.
- Each EHR has a "Link to incident" picker.
- The form shows a red banner on every screen: "Demo: do not enter real patient information." It stays until the HIPAA stage is done.

### E2. Form shell, Incident and Patient sections (about 2.5 hours)
- Build the NERIS-style shell, autosave on Save, and the Previous and Next buttons.
- Add the Incident section (response, dispatch, times, scene, crew, disposition and destination) and the Patient section (demographics, history, medications, allergies).
- Crew pickers use `useModuleLookups()`. Units come from apparatus, and the transport or non-transport choice comes from `EmsAgencySettings`.
- **Blocker:** ESO Incident, Patient and Vitals screenshots are needed first (see Still open).

### E3. Vitals and Assessments (about 2 hours)
- Timed vitals rows, a table view, and a trend view.
- Timed body-region exams with the No Abnormalities and Not Assessed buttons, Quick Assessment, and Add Ongoing Assessment.

### E4. Flowchart: meds, IV and procedures (about 2.5 hours)
- The tile grids come from `EmsListItem`, filtered by the crew member's level, with a search box.
- Tiles open a side panel.
- The combined timeline view.
- An admin list editor for medications, procedures and protocols, under Admin Functions > EMS Settings.

### E5. Narrative and Forms (about 2 hours)
- All Narrative subsections.
- Impressions come from a short ICD-10 list seeded from common Region VII SMO chief complaints.
- The seven specialty forms:
  - CPR, Cincinnati Stroke Scale and RACE are fully working, including scoring.
  - Motor Vehicle Collision, Obstetrical, Outbreak Screening and Sepsis Screening are basic versions.

### E6. Billing and Signatures (about 2 hours)
- The eight Billing subsections.
- A canvas signature pad, the billing authorization (choose one of Sections I to III), Provider, Facility and Refusal (with refusal wording), and the Controlled Substances document (drug, amount given and wasted, witness signature).

### E7. Review, lock and print (about 2 hours)
- **Completeness check:** Mandatory and Required Illinois elements that are missing are listed with links that jump to the field. For the demo these are warnings, not blockers.
- **Statuses:**
  - Draft to In Review: the author.
  - In Review to Locked: `ems.review`.
  - Unlock: `ems.review`, with a reason saved in the change log.
- Reviewer comments use the shared `Comment` table.
- **Print view:** a hospital hand-off and patient care report layout with a Print button, built like the inspection report.
- **EMS Settings page:** the agency IDs, unit capability, and crew levels and license numbers.
- Set `isBuilt: true` on Reporting > EMS.

### Later (after the demo, not in the hour estimate)
1. **NEMSIS export:**
   - DEMDataSet and EMSDataSet XML from the payload.
   - XSD plus national and Illinois Schematron validation, run on the server, with plain-language errors.
   - Pass every case in the NEMSIS 2026 pre-testing package (the v351 files).
2. **Certification:**
   - Apply for NEMSIS TAC Collect Data compliance testing.
   - Then IDPH validation.
   - Then the IDPH web service submission and a monthly submission job, with a submission history like `NerisExportHistory`.
3. **HIPAA work:**
   - Business Associate Agreements with Neon, Render and Cloudflare.
   - A log of who viewed each patient record.
   - Field encryption where needed.
   - Session timeouts on shared devices.
   - Remove the demo banner.
4. **Detail pass:** go box by box from your ESO screenshots of every pop-up and dropdown.
5. **Workflow features:**
   - CAD automatic drafts once Kankakee's email feed exists.
   - Copy a patient from the engine report into the ambulance report.
   - Hospital hand-off sharing.
   - Billing export.
   - Cardiac monitor import (Zoll and LifePak).
   - Offline use on tablets.
   - **Agency custom fields (operator asked 2026-12-06, not built):** EMS Settings tab where an admin adds the department's own fields (for example Kankakee: response district, which unit actually responded) with a type (text, number, date, pick list), a chart section and a required flag. Values save in the chart payload under `custom.<key>`, show on Review and the print, and feed later analytics. They are not NEMSIS elements, so they stay out of the XML. Likely no migration (definitions live in the EMS settings JSON); confirm at design time.
   - **Crew from the schedule (operator asked 2026-12-06, not built):** when a unit is picked on the Incident tab, offer to fill the crew rows from Personnel > Schedule (the people on that apparatus for the chart's date and dispatch time), with each member's EMS level from Personnel Management. The crew stays editable. Needs a read of saved schedule days plus the Kelly/trade rules already used by the schedule page.
6. **Pay link:** call pay (W9) can read EHR unit times as well as NERIS.

## Where this sits in the demo-week order
- **Recommended order:** W5, then W6, then E0 to E7, then W7.
- **Branch:** `feature/demo-modules`, with the same merge rule. Merge into `staging/staging-checks` only after lint, build and the staging migration pass.
- The uncommitted W5 dashboard files on the branch must be committed by their own step before E0 starts.
- About 16.5 hours in total for E0 to E7. If time runs short:
  - E6 Billing becomes screens with no saving.
  - The four basic specialty forms move to Later.

## Still open (ask the operator; these block only the step shown)
- **Before E2:** ESO screenshots of the **Incident, Patient and Vitals** tabs. They were not in the 2026-11-27 set.
- **Before E0 testing:** which staging department runs the demo. Options:
  - Create `kankdemo.staging` with `npm run tenant:create`. The command is already in [scripts/tenant-create.ts](../../scripts/tenant-create.ts).
  - Use the existing `demo` department.
- **Before E2:** Kankakee's ambulance and engine unit list, and KFD's IDPH agency ID, if known.
- **Before E4:** confirm that Riverside uses the shared Region VII list without changes. The SMO notes that "some systems may include or exclude certain drugs."
- **Before E5:** the list of hospitals Kankakee uses for destinations (for example Riverside Medical Center and St. Mary's Kankakee).
- **Any time:** the demo date and hour budget, and which agent or model will build it.

## Reference screenshots (ESO, 2026-11-27)
All are in Folder 2 (the path is in the demo-week plan), shown zoomed out:
- Signatures: `fa070335-...`
- Billing: `dccd82d1-...` (Next of Kin), `247da477-...` (Transport and Work Related), `e45549ae-...` (Contact and Billing Details), `587a47a4-...` (Payment)
- Forms: `a6402971-...`
- Narrative: `30db3846-...` (Factors), `7c9a6e6c-...` (Injuries), `54b70b4c-...` (Impression)
- Assessments: `db2edaec-...` (region detail), `330470b1-...` (summary)
- Flowchart: `b433e12c-...` (IV Therapy panel), `76bf60dc-...` (Other), `ee8c2771-...` (Medication), `f7bfe602-...` (IV grid)

## Verification for every step
- Run `npm run lint`, `npm run build` and `npm test`. The EMS route tests must prove that a second department cannot read or write the first department's reports.
- Click checks are written for staging (`https://cifpdil.staging.fireultimate.app`, or the chosen Kankakee demo host). If a migration is needed, the order is: Neon backup, then the migration, then the merge.

## Handoff for the next agent: read this first
1. **Read first:** this file (the "as built" notes win), the demo-week plan's handoff section, `agent-handoffs/branches/feature--demo-modules/ACTIVE_CONTEXT.md`, `cursoragent-context.md`, `.cursor/project-context.md`, `docs/agent-execution-contract.md` and `docs/integrations.md`.
2. **One step per session.** Restate the step, its constraints and risks. Show any migration and wait for "go".
3. **Never:**
   - change the NERIS export or the `NerisDraft` shape
   - change sign-in or session code
   - add anything to `payloadJson`
   - query without `tenantId`
   - use AM/PM time
   - enter or seed realistic-looking real patient data
4. **Payload keys are always NEMSIS element IDs.** If a field has no NEMSIS element, use a `custom.` prefix and list it in the field map.
5. **End every session with:** numbered staging click steps, an ACTIVE_CONTEXT update, a session note, an "as built" note in this file, and **Agent used for this response: ...**.
6. **Also update:** `docs/integrations.md` (NEMSIS goes from "planned" to "demo build in progress, not certified"), `docs/incident-lifecycle.md`, and [docs/plans/task-2-multitenant-domain-plan.md](task-2-multitenant-domain-plan.md) when decisions change.
