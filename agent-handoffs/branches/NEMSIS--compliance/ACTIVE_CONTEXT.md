# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-14 evening (America/Chicago). **Batch B built and on staging, awaiting operator click test.** Next: fix click-test findings, then Batch C (starts with the Stage 12+13 migration).

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance` in worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2`. Staging `staging/staging-checks` (operator tests: `https://ciems.staging.fireultimate.app` or cifpdil).
- Session start: `git fetch origin && git pull --ff-only` on `NEMSIS/compliance`. Every change: lint/build/test if code → `git pull --ff-only` → commit + push → check out staging, `git pull --ff-only` → merge (FF if possible, else `--no-ff`) → push staging → switch back.
- Plan canvas: repo copy AND live Cursor canvas (`~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/nemsis-compliance-plan.canvas.tsx`), then `cmp`. Never force-push. No PR unless asked. No schema/migration/auth without operator OK.

## Tip
- See `git log -1` on both branches. Stages 0–6b.1, 8.1, 9.2 Done. Batch A Done (11.1–11.5, 11.7, 11.11). 11.6 Done. **Batch B Done in code** (11.8, 11.9, 11.10, 11.13, 13.1), awaiting click test.

## Plan and Next
- Canvas: `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`.
- **Next:** operator click-tests Batch B; fix findings. Then Batch C, starting with 13.2 (migration). Wait for operator "go".
- Batch B map: lock/visibility/admin-only rules in `server/modules/ems.mjs` (`viewerFor`, `canOpenReport`, `openableReport`, `checkReport`, PATCH); permission `ems.adminFields` in `accessCatalog.mjs`; Lock button + gating in `EmsReportFormPage.tsx`; admin-only toggle in `EmsSettingsPage.tsx` (Fields tab, `adminOnlyFields` in settings JSON, default ePayment.01/.50); print in `src/pages/ems/EmsPrintView.tsx` (footer via `@page` margin boxes); Anatomical in `src/ems/emsAnatomy.ts` + `src/pages/ems/EmsAnatomical.tsx`.
- Required-field gating for Lock is client-side only (form defs are TS); server enforces zero NEMSIS errors and sets `eOther.08`.
- Batch C (12–13) after Stage 12+13 migration applied on staging. Operator approved draft 2026-12-14; still: show final SQL → Neon backup → staging first. Draft: `docs/plans/migration-drafts/stage-12-13-custom-fields-and-qm.md`.

## Hard rules
- Never leave uncommitted files. Staging-only click tests (numbered). No local `npm run dev` unless no other way.
- No Prisma schema / migration / auth without explicit approval; apply migrations on staging before merging code that needs them.
- Legal name "Fire Ultimate HQ". Never change NERIS export or `NerisDraft`. Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only.
- No calls to NEMSIS/IDPH without approval. `npm test`: 2 known local-Postgres failures OK.
- End with **Agent used for this response:** + model actually used. Prefer Sonnet + medium unless operator says Opus.

## Open decisions / do-not-re-do
- Gender still exports as `ePatient.13` (Illinois requires it on patient contact).
- Infant under 1 yr → APGAR; pediatric under 15 yr → Pediatric Trauma (confirm cutoffs if needed).
- Stage 12/13 migration approved in principle; not applied yet.
- Software identity Version; BAAs (Render pending); Crescent-Iroquois; NEMSIS vendor accounts.
- Do not re-do Batch A, 11.6 or Batch B unless operator finds a new bug.
