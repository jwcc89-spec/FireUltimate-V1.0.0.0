# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2027-01-01 (America/Chicago). Product version **2.1.2**.

## Tip
- Branch `NEMSIS/compliance`, worktree `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2`. Staging `staging/staging-checks` (`https://kankakee.staging.fireultimate.app`).
- NERIS Edit Fields Steps 1–4 are on staging. Plan: `docs/plans/canvases/neris-edit-fields-plan.canvas.tsx`. Do not mark that plan Done until the operator click-check passes.

## Next
- Operator click-check for NERIS Edit Fields, then sprint B1, then B2.
- B2 must move the rules in `src/nerisEditCatalog.ts` to the new rule format, not write a second copy. Hidden NERIS fields already come back when required for the five Risk Reduction questions.

## Hard rules
- Merge staging at session start. Conflict: stop and name the files. Never force-push.
- Staging-only click tests. No Prisma / migration / auth change without OK. Leave `main` alone.
- Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays.
- Never change the NERIS export or `NerisDraft` unless the operator names that send batch.
- `npm test`: 2 known local-Postgres failures OK. Lane A owns the sprint canvas Updated line.
- End with **Agent used for this response:** + model actually used.

## Open decisions / waiting
- Per-unit Staged time is not sent to NERIS (`stagedTime` vs export `stagingTime`). Needs operator OK.
- Fire, Exposures and Rescues/Casualties send, and the NERIS 1.6 list, wait on a sprint plan update.
