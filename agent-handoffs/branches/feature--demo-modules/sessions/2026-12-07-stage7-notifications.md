# 2026-12-07 Stage 7 notifications

- Migration `20261207220000_add_notifications` (6 new tables, additive only). Operator approved schema.
- server/notifications/*: events, dispatch (notifyEvent, never throws), quietHours, emailProvider (MESSAGING_MODE=log default; live needs RESEND_API_KEY + EMAIL_FROM), outboxWorker (15 s, SKIP LOCKED, 3 tries).
- server/modules/notifications.mjs: bell list/read, own preferences, admin rules/settings/outbox (notifications.manage, new key; page.notificationRules.view).
- Maintenance create/patch call notifyMaintenanceSaved after commit.
- UI: bell with unread count, Settings > Notifications, Admin Functions > Notifications.
- Removed the Schedule page's own gear (top-bar gear stays).
- Not done: other events, text (Stage 8).
- Another agent had uncommitted KANCOMM edits in the same working tree; they were not committed with this work.
