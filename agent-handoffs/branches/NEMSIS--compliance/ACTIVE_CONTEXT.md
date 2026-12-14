# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-14 afternoon (America/Chicago). 11.6 built + ESO UI polish on staging (operator click feedback). **Next: 11.8 Lock.**

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance` in worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2`. Staging `staging/staging-checks` (operator tests: `https://ciems.staging.fireultimate.app` or cifpdil).
- Session start: `git fetch origin && git pull --ff-only` on `NEMSIS/compliance`. Every change: lint/build/test if code → `git pull --ff-only` → commit + push → check out staging, `git pull --ff-only` → merge (FF if possible, else `--no-ff`) → push staging → switch back.
- Plan canvas: repo copy AND live Cursor canvas (`~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/nemsis-compliance-plan.canvas.tsx`), then `cmp`. Never force-push. No PR unless asked. No schema/migration/auth without operator OK.

## Tip
- Feature tip `d6e1b71`; staging merge includes it (`8f229ce`+ on `staging/staging-checks`). Stages 0–6b.1, 8.1, 9.2 Done. Batch A Done (11.1–11.5, 11.7, 11.11). **11.6 Done** (code + UI polish on staging).

## Plan and Next
- Canvas: `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`.
- **Next:** Batch B — **11.8** Lock (top bar), then 11.9, 11.10, 11.13, 13.1. Wait for operator "go".
- 11.6: `eExam.AssessmentGroup` rows; `src/ems/emsExam.ts` + `EmsAssessments.tsx` (ESO list, area popup, findings drawer, Quick Ax). Length-Based Tape (`eExam.02`) once per chart. Operator UI feedback applied (row click, Not Assessed findings, Add Location for Abdomen/Back, Flowchart bar size/color).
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
- Do not re-do Batch A or 11.6 UI unless operator finds a new bug.
