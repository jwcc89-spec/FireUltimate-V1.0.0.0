# CMS ground ambulance service levels — DRAFT for confirmation (plan step 15.4)

Updated: 2026-12-23 (America/Chicago). Shown in ePCR Settings > Billing. Code: `src/ems/cmsServiceLevels.ts`.

**Status:** draft. The operator, a department biller, or EMS|MC confirms these rules before the chart suggests a CMS Service Level (ePayment.50). The suggestion will show its reason, an admin can accept or change it, and a level an admin already set is never overwritten.

## Sources

- 42 CFR 414.605 Definitions (eCFR, current through 2026-12-15; ALS2 list amended 2024-12-09): https://www.ecfr.gov/current/title-42/chapter-IV/subchapter-B/part-414/subpart-H/section-414.605
- HCPCS ground ambulance base codes A0426–A0434 (Medicare Benefit Policy Manual, Chapter 10).

## Levels

| ePayment.50 | HCPCS | When it applies |
| --- | --- | --- |
| BLS (2650007) | A0428 | Transport with BLS care only, not an emergency response. |
| BLS, Emergency (2650009) | A0429 | BLS transport after an emergency response: responding immediately to a 911 call or the local equivalent. |
| ALS, Level 1 (2650001) | A0426 | Transport with an ALS assessment by ALS personnel or at least one ALS intervention, not an emergency response. |
| ALS, Level 1 Emergency (2650003) | A0427 | ALS1 after an emergency response. An ALS assessment counts only when the dispatch information called for an ALS crew. |
| ALS, Level 2 (2650005) | A0433 | Transport plus (a) at least three IV push/bolus or continuous-infusion medication administrations, not counting crystalloid, hypotonic, isotonic or hypertonic solutions (dextrose, normal saline, Ringer's lactate), or (b) at least one ALS2 procedure. |
| Specialty Care Transport (2650015) | A0434 | Interfacility transport of a critically ill or injured patient needing care beyond paramedic scope. |
| Paramedic Intercept (2650013) | A0432 | Paramedic services from an agency that does not transport, only where 42 CFR 410.40(d) allows. |

**ALS2 procedures (any one):** manual defibrillation or cardioversion, endotracheal intubation, central venous line, cardiac pacing, chest decompression, surgical airway, intraosseous line, prehospital blood transfusion (added 2024).

**ALS intervention** (for ALS1): a procedure that state and local law require ALS personnel to do. In Fire Ultimate, an item whose "Levels allowed" on the Pick Lists excludes EMR and BLS.

## How the chart suggests a level (built 2026-12-23, `suggestCmsLevel` in `src/ems/cmsServiceLevels.ts`)

1. No transport by this unit → no suggestion (Medicare has no treat-and-release ground level).
2. Any ALS2 procedure charted (Region VII list: Defibrillation when manual, Synchronized Cardioversion, Endotracheal Intubation, Transcutaneous Pacing, Needle Decompression, Needle Cricothyrotomy, IO Access) → ALS2.
3. Three or more medication administrations by IV/IO (push, bolus or infusion), not normal saline or dextrose → ALS2. The same medication given three times counts as three.
4. Any ALS-only procedure or medication, or an ALS crew member on the chart (ALS assessment: AEMT, EMT-Intermediate, Paramedic or Critical Care Paramedic) → ALS1. Emergency when Response Mode to Scene (eResponse.23) was Emergent, Emergent Downgraded, or Non-Emergent Upgraded.
5. Otherwise BLS, Emergency or not by response mode.

Defibrillation never suggests ALS2 by itself (AED and manual shocks share one item); the card adds a note to check for a manual shock. Treatments given before this unit's care or by another unit are not counted. Billing staff see the card in Billing > Payment and can apply the level or pick another.

## Operator answers (2026-12-23)

1. Yes: an ALS assessment alone counts as ALS1.
2. Response mode decides emergency.
3. Not sure. For now Defibrillation only adds a note.
4. Not sure; the suggestion shows on every chart and will be tested later.

## Questions for the operator / biller (asked 2026-12-23)

1. Does the department bill an ALS assessment alone as ALS1 (needs the dispatch to call for ALS)? Which dispatch information shows that?
2. How should "emergency response" be decided: eResponse.23 Response Mode to Scene = Emergent, or the 911 call type?
3. Defibrillation: crews chart AED and manual shocks with the same procedure today. Should there be a separate "Manual Defibrillation" item so an AED shock does not suggest ALS2?
4. Should the suggestion run for every transport, or only charts QM marked billable?
