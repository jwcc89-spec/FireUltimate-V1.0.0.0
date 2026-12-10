# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-10 (America/Chicago) — Kelly Rotation redesign Batch 1 pushed (click check next); Groups Stage 10 schema approved, starts next session.

---

## Current branch
- `feature/demo-modules` (from `submenu/neris-golive-cifpd`).
- After lint/build/test: commit + push this branch, then fetch `submenu/neris-golive-cifpd`, merge this branch in (FF if possible), and **push staging**. No PR unless asked.

## Staging tip
- Stages 0–8 done on staging. Stage 8 (texting) click check passed on kankakee.staging (steps 1–22, log mode). Migration `20261209100000_add_messaging_settings` applied.
- Staging tip at session end: see `git log -1 origin/submenu/neris-golive-cifpd` (other agents push NEMSIS/KANCOMM). Quote the commit when asking the operator to wait for a deploy.
- Stage 9 (alert hooks) passed on cifpdil; follow-up fixes pushed (see `sessions/2026-12-09-stage9-alert-hooks.md`). Only re-check those fixes.
- **Next (Kelly):** Batch 1 click check on cifpdil (Kelly plan step 1.4), then Batch 2 (year view, read-only), then Batch 3 (year view editing). Plan: `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`. Session: `sessions/2026-12-10-kelly-rotation-batch1.md`.
- **Next (Groups):** Stage 10 (group conversations) next session. Schema **approved 2026-12-10** (Conversation, ConversationGroup, ConversationParticipant with lastReadAt, ConversationMessage; all tenantId-scoped; additive only). Back up and apply `20261206100000_add_conversations` to staging before merging code. Not yet tested: live texting (needs Render env `MESSAGING_MODE=live`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID`, plus a real department number via `PUT /api/admin/tenants/<slug>/messaging`).
- Session note: `sessions/2026-12-09-stage8-texting.md`; click-check close-out: `sessions/2026-12-09-stage8-click-check-passed.md`.

## Active plan
- Kelly canvas (Next = step 1.4 click check): `docs/plans/canvases/kelly-vacation-plan.canvas.tsx`
- Groups canvas (Next = Stage 10): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`
- Live link: [Groups, Permissions & Messaging](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/eb11eb44-feb6-44ea-befc-ffbaad8e3130)
- Detail log: `ACTIVE_CONTEXT_ARCHIVE.md` + `sessions/` notes.

## Do not re-do
- Stages 0–9 (page access / gears / notifications core / texting / alert hooks).
- KANCOMM shapes already covered (notes, subtypes, multi-word, multi-bracket, intersections).
- Access/Restrictions under Admin Functions > Personnel Management.
- Schedule page gear next to Undo (removed; top-bar gear stays).
- Always fetch staging before merging (parallel agents).
- Kelly: old per-person `kellyRotations` are intentionally ignored (operator chose "replace"); do not re-add Multi-Add.

## Hard rules
- Operator tests on staging hosts (`cifpdil` for groups; `kankakee` for KANCOMM CAD). Numbered click checks. No local `npm run dev` unless there is no other way.
- No Prisma schema / migration / auth / sign-in changes without explicit approval. Apply migrations to staging **before** merging code that needs them.
- Never change NERIS export or `NerisDraft`. Preserve tenant isolation (`request.tenant.id`). 24-hour time. No secrets in `payloadJson`. Keep demo tenant persistent.
- `npm test`: 2 known local-Postgres failures OK; rest must pass.
- Match page-section / panel / ModuleTable / AccessGate patterns. No per-column filter boxes on `ModuleTable`.
- Prefer plain language. End responses with **Agent used for this response:** and the **model actually used** (do not hardcode Opus).
- Cost default for implement stages: Claude Sonnet 5.5 + medium effort unless the operator asks for Opus.

## Read only when needed
- Always: this file + the canvas card for the Next stage.
- Session detail: latest note under `sessions/` for that work.
- Do **not** read at every start: `ACTIVE_CONTEXT_ARCHIVE.md`, full `task-2-multitenant-domain-plan.md`, canvas README, old conversation summaries — only if the task needs them.

## Open decisions / Later
- Live Twilio test with a real phone + real department number (operator, when ready).
- Migrations: run with `export DATABASE_URL="$(grep '^DATABASE_URL=' .env.server | cut -d= -f2-)"` then `npx prisma migrate deploy` (never `source .env.server`; the URL has `&`). Backup first; confirm host is staging.
- Tenant slugs: `kankakee` (main test site) and `cifpdil`; settings like texting are per tenant, so name the slug the operator tests on.
- Stage 8 texting / phone confirmation / monthly limit (migration approval).
- Callback phone after CAD bracket (ignored for now).
- Other alert events wire in with their modules.
- Custom user types: Access/Restrictions vs Groups (operator).
- EMS E0–E2 / parked schema: see archive.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then merge/push staging.
