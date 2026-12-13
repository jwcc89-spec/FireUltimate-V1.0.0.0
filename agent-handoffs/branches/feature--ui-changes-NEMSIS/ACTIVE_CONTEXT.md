# Active Context Snapshot (feature/ui-changes-NEMSIS)

**Keep this file short.** Finished history goes in `ACTIVE_CONTEXT_ARCHIVE.md`; session detail in `sessions/`.

## Tip
- Branch `feature/ui-changes-NEMSIS`; merge to `submenu/neris-golive-cifpd` (staging cifpdil / kankakee).
- NERIS EMS-look Stages 1–4 passed staging click-check (Dec 13). Stage 5.1 + 5.2 (autosave + save indicator) built Dec 13, awaiting staging click-check. Ambulance unit-type-after-select parked.

## Next
- Plan: [NERIS report — EMS look and layout](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/b083a835-5aeb-4b3d-a283-c41b6ec6b7f7) — repo copy `docs/plans/canvases/neris-ems-look-plan.canvas.tsx`
- **Next:** Operator click-checks Stage 5.1/5.2 on kankakee staging. Then Stage 5.3 (remove Save button; also revisit the 'Click Save to put it back' notice for reports off the NERIS list).
- **Parked:** Resources — Ambulance 1/2 unit type shows in unit dropdown but Unit Type field empty after select (engines OK).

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
