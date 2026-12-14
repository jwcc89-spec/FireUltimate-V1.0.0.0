# Active Context Snapshot (feature/ui-changes-NEMSIS)

**Keep this file short.** Finished history goes in `ACTIVE_CONTEXT_ARCHIVE.md`; session detail in `sessions/`.

## Tip
- Branch `feature/ui-changes-NEMSIS`; staging merge target `submenu/neris-golive-cifpd` (kankakee / cifpdil).
- NERIS EMS-look plan **completed** December 13, 2026 (America/Chicago). Stages 1–7.10 passed staging click-check. Ambulance unit-type closed (resolved itself). Plan archived at `docs/completed/neris-ems-look-plan.canvas.tsx`. Remaining parked items live on the backlog plan.

## Next
- Plan archived. Live canvas (historical): [NERIS report — EMS look and layout](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/b083a835-5aeb-4b3d-a283-c41b6ec6b7f7)
- **Next agent goal:** review the NERIS EMS-look code on this branch and decide whether / how those specific changes can land on `main` (do not blindly merge the whole staging lineage).
- Parked leftovers (queue EMS style, FR detail, export detail, shared report frame): [backlog integration plan](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/f0c37ac5-609e-4a27-af2b-c337ad901635) → tab "Parked from other plans".

## Hard rules
- Operator tests on cifpdil / kankakee staging. No screenshots or videos.
- No Prisma schema / migration / auth changes without approval. NERIS export payload unchanged.
- Tenant isolation; 24h time; no secrets in `payloadJson`; demo tenant persistent.
- End responses with **Agent used for this response:** and the model actually used.

## Open decisions
- Whether / how to promote `feature/ui-changes-NEMSIS` NERIS EMS-look work to `main`.
