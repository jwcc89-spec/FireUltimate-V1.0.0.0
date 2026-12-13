# Active Context Snapshot (feature/ui-changes-NEMSIS)

**Keep this file short.** Finished history goes in `ACTIVE_CONTEXT_ARCHIVE.md`; session detail in `sessions/`.

## Tip
- Branch `feature/ui-changes-NEMSIS`; merge to `submenu/neris-golive-cifpd` (staging cifpdil / kankakee).
- NERIS EMS-look Stages 1–3 built. Latest: Person → Add Person “Same as Incident” uses the same Ct-safe address helpers + Census gap fill as Location. Ambulance unit-type-after-select remains parked.

## Next
- Plan: [NERIS report — EMS look and layout](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/b083a835-5aeb-4b3d-a283-c41b6ec6b7f7) — repo copy `docs/plans/canvases/neris-ems-look-plan.canvas.tsx`
- **Next:** Operator re-check Person → Add Person → Same as Incident (Navaho Ct → not CT). Then Stage 4. Wait for operator go.
- **Parked:** Resources — selecting Ambulance 1/2 shows type in the unit dropdown but Unit Type field stays empty (engines OK). Hand to a focused agent later.

## Hard rules
- Operator tests on cifpdil / kankakee staging. No screenshots or videos.
- No Prisma schema / migration / auth changes without approval. NERIS export payload unchanged.
- Tenant isolation; 24h time; no secrets in `payloadJson`; demo tenant persistent.
- Do not change EMS files; reuse EMS CSS classes scoped to the NERIS report. Scope: NERIS report form only.
- One stage per batch: lint + build, merge to `submenu/neris-golive-cifpd`, click-check before the next.
- Prefer narrow fixes with unit tests; do not broaden subgroup/search behavior without locking location_use.
- End responses with **Agent used for this response:** and the model actually used.

## Open decisions
- None. See canvas 'Parked & future'.
