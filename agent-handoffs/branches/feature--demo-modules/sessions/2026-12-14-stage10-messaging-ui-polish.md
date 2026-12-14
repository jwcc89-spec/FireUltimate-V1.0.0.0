# 2026-12-14 — Stage 10 Messaging UI polish

## What changed
- Messages compose dialog and thread/reply restyled to an SMS-style chat (bubbles, composer bar, recipient chips).
- Dashboard no longer shows the Submenu Cards footer (widgets cover those links).
- Personnel > Notifications page lists the same alerts as the top-bar bell (`page.myNotifications.view`). Bell menu adds “View all notifications”.
- Notification list API returns up to 100 rows.

## Verified
- `npm run lint` clean, `npm run build` clean.
- Targeted tests: access + messages (12 pass).

## Next
Kankakee click check of the polish items.
