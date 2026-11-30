# Session — 2026-11-30 — Narrative Builder template persistence

## Branch / tip
- Fix developed and verified on staging branch `submenu/neris-golive-cifpd`.
- Cherry-picked to `main` via `cursor/narrative-template-persist-d679`.

## Cause
- Setup/Configuration (`POST /api/department-details`) replaced the whole department payload and wiped `narrativeTemplates`.
- Not logout/login and not Git deploys by themselves.

## Fix
- Server preserves `narrativeTemplates` / `narrativeBuilderEnabled` when a Setup/Configuration save omits them.
- Setup/Configuration POST omits those keys (never sends an empty list that would wipe them).
- Narrative Builder auto-saves edits; keeps an in-progress new template as a browser draft until Add template.

## Files
- `server/neris-proxy.mjs`
- `src/App.tsx`
- `src/pages/NarrativeBuilderAdminPage.tsx`

## Verified
- Staging click check passed after Render served the new JS bundle.
- Lint and build passed on the `main` cherry-pick branch.
