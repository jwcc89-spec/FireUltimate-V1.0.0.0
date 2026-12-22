# EMS reporting (EHR) research pack

What FireUltimate's EHR is built against. The build plan is [../plans/ems-ehr-build-plan.md](../plans/ems-ehr-build-plan.md).

## Who controls EMS reporting in Illinois
- **IDPH Prehospital Data Program** (Division of EMS and Highway Safety) collects patient care reports.
- Rule: **77 Ill. Adm. Code 515.350**. Licensed providers report every pre-hospital emergency call and inter-hospital transport, at least monthly.
- Both datasets are required: **EMSDataSet** (each patient care report) and **DEMDataSet** (agency demographics).
- Submission: IDPH Secure Data Submission Portal or IDPH web service.
- Version: **NEMSIS 3.5.1** only, since 2026-09-01. The IDPH memo of 2026-06-03 added ePatient.25 Sex and other elements.

## Approval path (updated 2026-12-10 from Kelly Vrablic, IDPH)
1. IDPH does **not** require compliance testing from vendors or agencies. NEMSIS TAC "Collect Data" certification is optional for Illinois (confirmation asked; see `correspondence.md`).
2. About two weeks before an agency goes live, the vendor contacts Kelly and IDPH issues credentials to report to IDPH/NEMSIS.
3. Files must pass the Illinois rules (`illinois/IL_v3.5.1_State_Rules.pdf`); Fatal rules reject the file.

All NEMSIS and IDPH emails are logged in `correspondence.md`.

