# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` (if present) unless you need older history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-09 (America/Chicago) — NEMSIS compliance canvas plan created (Opus). Next: Stage 0.1.

---

## Current branch
- `NEMSIS/compliance` (branched from `origin/submenu/neris-golive-cifpd` at `df81769`).
- **After EVERY response that changes files** (code or docs): lint/build/test if code changed → commit + push `NEMSIS/compliance` → `git fetch origin` → check out `submenu/neris-golive-cifpd`, `git pull --ff-only` → merge `NEMSIS/compliance` in (FF if possible, else `--no-ff`) → `npm run build` if code changed → **push staging** → check out `NEMSIS/compliance` again. The operator tests only on staging.
- Other agents push to `submenu/neris-golive-cifpd` in parallel: always pull staging right before merging; never force-push; if the merge conflicts in files you did not touch, stop and ask.
- No PR unless asked.

## Staging tip
- Branched from `origin/submenu/neris-golive-cifpd` (`df81769`) on 2026-12-09.
- **Next:** Stage 0.1 of the canvas plan (save official NEMSIS 3.5.1.251001CP2 XSDs + national Schematron into `docs/ems/nemsis-3.5.1/`). Stage 0.3 needs operator approval of new packages (xmllint-wasm, saxon-js/xslt3) before install.

## Active plan
- Canvas (repo copy is source of truth): `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx` (local canvas: `~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/nemsis-compliance-plan.canvas.tsx`). Stages 0–10; Decisions / Data safety / Parked tabs.
- Decided 2026-12-09: full path incl. HIPAA; validation on our server; automatic IDPH web service submission + monthly catch-up + history; test agency Crescent-Iroquois EMS (6773); software target 2026-12-24 (approvals depend on NEMSIS/IDPH); BAAs not started.
- Detail log: `sessions/` notes.
- Background (read only when planning needs it): `docs/plans/ems-ehr-build-plan.md` ("Later" §), `docs/ems/README.md`, `docs/integrations.md` NEMSIS section, kickoff note `agent-handoffs/branches/submenu--neris-golive-cifpd/sessions/2026-12-09-nemsis-compliance-kickoff.md`.
- Current state: demo EHR on staging (made-up patients only); draft `GET /api/ems/reports/:id/nemsis.xml` (`server/modules/emsNemsisXml.mjs`) is NOT validated; no DEM export; no IDPH submit.
- Pre-Testing Package (2026, v3.5.1) is in the repo: `docs/ems/nemsis-pretesting/` (`html/` case sheets, `xml/full|national|fail/`, `schematron/`). The `.sch` files hold only the 2 pre-test rules each (XSLT 2.0); the official XSDs + full national Schematron (`3.5.1.251001CP2`) and the Illinois Schematron are NOT included yet.
- Pilot: **Crescent-Iroquois EMS, IDPH agency ID 6773.** No contract yet; they will sign and go live once IDPH approves us.
- External: NEMSIS TAC vendor account requested (Okta/CTA pending); IDPH contact Kelly Vrablic emailed 2026-12-09, **no reply yet**. **Do not** submit the formal NEMSIS Compliance Application (starts a 90-day clock) until pre-testing passes. Do not call NEMSIS/IDPH services without approval.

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
- See canvas Decisions > Still open: XML packages, which department hosts Crescent-Iroquois EMS, state-data storage, migrations (EmsSubmission, EmsAccessLog), IDPH endpoint/credentials, software identity values, BAAs.

## Session end checklist (agents)
1. Update this file (tip, Next, blockers) — keep it short.
2. Add one `sessions/` note for the work done.
3. Update canvas repo copy if a stage status changed.
4. Commit, push feature branch, then pull/merge/push staging (every response with changes).
