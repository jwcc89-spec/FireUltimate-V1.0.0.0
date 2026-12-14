# Session Note — 2026-12-09 — NEMSIS compliance plan design

**Agent:** Claude Opus 5.5. **Branch:** `NEMSIS/compliance`. **Code changes:** none (docs + plan only).

## Operator answers
- Full path (XML, validation, TAC, IDPH, live monthly submit, HIPAA). Validation inside FireUltimate on the server. Automatic IDPH submission.
- BAAs not started. Target 2026-12-24 (depends on NEMSIS/IDPH replies). Kelly/IDPH no reply yet.
- Test agency: Crescent-Iroquois EMS, IDPH agency ID 6773 (no contract; signs once state approves). Kankakee ID unknown.
- Pre-Testing Package added at `docs/ems/nemsis-pretesting/`.

## Findings used in the plan
- Package `.sch` files hold only 2 pre-test rules each (XSLT 2.0). Official XSDs + full national Schematron (3.5.1.251001CP2) and Illinois Schematron are separate downloads.
- STATE-1 case requires StateDataSet import incl. 3 custom elements (eHistory.904, eDisposition.21, dFacility.01).
- Coverage: EMS test cases use 396 elements, chart captures 267; DEM case uses 153 elements, ~none captured.
- Render runs Node only (no Java); no XML libraries in package.json → proposed xmllint-wasm + saxon-js/xslt3 (needs approval).

## Output
- Canvas `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx` (Stages 0–10), registered in `docs/plans/canvases/README.md`.

## Next
- Stage 0.1 (official files), then 0.2–0.4. Wait for "go" and package approval.
