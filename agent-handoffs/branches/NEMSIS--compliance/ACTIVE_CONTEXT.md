# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2027-01-01 (America/Chicago). Product version **2.1.2**.

## Tip
- Branch `NEMSIS/compliance` at `48a7dca`. Staging `staging/staging-checks` (`https://kankakee.staging.fireultimate.app`).
- Sprint B1 and the NERIS Settings restyle click-checks passed. B2 not started.

## Next
- Sprint B2: one field-rule format. Move the rules in `src/nerisEditCatalog.ts` to the new format; do not write a second copy.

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
- HQ must turn on Reporting > NERIS Settings for kankakee (starts off). Superadmin can open the address while it is off.
- NERIS 1.5 must-fix list still waits on operator approval (B3 gate).
