# 2027-01-01 — NERIS Settings look like ePCR Settings

Lane B, branch `NEMSIS/compliance`. Operator said B1 click checks passed, then asked for Admin Functions > NERIS Reporting to match the current style, with tabs up top like ePCR Settings.

## What changed
- `/admin-functions/reporting` and `/reporting/neris-settings` use the ePCR Settings chrome: back link, page title, `ems-settings-tabs`, and one panel.
- Required Fields, Edit Fields, Custom fields, Narrative Builder, NERIS configuration, and Fire Recovery sit inside that panel.
- Required Fields shows one NERIS section at a time, plus Fire Recovery Billing.

## Verified
- `npm run lint` and `npm run build` passed.
- `npm test`: 532 passed; 2 known local-Postgres failures.

## Click-check
Waiting on kankakee staging after Render is Live.

## Known gaps
- B2 not started.