## Sources
- [Illinois NEMSIS Specifications (IDPH)](https://dph.illinois.gov/topics-services/emergency-preparedness-response/ems/prehospital-data-program/illinois-nemsis-specifications.html): element list, agency/destination/EMS System codes, Schematron.
- [Illinois NEMSIS v3.5 dataset PDF](https://dph.illinois.gov/content/dam/soi/en/web/idph/resources/topics-services/emergency-preparedness-response/ems/prehospital-data-program/NEMSISV3.5Datasest_Illinois_20220616.pdf)
- [NEMSIS Illinois state page](https://nemsis.org/state-data-managers/state-map-v3/illinois/)
- [NEMSIS v3 compliance](https://nemsis.org/technical-resources/version-3/v3-compliance/)
- [NEMSIS 3.5.1 data dictionary](https://nemsis.org/media/nemsis_v3/release-3.5.1/DataDictionary/PDFHTML/EMSDEMSTATE/) (per-element XML under `sections/elements/<ID>.xml`)
- [Region VII Standing Medical Orders](https://regionviiems.com/smos/) (revised 2024-12-01). Appendix C is the BLS/ILS/ALS drug list. Riverside Medical Center is the resource hospital for Kankakee.
- [RxNav](https://rxnav.nlm.nih.gov/) for RxNorm ingredient codes (medications and allergies).

## Files here
- `illinois-351-elements.json`: the 189 elements Illinois collects, with IDPH usage, from the PDF plus the 2026-06-03 memo. Seven names wrap onto two lines in the PDF and were added by hand (all Required): eSituation.20, eMedications.02, eProcedures.02, eDisposition.25, eDisposition.32, eOutcome.19, eOutcome.18.
- `illinois-351-field-map.md`: every Illinois element and where it is on the EHR form. Regenerate with `npx tsx scripts/ems/build-field-map.mts`.
- `nemsis-pretesting/`: the NEMSIS 2026 v3.5.1 Compliance Pre-Testing Package (made-up test patients). `html/` case sheets, `xml/full` and `xml/national` expected files, `xml/fail` files that must fail the XSD or Schematron, `schematron/` pre-test rules only (the official XSDs and full national Schematron are separate downloads).
- `nemsis-3.5.1/`: the official NEMSIS 3.5.1.251001CP2 files. `xsd/` (all 44 XSDs, from `https://nemsis.org/media/nemsis_v3/release-3.5.1/XSDs/NEMSIS_XSDs.zip`), `schematron/rules/` (national `DEMDataSet.sch`, `EMSDataSet.sch`, `StateDataSet.sch` plus `includes/` lookups, from `.../release-3.5.1/Schematron/rules/` and `Schematron/DevelopmentKit/Schematron.zip`), `schematron/documentation/` (change log, guide PDF). Downloaded 2026-12-09 from the public nemsis.org pages (no login needed). Version confirmed: Schematron `schemaVersion="3.5.1.251001CP2"`; XSDs dated 2025-09-30.
- `illinois/`: public IDPH files, downloaded 2026-12-09 from the [Illinois NEMSIS Specifications page](https://dph.illinois.gov/topics-services/emergency-preparedness-response/ems/prehospital-data-program/illinois-nemsis-specifications.html). `IL_v3.5.0_20231120.sch` is the **newest Illinois Schematron IDPH publishes** (schemaVersion `3.5.0.211008CP3_IDPH_20231120`, written for 3.5.0, not 3.5.1; IDPH says 3.5.1 is live since 2026-09-01). Also `3.4.0_IL_2022-03-02.sch` (old), `NEMSISV3.5Datasest_Illinois_20220616.pdf`, `destination-codes.json` (hospital/destination list), `ems-agency-numbers.json` (agency list, includes 6773), `data-consistency-rules.json` / `consistency-rules.json` (rules tables from the page), `ems-systems.json` (the 56 IDPH EMS Systems with 4-digit numbers; used by the EMS System pick list in `src/ems/illinoisEmsSystems.ts`). Sent by IDPH 2026-12-10 (not on the public page): `IDPH_NEMSIS_3.5.1_memo_2026-08-13.pdf` (3.5.1 memo, ePatient.25 and the elements Illinois added) and `IL_v3.5.1_State_Rules.pdf` (plain-language list of the 201 Illinois 3.5.1 rules with Fatal/Error/Warning levels; there is still no 3.5.1 `.sch` file). **Not public:** an Illinois-specific StateDataSet XML and a 3.5.1 Illinois Schematron; requested from IDPH (see canvas Still open). The national `StateDataSet.sch`/`StateDataSet_v3.xsd` are in `nemsis-3.5.1/`.

## Regenerating the NEMSIS dictionary
`node scripts/ems/build-nemsis-elements.mjs` downloads each element in `illinois-351-elements.json` (plus a short extra list in the script) and rewrites `src/ems/nemsisElements.generated.ts`. nemsis.org answers 403 for element numbers that don't exist in 3.5.1.

## XML tools (Stage 0.3, installed 2026-12-09)
- `xmllint-wasm` 5.x (MIT, runtime dependency): XSD check, no native build.
- `saxon-js` 2.7 (Saxonica licence, runtime dependency): runs the compiled Schematron. The licence allows use in our own application and server; it does **not** allow copying the software to a site whose main purpose is to hand it to third parties. Keep `saxon-js` out of anything we redistribute.
- `xslt3` 2.7 (same licence, **devDependency**): compile step only.
- `tools/schematron/`: ISO Schematron XSLT 2.0 pipeline (MIT, from github.com/Schematron/schematron), used by the compile script.
- `npm run ems:compile-schematron` writes `server/nemsis/schematron/*.sef.json` (national EMS/DEM/State and Illinois 3.5.0, about 15 MB, 0.5 MB gzipped; committed so Render needs no compile step). Rerun it whenever a `.sch` file changes.
- `npm run ems:smoke-xml` checks both engines against the public pre-test files.
- **Finding:** the Illinois 3.5.0 Schematron has a rule that calls `matches()` on an element that can repeat (for example two values `BS` and `DO`), and Saxon raises XPTY0004 on some 3.5.1 files. Stage 1.1 must catch this per file and report it as an Illinois-rule problem instead of failing the whole check. Worth telling IDPH (Kelly) when she sends the 3.5.1 file.

## Pre-test coverage report (Stage 0.4)
`pretest-coverage.md` lists every numbered element the pre-test cases use and whether the chart has a place for it (ON FORM / AUTO / MISSING, with the plan stage that fills each gap). Regenerate with `npx tsx scripts/ems/build-field-map.mts` (also rewrites `illinois-351-field-map.md`). Re-run after any change to the chart screens.

## XML export and checks (Stages 1 and 2, built 2026-12-09)
- `server/modules/emsNemsisXml.mjs` writes the EMSDataSet by walking `server/nemsis/emsStructure.generated.json` (rebuild with `node scripts/ems/build-nemsis-structure.mjs` if the XSDs change). Empty Required elements become Not Recorded (`7701003`); stored `77xxxxx` / `88xxxxx` codes become NV / PN attributes; local times get the UTC offset; city names become GNIS codes. Software identity in the EMS and DEM files is Creator `Fire Ultimate HQ`, Name `Fire Ultimate`, Version from `package.json` (currently `2.1.2`).
- `server/nemsis/gnis-cities.generated.json` comes from `node scripts/ems/build-gnis-cities.mjs` (Census 2023 Gazetteer, public domain).
- `server/modules/emsNemsisValidate.mjs` checks XML (XSD, national Schematron, Illinois Schematron, optional pre-test rules) in a short-lived child process. Tests: `emsNemsisValidate.test.mjs` (all pre-test files) and `emsNemsisXml.test.mjs` (round trip of the 5 EMS cases).
- `POST /api/ems/reports/:id/validate` feeds the Review tab "NEMSIS File Check".

## Illinois must-pass rules (Step 3.3, built 2026-12-10)
- `server/modules/emsIllinois.mjs`. For Illinois departments (EMS Settings state IL) the export adds the custom element "Illinois EMS System Number" (eCustomConfiguration in the Header, eCustomResults in each record, value = the EMS System picked on EMS Settings > Agency) and sends each unit's **IDPH Vehicle #** (EMS Settings > Units) as eResponse.13. eResponse.01 always comes from settings. A blank ePatient.25 Sex is already sent as Not Recorded (the IDPH memo allows it).
- The File Check adds app messages for Fatal settings problems (agency ID not on the IDPH list, Agency Number different from the IDPH Agency ID, no EMS System) and units with no valid IDPH vehicle number. Fatal Schematron results start with "Fatal (IDPH rejects the whole file)".
- The Illinois Schematron is now `illinois/IL_v3.5.1_FireUltimate.sch`, a working copy of the 3.5.0 file changed to match the 3.5.1 list. Differences and notes for IDPH: `illinois/rules-3.5.1-vs-3.5.0.md`.

## Stage 5 (2026-12-10)
- `node scripts/ems/build-nemsis-elements-xsd.mjs` builds `src/ems/nemsisElementsXsd.generated.ts` from the local XSDs (no network). `nemsisElement()` uses the web dictionary first, then this one.
- Repeating groups are edited as cards (`src/pages/ems/EmsRowGroups.tsx`, `EmsRowGroup` in `emsForm.ts`); rows may hold rows up to three levels (labs > images > waveform file).
- Old flat protocols, other-agency and crew-safety answers move into rows on load (`migrateFlatRows`).
- Files attach as base64 (250 KB each) and export without the `data:` prefix.
- Crew from the schedule: `GET /api/ems/schedule-crew?unit=&at=` (`server/modules/emsScheduleCrew.mjs`). Read only; same day rules as Personnel > Schedule.
- Coverage: `npx tsx scripts/ems/build-field-map.mts` (EMS 396 used, 380 on the chart, 16 automatic, 0 missing).

## Crescent-Iroquois department (Step 6b.1)
1. Create: `npm run tenant:create -- --slug ciems --name "Crescent-Iroquois EMS" --hostname ciems.staging.fireultimate.app --status trial --adminUsername <name> --adminPassword <temp>` (needs the staging `DATABASE_URL` in `.env.server`).
2. Agency settings: `node --env-file=.env.server ./node_modules/.bin/tsx scripts/ems/seed-ems-agency.ts --slug ciems --agencyId 6773 --system 0746 --name "Crescent-Iroquois EMS" --state IL` (only fills an empty department; `--force` overwrites the agency fields).
3. The wildcard CNAME `*.staging.fireultimate.app` already routes the host. Check `https://ciems.staging.fireultimate.app/api/tenant/context`.
4. Other Agencies at Scene list: EMS Settings > Other Agencies.
