# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-14 morning (America/Chicago). Plan-only session: Stages 11–13 added from the operator review and ESO screenshots. No app code. Next is 11.1 + 11.2. IDPH and NEMSIS replies in `docs/ems/correspondence.md`.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance` in worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2`. Staging branch `staging/staging-checks` (Render auto-deploys; operator tests only there).
- Session start: `git fetch origin && git pull --ff-only` on `NEMSIS/compliance`. Every change: lint/build/test if code → `git pull --ff-only` → commit + push `NEMSIS/compliance` → check out staging, `git pull --ff-only` → merge `NEMSIS/compliance` (FF if possible, else `--no-ff`) → `npm run build` if code changed → push staging → check out `NEMSIS/compliance`.
- Plan canvas: update repo copy AND live Cursor canvas (`~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/nemsis-compliance-plan.canvas.tsx`), then `cmp`. Never force-push; stop and ask on conflicts in files you did not touch. No PR unless asked.

## Tip
- Staging includes this branch through plan Stages 11–13 (`ciems.staging.fireultimate.app`). Stages 0–6b.1, 8.1, 9.2 done and click-tested.

## Plan and Next
- Canvas: `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx` (repo copy is source of truth). Stages 0–13 plus 6b.
- Done: 0.1–0.4, 1.1, 1.2, 2.1, 2.2, 3.3, 4.1, 4.1b, 4.2, 5.1, 5.2, 6.1, 6b.1, 8.1, 9.2. No pending click tests.
- **Next:** 11.1 quick chart fixes and 11.2 time-then-date with order checks (wait for operator "go"). Then 11.6 multiple assessments + Quick Ax. 11.13 Anatomical body picture is nice-to-have, near the end. 9.3 continues alongside. Operator: 9.1 BAAs (Neon signed; Render pending), 8.2 waits for Kelly. Deferred: 3.1/3.2, 6b.2, Stage 7, TAC XML attributes.
- Stages 11–13 decisions are in canvas Decisions ("Stage 11/12 decisions", "QM (2026-12-13)"). Migrations for Stage 12 custom fields and Stage 13 QM need operator review before apply. New permission "EMS Quality Management" approved in principle.

## Hard rules
- Never end a session with uncommitted files. Staging-only click tests (numbered steps). No local `npm run dev` unless no other way.
- No Prisma schema / migration / auth without explicit approval; apply migrations on staging before merging code that needs them.
- Legal name is "Fire Ultimate HQ". Never change NERIS export or `NerisDraft`. Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only until HIPAA sign-off.
- No calls to NEMSIS/IDPH without approval. Do not submit the NEMSIS Compliance Application until Stage 6 passes.
- `npm test`: 2 known local-Postgres failures OK. End with **Agent used for this response:** + model actually used. Build default: Sonnet + medium unless the operator says Opus.

## Open decisions
- Software identity Version = real release number (package.json is 0.0.0).
- BAAs: Render pending; Cloudflare check.
- Crescent-Iroquois not signed; real IDPH vehicle numbers still unknown.
- NEMSIS vendor accounts (VSA + Okta) waiting.
- Stage 12/13 migrations: show draft to operator before apply.
