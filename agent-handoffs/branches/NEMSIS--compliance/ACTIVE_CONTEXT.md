# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` (if present) unless you need older history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-09 (America/Chicago) — Branch created from `origin/submenu/neris-golive-cifpd` (`df81769`); ready to start NEMSIS compliance planning phase.

---

## Current branch
- `NEMSIS/compliance` (branched from `origin/submenu/neris-golive-cifpd` at `df81769`).
- After lint/build/test: commit + push this branch, then fetch `submenu/neris-golive-cifpd`, merge this branch in (FF if possible), and **push staging**. No PR unless asked.

## Staging tip
- Branched from `origin/submenu/neris-golive-cifpd` (`df81769`) on 2026-12-09.
- **Next:** Start planning phase and create the NEMSIS compliance canvas plan (`docs/plans/canvases/nemsis-compliance-plan.canvas.tsx` + entry in `docs/plans/canvases/README.md`).

## Active plan
- Canvas: *TBD — to be created in the planning phase* (`docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`).
- Detail log: `sessions/` notes.

## Do not re-do
- Always fetch staging (`submenu/neris-golive-cifpd`) before merging (parallel agents).

## Hard rules
- Operator tests on staging (`https://cifpdil.staging.fireultimate.app`). Numbered click checks. No local `npm run dev` unless there is no other way.
- No Prisma schema / migration / auth / sign-in changes without explicit approval. Apply migrations to staging **before** merging code that needs them.
- Never change NERIS export or `NerisDraft`. Preserve tenant isolation (`request.tenant.id`). 24-hour time. No secrets in `payloadJson`. Keep demo tenant persistent.
- `npm test`: 2 known local-Postgres failures OK; rest must pass.
- Match page-section / panel / `ModuleTable` / `AccessGate` patterns. No per-column filter boxes on `ModuleTable`.
- Prefer plain language. End responses with **Agent used for this response:** and the **model actually used** (do not hardcode Opus).
- Cost default for implement stages: Claude Sonnet 5.5 + medium effort unless the operator asks for Opus.

## Read only when needed
- Always: this file + the canvas card for the Next stage (once created).
- Session detail: latest note under `sessions/` for that work.
- Do **not** read at every start: `ACTIVE_CONTEXT_ARCHIVE.md`, full `task-2-multitenant-domain-plan.md`, canvas README, old conversation summaries — only if the task needs them.

## Open decisions / Later
- NEMSIS compliance scope, target NEMSIS version (e.g., 3.5.x), state/agency requirements, and phased rollout — to be defined in planning phase.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then merge/push staging (when code lands).
