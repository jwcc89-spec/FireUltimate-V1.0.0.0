# 2026-12-10 Kelly Batch 2
- New src/KellyYearView.tsx: read-only 12-month sheet per shift/year. K = rotation + trades in effect (+saved Kelly row names); V = saved support-vacation days. CT not shown (Batch 3).
- Kelly Rotation editor: collapsed "Vacation and Kelly Year View" panel. Schedule: "Vacation/Kelly" button left of month nav opens it in a dialog.
- No schema/auth. lint/build/tsc ok; npm test 250 pass, 2 known Postgres failures.

- Layout fix: removed non-shift open days; stacked shift days tightly per month with gold month headers, blue `DDD mm/dd` date header bars, `K` (gray) and `V` (white) bordered slot rows, and wider columns (`min-width: 11.5rem`) so full names are not cut off; vacation slots respect `maximumRows` (up to 12).
- Polish: Shift Color picker (Red/Black/Gold presets + custom hex) in Schedule Settings > Shift Information; Year View month headers use the shift color with automatic white/dark text contrast; Year View defaults to 70% zoom; traded Kelly days render in bold blue (`.personnel-schedule-trade-name`).
