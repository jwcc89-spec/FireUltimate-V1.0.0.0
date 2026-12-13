# Active Context Snapshot (feature/ui-changes-NEMSIS)

**Keep this file short.** Agents update it at session end. Put finished long history in `ACTIVE_CONTEXT_ARCHIVE.md` (create if missing). Session detail goes in `sessions/`, not here.

---

## Current branch
- `feature/ui-changes-NEMSIS`

## Staging tip
- Stage 1 (53c7cd3) passed cifpdil click check. Stage 2 (3f76834) merged to `submenu/neris-golive-cifpd` on 2026-12-12; awaiting cifpdil click check.

## Active plan / Next
- Plan: [NERIS report — EMS look and layout](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/b083a835-5aeb-4b3d-a283-c41b6ec6b7f7) — repo copy `docs/plans/canvases/neris-ems-look-plan.canvas.tsx`
- **Next:** operator click-checks Stage 2 on cifpdil staging; then build Stage 3 (Step 3.1 group cards).

## Do not re-do
- Screen comparison and all layout decisions are done (see canvas 'Decisions').
- Stage 1 built: `neris-ehr-open` body class, EMS-style header, RequiredFields button.
- Stage 2 built: `src/nerisFormGroups.ts` (sub-section groups), header icon tabs with red counts/green checks, pinned `ems-ehr-subnav` with scroll-spy and filled/total, Previous/Next pager (Save kept until Stage 5).

## Hard rules
- No screenshots or videos (operator request 2026-12-12).
- Operator tests on staging (`https://cifpdil.staging.fireultimate.app`), not local, unless there is no other way.
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; NERIS export / NerisDraft / sign-in untouched unless approved; 24h time; no secrets in `payloadJson`; demo tenant persistent.
- Do not change EMS files; reuse EMS CSS classes, scope new CSS to the NERIS report.
- Scope is the NERIS report form only (`/reporting/neris/<call>`).
- One stage per batch; merge to `submenu/neris-golive-cifpd` and click-check before the next stage.
- End responses with **Agent used for this response:** and the **model actually used** (never hardcode a model name in start prompts).

## Open decisions / Later
- None open. See canvas 'Parked & future'.
- Local check setup (cloud VM only): Postgres `fu_local`, `.env.server` (gitignored), demo tenant admin login; tmux sessions `fu-proxy`, `fu-vite`.

## Session end checklist (agents)
1. Update this file — keep it short; archive old detail if needed.
2. Add one `sessions/` note.
3. Update canvas/plan copies if status changed.
4. Commit + push per branch rules.
