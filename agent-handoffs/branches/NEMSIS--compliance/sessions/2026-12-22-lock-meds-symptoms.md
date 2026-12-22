# 2026-12-22 — Lock: medications required, eSituation.10 PN

## Request
Completed reports failed NEMSIS check: Current Medications missing, and eSituation.10 “pertinent negative should have a value”.

## Cause
- Illinois Rule 116 needs eHistory.12 or a PN when patient contact is made. History Medications was not a Lock required item.
- The chart offered Symptom Not Present (8801031) as if it were a symptom. Export wrote `xsi:nil` PN. National rule 6 wants the ICD-10 code plus PN.

## Fix
- Current Medications required on patient contact (RxNorm or None Reported). UTO exports Unable to Complete.
- Symptom Not Present removed from the symptom lists. New field Symptoms Assessed, Not Present. Old charts that stored 8801031 alone export Not Applicable.

## Verify
- `npm run lint`, `npm run build`
- Targeted: emsForm, emsClinical, emsLayout, emsNemsisXml, emsNemsisValidate — 69 pass
