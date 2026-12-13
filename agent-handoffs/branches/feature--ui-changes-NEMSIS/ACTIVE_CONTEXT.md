# Active Context Snapshot (feature/ui-changes-NEMSIS)

**Keep this file short.** Agents update it at session end. Put finished long history in `ACTIVE_CONTEXT_ARCHIVE.md` (create if missing). Session detail goes in `sessions/`, not here.

---

## Current branch
- `feature/ui-changes-NEMSIS`

## Staging tip
- Nothing from this branch merged to `submenu/neris-golive-cifpd` yet (plan only).

## Active plan / Next
- Plan: [NERIS report — EMS look and layout](https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/b083a835-5aeb-4b3d-a283-c41b6ec6b7f7) — repo copy `docs/plans/canvases/neris-ems-look-plan.canvas.tsx`
- **Next:** get answers to the 4 'Still open' rows (header buttons, Admin tab visibility, Save button removal, autosave change-history volume), then Step 1.1 (hide main menu while a NERIS report is open).

## Do not re-do
- Screen comparison and first-round layout decisions are done (see canvas 'Decisions').

## Hard rules
- Operator tests on staging (`https://cifpdil.staging.fireultimate.app`), not local, unless there is no other way.
- No Prisma schema / migration / auth without explicit approval.
- Tenant isolation; NERIS export / NerisDraft / sign-in untouched unless approved; 24h time; no secrets in `payloadJson`; demo tenant persistent.
- Do not change EMS files; reuse EMS CSS classes, scope new CSS to the NERIS report.
- Scope is the NERIS report form only (`/reporting/neris/<call>`).
- One stage per batch; merge to `submenu/neris-golive-cifpd` and click-check before the next stage.
- End responses with **Agent used for this response:** and the **model actually used** (never hardcode a model name in start prompts).

## Open decisions / Later
- See canvas 'Decisions' → Still open, and 'Parked & future'.

## Session end checklist (agents)
1. Update this file — keep it short; archive old detail if needed.
2. Add one `sessions/` note.
3. Update canvas/plan copies if status changed.
4. Commit + push per branch rules.
