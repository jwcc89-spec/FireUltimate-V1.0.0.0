# Active Context Snapshot (feature/ui-changes-NEMSIS)

**Keep this file short.** Finished history goes in `ACTIVE_CONTEXT_ARCHIVE.md`; session detail in `sessions/`.

## Tip
- Branch `feature/ui-changes-NEMSIS`; merge to `submenu/neris-golive-cifpd` (staging cifpdil / kankakee).
- NERIS EMS-look Stages 1–6 passed staging click-check (Dec 13). Stage 7 (seven Stage 6 findings) built in one batch Dec 13: CAD time parse + one-row call times, regular-user unit add (skip incident copy), 00:00:00 placeholder, dropdown white space (shared component, app-wide), ZIP magnifier (Census + county), Populate from schedule (`GET /api/neris/schedule-crew`). Ambulance unit-type-after-select parked.

## Next
- Plan: [NERIS report — EMS look and layout](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/b083a835-5aeb-4b3d-a283-c41b6ec6b7f7) — repo copy `docs/plans/canvases/neris-ems-look-plan.canvas.tsx`
- **Next:** Step 7.7 — operator click-checks Stage 7 on kankakee staging. Do not start new form work until they report pass/fail.
- **Parked:** Resources — Ambulance 1/2 unit type shows in unit dropdown but Unit Type field empty after select (engines OK).
- **Notes:** Old drafts with 15:30:13 call times are repaired on open (only that exact fallback). Two `npm test` cases need local Postgres (ECONNREFUSED 5432) and fail in cloud VMs without a DB.

## Hard rules
- Operator tests on cifpdil / kankakee staging. No screenshots or videos.
- No Prisma schema / migration / auth changes without approval. NERIS export payload unchanged.
- Tenant isolation; 24h time; no secrets in `payloadJson`; demo tenant persistent.
- Do not change EMS files; reuse EMS CSS classes scoped to the NERIS report. Scope: NERIS report form only.
- One stage per batch: lint + build, merge to `submenu/neris-golive-cifpd`, click-check before the next.
- Prefer narrow fixes with unit tests; grep all sibling copy paths (Location + Person) when changing address parse.
- End responses with **Agent used for this response:** and the model actually used.

## Open decisions
- None. See canvas 'Parked & future'.
