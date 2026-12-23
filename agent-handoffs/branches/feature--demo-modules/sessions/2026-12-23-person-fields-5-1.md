# Session: Shared foundations 5.1 person-field table; phone Messages

- Date: 2026-12-23 (America/Chicago)
- Branch: feature/demo-modules (staging merged first, no conflicts)

## Done
- Phone plan: Messages is a text-message layout (pick person or group, new message, thread, reply) on the existing /api/messages routes. Open question removed.
- Shared foundations 5.1: read-only code review. Table of every person field (where stored, edited on, read by, proposed master) and four findings are on the Stage 5 tab.

## Main finding
- Account and contact data key on userId. Schedule data (scheduler personnel, Kelly, saved days, trades eligibility, overrides, EMS crew, checklists) keys on the display-name text.
- Proposal: every person link uses userId; name, contact, EMS live in PersonnelDetails; qualifications move to tables in 5.2.

## Bugs found, not fixed
- personnelRename.mjs reads slotSegments[unit] as a flat list; saved days use slotSegments[unit][seat][], so split-shift names are probably not renamed. ||OT|| pairs also skipped.
- Qualification rename moves only the color.

## Next
- Operator reviews the 5.1 table and decides whether to fix the rename gaps now (no schema).

## Verification
- Plan-only. `npm run lint`.
