# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2027-01-01 (America/Chicago). Product version **2.1.2**.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance`. Staging `staging/staging-checks` (`https://kankakee.staging.fireultimate.app`). Confirm `pwd`.
- Session start: fetch, `git pull --ff-only`, merge `origin/staging/staging-checks`. Changes: lint/build/test if code → commit + push → staging pull `--ff-only` → merge → push → switch back.
- Conflict: stop and name the files. Never force-push. No PR unless asked.
- Canvas: do not republish unless the canvas process requires it. Lane A owns the sprint canvas Updated line.

## Tip
- Recommended-by-NERIS click-checks passed on 2027-01-01. Defaults stay required until an admin unticks Required.
- Next agent: read `sessions/2027-01-01-neris-edit-fields-followup.md` and do that follow-up first.

## Next
- Operator asked for the Edit Fields follow-up in that session note: Resources, Risk Reduction, and ePCR-style dropdown/buttons.
- Earlier parked item: Fire, Exposures, and Rescues/Casualties answers are saved but not sent to NERIS. Do not build that until a dedicated agent updates the sprint plan.
- NERIS 1.6 list is approved and also waits on that plan update.
- Sprint B1+B2 after the operator follow-up, unless the operator says otherwise.

## Hard rules
- Never leave uncommitted files. Staging-only click tests (numbered). No local `npm run dev` unless no other way.
- IDPH has **no test service**: never submit a made-up chart.
- No Prisma / migration / auth change without OK. Leave `main` alone.
- Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays.
- Never change the NERIS export or `NerisDraft` unless the operator names that send batch.
- `npm test`: 2 known local-Postgres failures OK.
- End with **Agent used for this response:** + model actually used.

## Open decisions / waiting
- Operator wants Fire, Exposures and Rescues/Casualties sent to NERIS. Wait for the dedicated plan update before building it.
