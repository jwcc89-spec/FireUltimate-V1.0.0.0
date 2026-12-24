# 2026-12-24 — IDPH sender (8.2 + 8.3), 9.3 review, rollout checklist

- Kelly sent the IDPH login (user `IL-6773-a`, system 0746, biospatial `https://data.biospatial.io/NemsisWsService/?wsdl`). Password never written to the repo; production Render env only (operator decision). No test service at IDPH.
- 8.2/8.3: `server/modules/emsSubmit.mjs` (SOAP per `docs/ems/nemsis-3.5.1/wsdl/NEMSIS_V3_core.wsdl`), queue on lock, worker started from `server/neris-proxy.mjs`, routes `/api/ems/submissions*` (ems.manage checked in the route), EMS Settings > State Submission. Env: `IDPH_NEMSIS_MODE` off/check/live, `IDPH_NEMSIS_URL`, `IDPH_NEMSIS_ACCOUNTS` JSON by slug. Department switch `submission { enabled, startDate }` in EMS settings JSON. No schema change (EmsSubmission table existed since 8.1).
- Operator approved one QueryLimit login check when they say so. Organization value unknown; ask Kelly.
- 9.3: Patient Lookup moved to `POST /api/ems/patients/search`; Destination address kept; SSN stays as is (Option B). Click-checks passed.
- Rollout: `docs/ems/production-rollout-checklist.md`.
