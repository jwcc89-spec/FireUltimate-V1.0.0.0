# 2026-12-10 Kelly Batch 2
- New src/KellyYearView.tsx: read-only 12-month sheet per shift/year. K = rotation + trades in effect (+saved Kelly row names); V = saved support-vacation days. CT not shown (Batch 3).
- Kelly Rotation editor: collapsed "Vacation and Kelly Year View" panel. Schedule: "Vacation/Kelly" button left of month nav opens it in a dialog.
- No schema/auth. lint/build/tsc ok; npm test 250 pass, 2 known Postgres failures.
