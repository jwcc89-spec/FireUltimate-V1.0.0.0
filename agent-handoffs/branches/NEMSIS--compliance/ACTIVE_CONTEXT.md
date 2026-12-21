# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-21 (America/Chicago). Plan canvases use Cursor weblinks. Next: 13.10.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance` in worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2`. Staging `staging/staging-checks` (operator tests: `https://cifpdil.staging.fireultimate.app` or ciems).
- Session start: `git fetch origin && git pull --ff-only` on `NEMSIS/compliance`, then merge `origin/staging/staging-checks`. Every change: lint/build/test if code → `git pull --ff-only` → commit + push → check out staging, `git pull --ff-only` → merge (FF if possible, else `--no-ff`) → push staging → switch back.
- If Git reports a conflict, stop and name the files. Do not edit those files or pick a side.
- Plan canvas: repo copy AND the same Cursor weblink in `docs/plans/canvases/README.md` (`https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/77b8c064-648c-40e1-bfac-4b9b9482dee7`). After a plan change, republish that same link. Never force-push. No PR unless asked. No schema/migration/auth without operator OK.

## Tip
- See `git log -1` on both branches. Merge staging into this branch before editing the canvas so Stages 15–16 stay. Staging is the GitHub view of the plan weblinks.

## Plan and Next
- Canvas: `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx` and the weblink above. **Next:** 13.10 — Clinical review opens when Documentation is finished, and cannot start before that. Wait for operator go.
- Later, only after go: 13.11 ePCR labels, 13.12 resident ZIP on existing `ePayment.08`, 14.1 EMS|MC research, 14b.1 Physio cloud / LifePak 15 research. Stages 15–16 planning only.
- Staging migration already applied: `20261214180000_add_custom_fields_and_ems_qm`. Production still needs Neon backup + migrate deploy before Batch C/D go live.

## Hard rules
- Never leave uncommitted files. Staging-only click tests (numbered). No local `npm run dev` unless no other way.
- Edit Access is Super Admin only. Do not ask an admin to use it.
- No Prisma schema / migration / auth without explicit approval; apply migrations on staging before merging code that needs them.
- Legal name "Fire Ultimate HQ". Never change NERIS export or `NerisDraft`. Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only.
- No calls to NEMSIS/IDPH/EMS|MC/Physio without approval. `npm test`: 2 known local-Postgres failures OK.
- End with **Agent used for this response:** + model actually used. Prefer Sonnet + medium unless operator says Opus.

## Open decisions / do-not-re-do
- Do not re-do Batch A/B/C/D, the 2026-12-17 QM polish, or 13.9 unless a new click-test bug.
- 13.9 decided: path A. Key `ems.qm.clinical`; User without `ems.qm` is locked to QM routes. Review type must stay named Clinical. No new role.
- 13.10 open: which Documentation statuses count as finished (plan default: Approved and Approved - Do Not Bill).
- 13.12: reuse `ePayment.08`; do not add a second resident box. Confirm whether the admin ZIP list can hold more than one ZIP.
- Open: EMS|MC and Physio contact / BAA. QM Files tab still blocked on chart attachments.
