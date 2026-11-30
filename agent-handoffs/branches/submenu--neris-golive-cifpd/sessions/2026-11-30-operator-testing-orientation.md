# Session — 2026-11-30 — Narrative Builder template persistence

## Branch / tip
- Fix developed and verified on staging branch `submenu/neris-golive-cifpd`.
- Cherry-picked to `main` via `cursor/narrative-template-persist-d679`.

## Fix
- Setup/Configuration (`POST /api/department-details`) was wiping `narrativeTemplates`.
- Server preserves those keys when omitted; Setup/Configuration omits them; Narrative Builder auto-saves.

## Files
- `server/neris-proxy.mjs`
- `src/App.tsx`
- `src/pages/NarrativeBuilderAdminPage.tsx`
