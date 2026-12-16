# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-16 3:50pm (America/Chicago). Operator reported Batch C click checks complete. Next: 13.7 QM list as one row per call. Waiting for questions before building.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance` in worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2`. Staging `staging/staging-checks` (operator tests: `https://ciems.staging.fireultimate.app` or cifpdil).
- Session start: `git fetch origin && git pull --ff-only` on `NEMSIS/compliance`. Every change: lint/build/test if code → `git pull --ff-only` → commit + push → check out staging, `git pull --ff-only` → merge (FF if possible, else `--no-ff`) → push staging → switch back.
- Plan canvas: repo copy AND live Cursor canvas (`~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/nemsis-compliance-plan.canvas.tsx`), then `cmp`. Never force-push. No PR unless asked. No schema/migration/auth without operator OK.

## Tip
- See `git log -1` on both branches. Batch A/B/C Done on staging. 13.2 migration applied on staging only.

## Plan and Next
- Canvas: `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`. **Next:** 13.7 one QM row per call, with a status column per review type. Then 12.4 Edit Fields on Vitals (move Required Vitals there; required-when can use other tabs), 13.8 Clinical summary hide lead provider + admin show/hide rows, 13.9 Clinical-only reviewer (auth OK needed), 14.1 EMS|MC research. Later: QM Files tab, production migrate, 9.1/9.3, 8.2–8.3, 10.1.
- Staging migration already applied: `20261214180000_add_custom_fields_and_ems_qm`. Production still needs Neon backup + `node --env-file=.env.server ./node_modules/.bin/prisma migrate deploy` before Batch C goes live.

## Hard rules
- Never leave uncommitted files. Staging-only click tests (numbered). No local `npm run dev` unless no other way.
- No Prisma schema / migration / auth without explicit approval; apply migrations on staging before merging code that needs them.
- Legal name "Fire Ultimate HQ". Never change NERIS export or `NerisDraft`. Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only.
- No calls to NEMSIS/IDPH/EMS|MC without approval. `npm test`: 2 known local-Postgres failures OK.
- End with **Agent used for this response:** + model actually used. Prefer Sonnet + medium unless operator says Opus.

## Open decisions / do-not-re-do
- Do not re-do Batch A/B/C unless a new click-test bug.
- Open: QM list columns/click target; Vitals required-when trigger fields; Clinical-only account path (group vs new role); EMS|MC contact/file format/BAA.
- QM Files tab blocked on chart-attachments decision. Gender still `ePatient.13`. Software identity Version; BAAs; Crescent-Iroquois; NEMSIS vendor accounts.
