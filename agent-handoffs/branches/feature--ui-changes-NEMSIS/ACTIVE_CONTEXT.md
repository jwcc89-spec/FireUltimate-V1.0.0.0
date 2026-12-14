# Active Context Snapshot (feature/ui-changes-NEMSIS)

**Keep this file short.** Finished history goes in `ACTIVE_CONTEXT_ARCHIVE.md`; session detail in `sessions/`.

## Tip
- Branch `feature/ui-changes-NEMSIS`; staging merge target `submenu/neris-golive-cifpd`.
- NERIS EMS-look plan **completed** December 13, 2026 (America/Chicago). Stages 1–7.10 passed staging. Plan archived at `docs/completed/neris-ems-look-plan.canvas.tsx`.
- **On production December 14, 2026:** PR [#68](https://github.com/jwcc89-spec/FireUltimate-V1.0.0.0/pull/68) (staging `@ a1ce93a`) and PR [#69](https://github.com/jwcc89-spec/FireUltimate-V1.0.0.0/pull/69) (Fire Ultimate HQ public pages) merged to `main`. Migrations applied on production Neon (operator).

## Next
- Operator: Crescent production smoke click-check on `https://cifpdil.fireultimate.app` (data integrity: Incidents, NERIS queue list only, Schedule, Department Details, CAD — not a NERIS form). Report pass/fail.
- Parked leftovers (queue EMS style, FR detail, export detail, shared report frame): [backlog integration plan](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/f0c37ac5-609e-4a27-af2b-c337ad901635) → tab "Parked from other plans".
- Further NERIS form work: new branch from current staging tip; do not reopen this plan.

## Hard rules
- Operator tests on cifpdil / kankakee staging for new work; production smoke only after a release. No screenshots or videos.
- No Prisma schema / migration / auth changes without approval. NERIS export payload unchanged.
- Tenant isolation; 24h time; no secrets in `payloadJson`; demo tenant persistent.
- End responses with **Agent used for this response:** and the model actually used.

## Open decisions
- None for this branch. Optional later: Twilio brand DBA name → "Fire Ultimate HQ".
