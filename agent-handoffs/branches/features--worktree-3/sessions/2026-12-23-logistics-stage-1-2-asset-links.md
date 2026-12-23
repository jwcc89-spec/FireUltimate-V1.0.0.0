# 2026-12-23 — Logistics Stage 1.2 asset links (no schema)

Operator said go on the no-schema route.

## What changed
- An item is linked to an apparatus when its Location is that apparatus's unit ID. No server, schema, or auth change.
- Kits and Equipment: Location choices are labelled (Apparatus) or (Station); new Linked Apparatus column; hint under Location.
- Assets > Hose and Assets > SCBA are built: the Equipment List filtered by type; Add pre-fills the type.
- Assets > Apparatus: Linked Items panel lists kits and equipment per unit.
- Helper and test: `src/pages/assets/assetLinks.ts`, `assetLinks.test.ts` (added to `npm test`).
- Canvas 1.2 card, Decided row, and callouts updated; README row updated.

## Verified
- `npm run lint` and `npm run build` pass. New tests pass. Two existing tests fail locally only because they need a local Postgres (ECONNREFUSED 5432).

## Not done
- Weblink not republished: agents cannot write the store bundle. Operator republishes from the live file.

## Next
- Operator Stage 1.2 click-check on cifpdil staging.
