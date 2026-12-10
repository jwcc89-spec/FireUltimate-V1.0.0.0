# 2026-12-10 Kelly tweaks
- KellyRotationEditor: Set Personnel Rotation + Kelly Personnel collapsed by default; Remove button/Action column removed.
- Schedule: KDT label = previous holder KDT new holder (kellyTradeSwapsForDate), so payback-date label flips.
- Schedule: Kelly Day row hidden when the selected shift's Kelly is disabled.
- lint/build ok; npm test 203 pass, 2 known Postgres failures. No schema/auth.
