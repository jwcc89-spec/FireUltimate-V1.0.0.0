# Kelly Rotation UI polish (2026-12-10)

## What changed
- `KellyRotationEditor.tsx`: section captions, collapsed Kelly Settings summary, checkbox toggles, status pills, styled selects/inputs matching department editor patterns, framed/sticky-header rotation table.
- `App.css`: kelly-* layout and table chrome.

## Verification
- `npm run lint`, `npm run build` — pass.
- `npm test` — 203 pass; 2 expected local Postgres failures (sign-in, fire recovery).

## Still next
- Operator click check step 1.4 on cifpdil staging (Kelly Batch 1).