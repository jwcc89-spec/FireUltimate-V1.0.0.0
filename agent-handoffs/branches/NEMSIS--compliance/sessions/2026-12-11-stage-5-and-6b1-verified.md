# 2026-12-11 Stage 5 Follow-ups and Step 6b.1 Verified

- **Follow-ups built & verified:** EMS Settings > Other Agencies list (name, ID, service type) feeding the chart's Other Agencies at Scene dropdown; Medication/Procedure Given By + Role not required when "by another unit" is Yes; Reperfusion Checklist added to Cincinnati and RACE stroke scale panels (saved on Record in Vitals).
- **Step 6b.1 (`ciems.staging.fireultimate.app`) verified:** Created via `npm run tenant:create`, seeded via `scripts/ems/seed-ems-agency.ts` (IDPH agency 6773, EMS System 0746, Crescent-Iroquois EMS), superadmin added via `scripts/create-superadmin.ts`.
- **Operator staging click tests (2026-12-11):** Parts A (6b.1 ciems staging + tenant isolation), B (Other Agencies list), C (Role rule), D (Reperfusion on stroke scales), and E (full Stage 5: 5.1 + 5.2) all passed.
- **Next:** Stage 6 (Step 6.1 — test department and comparison script).
