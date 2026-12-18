# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-17 (America/Chicago) — Groups plan closed and archived. Operator keeps the four built-in roles (no custom roles for now). No active plan on this branch; operator names the next task.

---

## Current branch
- `feature/demo-modules` only. After changes: commit + push → pull/merge/push `staging/staging-checks` → switch back. **No PR unless asked. Never force-push. Never create/switch branches unless operator says so.** Production: merge staging → `main` only with written OK.
- Stage 12 migration `20261216180000_add_maintenance_assigned_user_id` is applied on staging Neon. **Production Neon not applied** — needs written OK before any main merge.

## Staging / production tip
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: Resend/Twilio vars present; `MESSAGING_MODE=log`.

## Active plan
- None on this branch. Groups plan archived: `docs/completed/groups-permissions-messaging-plan.canvas.tsx` · [455fa742](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/455fa742-ef44-4e50-a9a9-99185c4761a6)
- Backlog (holds old Stages 13–14, Stage 12 production migration, settings keys, other parked): `docs/plans/canvases/backlog-integration-plan.canvas.tsx` · [f0c37ac5](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/f0c37ac5-609e-4a27-af2b-c337ad901635) — tab "Parked from other plans".

## Hard rules
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit OK.
- Stay on operator-named branch. Staging click tests on `*.staging.fireultimate.app`. Staging stays `MESSAGING_MODE=log` unless deliberately testing live.

## Do not re-do
- Groups plan Stages 0–12 and G: Done. Stage 12 detail: `sessions/2026-12-17-stage12-done.md`.
- Custom roles (old Stages 13–14): dropped for now (operator, 2026-12-17). Do not start unless named.

## Open decisions / Later
- Production migration `20261216180000_add_maintenance_assigned_user_id`: needs written OK (backup Neon, apply, then main merge). Tracked on backlog plan.
- Backlog: custom User Types as roles; separate `settings.<module>` keys; Twilio webhooks; SSE; attachments; push; digests; group membership audit; mixed conversations.
