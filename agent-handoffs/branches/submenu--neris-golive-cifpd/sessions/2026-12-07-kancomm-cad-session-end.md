# Agent Handoff Note

## Session metadata
- Date (America/Chicago): 2026-12-07 evening
- Agent type: Cloud
- User request focus: KANCOMM CAD parsing for Kankakee, then session-end docs
- Working branch at end: `submenu/neris-golive-cifpd` (tip `3fae252`)

## Work completed
- PR #61: Occupancy column, ICOMM/KANCOMM profile, parser, one Draft per dispatch number. Crescent path unchanged when profile is ICOMM.
- PR #62: HTML-only emails reduce to dispatch text (text/plain still wins when present).
- PR #64: Bodies with dispatcher notes between the address line and `[CAD KB211]` parse. Notes save on the incident. `***date***` markers and a trailing phone after the bracket are ignored.
- PR #65: Raw Email red text is the saved ingest result. **Reprocess with current rules** calls `POST /api/cad/emails/:id/reprocess`.
- Operator confirmed Incident Parsing Preview looks correct for a notes-style email (Sherwin Williams, `2026-00007426`).

## Decisions
- Dispatch number `2026-########` is the match key. Incident number is `yy-########` (`26-00007418`).
- KB211 is the call sign used only to pick Kankakee’s line. It is not a unit and is not written into notes.
- `ALARM:FIRE` becomes Fire. Occupancy is the place name (EDISON SCHOOL, SHERWIN WILLIAMS KANK).
- Updates may change mapped fields. Create incidents for all types. Allow the whole `@kankakeecountyil.gov` domain.
- Profile lives in `incidentNumberExtractJson` (`dispatchProfile`, `kancommCallSign`). No extra CadParsingSettings column.

## Verification
- `npm run lint` and `npm run build` passed on each PR.
- CAD unit tests covered short jammed/spaced bodies, the HTML Kankakee sample, and the notes body.
- CI was green on #64 and #65 before merge.

## Open issues
- Staging Neon may still be missing `Incident.occupancy`. Symptom: Incidents page says “Unexpected incidents list error.” Migration file: `prisma/migrations/20261207180000_add_incident_occupancy/migration.sql`. Checksum `5d5d6510e1bd27b07f4385e80f25014cbabbb50eaf8d498880770acb622937bb`.
- Old Raw Email rows keep the failure stamped at arrival until someone clicks Reprocess.
- Trailing callback phone is not stored.
- Header label parsing (Subject / Date) was discussed and left for later.

## Next agent should do this first
1. Read this note and the KANCOMM canvas. Do not restart the parser.
2. If the operator says Incidents is still red, walk them through the Neon occupancy migration only.
3. After they Reprocess, confirm one Draft per dispatch number and that Crescent ICOMM preview is unchanged.
4. Do not start callback-phone or header-label work unless they ask.

## What the user should test
1. Hard-refresh `https://kankakee.staging.fireultimate.app`.
2. If Incidents is red, run the occupancy SQL on staging Neon (see the chat from this session or the migration file).
3. Admin Functions → Dispatch Parsing Settings → Raw Email → expand an old failed row → **Reprocess with current rules**.
4. Open the matching incident and confirm type, address, occupancy, number `26-########`, and notes.
