# Session — 2026-11-30 — Narrative Builder template persistence

## Branch / tip
- Fix developed and verified on staging branch `submenu/neris-golive-cifpd`.
- Cherry-picked to `main` via `cursor/narrative-template-persist-d679`.

## Fix
- Setup/Configuration (`POST /api/department-details`) was wiping `narrativeTemplates`.
- Server preserves those keys when omitted; Setup/Configuration omits them; Narrative Builder auto-saves.

<<<<<<< HEAD
## Files
- `server/neris-proxy.mjs`
- `src/App.tsx`
- `src/pages/NarrativeBuilderAdminPage.tsx`
=======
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
>>>>>>> 9b31abc (fix(narrative): harden template persistence against setup saves)
