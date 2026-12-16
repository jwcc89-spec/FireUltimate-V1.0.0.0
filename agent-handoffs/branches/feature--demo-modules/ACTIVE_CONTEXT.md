# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-16 (America/Chicago) — Groups Next = Stage 12 (assignedTo user id); parked → backlog.

---

## Current branch
- Work on `feature/demo-modules` only. After changes: commit + push this branch → fetch/merge/push `staging/staging-checks` → switch back. **No PR unless asked. Never force-push. Never create or switch branches unless the operator explicitly says so.** Production: merge `staging/staging-checks` → `main` only with written OK.

## Staging / production tip
- **Production:** `main` `bfa9a46` + Stage G env. `MESSAGING_MODE=live`. cifpdil live messaging confirmed.
- **Staging:** Resend/Twilio vars present; `MESSAGING_MODE=log`.
- **Next:** Groups Stage 12 — maintenance `assignedTo` stores a user id (schema OK required before code). Item 10 (separate `settings.<module>` keys) still undecided.

## Active plan
- Groups canvas (**Next = Stage 12**): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx` · live [455fa742](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/455fa742-ef44-4e50-a9a9-99185c4761a6)
- Backlog canvas (holds former Groups parked items): `docs/plans/canvases/backlog-integration-plan.canvas.tsx` · live [f0c37ac5](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/f0c37ac5-609e-4a27-af2b-c337ad901635)
- Kelly canvas (**completed / archived**): `docs/completed/kelly-vacation-plan.canvas.tsx`

## Do not re-do
- Groups Stages 0–11 + G (cifpdil live). `message.new` all channels; no groups+people mix.
- Kelly Batches 1–3 (archived).
- Mac `.env.server` is staging Neon; production migrate uses Render production `DATABASE_URL`.

## Hard rules
- 24-hour time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit approval.
- Stay on the operator-named branch; no silent branch create/switch.
- Staging reset: superadmin + `*.staging.fireultimate.app` + non-demo only (never production).
- Do not paste Render/`PLATFORM_ADMIN_KEY`/Twilio/Resend secret values in chat.
- Staging stays `MESSAGING_MODE=log` unless deliberately testing live texts.

## Open decisions / Later
- Stage 12 schema shape for `assignedUserId` (needs OK before coding).
- Item 10: separate `settings.<module>` keys vs keep gears on manage keys — decide Groups stage vs backlog vs leave as-is.
- Backlog holds: Twilio webhooks, SSE, attachments, push, digests, custom roles, group membership audit, custom types in Access, mixed conversations (unlikely).

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note.
3. Sync canvas repo + live Cursor canvas if status/decision changed.
4. Commit, push feature, merge/push staging, switch back.
