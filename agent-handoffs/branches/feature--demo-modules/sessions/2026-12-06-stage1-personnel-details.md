# 2026-12-06 — Groups, Permissions & Messaging: Stage 1 personnel details

**Agent:** Claude Opus 5.5 (Cloud Agent). **Branch:** `feature/demo-modules`.

## Operator asked
- Clean up the three `cursor/` branches, sync `feature/demo-modules` and staging both ways, then complete Stage 1 and give a staging click check.

## Branches
- `cursor/sms-compliance-pages-acde`, `cursor/legal-entity-name-acde`, `cursor/business-website-acde`: their docs were already on `feature/demo-modules`; deleted locally and on GitHub.
- Staging merged into `feature/demo-modules` (no conflicts), then fast-forwarded staging; both at `6522f91` before Stage 1.
- PR #51 is still open on GitHub with its branch deleted. Do not close it without the operator's yes.

## Done (Stage 1)
- `f6e3c11` server: `PersonnelDetails` table + migration `20261202100000_add_personnel_details`; `server/modules/personnel.mjs` (routes below); three route lines in `server/auth/permissions.mjs`; `memberLevels` on `/api/ems/settings`; `personnel.test.mjs` (8 tests, in `npm test`).
- `738c931`, `c532058` client: user form fields, Email / Mobile Phone columns, Upload CSV, Multi-Add follow-up, Profile page, EMS Crew Roster "Department members", chart crew level fallback, wider Users window.

| Route | Permission | Notes |
| --- | --- | --- |
| `GET /api/personnel` | `users.manage` (all fields) or `ems.manage` (names + EMS fields) | 403 otherwise |
| `GET/PATCH /api/personnel/me` | signed in | own first/last name, email, phone only |
| `PATCH /api/personnel/:userId` | `users.manage` | all fields |
| `PATCH /api/personnel/:userId/ems` | `ems.manage` | EMS level, license number, expiration |
| `POST /api/personnel/import` | `users.manage` | up to 500 rows; matches username, else full name; never renames |

- Phones are stored as E.164 (`+18155550142`); 10-digit US numbers get +1. Changing the phone clears `phoneVerifiedAt`.
- Audit log action `personnel` lists the changed field names, never the values.
- No backfill script: names split from the full name when read; stored when saved. The full name (`userFullNames`) is still what the schedule uses.

## Verified
- `npm run lint` and `npm run build` pass. `npm test` 164/166 (the 2 known local-Postgres tests).
- On a fresh local Postgres 16: all 28 migrations apply; `migrate diff` shows no drift for the new table. API checks: admin create/update, phone and date validation, self-edit cannot change EMS or personnel ID, a regular user gets 403 on list/other/EMS/import, import statuses, `memberLevels` on EMS settings, audit rows.
- Browser check (local): all eight steps passed (user form, columns, CSV preview/update/Multi-Add, Profile, EMS Crew Roster, regular user's Profile and access denied).

## Open
- Done: operator made backup branch `backup-2026-12-06-personnel-details` and applied the migration in the Neon SQL Editor (CREATE TABLE + `_prisma_migrations` insert with checksum `a34abb40…f419`, one transaction; tested locally first, `migrate status` then reports up to date). Agent fast-forwarded staging to `d252a63`.
- Operator click check on staging (12 steps in the chat reply).
- Cosmetic, existing before Stage 1: the user form's status message is green for errors too and sits inside the form grid.
