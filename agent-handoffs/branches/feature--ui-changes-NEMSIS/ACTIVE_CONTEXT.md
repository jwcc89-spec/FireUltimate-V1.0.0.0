# Active Context Snapshot (feature/ui-changes-NEMSIS)

**Keep this file short.** Finished history goes in `ACTIVE_CONTEXT_ARCHIVE.md`; session detail in `sessions/`.

## Tip
- Branch `feature/ui-changes-NEMSIS`; merged to `submenu/neris-golive-cifpd` (staging cifpdil).
- NERIS EMS-look Stages 1–3 built. Stage 3 click-check mostly passed; polish batch: legend removed, Risk Reduction Copy from Person, Resources one-line modes, matrix removed, MVC EMS restyle.

## Next
- Plan: [NERIS report — EMS look and layout](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/b083a835-5aeb-4b3d-a283-c41b6ec6b7f7) — repo copy `docs/plans/canvases/neris-ems-look-plan.canvas.tsx`
- **Next:** Operator click-check Stage 3 polish on cifpdil staging. Then Stage 4. Wait for operator go.

## Hard rules
- Operator tests on cifpdil staging. No screenshots or videos.
- No Prisma schema / migration / auth changes without approval. NERIS export payload unchanged.
- Tenant isolation; 24h time; no secrets in `payloadJson`; demo tenant persistent.
- Do not change EMS files; reuse EMS CSS classes scoped to the NERIS report. Scope: NERIS report form only.
- One stage per batch: lint + build, merge to `submenu/neris-golive-cifpd`, click-check before the next.
- End responses with **Agent used for this response:** and the model actually used.

## Open decisions
- None. See canvas 'Parked & future'.
