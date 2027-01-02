# Agent Handoff Note

## Session metadata
- Date (UTC): 2027-01-01
- Agent type: Cursor Desktop
- Agent name/label: Auto
- User request focus: End-of-session lookup and follow-up notes
- Working branch: NEMSIS/compliance

## Starting context
- Latest known commit at start: 9bfe65f, then staging merge 663012d
- Operator said the Recommended by NERIS click-checks passed.

## Answers recorded this session
- Incident onset date and time are our Core report fields. They start from the incident create form / CAD received time. They are **not** the NERIS call times. NERIS requires Call arrival, Call answered, and Call create. Export uses onset only as a fallback when a call time is blank.
- Onset date is also used as the Fire Recovery run date, the report header date, and the fallback date for Resources unit times and Populate Date.
- ePCR uses its own NEMSIS times (`eTimes.*`) and symptom onset (`eSituation.01`). Those are a separate set. They are not tied to NERIS Incident onset date/time.
- The red number on Resources is our missing-required count. NERIS requires `dispatch.unit_responses` on every incident. Our form treats Primary responding unit ID as required, and each unit also needs personnel and times. The Resources screen is a custom unit card, and `renderNerisField` hides `resource_*` fields. Resources groups are custom, so Edit Fields shows no field list there. Workflows and Required-when cannot target the real unit answers.
- Risk Reduction is a custom screen and is excluded from the normal Edit Fields list, so an admin cannot change required/hidden on those fields. Structure-fire alarm and suppression presence stay required by the NERIS API.
- NERIS Edit Fields can hide, require, and set required-when. ePCR Edit Fields can also choose Dropdown only or up to a set of buttons plus Other. NERIS does not have that yet. See `src/pages/ems/EmsEditFields.tsx`.

## Next agent should fix
1. Resources Edit Fields: show the real unit fields so required, hide, and conditional rules can be set. Keep at least one unit required, because NERIS needs unit responses.
2. Risk Reduction Edit Fields: same hide/required/required-when controls. Do not let an admin turn off a field the NERIS API requires for that incident type.
3. NERIS Edit Fields: add the ePCR dropdown vs buttons layout for pick-list fields.
4. Do not start the Fire / Exposures / Rescues send, and do not start the 1.6 list, until the sprint plan is updated.

## Earlier parked item
- `buildIncidentPayload` never sets `fire_detail`, `exposures`, `casualty_rescues`, or `tactic_timestamps`. Those tab answers are saved and printed, not sent. Operator wants that send later. See `docs/plans/NERIS_N13_SCHEMA_VERSION_FINDINGS.md` item E.

## Verification
- Lookup only this turn. No code change for the follow-up.

## Next steps for next agent
- Read this note and ACTIVE_CONTEXT. Confirm branch `NEMSIS/compliance`.
- Implement the Edit Fields follow-up in one approved batch.
- Staging click-check on `https://kankakee.staging.fireultimate.app`.
- End with Agent used for this response: <model actually used>
