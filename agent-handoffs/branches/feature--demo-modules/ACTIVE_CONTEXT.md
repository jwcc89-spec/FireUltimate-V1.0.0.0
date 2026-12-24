# Active Context Snapshot (feature/demo-modules)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-23 (America/Chicago) — 2.1a click-check passed; hidden superadmin permissions, standard user types for admins, and 2.1b SuperAdmin page built. Tip: see latest commit on this branch. Detail: `sessions/2026-12-23-batch-a-b.md`, `sessions/2026-12-23-2-1b-superadmin-page.md`.

---

## Current branch
- `feature/demo-modules` only. Session start: fetch, pull this branch, then merge `origin/staging/staging-checks`. After changes: commit + push → pull/merge/push `staging/staging-checks` → switch back. If Git reports a conflict, stop and name the files; do not edit those files or pick a side. **No PR unless asked. Never force-push. Never create/switch branches unless operator says so.** Production: merge staging → `main` only with written OK.
- Stage 12 migration `20261216180000_add_maintenance_assigned_user_id` is applied on staging Neon. **Production Neon not applied** — needs written OK before any main merge.

## Staging / production tip
- Production: `main` `bfa9a46` + Stage G env; `MESSAGING_MODE=live` (cifpdil). Staging: `MESSAGING_MODE=log`.

## Active plan
- Shared foundations: `docs/plans/canvases/shared-foundations-plan.canvas.tsx` + live file `~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-V1-0-0-0/canvases/shared-foundations-plan.canvas.tsx`. **Approval packets (cards under each step). Approved 2026-12-23: 2.1 auth (written OK; SuperAdmin list only from a dedicated HQ department via `PLATFORM_HQ_TENANT_SLUG`), 6.1 exposures, 8.1 job runner, and server EMS Lock check for 7.1. 2.1a click-check passed 2026-12-23. Built 2026-12-23: superadmin-only permission keys hidden from admin and below (`isHiddenPermission` in `server/auth/access.mjs`); admins pick User / Sub Admin / Admin (`getUserTypeChoices` in `src/App.tsx`); 2.1b SuperAdmin page (`server/auth/platformHq.mjs`, `/api/platform/context`, `/api/platform/tenants`, `src/pages/platform/PlatformPage.tsx`). Next: operator HQ setup (Render env `PLATFORM_HQ_TENANT_SLUG=hq`, HQ department + HQ superadmin, only with operator OK) then click-check. Staging superadmins today: ciems `superadmin`, cifpdil `admincifpdil`, kankakee `superadmin`, watsekademo `demo` — ask before moving any to admin. Still waiting: 5.2, 4.2, 1.1, rest of 7.1.**
- Phone plan 3.0 (real CAD units from `Incident.assignedUnits` on Apparatus Responding) built in `src/App.tsx`, on staging; waiting on operator click-check. Phone plan lane is still `features/worktree-3`.
- FirstDue intake: 1.2 order and lanes, 1.3 screenshots still open.

## Hard rules
- Plan updates: repo copy + live file. Merge staging first; stop on conflict; do not pick a side.
- 24h time. Tenant isolation. No secrets in `payloadJson`. Demo tenant persistent.
- No Prisma schema / migration / auth without explicit OK.
- Stay on operator-named branch. Staging click tests on `*.staging.fireultimate.app`.
- Amazon S3 keys stay in Render env. Bucket stays private. AWS BAA before any real patient file.

## Do not re-do
- Groups plan Stages 0–12 and G: Done. Custom roles: dropped for now.
- FirstDue 1.1 answers, Amazon S3, Superadmin for HQ, Admin access tools, mutual-aid responders, Stage 5.1 table: recorded.
- Code facts already gathered for the packets: NERIS Edit Fields exists (`payloadJson.nerisFieldLayout`); admin and superadmin have `canEditAccess` (`server/auth/access.mjs`); outbox worker runs the hourly PM scan; seat rule is one qualification per seat with rank order.

## Open decisions / Later
- Packet questions (see each card). HQ department not created yet (no tenant on staging); hostname plan `hq.staging.fireultimate.app` needs a Render custom domain check.
- Operator AWS steps (1.1 card) before Stage 1. Production migration above needs written OK.
