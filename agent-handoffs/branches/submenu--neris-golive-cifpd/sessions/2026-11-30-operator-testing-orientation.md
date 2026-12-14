# Session — 2026-11-30 — Operator testing orientation

## Branch / tip
- Branch: `submenu/neris-golive-cifpd`
- Commit at start: `10abaaa` (fix(users): keep calendar data when deleting a sign-in)

## What this session is
- Operator asked agent to review latest docs/context and get ready for staging test feedback (fixes one-by-one or in batches).
- No feature coding in this orientation pass.

## Docs / context read
- `.cursor/project-context.md`, `cursoragent-context.md`
- Branch `ACTIVE_CONTEXT.md`, `COPY_PASTE_START_PROMPT.md`
- `docs/PRIORITY_WHAT_NEEDS_TO_BE_COMPLETED.md`, `docs/click_by_click_checks.md`
- `docs/plans/demo-week-build-plan.md`, `docs/plans/ems-ehr-build-plan.md`
- `docs/plans/task-2-multitenant-domain-plan.md` (pointer / personnel rule)
- `agent-handoffs/branches/feature--demo-modules/ACTIVE_CONTEXT.md` (demo history; staging merges land here)

## Ready posture
- Stay on `submenu/neris-golive-cifpd` unless told to switch.
- Wait for operator to name the change (single item or batch).
- Preflight before multi-file edits; lint + build after app/server changes; staging click steps for the operator.
- Update this session note and ACTIVE_CONTEXT as work lands.

## Fix shipped — Narrative Builder templates disappearing
- **Cause:** Setup/Configuration (`persistDepartmentDetails` → `POST /api/department-details`) replaced the whole payload and omitted/wiped `narrativeTemplates`. Not logout/git. UI label is Setup/Configuration, not “Department Details.”
- **Round 1 (`c7b5bbe`):** server preserve + carry-forward. **Staging still served old JS** (`index-Bqv8FWqG.js`) when operator retested — wipe still happened; 20 min of edit work also needed header Save.
- **Round 2:** Setup/Configuration POST omits narrative keys entirely; localStorage merge keeps drafts; re-GET after save; Narrative Builder autosaves edits (800ms), keeps in-progress new template as browser draft, Done editing flushes save.
- **Files:** `server/neris-proxy.mjs`, `src/App.tsx`, `src/pages/NarrativeBuilderAdminPage.tsx`
- **Verified:** `npm run lint`, `npm run build` → `dist/assets/index-4MoD1xbH.js`

## Next
- Operator waits for Render; confirm staging JS is not `index-Bqv8FWqG.js`; retest Narrative Builder persistence.

## Batch shipped — schedule seats (2026-12-01)
- HIRE / HIRE one line, default calendar view setting, Schedule Settings left menu, Seat field, Effective Date history, no auto-promotion, seat-level qualification prompt (split-seat case), Populate Schedule.
- Details: `ACTIVE_CONTEXT.md` → "Schedule seats batch (2026-12-01)".
- OOR: reuse qualification override; approved override placements show green for everyone.
