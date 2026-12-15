# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-15 (America/Chicago) — Groups plan complete (Stage G Done, cifpdil live). Kelly plan archived.

---

## Current branch
- Work on `feature/demo-modules` only. After changes: commit + push this branch → fetch/merge/push `staging/staging-checks` → switch back. **No PR unless asked. Never force-push. Never create or switch branches unless the operator explicitly says so.** Production: merge `staging/staging-checks` → `main` only with written OK.

## Staging / production tip
- **Production:** `main` `bfa9a46` (PR #75) + Stage G env on Render. `MESSAGING_MODE=live`. Resend/Twilio set. cifpdil `smsFromNumber` set. Send code confirmed.
- **Next:** No Groups-plan stage left. Pick other work; parked Groups items only (webhooks, attachments, etc.).

## Active plan
- Groups canvas (**All Done including G**): repo `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx` · live [455fa742](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/455fa742-ef44-4e50-a9a9-99185c4761a6)
- Kelly canvas (**completed / archived**): `docs/completed/kelly-vacation-plan.canvas.tsx`

## Do not re-do
- Groups Stages 0–11 + G (cifpdil live). `message.new` all channels; no groups+people mix.
- Kelly Batches 1–3 (archived).
- Mac `.env.server` is staging Neon; production migrate uses Render production `DATABASE_URL`.
- Temporary `cursor/stage11-groups-messaging-release-1349` was deleted; do not recreate.

## Hard rules
- 24-hour time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit approval.
- Stay on the operator-named branch; no silent branch create/switch.
- Staging reset: superadmin + `*.staging.fireultimate.app` + non-demo only (never production).
- Do not paste Render/`PLATFORM_ADMIN_KEY`/Twilio/Resend secret values in chat.
- Staging should stay `MESSAGING_MODE=log` unless deliberately testing live texts.

## Open decisions / Later
- Parked (Groups plan): Twilio webhooks; groups+people in one conversation; attachments; SSE/WebSocket; mobile push; digest emails; department-defined roles; audit for group membership; separate `settings.<module>` keys; custom user types in Access dropdowns.
- Optional: add same Resend/Twilio vars to **staging** Render (still keep staging on `log`).
- Maps referrer: `https://*.fireultimate.app/*` if tiles blank.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note.
3. Sync canvas repo + live Cursor canvas if status/decision changed.
4. Commit, push feature, merge/push staging, switch back.
