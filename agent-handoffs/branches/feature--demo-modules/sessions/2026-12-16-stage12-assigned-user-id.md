# Stage 12 — maintenance assignedUserId

## Session metadata
- Date: 2026-12-16 (America/Chicago)
- Agent: Auto (Composer)
- Branch: feature/demo-modules
- Focus: Stage 12 maintenance Assigned To stores a user id

## Decisions
- Operator approved: nullable `MaintenanceRecord.assignedUserId`, keep display name in `detailsJson.assignedTo`, unique-name backfill, SetNull if the user is deleted, Assigned To picker lists sign-in accounts only.

## Built
- Migration `20261216180000_add_maintenance_assigned_user_id` (column, unique-name backfill, index, FK).
- Create/PATCH resolve the assignee inside the current tenant and store the current display name.
- `maintenance.assigned` notifies by user id. A rename does not re-alert. A shared name with no user id notifies nobody.
- Form picker uses `/api/users` (id + name). My Open matches `assignedUserId`, with a name fallback only when the old row has no id.

## Not done
- Staging Neon migration not applied yet. Staging merge held so Render does not deploy code that reads a missing column.
- Kankakee click check waits on that merge.
- Production migration waits for a later written OK.

## Verification
- `npm run lint` passed.
- `npm run build` passed.
- Maintenance and alert tests passed. `npm test`: 345 passed. Two failures need local Postgres on 127.0.0.1:5432 (`sessions.test.mjs`, `fireRecovery.test.mjs`); Postgres was not listening.
