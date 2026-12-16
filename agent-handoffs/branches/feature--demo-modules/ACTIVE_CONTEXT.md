# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-16 (America/Chicago) — Next = Groups Stage 12; then 13–14. Session closed.

---

## Current branch
- `feature/demo-modules` only. After changes: commit + push → pull/merge/push `staging/staging-checks` → switch back. **No PR unless asked. Never force-push. Never create/switch branches unless operator says so.** Production: merge staging → `main` only with written OK.

## Staging / production tip
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: Resend/Twilio vars present; `MESSAGING_MODE=log`.

## Active plan
- Groups (**Next = Stage 12** assignedTo user id; then 13 roles, 14 Access user types): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx` · [455fa742](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/455fa742-ef44-4e50-a9a9-99185c4761a6)
- Backlog (holds settings keys + other parked): `docs/plans/canvases/backlog-integration-plan.canvas.tsx` · [f0c37ac5](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/f0c37ac5-609e-4a27-af2b-c337ad901635)

## Hard rules
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit OK.
- Stay on operator-named branch. Staging click tests on `*.staging.fireultimate.app`. Staging stays `MESSAGING_MODE=log` unless deliberately testing live.

## Open decisions / Later
- Stage 12: approve `assignedUserId` schema before coding.
- Stages 13–14: approve User Types → Access role model (auth) before coding.
- Backlog: separate `settings.<module>` keys; Twilio webhooks; SSE; attachments; push; digests; group membership audit; mixed conversations.
