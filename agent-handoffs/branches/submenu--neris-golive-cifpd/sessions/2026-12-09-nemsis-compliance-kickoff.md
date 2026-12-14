# Agent Handoff Note

## Session metadata
- Date (America/Chicago): 2026-12-09 morning / midday
- Agent type: Cloud (Auto / Composer)
- User request focus: Find NEMSIS compliance docs and start the online registration path (NEMSIS TAC + IDPH); no software build this session
- Working branch: `submenu/neris-golive-cifpd` (tip at session write: `f35da79`)
- Code changes: none

## Starting context
- User asked which doc has steps to become NEMSIS compliant / registered with Illinois.
- Then asked for exact URLs/contacts to apply for NEMSIS TAC Collect Data and IDPH validation/credentials.
- Operator completed: NEMSIS TAC new-vendor account signup, read compliance overview, downloaded v3.5.1 Pre-Testing Package, emailed Kelly Vrablic (IDPH), bookmarked NEMSIS/IDPH pages.
- Pilot named in the Kelly email: **Crescent-Iroquois EMS** (operator clarified: not Crescent-Iroquois Fire Department).

## Work completed (research / guidance only)
- Located primary plan: `docs/plans/ems-ehr-build-plan.md` (approval path + “Later” certification list).
- Shorter copies: `docs/ems/README.md`, status in `docs/integrations.md`.
- Confirmed product state: demo EHR + **draft** `GET /api/ems/reports/:id/nemsis.xml` (`server/modules/emsNemsisXml.mjs`) — not XSD/Schematron validated; no DEM export; no IDPH submit.
- Gave operator:
  - NEMSIS Help Desk → Software Vendors → **user account** (Okta/CTA; not formal compliance application yet).
  - Formal application later: https://nemsis.org/technical-resources/version-3/v3-compliance/nemsis-compliance-application/ (starts **90-day** clock; do not submit until ready).
  - Pre-testing / overview: https://nemsis.org/technical-resources/version-3/v3-compliance/
  - IDPH contact: Kelly Vrablic, `Kelly.Vrablic@illinois.gov`, (312) 636-3624
  - Illinois specs: https://dph.illinois.gov/topics-services/emergency-preparedness-response/ems/prehospital-data-program/illinois-nemsis-specifications.html
- Drafted (and revised) email to Kelly; final send was by the operator (with Crescent-Iroquois EMS as pilot).

## Decisions / clarifications
- “Pilot agency” is informal: first Illinois licensed transport provider used for IDPH test submission. Not required for the first vendor email; helpful when known.
- NEMSIS TAC Collect Data = vendor/software track (no agency required).
- IDPH one-time validation + live credentials = Illinois state track (agency usually in the loop for live submit).
- Do **not** open the formal NEMSIS Compliance Application until pre-testing can finish inside 90 days.
- Next major product step is a **dedicated NEMSIS/IDPH compliance plan** (canvas recommended), then software waves — operator said they may switch to Opus for that plan.

## Verification
- No lint/build/tests (docs/research session only).

## Git status
- Session note + ACTIVE_CONTEXT update only (this handoff). No app code commits from this chat before the handoff files.

## Open issues / blockers
- Waiting on NEMSIS Okta/CTA account provisioning (can take weeks).
- Waiting on Kelly / IDPH reply (process, test portal credentials, 3.5.1 URLs).
- Software gaps block certification: nested EMS XML groups, Not Values, DEMDataSet, XSD + national + Illinois Schematron, compliance web service submit, pre-test cases, HIPAA before real PHI.

## External dependencies
- NEMSIS TAC help desk / account setup
- IDPH Prehospital Data Program (Kelly Vrablic)
- Operator has local Pre-Testing Package zip (not in repo)

## Next steps for next agent
1. Read this note, `docs/plans/ems-ehr-build-plan.md` (“Later” §), `docs/ems/README.md`, `docs/integrations.md` NEMSIS section.
2. If operator asks to plan: create a **NEMSIS Collect Data + Illinois IDPH compliance canvas plan** (waves: valid EMS+DEM XML → Schematron/XSD → pre-test package → TAC apply → IDPH test → live monthly submit → HIPAA). Register in `docs/plans/canvases/README.md`.
3. Do not start formal TAC compliance application in the plan’s early waves.
4. Do not call NEMSIS/IDPH APIs or remove the demo banner until credentials + HIPAA path are approved.
5. Leave KANCOMM/CAD and other open staging items alone unless the operator renames them.

## Notes for user communication
- Operator already did the online kickoff they can do without software.
- Recommended: Opus (or equivalent) builds the compliance canvas plan next; then coding Wave 1.
- Soften/confirm “Crescent-Iroquois EMS” vs Fire Department if IDPH asks which licensed transport provider will submit.
