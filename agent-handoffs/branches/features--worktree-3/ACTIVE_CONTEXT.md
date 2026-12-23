# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Updated: 2026-12-23 (Chicago). Logistics Stage 1.3 signing PIN approved and built on this branch. **Branch code is ahead of staging on purpose:** do not merge this branch into staging until the operator confirms the PIN migration is applied to the staging database (otherwise Prisma login queries fail on missing User columns).

## Branch / tip
- `features/worktree-3`. Fetch at session start. Merge latest `staging/staging-checks` before code or plan edits.
- Confirm tip with `git log -1 --oneline` after pull.
- After lint/build/test: pull this branch (`--ff-only`), commit + push, then pull/merge/push `staging/staging-checks` and switch back. If Git reports a conflict, stop and name the files. Never force-push.
- Do not open a pull request from this branch into `main`. Staging stays the test branch.

## Active plan / Next
- Logistics canvas: `https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/cfae4239-7169-4719-999c-6851c6faab5c`. **Next:** operator makes Neon backup `backup-2026-12-23-logistics-pin` and runs `prisma migrate deploy` against staging (migration `20261223140000_add_user_signing_pin`); then merge this branch to staging and give the 1.3 click-check (steps in the canvas 1.3 card). Weblink still shows the December 22 copy until the operator republishes it; the repo copy and the live file `~/.cursor/projects/Users-jeremywichtner-CursorProjects-FireUltimate-worktree3/canvases/logistics-plan.canvas.tsx` are current. Agents cannot publish the weblink (the store bundle and checksum are written by Cursor). Stage 1.3 PIN still waits for auth approval.

## Hard rules
- Operator click tests only on `https://cifpdil.staging.fireultimate.app`.
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; 24-hour time; no secrets in `payloadJson`; demo tenant stays.
- End responses with **Agent used for this response:** and the model actually used.

## Do not re-do
- Logistics Stage 1.1 menus and the passed click-check, unless the operator reports a new bug.
- Logistics Stage 1.3 PIN build (approved 2026-12-23: four User fields, 5 tries → 15-minute lock, reset via users.manage). Code in `server/auth/pin.mjs`, `src/pages/profile/`.
- Logistics Stage 1.2 (no schema, click-check passed 2026-12-23): a link is an apparatus Location; Hose/SCBA are filtered Equipment pages; Apparatus page Linked Items panel. Helper `src/pages/assets/assetLinks.ts`.
- Stage 5 Labor tab, Repair Made Draft rule, and the passed click-check.
- NERIS Aid Given/Received, Edit Fields, and the Add Additional Aid trash cancel (unless the operator reports a new bug).

## Open decisions
- Production database after PR 77 is unconfirmed.
- Repair Made completion currently requires a cost, a part and an attachment.
- Pay types stay On Shift / Overtime / Comp Time.
- NERIS Non FD direction and named private EMS agencies stay local (department fields / draft); not exported yet.
- Property/content loss stays a department field until Incident Analysis UI exists.