# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2027-01-01 (America/Chicago). Product version **2.1.2**.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance`. Staging `staging/staging-checks` (`https://kankakee.staging.fireultimate.app`). Confirm `pwd`.
- Session start: fetch, `git pull --ff-only`, merge `origin/staging/staging-checks`. Changes: lint/build/test if code → commit + push → staging pull `--ff-only` → merge → push → switch back.
- Conflict: stop and name the files. Never force-push. No PR unless asked.
- Canvas: do not republish unless the canvas process requires it. Lane A owns the sprint canvas Updated line.

## Tip
- B0 click-checks passed. Closed dropdowns show the chosen name. Person/Owner fields can be marked required in Edit Fields.
- NERIS Validate lists are clickable and jump to the field. Workflows on the NERIS report can require several fields when one answer matches.
- Edit Fields labels non-API fields as Recommended by NERIS. Default required stays on until an admin unticks Required.

## Next
- **Kankakee sprint, Lane B.** A1 tables are on staging. Next is **B1 + B2** unless the operator asks for another NERIS follow-up first.
- Operator approved the whole NERIS 1.6 list in `docs/plans/NERIS_N13_SCHEMA_VERSION_FINDINGS.md`, including optional fields. Do not start that build until a dedicated agent updates the sprint plan. Sending Fire, Exposures and Rescues/Casualties is a later batch, also after that plan update.
- After the sprint: canvas step **6b.2**, following `docs/ems/production-rollout-checklist.md`.

## Hard rules
- Never leave uncommitted files. Staging-only click tests (numbered). No local `npm run dev` unless no other way.
- IDPH has **no test service**: never submit a made-up chart.
- No Prisma / migration / auth change without OK. Leave `main` alone.
- Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays.
- Never change the NERIS export or `NerisDraft`.
- `npm test`: 2 known local-Postgres failures OK.
- End with **Agent used for this response:** + model actually used.

## Open decisions / waiting
- Operator wants Fire, Exposures and Rescues/Casualties sent to NERIS. Wait for the dedicated plan update before building it.
