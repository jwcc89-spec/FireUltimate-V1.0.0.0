# 2026-12-10 — Step 3.3 Illinois must-pass rules

- Operator: earlier click checks all passed.
- Built: `server/modules/emsIllinois.mjs`; export adds "Illinois EMS System Number" (eCustomConfiguration + eCustomResults) for IL departments, eResponse.13 = unit's IDPH Vehicle #, eResponse.01/eRecord always from settings. App checks in the File Check (agency ID on IDPH list via `server/nemsis/illinois-agency-ids.json`, Agency Number = IDPH Agency ID, EMS System picked, valid vehicle number). Fatal Schematron messages are labelled.
- EMS Settings > Units: new "IDPH Vehicle #" column (`units[].stateVehicleNumber` in EmsAgencySettings JSON, no migration).
- Illinois Schematron working copy `docs/ems/illinois/IL_v3.5.1_FireUltimate.sch` (rules 51, 53, 55, 149, 150, 200); comparison in `docs/ems/illinois/rules-3.5.1-vs-3.5.0.md`.
- ePatient.25: the export already writes blank Sex as Not Recorded; test added.
- Tests: `emsNemsisXml.test.mjs` adds a made-up Crescent-Iroquois chart with no Illinois Fatal/Error results, export shape, and settings problems.
- Open: Crescent-Iroquois real vehicle numbers; tell Kelly about rule 3 typo, rule 200 XPTY0004, rules 39/42 levels.
