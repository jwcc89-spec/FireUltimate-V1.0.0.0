# 2026-12-14 — Stage 11 F merge approved

## Env (production Render)
- `MESSAGING_MODE=log` set.
- **No** Resend or Twilio variables on production (none exist). Recorded on Groups canvas Decisions / How it works / Parked.

## Merge
Operator approved staging → main. Before deploy is healthy: apply pending `20261214180000_add_custom_fields_and_ems_qm` on production Neon if status shows it (conversations already applied).

## Next
Production smoke on cifpdil; optional G later for live send after copying staging Twilio/Resend vars.
