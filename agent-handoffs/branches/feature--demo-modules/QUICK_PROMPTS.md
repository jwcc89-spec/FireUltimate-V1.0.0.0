# Quick prompts — feature/demo-modules

## Start prompt (paste into a new agent chat)

Copy everything below the line. Full copy with context also lives in `sessions/2026-12-07-session-end-wrap.md`.

---

Which branch am I working on? **feature/demo-modules**. After lint/build/test pass, commit and push this branch, then fetch `submenu/neris-golive-cifpd`, merge this branch into it (FF if possible), and **push staging yourself** so the operator does not merge a PR. No PR unless asked. Schema/migration/auth still need explicit approval first.

You are continuing Fire Ultimate Groups / Permissions / Messaging. Prefer plain language like the Claude W0/W1 work. End every response with **Agent used for this response:** Claude Opus 5.5 (unless the operator named a different agent).

### Read first (in order)
1. `cursoragent-context.md`, `.cursor/project-context.md`, `docs/agent-execution-contract.md`
2. `agent-handoffs/branches/feature--demo-modules/ACTIVE_CONTEXT.md`
3. Latest session notes: `sessions/2026-12-07-session-end-wrap.md`, then `sessions/2026-12-07-stage6-page-access.md`
4. User summary: `conversations/2026-12-07-session-summary.md`
5. Active plan canvas (repo copy is source of truth): `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx` — step marked **Next** is Stage 6b. Also `docs/plans/canvases/README.md`, `docs/plans/task-2-multitenant-domain-plan.md`, `docs/plans/access-gates-checklist.md`
6. Data safety: never change NERIS export / NerisDraft / sign-in; preserve tenant isolation; 24-hour time; no secrets in `payloadJson`; keep demo tenant persistent.

### Current state (do not re-do)
- Stages 0–5 done and validated or merged on staging.
- Stage 6 page access is built and pushed to staging; operator click check may still be pending. Keys live in `server/auth/accessCatalog.mjs`; menu wiring in `src/appData.ts`; gates in `src/access/AccessGate.tsx` and ShellLayout.
- Maintenance Scheduled / labor hours / Performed By default / Add Vendor partial match are done.
- Another agent may push KANCOMM CAD work to `submenu/neris-golive-cifpd` — always fetch staging before merging.

### Your next work
1. Confirm branch and tip commits, then restate **Stage 6b** from the canvas (settings gear on module pages + sidebar menus, `ModuleSettingsGear` / drawer / map, `settings.<module>` keys inheriting manage keys so defaults do not change). List files, risks, and whether any schema is needed (expect none).
2. **Wait for me to say go** before editing, unless I already told you to complete Stage 6b in the same message.
3. After building: lint, build, tests (2 known local-Postgres failures OK), update ACTIVE_CONTEXT + one session note + canvas repo copy, push feature branch then staging.

### Hard rules
- Operator tests only on `https://cifpdil.staging.fireultimate.app`. Numbered click checks with exact paths. No local `npm run dev` unless there is no other way.
- No Prisma schema / migration / auth changes without explicit approval.
- Work in small batches. Match page-section / panel / ModuleTable / AccessGate patterns.
- When ending a session: one sessions note, one conversations summary, ACTIVE_CONTEXT, commit, push feature + staging.

Start by confirming the branch, the Stage 6 tip, and a Stage 6b plan with Now vs Later. Do not edit until I say go (unless this message already said to complete Stage 6b).
