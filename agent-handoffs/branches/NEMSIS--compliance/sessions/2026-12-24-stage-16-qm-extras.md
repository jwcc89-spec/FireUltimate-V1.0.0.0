# 2026-12-24 — Stage 16 QM extras (16.1 + 16.2)

- 16.1: QM Settings > each review type has "Reviewer can fix on a locked chart" (all / none / pick fields or sections). Saved in QM lists `editFieldsByType` (EmsAgencySettings.detailsJson). Defaults: Documentation all, Billing `ePayment.*`, Clinical none. eRecord.01 and eOther.08 are never editable.
  - Server: `reviewerEditAccess` (emsQm.mjs) — needs ems.qm or ems.qm.clinical; every review on the chart whose type the viewer can see adds its rule. Locked PATCH keeps other keys. History entries read `key = "old" → "new" (Billing review)` via `lockedChangeEntry`.
  - Chart: GET returns `viewerReviewEdit`; the form enables only allowed fields and shows a banner.
  - Locking auto-opens Documentation, so QM holders (admins) can fix any field on locked charts. Opening rules unchanged.
- 16.2: `EmsQmReview.score` Int? (migration `20261224190000_add_ems_qm_review_score`, operator approved). Stars beside Rating on Documentation/Clinical reviews. `GET /api/ems/my-scores` returns the viewer's own scores only (crew or locker of the chart). Dashboard widget `qmScores` ("My ePCR Scores") and a panel on the ePCR list.
- Verified: lint, build, npm test (440/442; 2 known local-Postgres failures).
