# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older W0–W7 / EMS history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-09 (America/Chicago) — KANCOMM click-check passed; session end.

---

## Current branch
- `feature/demo-modules` (from `submenu/neris-golive-cifpd`).
- After lint/build/test: commit + push this branch, then fetch `submenu/neris-golive-cifpd`, merge this branch in (FF if possible), and **push staging**. No PR unless asked.

## Staging tip
- Staging tip includes KANCOMM parse hardening + Incidents/NERIS ModuleTable (`15627f7` / follow-on intersection fix).
- **KANCOMM operator click-check passed** (2026-12-09): Preview + Reprocess work on kankakee.staging (including `MENTAL CASE`, multi-bracket KB211, intersection `BATTERY`).
- **Next:** Wait for operator go. Likely Stage 7 notifications click check (migration `20261207220000_add_notifications` on staging Neon first if not applied). Then Stage 8 texting.

## Active plan
- Groups canvas (Next): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx`
- KANCOMM plan: Stage D click-check **Done** — `docs/plans/canvases/kancomm-cad-parsing-plan.canvas.tsx`
- Detail log: `ACTIVE_CONTEXT_ARCHIVE.md` + `sessions/` notes.

## Do not re-do
- Stages 0–6b page access / gates / Edit Access / settings gears.
- KANCOMM parser shapes already covered (notes bodies, subtypes, multi-word codes, multi-bracket, intersections).
- Access/Restrictions under Admin Functions > Personnel Management.
- Always fetch staging before merging (parallel agents may push).

## Hard rules
- Operator tests on staging hosts (`cifpdil` for groups work; `kankakee` for KANCOMM CAD). Numbered click checks. No local `npm run dev` unless there is no other way.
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
- Stage 7 notifications staging click check (migration apply first).
- Callback phone after CAD bracket (ignored for now).
- Other alert events wire in with their modules.
- Custom user types: Access/Restrictions vs Groups (operator).
- EMS E0–E2 / parked schema: see archive.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then merge/push staging.
