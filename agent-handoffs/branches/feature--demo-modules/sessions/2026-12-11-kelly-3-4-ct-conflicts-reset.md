# 2026-12-11 — Kelly 3.4: CT in day block, seat conflicts, staging reset

Branch: `feature/demo-modules` · Code `04c4504` · Handoff `70c62af` · Staging merge `47e8286` · No schema / migration / auth.

## Click-check findings fixed
- Day block Car6 after Heid CT 07:00–19:00 showed only `HEIA 19:00–07:00` (missing open piece); Kelly Day slot not split.
- Wulff could double-book into Car6 via qualification “Place in seat”.
- Heid blocked from his own 19:00–07:00 because Kelly counted as all-day.
- Vacation remove leaving seat open: parked (operator OK).

## Built
- Day block fills unheld hours on split seats; Kelly CT slots show CT + open remainder (fill = another CT).
- Conflicts before qualification prompt (apparatus, override rows time-aware, pending trades). Message: `[user] already on [apparatus], remove or segment first`.
- Staging reset: `POST /api/schedule/staging-reset` + superadmin button; gated host/demo/role; clears days/trades/overrides.
- Apparatus override hover text. Unit tests for shared Kelly slot.

## Verified
- lint/build OK; npm test 279/281 (2 known). Merged to staging (not FF — NEMSIS tip under merge).

## Next
- Operator re-check on kankakee (Heid/Wulff scenario + reset button).
