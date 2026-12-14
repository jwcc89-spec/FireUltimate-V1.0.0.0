# 2026-12-14 — Batch A + vitals polish (NEMSIS/compliance)

## Outcome
Batch A chart work shipped and click-tested on staging. Canvas Next is **11.6** (Batch B). Stage 12+13 migration draft is in `docs/plans/migration-drafts/` — not applied.

## Done this session
- Batch A: patient tab (gender buttons still export ePatient.13, height, county lookup, country from state), time-then-date + order warnings, required vitals + per-box UTO + stroke share, signature rules, loaded miles, non-crew, settings Required Vitals tab.
- Click fixes: weight lbs-first/half-width + height spacing; Work-Related supervisor name/phone; required vital field dots and conditional required sets; Patient signature names from Patient tab.
- Pain Type → Numeric / Wong-Baker Faces / FLACC; Faces replaced with SVG Wong-Baker faces after operator feedback.
- Vitals UI: AVPU/Side/Position visual pickers; PTA clears time and sorts before At Patient; colorful larger category tiles; Now button kept visible; duplicate ECG label removed.

## Still for operator
- Approve/apply Stage 12+13 migration draft (Neon backup, staging first) before Batch C.
- Confirm infant (<1) / pediatric (<15) scoring cutoffs if different from what shipped.
- Continue Batch B after saying "go".

## Tip
Staging merges of `NEMSIS/compliance` through Now-button fix (`f7f9e82` / staging merge `f7f9e82` line). Click tests only on ciems (or cifpdil) staging.
