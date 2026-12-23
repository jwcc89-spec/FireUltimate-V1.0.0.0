# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-22 evening (America/Chicago) — Mutual-aid responders decided from IaR screenshots; phone home is the IaR-style Dashboard. Tip: see latest commit on this branch. Detail: `sessions/2026-12-22-iar-dashboard-recorded.md`.

---

## Current branch
- `feature/demo-modules` only. Session start: fetch, pull this branch, then merge `origin/staging/staging-checks`. After changes: commit + push → pull/merge/push `staging/staging-checks` → switch back. If Git reports a conflict, stop and name the files; do not edit those files or pick a side. **No PR unless asked. Never force-push. Never create/switch branches unless operator says so.** Production: merge staging → `main` only with written OK.
- Stage 12 migration `20261216180000_add_maintenance_assigned_user_id` is applied on staging Neon. **Production Neon not applied** — needs written OK before any main merge.

## Staging / production tip
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: `MESSAGING_MODE=log`. Staging includes NEMSIS version 2.1.2 (`87efb44`).

## Active plan
- Shared foundations: `docs/plans/canvases/shared-foundations-plan.canvas.tsx`. Live file: `~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/shared-foundations-plan.canvas.tsx` (the cursor.com weblink is older; local sessions cannot write it). **Stage 5.1 approved 2026-12-23 (Stage 5 tab). Next: Stage 5.2 — write proposed qualification tables + migration steps (incl. the two rename fixes) for schema approval. No schema until approved.** Staging merge of `02cabc8` hit a README.md conflict (Logistics row from worktree-3); merge aborted, waiting on operator. Stage 1 waits until the operator creates a private Amazon S3 bucket. Auth code for the Superadmin role change waits for written OK.
- Phone app plan 3.1 updated from this branch (IaR Dashboard). Its owner lane is still `features/worktree-3`.
- FirstDue intake: `docs/plans/canvases/firstdue-intake-plan.canvas.tsx`. **1.2 order and lanes still open.** 1.3 screenshots still open (IaR Dashboard screenshots now saved).

## Hard rules
- Plan updates: repo copy + live file. Merge staging first; stop on conflict; do not pick a side.
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit OK.
- Stay on operator-named branch. Staging click tests on `*.staging.fireultimate.app`.
- Amazon S3 keys stay in Render env. Bucket stays private. AWS BAA before any real patient file.

## Do not re-do
- Groups plan Stages 0–12 and G: Done. Custom roles: dropped for now.
- FirstDue 1.1 answers, Amazon S3, Superadmin for Fire Ultimate HQ, Admin access tools, and mutual-aid responders (IaR Dashboard) recorded 2026-12-22.

## Open decisions / Later
- Phone plan menu, Incidents CAD/Audio tabs, no phone button, and Messages layout recorded 2026-12-23. Detail: `sessions/2026-12-23-person-fields-5-1.md`.
- Operator creates the S3 bucket when Stage 1 starts. Written auth OK before Superadmin role code.
- FirstDue 1.2 waves/lanes and 1.3 screenshots.
- Production migration `20261216180000_add_maintenance_assigned_user_id`: needs written OK.
