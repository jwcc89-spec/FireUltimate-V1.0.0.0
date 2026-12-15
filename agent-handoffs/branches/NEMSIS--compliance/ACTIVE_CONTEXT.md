# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-14 7:10pm (America/Chicago). Batch C click-test in progress. Edit Fields dialog layout fixed (radios on one line; scrollable answer checklist). Earlier: long button labels no longer trimmed. **Batch C built** (12.1–12.3, 13.3–13.6) and merged to staging. 13.2 migration **applied on staging** (not production). Next: operator click-tests Batch C on staging.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance` in worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2`. Staging `staging/staging-checks` (operator tests: `https://ciems.staging.fireultimate.app` or cifpdil).
- Session start: `git fetch origin && git pull --ff-only` on `NEMSIS/compliance`. Every change: lint/build/test if code → `git pull --ff-only` → commit + push → check out staging, `git pull --ff-only` → merge (FF if possible, else `--no-ff`) → push staging → switch back.
- Plan canvas: repo copy AND live Cursor canvas (`~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/nemsis-compliance-plan.canvas.tsx`), then `cmp`. Never force-push. No PR unless asked. No schema/migration/auth without operator OK.

## Tip
- See `git log -1` on both branches. Stages 0–6b.1, 8.1, 9.2 Done. Batch A Done. 11.6 Done. **Batch B Done** (11.8, 11.9, 11.10, 11.13, 13.1). 13.2 Done. Batch C built, waiting for click test.

## Plan and Next
- Canvas: `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`.
- 13.2 migration `20261214180000_add_custom_fields_and_ems_qm` applied on staging only. Production needs Neon backup + `node --env-file=.env.server ./node_modules/.bin/prisma migrate deploy` before Batch C goes to production.
- Batch C code: server `server/modules/emsQm.mjs`, `server/modules/customFields.mjs` (+ `ems.mjs` Info Needed / custom-sync / needs-fix); client `src/ems/emsLayout.ts`, `src/pages/ems/EmsEditFields.tsx`, `EmsQmPanels.tsx`, `QmPages.tsx`, `QmSettingsPanel.tsx`, `src/pages/NerisCustomFieldsCard.tsx`. Tests `server/modules/emsQm.test.mjs`, `src/ems/emsLayout.test.ts`.
- **Next:** operator click test of Batch C (12.1–13.6), fix anything found. Then remaining: QM Files tab (needs chart attachments decision), 9.1/9.3, 8.2–8.3 (IDPH credentials), 10.1.
- Batch B (do not re-do unless new bug): Lock = crew / `ems.review` / `ems.adminFields` only; locked charts read-only until Unlock (billing admin-only fields still editable); destination IDPH code filled on Validate/Lock from Settings; home meds None Reported; NEMSIS errors persist until Check/Lock again.

## Hard rules
- Never leave uncommitted files. Staging-only click tests (numbered). No local `npm run dev` unless no other way.
- No Prisma schema / migration / auth without explicit approval; apply migrations on staging before merging code that needs them.
- Legal name "Fire Ultimate HQ". Never change NERIS export or `NerisDraft`. Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only.
- No calls to NEMSIS/IDPH without approval. `npm test`: 2 known local-Postgres failures OK.
- End with **Agent used for this response:** + model actually used. Prefer Sonnet + medium unless operator says Opus.

## Open decisions / do-not-re-do
- Gender still exports as `ePatient.13` (Illinois requires it on patient contact).
- Infant under 1 yr → APGAR; pediatric under 15 yr → Pediatric Trauma (confirm cutoffs if needed).
- Batch C decisions are on the canvas Decided tab ("Batch C built"). Do not re-do Batch C unless the click test finds a bug.
- Software identity Version; BAAs (Render pending); Crescent-Iroquois; NEMSIS vendor accounts.
- Do not re-do Batch A, 11.6, or Batch B unless operator finds a new bug.
