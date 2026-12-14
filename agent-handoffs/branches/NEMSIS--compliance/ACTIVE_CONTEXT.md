# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-14 (America/Chicago). Batch A click-checked. 11.6 built; UI redesigned ESO-style (list + area popup + findings drawer). Awaiting click test. Next is **11.8** Lock.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance` in worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2`. Staging branch `staging/staging-checks` (Render auto-deploys; operator tests only there: `https://ciems.staging.fireultimate.app` or cifpdil).
- Session start: `git fetch origin && git pull --ff-only` on `NEMSIS/compliance`. Every change: lint/build/test if code → `git pull --ff-only` → commit + push `NEMSIS/compliance` → check out staging, `git pull --ff-only` → merge `NEMSIS/compliance` (FF if possible, else `--no-ff`) → push staging → check out `NEMSIS/compliance`.
- Plan canvas: update repo copy AND live Cursor canvas (`~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/nemsis-compliance-plan.canvas.tsx`), then `cmp`. Never force-push. No PR unless asked. No schema/migration/auth without operator OK.

## Tip
- Staging tip includes Batch A + vitals UI polish through `f7f9e82` / merge `9f1e752`+ (`staging/staging-checks`). Stages 0–6b.1, 8.1, 9.2 Done. Batch A Done: 11.1, 11.2, 11.3, 11.4, 11.5, 11.7, 11.11.

## Plan and Next
- Canvas: `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`.
- **Next:** Batch B — **11.8** Lock (top bar), then 11.9 locked-view limits, 11.10 admin-only billing fields, 11.13 Anatomical, 13.1 ESO print view. 11.6 Done (assessments are rows of `eExam.AssessmentGroup`; regions in `src/ems/emsExam.ts`; UI `EmsAssessments.tsx`). Wait for operator "go".
- After that: Batch C (12.1–12.3, 13.2–13.6) only after Stage 12+13 migration is approved and applied on staging.
- Operator approved the Stage 12+13 migration draft 2026-12-14; still show final SQL, Neon backup, staging first. Migration draft (not applied): `docs/plans/migration-drafts/stage-12-13-custom-fields-and-qm.md`.

## Hard rules
- Never leave uncommitted files. Staging-only click tests (numbered). No local `npm run dev` unless no other way.
- No Prisma schema / migration / auth without explicit approval; apply migrations on staging before merging code that needs them.
- Legal name "Fire Ultimate HQ". Never change NERIS export or `NerisDraft`. Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only.
- No calls to NEMSIS/IDPH without approval. `npm test`: 2 known local-Postgres failures OK.
- End with **Agent used for this response:** + model actually used. Prefer Sonnet + medium unless operator says Opus.

## Open decisions / do-not-re-do
- Gender still exports as `ePatient.13` (Illinois requires it on patient contact) — corrected 2026-12-14.
- Infant under 1 yr → APGAR; pediatric under 15 yr → Pediatric Trauma (confirm if operator wants different cutoffs).
- Stage 12/13 migration: show draft → Neon backup → staging first. Not applied yet.
- Software identity Version; BAAs (Render pending); Crescent-Iroquois; NEMSIS vendor accounts.
- Do not re-do Batch A chart fixes unless operator finds a new bug.
