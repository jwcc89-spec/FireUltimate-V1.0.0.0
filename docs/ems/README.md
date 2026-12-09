# EMS reporting (EHR) research pack

What FireUltimate's EHR is built against. The build plan is [../plans/ems-ehr-build-plan.md](../plans/ems-ehr-build-plan.md).

## Who controls EMS reporting in Illinois
- **IDPH Prehospital Data Program** (Division of EMS and Highway Safety) collects patient care reports.
- Rule: **77 Ill. Adm. Code 515.350**. Licensed providers report every pre-hospital emergency call and inter-hospital transport, at least monthly.
- Both datasets are required: **EMSDataSet** (each patient care report) and **DEMDataSet** (agency demographics).
- Submission: IDPH Secure Data Submission Portal or IDPH web service.
- Version: **NEMSIS 3.5.1** only, since 2026-09-01. The IDPH memo of 2026-06-03 added ePatient.25 Sex and other elements.

## Approval path (after the demo)
1. NEMSIS TAC "Collect Data" compliance testing (repeated every two years).
2. IDPH one-time validation with test records against the Illinois Schematron.
3. IDPH issues submission credentials.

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
- `illinois/`: public IDPH files, downloaded 2026-12-09 from the [Illinois NEMSIS Specifications page](https://dph.illinois.gov/topics-services/emergency-preparedness-response/ems/prehospital-data-program/illinois-nemsis-specifications.html). `IL_v3.5.0_20231120.sch` is the **newest Illinois Schematron IDPH publishes** (schemaVersion `3.5.0.211008CP3_IDPH_20231120`, written for 3.5.0, not 3.5.1; IDPH says 3.5.1 is live since 2026-09-01). Also `3.4.0_IL_2022-03-02.sch` (old), `NEMSISV3.5Datasest_Illinois_20220616.pdf`, `destination-codes.json` (hospital/destination list), `ems-agency-numbers.json` (agency list, includes 6773), `data-consistency-rules.json` / `consistency-rules.json` (rules tables from the page). **Not public:** an Illinois-specific StateDataSet XML and a 3.5.1 Illinois Schematron; requested from IDPH (see canvas Still open). The national `StateDataSet.sch`/`StateDataSet_v3.xsd` are in `nemsis-3.5.1/`.

## Regenerating the NEMSIS dictionary
`node scripts/ems/build-nemsis-elements.mjs` downloads each element in `illinois-351-elements.json` (plus a short extra list in the script) and rewrites `src/ems/nemsisElements.generated.ts`. nemsis.org answers 403 for element numbers that don't exist in 3.5.1.
