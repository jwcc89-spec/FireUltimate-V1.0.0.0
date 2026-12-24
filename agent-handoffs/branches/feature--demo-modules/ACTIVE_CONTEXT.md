# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-24 (America/Chicago) — 4.2 menu switches Done (staging column applied, click-checks passed, top Save button added). 8.1 JobRun live on staging (final check after two hourly runs). 5.2a built on feature branch only (Qualification + PersonQualification tables, `QualificationOverrideRequest.personUserId`, migration `20261224210000_add_qualifications`, dry-run `scripts/qualifications-report.mjs`). **Do NOT merge to staging until operator applies that SQL on staging Neon** (adds a column to an existing table). Then verify read-only, merge, 5.2b backfill after go. Detail: `sessions/2026-12-24-seat-qualifications-5-2a.md`.

---

## Current branch
- `feature/demo-modules` only. Session start: fetch, pull this branch, then merge `origin/staging/staging-checks`. After changes: commit + push → pull/merge/push `staging/staging-checks` → switch back. If Git reports a conflict, stop and name the files; do not edit those files or pick a side. **No PR unless asked. Never force-push. Never create/switch branches unless operator says so.** Production: merge staging → `main` only with written OK.
- Stage 12 migration `20261216180000_add_maintenance_assigned_user_id` is applied on staging Neon. **Production Neon not applied** — needs written OK before any main merge. Same for `20261224150000_add_job_run` and `20261224200000_add_tenant_disabled_menus` (production not applied).

## Staging / production tip
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: `MESSAGING_MODE=log`.

## Active plan
- Shared foundations: `docs/plans/canvases/shared-foundations-plan.canvas.tsx` + live file `~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/shared-foundations-plan.canvas.tsx`. **Approval packets (cards under each step). Approved 2026-12-23: 2.1 auth (written OK; SuperAdmin list only from a dedicated HQ department via `PLATFORM_HQ_TENANT_SLUG`), 6.1 exposures, 8.1 job runner, and server EMS Lock check for 7.1. 2.1a click-check passed 2026-12-23. Built 2026-12-23: superadmin-only permission keys hidden from admin and below (`isHiddenPermission` in `server/auth/access.mjs`); admins pick User / Sub Admin / Admin (`getUserTypeChoices` in `src/App.tsx`); 2.1b SuperAdmin page (`server/auth/platformHq.mjs`, `/api/platform/context`, `/api/platform/tenants`, `src/pages/platform/PlatformPage.tsx`). HQ setup done and 2.1b click-check passed 2026-12-24. Staging superadmins (ciems, cifpdil `admincifpdil`, kankakee, watsekademo `demo`) stay for now; operator removes them later. Approved 2026-12-24: 4.2 (Done) and 5.2 (split 5.2a–d). Still waiting: 1.1, rest of 7.1.**
- Phone plan 3.0 (real CAD units from `Incident.assignedUnits` on Apparatus Responding) built in `src/App.tsx`, on staging; waiting on operator click-check. Phone plan lane is still `features/worktree-3`.
- FirstDue intake: 1.2 order and lanes, 1.3 screenshots still open.

## Hard rules
- Plan updates: repo copy + live file. Merge staging first; stop on conflict; do not pick a side.
- Standing OK (operator, 2026-12-24): when the ONLY conflict is the `package.json` test file list, keep both lists (union) and rerun lint, build, tests. Any other conflict: stop and ask.
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit OK.
- Stay on operator-named branch. Staging click tests on `*.staging.fireultimate.app`.
- Amazon S3 keys stay in Render env. Bucket stays private. AWS BAA before any real patient file.

## Do not re-do
- Groups plan Stages 0–12 and G: Done. Custom roles: dropped for now.
- FirstDue 1.1 answers, Amazon S3, Superadmin for HQ, Admin access tools, mutual-aid responders, Stage 5.1 table: recorded.
- Code facts already gathered for the packets: NERIS Edit Fields exists (`payloadJson.nerisFieldLayout`); admin and superadmin have `canEditAccess` (`server/auth/access.mjs`); outbox worker runs the hourly PM scan; seat rule is one qualification per seat with rank order.

## Open decisions / Later
- Packet questions (see each card). Parked: revisit Admin Functions > Customization (moving away from submenu cards).
- Operator AWS steps (1.1 card) before Stage 1. Production migration above needs written OK.
