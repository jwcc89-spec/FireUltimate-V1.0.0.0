# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-15 (America/Chicago) — Groups Stage 11 Done; session closed. Tips below.

---

## Current branch
- Work on `feature/demo-modules` only. Session-close tips: feature `7e410b5`, staging `66ec63d` (plus this tip line if amended).
- After changes: commit + push this branch → fetch/merge/push `staging/staging-checks` → switch back. **No PR unless asked. Never force-push. Never create or switch branches unless the operator explicitly says so.** Production: merge `staging/staging-checks` → `main` only with written OK.

## Staging / production tip
- **Production:** `main` `bfa9a46` (PR #75). Groups/messaging live. `MESSAGING_MODE=log`. **No** Resend/Twilio vars on production yet.
- **Next:** Operator choice — optional Stage 11 **G** (copy Resend/Twilio from staging → production, then one test live send), or other parked work.

## Active plan
- Groups canvas (**Stage 11 Done**; optional G parked): repo `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx` · live [455fa742](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/455fa742-ef44-4e50-a9a9-99185c4761a6) (replaces broken `eb11eb44-…`)
- Kelly canvas (**All Done**): `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`

## Do not re-do
- Groups Stages 0–11 (through production smoke). `message.new` all channels; no groups+people mix.
- Mac `.env.server` is staging Neon; production migrate uses Render production `DATABASE_URL`.
- Temporary `cursor/stage11-groups-messaging-release-1349` was deleted; do not recreate.

## Hard rules
- 24-hour time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit approval.
- Stay on the operator-named branch; no silent branch create/switch.
- Staging reset: superadmin + `*.staging.fireultimate.app` + non-demo only (never production).

## Open decisions / Later
- Section G: copy Resend/Twilio vars to production, then one live department (optional).
- Parked: groups+people in one conversation; Twilio webhooks. Maps referrer: `https://*.fireultimate.app/*` if tiles blank.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note.
3. Sync canvas repo + live Cursor canvas if status/decision changed.
4. Commit, push feature, merge/push staging, switch back.
