# 2026-12-23 — Logistics Stage 1.3 signing PIN (approved schema + auth)

Operator approved four User fields and a 15-minute lock after 5 wrong tries.

## What changed
- Schema: User.pinHash, pinSetAt, pinFailedAttempts, pinLockedUntil. Migration `20261223140000_add_user_signing_pin` (additive only; matches `prisma migrate diff`).
- `server/auth/pin.mjs`: bcrypt hash, verify with lockout, routes GET/POST `/api/auth/pin` (own; password required to set) and POST `/api/users/:id/reset-pin` (users.manage + role guard). Audit: set-pin, reset-pin, pin-locked.
- Checklist submit verifies the PIN (was: only non-empty).
- `/api/users` list adds `pinSet` (boolean only).
- UI: My Profile > Signing PIN panel; Personnel users > Reset Password panel > Reset PIN; audit labels; checklist PIN hint.
- `docs/data_model.md` User fields.

## Verified
- lint, build pass. `npm test` 383 pass; 2 fail locally only for missing Postgres (same as before).

## Not merged to staging
- Render does not run migrations and Prisma selects every User column at login, so staging must get the migration before this code.

## Next
- Operator: Neon backup, migrate deploy on staging; agent merges; operator click-check.
