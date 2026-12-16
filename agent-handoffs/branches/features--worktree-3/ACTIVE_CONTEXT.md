# Active Context Snapshot (features/worktree-3)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.**

Agents (not the operator) keep this file current at session end. Keep it short: current tip, Next step, hard rules, and pointers. Move long finished history into `ACTIVE_CONTEXT_ARCHIVE.md`.

Updated: 2026-12-16 (America/Chicago) — Stage 0 plan setup done (`a86761c` on this branch; staging merge `324df07`). Next = Stage 1.1 Logistics menu group, permission keys, move Checklists.

---

## Current branch
- `features/worktree-3`. Stage 0 files landed in `a86761c`. Fetch the latest branch tip at session start. This branch was cut from older staging; before Stage 1.1 code, merge latest `staging/staging-checks` into this branch so menu/permission files match staging.
- After lint/build/test (if code): pull this branch, commit + push, then fetch `staging/staging-checks`, merge this branch in (FF if possible, else `--no-ff`), and **push staging**. Switch back. Never force-push. No PR unless asked.

## Staging tip
- Fetch latest after every push. Stage 0 plan merge was `324df07`; handoff-tip merge followed. Multiple worktrees push staging. README conflict kept staging archive rules + Logistics row.

## Active plan / Next
- Plan: `docs/plans/canvases/logistics-plan.canvas.tsx` (live canvas + repo copy). Cursor plan file is no longer the live plan.
- **Next:** Stage 1.1 — Logistics menu group, permission keys (`logistics.view`, `controlled.sign`, `controlled.manage`, `supplies.manage`, `ppe.manage`), move Checklists. No schema.

## Do not re-do
- Stage 0 handoff folder, logistics canvas, README row, and task-2 note.

## Hard rules
- Operator click tests only on `https://cifpdil.staging.fireultimate.app`, not local, unless there is no other way.
- No Prisma schema / migration / auth without explicit approval. Stage 1.2 Assets needs schema approval. Stage 1.3 PIN needs auth approval.
- Tenant isolation; 24-hour time; no secrets in `payloadJson`; demo tenant persistent.
- End responses with **Agent used for this response:** and the **model actually used**.

## Open decisions / Later
- Narcotics count frequency, starting drug list, tag colors.
- Default PPE inspection and cleaning intervals.
- Photo uploads (no file storage yet).
- Parked: barcode scanning, offline phones, linking administered events to EMS charts.

## Session end checklist (agents)
1. Update this file — keep it short; archive old detail if needed.
2. Add one `sessions/` note.
3. Update canvas repo copy and live Cursor canvas if status changed.
4. Commit + push per branch rules.
