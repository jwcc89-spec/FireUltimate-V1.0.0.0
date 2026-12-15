# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-15 (America/Chicago) — Stage G Next (cifpdil live Resend/Twilio). Kelly plan archived.

---

## Current branch
- Work on `feature/demo-modules` only (tip `df3eb8c`; staging `PENDING`). After changes: commit + push this branch → fetch/merge/push `staging/staging-checks` → switch back. **No PR unless asked. Never force-push. Never create or switch branches unless the operator explicitly says so.** Production: merge `staging/staging-checks` → `main` only with written OK.

## Staging / production tip
- **Production:** `main` `bfa9a46` (PR #75). Groups/messaging code live. `MESSAGING_MODE=log`. **No** Resend/Twilio vars on production yet (Stage G in progress).
- **Next:** Stage G for **cifpdil** — operator copies Resend/Twilio from staging Render → production, sets cifpdil `smsFromNumber`, flips `MESSAGING_MODE=live`, one controlled live send on `https://cifpdil.fireultimate.app`.

## Active plan
- Groups canvas (**Next = Stage G**): repo `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx` · live [455fa742](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/455fa742-ef44-4e50-a9a9-99185c4761a6)
- Kelly canvas (**completed / archived**): `docs/completed/kelly-vacation-plan.canvas.tsx`

## Do not re-do
- Groups Stages 0–11 C–F (through production smoke). `message.new` all channels; no groups+people mix.
- Kelly Batches 1–3 (archived).
- Mac `.env.server` is staging Neon; production migrate uses Render production `DATABASE_URL`.
- Temporary `cursor/stage11-groups-messaging-release-1349` was deleted; do not recreate.

## Hard rules
- 24-hour time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit approval.
- Stay on the operator-named branch; no silent branch create/switch.
- Staging reset: superadmin + `*.staging.fireultimate.app` + non-demo only (never production).
- Do not paste Render/`PLATFORM_ADMIN_KEY`/Twilio/Resend secret values in chat.

## Open decisions / Later
- Stage G: after live smoke, leave production on `live` or revert to `log` (operator choice unless already decided).
- Parked: groups+people in one conversation; Twilio webhooks. Maps referrer: `https://*.fireultimate.app/*` if tiles blank.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note.
3. Sync canvas repo + live Cursor canvas if status/decision changed.
4. Commit, push feature, merge/push staging, switch back.
