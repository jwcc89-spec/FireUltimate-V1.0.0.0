# 2026-12-11 — Groups Stage 10: group conversations (built, not on staging yet)

## What changed
- Schema (approved 2026-12-10): Conversation, ConversationGroup, ConversationParticipant (lastReadAt), ConversationMessage + back-relations on Tenant, User, Group. Migration `20261211180000_add_conversations` (renamed from the planned 20261206100000 so it sorts after migrations already on staging). Additive only.
- `server/modules/messages.mjs` (new): `/api/messages/unread`, `/recipients`, `/conversations` (GET list, POST new), `/conversations/:id` (GET thread), `/:id/messages` (POST reply), `/:id/read` (POST). Page keys checked in the route (no `permissions.mjs` change). Groups need `messages.send.group` (new catalog key, subadmin default).
- Visibility: group conversations = live group members + starter; people conversations = participant rows. One message goes to groups or people, not both.
- `message.new` is live + direct-only (conversation members, sender excluded), link `/messaging/view-messages?conversation=<id>`.
- UI: `src/pages/messaging/*` (inbox + thread, New Message dialog, shared 30 s unread poll), badge on Messaging > View Messages, Create Message opens the dialog, dashboard widget "Unread Messages" (id `messages`, add from widget list). Times 24-hour.
- `groups.mjs` now exports `fullNameMap` / `fullNameFor`. `access.test.mjs` baseline lists the new key for subadmin/admin.

## Verified
- `npm run lint` clean, `npm run build` clean.
- `npm test`: 296 pass, 2 known local-Postgres failures. New `server/modules/messages.test.mjs` (6 tests: group flow + notifications, live membership, send.group gate, tenant isolation, validation).

## Not done (needs operator)
- Apply the migration to the staging DB, then merge to `submenu/neris-golive-cifpd` and click check on kankakee staging.
