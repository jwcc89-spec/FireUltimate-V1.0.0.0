# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-17 evening (America/Chicago) — Planning review closed. All worktree-3 canvases now list Files / Checks / Gate per step. Logistics 1.1 hold released.

---

## Current branch
- `features/worktree-3`. Fetch the latest branch tip at session start. Before Logistics Stage 1.1 code, merge latest `staging/staging-checks` into this branch so menu/permission files match staging.
- `npm ci` was run 2026-12-17; rerun it if `package-lock.json` changes after a staging merge.
- After lint/build/test (if code): pull this branch, commit + push, then fetch `staging/staging-checks`, merge this branch in (FF if possible, else `--no-ff`), and **push staging**. Switch back. Never force-push. No PR unless asked.

## Staging tip
- 2026-12-17 evening: staging was merged into this branch and staging fast-forwarded to it. Fetch latest after every push; multiple worktrees push staging.
- `npm test`: 2 tests (`server/auth/sessions.test.mjs`, `server/fireRecovery.test.mjs`) need a local Postgres on 5432 and fail without it; the rest pass.

## Active plans / Next
- **Agent Next:** Logistics Stage 1.1 — `docs/plans/canvases/logistics-plan.canvas.tsx` (menu group + permission keys + move Checklists; no schema, no auth).
- **Operator Next:** Phone plan Stage 1.1 Apple Developer enrollment, then 1.2 Google Play, 1.6 Critical Alerts request — `mobile-response-plan.canvas.tsx`.
- Other plans (questions only): `payroll-plan` 0.3, `analytics-plan` 0.2, `dispatch-audio-plan` 0.3, `shared-foundations-plan` 0.2.
- Product order: NEMSIS first (product code), then phone app, Logistics, Payroll, Analytics, dispatch audio. Shared foundations stages are built just before the first plan that needs them.

## Do not re-do
- Stage 0 handoff folder, canvases, README rows, task-2 notes, and the Dec 17 evening review pass (Files / Checks / Gate on every step).

## Hard rules
- Operator click tests only on `https://cifpdil.staging.fireultimate.app`, not local, unless there is no other way.
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; 24-hour time; no secrets in `payloadJson`; demo tenant persistent.
- End responses with **Agent used for this response:** and the **model actually used**.

## Open decisions
- Each canvas's Decisions tab > Still open table is the source of truth.
