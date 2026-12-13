# Session — NERIS EMS look Stage 5 autosave (5.1 + 5.2)

**Branch:** `feature/ui-changes-NEMSIS`  
**When:** December 13, 2026 (UTC)

## Built
- `src/nerisAutosave.ts` (+ `.test.ts`, added to `npm test`): 1.5 s delay, draft signature, 24-hour save clock, indicator label.
- `NerisReportFormPage.tsx`: autosave after 1.5 s, one save at a time (App.tsx already chains PATCHes), skipped when locked (In Review/Exported), off-list (`reportRemoved`), or deleting. Arms on first edit/click in the form body, so opening a report never saves. `persistNerisDraft` now returns a promise and drives the indicator; Next/Validate/Export saves share it.
- Header indicator: `Unsaved changes…`, `Saving…`, `All changes saved HH:MM`, `Not saved · Retry`, `Not saved: changed elsewhere` (conflict also opens the existing pop-up).
- Save before: tab switch, Previous, Print, Export/Validate-Export, Close/back (unmount). Browser close: `beforeunload` warns when unsaved, `pagehide` sends a keepalive PATCH (`patchNerisDraftOnLeave`, wired in `App.tsx`).
- No server, schema, auth, or EMS change. Save button kept (5.3 waits for staging click-check).

## Next
- Operator click-check on kankakee staging, then Stage 5.3.

## Update — Stage 5.3
- 5.1/5.2 passed staging click-check. Save button and `handleSaveDraft` removed; bottom row is Previous / Next.
- Reports off the NERIS list (`reportRemoved`) are no longer skipped by autosave: the first change (or Next) puts them back. Notice text now says "Making a change puts it back."
- Next: operator click-check 5.3, then Stage 6.1.
