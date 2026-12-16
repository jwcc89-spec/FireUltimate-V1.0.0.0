# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-16 (America/Chicago) — Stage 12 code built; Next = apply staging migration, then merge staging.

---

## Current branch
- `feature/demo-modules` only. After changes: commit + push → pull/merge/push `staging/staging-checks` → switch back. **No PR unless asked. Never force-push. Never create/switch branches unless operator says so.** Production: merge staging → `main` only with written OK.
- **Stage 12 exception:** do not merge staging until the operator applies `20261216180000_add_maintenance_assigned_user_id` on staging Neon. Code reads the new column.

## Staging / production tip
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: Resend/Twilio vars present; `MESSAGING_MODE=log`.

## Active plan
- Groups (**Next = Stage 12** staging migration, then kankakee click check; then 13 roles, 14 Access user types): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx` · [455fa742](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/455fa742-ef44-4e50-a9a9-99185c4761a6)
- Backlog (holds settings keys + other parked): `docs/plans/canvases/backlog-integration-plan.canvas.tsx` · [f0c37ac5](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/f0c37ac5-609e-4a27-af2b-c337ad901635)

## Hard rules
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit OK. Stage 12 schema was approved 2026-12-16.
- Stay on operator-named branch. Staging click tests on `*.staging.fireultimate.app`. Staging stays `MESSAGING_MODE=log` unless deliberately testing live.

## Do not re-do
- Stage 12 schema debate. Approved: nullable `assignedUserId`, name stays in `detailsJson.assignedTo`, unique-name backfill, SetNull on user delete, picker = sign-in accounts only.

## Open decisions / Later
- Stage 12: operator applies staging migration, then agent merges staging, then kankakee click check. Production migration later.
- Stages 13–14: approve User Types → Access role model (auth) before coding.
- Backlog: separate `settings.<module>` keys; Twilio webhooks; SSE; attachments; push; digests; group membership audit; mixed conversations.
