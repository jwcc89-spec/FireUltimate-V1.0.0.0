# 2026-12-23 — 14.1 EMS|MC billing research (NEMSIS/compliance)

## What changed
- New `docs/ems/emsmc-billing-research.md`: what EMS|MC needs (from public bid documents), what Fire Ultimate already has, what to build, and 8 questions for the operator to ask EMS|MC.
- Canvas repo copy: 14.1 Done, new step 14.2 (billing hand-off, waits on EMS|MC answers), 14b.1 Next, timeline and Still open rows updated. README row updated.

## Not changed
- No app code, schema, migration or auth. No contact with EMS|MC.
- Live canvas weblink not republished: no canvas publish tool in this session. It was already one phrase behind from 12-22.

## Next
- 14b.1 Physio cloud research, after operator go. Republish the canvas when a session has the tool.

## Later the same day (operator approved the full batch)
- Logged the EMS|MC contact-form request in `docs/ems/correspondence.md`.
- 14b.1 done: `docs/ems/physio-lifenet-research.md` (Stryker LIFENET; 6 questions). New step 14b.2 waits on answers.
- 15.1 built: "No delays" box in Incident > Delays (`src/ems/noDelays.ts`, `NoDelaysToggle` in `EmsSummaries.tsx`).
- 15.2 built: Required Fields pill in the chart header (`src/ems/requiredOnly.ts`, `EmsReportFormPage.tsx`). Keeps filled fields visible.
- Lint, build pass. `npm test` 382/384; the 2 failures are local Postgres (ECONNREFUSED 5432).
- No schema, migration or auth change. Canvas weblink still not republished (no tool).
