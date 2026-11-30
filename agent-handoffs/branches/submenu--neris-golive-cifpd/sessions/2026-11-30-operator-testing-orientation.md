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
- **Cause:** `POST /api/department-details` from Department Details / schedule save replaced the whole payload and omitted `narrativeTemplates`, wiping DB + localStorage. Not logout/git.
- **Fix:** Server preserves those keys when omitted; `persistDepartmentDetails` carries them from draft; Narrative Builder auto-saves on Add / Delete / Enable toggle.
- **Files:** `server/neris-proxy.mjs`, `src/App.tsx`, `src/pages/NarrativeBuilderAdminPage.tsx`
- **Verified:** `npm run lint`, `npm run build`, `node --check server/neris-proxy.mjs`

## Next
- Operator click-checks Narrative Builder persistence on staging after Render redeploy; then more named fixes.
