# 2026-12-07 Stage 7 notifications

- Migration `20261207220000_add_notifications` (6 new tables, additive only). Operator approved schema.
- server/notifications/*: events, dispatch (notifyEvent, never throws), quietHours, emailProvider (MESSAGING_MODE=log default; live needs RESEND_API_KEY + EMAIL_FROM), outboxWorker (15 s, SKIP LOCKED, 3 tries).
- server/modules/notifications.mjs: bell list/read, own preferences, admin rules/settings/outbox (notifications.manage, new key; page.notificationRules.view).
- Maintenance create/patch call notifyMaintenanceSaved after commit.
- UI: bell with unread count, Settings > Notifications, Admin Functions > Notifications.
- Removed the Schedule page's own gear (top-bar gear stays).
- Not done: other events, text (Stage 8).
- Another agent had uncommitted KANCOMM edits in the same working tree; they were not committed with this work.

## Follow-up (operator feedback)
- Admin Functions > Notifications now matches Access/Restrictions: area list on the left (Maintenance, Inspections, Checklists, Incidents, Trades, Policies, Messaging, Quiet hours, Outgoing email), collapsible cards, and a Groups / People drawer with Enabled / Disabled in place of Inherited / Allow / Deny.
- Alerts that are not wired yet show "Coming soon" and are disabled. Only the four maintenance alerts send.
- Enabling an alert for a group or person starts them with In-app, Email and Text all on (DEFAULT_CHANNELS). Text is stored, not sent, until Stage 8.
- Person Disabled removes them from the rule (no schema change; a per-person opt-out would need a new column).
