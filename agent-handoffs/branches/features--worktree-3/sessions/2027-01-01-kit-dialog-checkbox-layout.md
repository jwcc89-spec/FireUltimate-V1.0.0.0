# 2027-01-01 — Kit dialog checkbox layout

Operator said the C0 click-checks passed, and sent a screenshot of Add Kit: the Drug box and Sealed kit boxes sat above their wording, side by side.

## Cause
The kit dialog body is a two-column grid. Grid labels stack their children, and the grid also stretches every input to full width. The two checkbox labels landed in neighboring cells, so each box floated above its wrapped text. The seal hint then sat in the empty cell beside Signers.

## Fix
- Drug box, Sealed kit, Signers, and the seal hint now sit in one full-width block.
- Each checkbox stays on the first line of its wording.
- Styles are in `src/pages/checklists/checklists.css`, not `src/App.css`.
- No schema, migration, auth, or shared-file change.

## Verified
- Lint and build passed. Tests 497 of 499; the two failures are the known local Postgres ones.
- A local preview of the dialog markup with the built CSS showed each checkbox beside its wording.
- Operator click-checked staging January 1: all checks passed.
