# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-07 night (America/Chicago) — Stage 7 built; staging click check next.

---

## Current branch
- `feature/demo-modules` (from `submenu/neris-golive-cifpd`).
- After lint/build/test: commit + push this branch, then fetch `submenu/neris-golive-cifpd`, merge this branch in (FF if possible), and **push staging**. No PR unless asked.

## Staging tip
- Stages 0–6b are on staging. Operator confirmed the Stage 6b click check (2026-12-07 night).
- **Next:** Stage 7 staging click check. Operator must apply migration `20261207220000_add_notifications` (renamed from 20261204100000) in staging Neon BEFORE the Render deploy of this code. Then Stage 8 (texting).
- Stage 7 built: maintenance alerts live (new, Out of Service, completed, assigned); bell, Settings > Notifications, Admin Functions > Notifications. Schedule page gear removed. Session note: `sessions/2026-12-07-stage7-notifications.md`.
- Session note: `sessions/2026-12-07-stage6b-settings-gears.md`. Close-out: `sessions/2026-12-07-stage6b-click-check-passed.md`.

## Active plan
- Canvas (repo copy is source of truth): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`
- Live link: [Groups, Permissions & Messaging](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/eb11eb44-feb6-44ea-befc-ffbaad8e3130)
- Stages 0–6b done and confirmed on staging. Canvas Next is Stage 7.
- Detail log for Stages 0–6b: `ACTIVE_CONTEXT_ARCHIVE.md` (groups section) + matching `sessions/` notes.

## Do not re-do
- Stages 0–6 page access / gates / Edit Access.
- Maintenance Scheduled, labor hours, Performed By default, Add Vendor partial match, Add Vendor in Add Part.
- Access/Restrictions lives under Admin Functions > Personnel Management (not Setup/Configuration).
- Another agent may push KANCOMM CAD to staging — always fetch staging before merging.

## Hard rules
- Operator tests only on `https://cifpdil.staging.fireultimate.app`. Numbered click checks. No local `npm run dev` unless there is no other way.
- No Prisma schema / migration / auth / sign-in changes without explicit approval. Apply migrations to staging **before** merging code that needs them.
- Never change NERIS export or `NerisDraft`. Preserve tenant isolation (`request.tenant.id`). 24-hour time. No secrets in `payloadJson`. Keep demo tenant persistent.
- `npm test`: 2 known local-Postgres failures OK; rest must pass.
- Match page-section / panel / ModuleTable / AccessGate patterns. No per-column filter boxes on `ModuleTable`.
- Prefer plain language. End responses with **Agent used for this response:** and the **model actually used** (do not hardcode Opus).
- Cost default for implement stages: Claude Sonnet 5.5 + medium effort unless the operator asks for Opus.

## Read only when needed
- Always: this file + the canvas card for the Next stage.
- Session detail: latest note under `sessions/` for that stage.
- Standing product rules already load from `.cursor/rules/` and `.cursor/project-context.md`.
- Do **not** read at every start: `ACTIVE_CONTEXT_ARCHIVE.md`, full `task-2-multitenant-domain-plan.md`, canvas README, old conversation summaries — only if the task needs them.
- UI pattern dictionary / NERIS form patterns: `cursoragent-context.md` §6 when changing those controls.

## Open decisions / Later
- Other alert events (inspection, checklist, incident, trades, policy, message, PM due) wire in with their modules.
- Custom user types: Access/Restrictions vs Groups (operator).
- EMS E0–E2 migration + remaining EHR work: queued behind groups plan unless reprioritized (see archive).
- Parked schema items (Units profile, etc.): see archive.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then merge/push staging.
