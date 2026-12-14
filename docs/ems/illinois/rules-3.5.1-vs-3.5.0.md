# Illinois rules: 3.5.1 list vs the 3.5.0 Schematron

Compared 2026-12-10 (Step 3.3). Sources:
- `IL_v3.5.1_State_Rules.pdf`: the IDPH 3.5.1 rules list Kelly sent 2026-12-10 (201 rules, plain language, no `.sch`).
- `IL_v3.5.0_20231120.sch`: the newest Illinois Schematron IDPH publishes (written for 3.5.0).

Both have the same rule numbers (1 to 201, no 34, plus 106.1 and 109.1). Fatal rules (whole file rejected): 1, 2, 3, 199, 200.

## Differences

| Rule | Element | 3.5.0 Schematron | 3.5.1 list | What we do |
| --- | --- | --- | --- | --- |
| 1 | dAgency.01 | 4 digits | On the IDPH agency list | App check against `server/nemsis/illinois-agency-ids.json` (from `ems-agency-numbers.json`) |
| 3 | eResponse.01 | eResponse.01 = dAgency.01 | Says "eAgency.01" (typo for eResponse.01) | Export always takes eResponse.01 from EMS Settings |
| 51 | ePatient.07 | Error | Warning | Working copy: Warning |
| 53 | ePatient.09 | Warning | Error | Working copy: Error |
| 55 | ePatient.14 | Value required (PN fails) | Value or any PN | Working copy: accepts PN |
| 149 | eMedications.04 | Required for every medication | Not required when given before this unit's care (eMedications.02 = Yes) | Working copy: same exception |
| 150 | eMedications.05 | Required for every medication | Same exception as 149 | Working copy: same exception |
| 200 | eCustomResults.01 | `matches()` on a repeating element (XPTY0004 when it has two values) | Four-digit value present | Working copy: checks each value |
| 39, 42 | eTimes.09, eTimes.11 | Error | No level printed | Left as Error |

## Working copy

`IL_v3.5.1_FireUltimate.sch` is the 3.5.0 file with only the changes above. The NEMSIS File Check runs it
(`npm run ems:compile-schematron` builds `server/nemsis/schematron/illinois-ems.sef.json`). Replace it with the IDPH file
when IDPH publishes a 3.5.1 Schematron.

## Worth telling IDPH (Kelly)

- Rule 3 says eAgency.01; there is no such element (should be eResponse.01).
- Rule 200 in the 3.5.0 `.sch` fails in Saxon (XPTY0004) when eCustomResults.01 repeats, for example a record with another custom element that has two values.
- Rules 39 and 42 have no alert level in the PDF.
