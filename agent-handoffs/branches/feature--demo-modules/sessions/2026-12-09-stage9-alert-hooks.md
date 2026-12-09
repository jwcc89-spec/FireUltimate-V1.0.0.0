# Stage 9: automatic alert hooks (2026-12-09)

No schema, migration or auth change.

- `server/notifications/moduleAlerts.mjs` (new): inspection, checklist, policy, incident, trade hooks. Tests in `moduleAlerts.test.mjs`.
- `server/notifications/pmDueScan.mjs` (new): hourly PM due scan, called from `outboxWorker.mjs`. Dedupe by alert `linkPath` (`?pm=<id>&due=<date>`).
- `events.mjs`: the 8 new events are live; `policy.assigned`, `trade.requested`, `trade.decided` are direct-only and default on.
- Hooks: `inspections.mjs`, `checklists.mjs`, `policies.mjs` (only newly assigned people), `neris-proxy.mjs` (POST /api/incidents, KANCOMM + generic CAD create, trade middleware before POST/PATCH trades).
- Verified: lint, build, `npm test` (198 pass; the 2 known local failures).
- Not done: `message.new` (Stage 10). Live texting still untested.

Click check (cifpdil staging): turn on each rule under Admin Functions > Notifications for a test group, then: submit an inspection with an X; submit a flagged checklist; assign a DTB to a person; create an incident; request a trade; watch the bell for the right people (not the person who did it). PM due arrives within an hour of a schedule due in 7 days.
