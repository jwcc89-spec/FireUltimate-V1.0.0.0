# Session: NERIS Edit Fields follow-up

- Date: 2027-01-01 (America/Chicago)
- Branch: `NEMSIS/compliance`
- Agent: Auto

## What changed
- Steps 1–4 of `docs/plans/canvases/neris-edit-fields-plan.canvas.tsx`: unit and Risk Reduction Edit Fields, plus dropdown or buttons for NERIS pick lists.
- Staging README conflict in `docs/plans/canvases/README.md` was resolved: NERIS Edit Fields kept this branch’s progress; the sprint row kept staging’s January 1 evening republish note.

## What was verified
- Starter tests: 23 passing.
- `npm run lint`, `npm run build`, and `npm test`: 518 pass, 2 known local-Postgres failures.
- Merged to `staging/staging-checks`. No migration.

## Click-check result
- Not run yet. Operator list is on the plan Click-check tab. Kankakee has no NERIS entity ID, so do not test export there.

## Known gaps
- Plan stays open until the click-check passes.
- Per-unit Staged time still is not exported (`stagedTime` vs `stagingTime`).
- Fire, Exposures and Rescues/Casualties send, and the NERIS 1.6 list, still wait on a sprint plan update.
- B1 and B2 are not started. After the click-check, next is B1 then B2.
