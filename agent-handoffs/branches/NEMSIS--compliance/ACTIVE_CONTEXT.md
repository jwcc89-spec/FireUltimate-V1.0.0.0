# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-20 (America/Chicago). 13.9 Clinical-only reviewer built (path A, operator-approved); staging click-test pending. Next after that: 14.1.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance` in worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2`. Staging `staging/staging-checks` (operator tests: `https://ciems.staging.fireultimate.app` or cifpdil).
- Session start: `git fetch origin && git pull --ff-only` on `NEMSIS/compliance`. Every change: lint/build/test if code → `git pull --ff-only` → commit + push → check out staging, `git pull --ff-only` → merge (FF if possible, else `--no-ff`) → push staging → switch back.
- Plan canvas: repo copy AND live Cursor canvas (`~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/nemsis-compliance-plan.canvas.tsx`), then `cmp`. Never force-push. No PR unless asked. No schema/migration/auth without operator OK.

## Tip
- See `git log -1` on both branches. Batch A/B/C/D Done. 13.2 migration applied on staging only.

## Plan and Next
- Canvas: `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`. **Next:** click-test 13.9 on staging (Clinical Review group + Allow `ems.qm.clinical`), then 14.1 EMS|MC research. Later: QM Files tab, production migrate, 9.1/9.3, 8.2–8.3, 10.1.
- Staging migration already applied: `20261214180000_add_custom_fields_and_ems_qm`. Production still needs Neon backup + migrate deploy before Batch C/D go live.

## Hard rules
- Never leave uncommitted files. Staging-only click tests (numbered). No local `npm run dev` unless no other way.
- No Prisma schema / migration / auth without explicit approval; apply migrations on staging before merging code that needs them.
- Legal name "Fire Ultimate HQ". Never change NERIS export or `NerisDraft`. Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only.
- No calls to NEMSIS/IDPH/EMS|MC without approval. `npm test`: 2 known local-Postgres failures OK.
- End with **Agent used for this response:** + model actually used. Prefer Sonnet + medium unless operator says Opus.

## Open decisions / do-not-re-do
- Do not re-do Batch A/B/C/D or the 2026-12-17 QM polish (ESO-style QM screens, status colors, per-type Summary fields in `detailsJson.qm.summaryFieldsByType`, chat Messages, QM settings cards) unless a new click-test bug.
- 13.9 decided: path A. Key `ems.qm.clinical`; User-role holder without `ems.qm` is locked to QM routes (`server/auth/clinicalQm.mjs`). Do not add a new role. Review type must stay named Clinical.
- Open: EMS|MC contact/file format/BAA.
- QM Files tab blocked on chart-attachments decision. Gender still `ePatient.13`. Software identity Version; BAAs; Crescent-Iroquois; NEMSIS vendor accounts.
