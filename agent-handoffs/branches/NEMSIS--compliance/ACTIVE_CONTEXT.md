# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2027-01-01 (America/Chicago). Product version **2.1.2**.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance`. Staging `staging/staging-checks` (`https://ciems.staging.fireultimate.app` or cifpdil). Confirm `pwd`.
- Session start: fetch, `git pull --ff-only`, merge `origin/staging/staging-checks`. Changes: lint/build/test if code → commit + push → staging pull `--ff-only` → merge → push → switch back.
- Conflict: stop and name the files. Never force-push. No PR unless asked.
- Canvas: update the repo copy, then republish to the same weblink (`docs/plans/canvases/README.md`). Local sessions have no publish tool: start a **cloud** agent (Task, environment cloud) told to WriteCanvas the repo copy to id `77b8c064-648c-40e1-bfac-4b9b9482dee7` and stop if it would create a new link. Compare sha256.

## Tip
- All staging click-checks through 2026-12-28 passed: Stage 15, Stage 16, 9.3 agent part, State Submission, required dots (Agency, Units, Demographics).
- IDPH sender (8.2/8.3) is built and **off**: `server/modules/emsSubmit.mjs`, ePCR Settings > State Submission. Nothing has contacted IDPH.

## Next
- **Kankakee sprint, Lane B** (`docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx`) overrides everything below. B0 click-checks passed. Follow-up on staging: closed dropdowns show the chosen name, and Person/Owner fields can be marked required in Edit Fields.
- Next is **B1 + B2** in one run, only after Lane A's A1 tables are applied on staging and merged.
- Operator approved the whole NERIS 1.6 list in `docs/plans/NERIS_N13_SCHEMA_VERSION_FINDINGS.md`, including optional fields. Do not start that build until a dedicated agent updates the sprint plan. Sending Fire, Exposures and Rescues/Casualties is a later batch, also after that plan update.
- After the sprint:
- Canvas step **6b.2**, following `docs/ems/production-rollout-checklist.md`. Clear its blockers first:
  1. Operator checks with the other worktrees: staging carries their work, so promoting to `main` promotes it too.
  2. Operator runs the read-only production `prisma migrate status` (checklist step 2).
  3. Operator asks Kelly for the IDPH **organization** value and whether she wants to watch the first real file.
- Then production ciems, then one QueryLimit login check (approved; sends no chart; run only when the operator says so).
- Small gap to offer: Vitals show dots only for the department's required categories, though NEMSIS also lists others (SpO2, ETCO2, glucose, ECG, stroke) as Required (Not Recorded allowed).

## Hard rules
- Never leave uncommitted files. Staging-only click tests (numbered). No local `npm run dev` unless no other way.
- IDPH has **no test service**: never submit a made-up chart. IDPH password goes only in production Render env, never in the repo, docs or staging. Real charts wait for BAAs, the 9.3 checklist and the contract.
- No Prisma / migration / auth change without OK. No calls to NEMSIS/IDPH/EMS|MC/Stryker without approval. Leave `main` alone.
- Edit Access is Super Admin only. Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only.
- Legal name "Fire Ultimate HQ"; product "Fire Ultimate". Never change the NERIS export or `NerisDraft`. Version bumps only when the operator names one.
- `npm test`: 2 known local-Postgres failures OK. Prefer Sonnet + medium unless operator says Opus.
- End with **Agent used for this response:** + model actually used.

## Open decisions / waiting
- Operator: 9.1 BAAs, 9.3 sign-off checklist (`docs/ems/data-handling-review.md`), 6 Stryker questions (`docs/ems/physio-lifenet-research.md`, monitor is LIFEPAK 35).
- Outside replies: NEMSIS VSA + Okta (NEMSD-7883, step 7.1), EMS|MC (14.2), Stryker (14b.2).
- Operator wants Fire, Exposures and Rescues/Casualties sent to NERIS. Wait for the dedicated plan update before building it.
- Undecided: separate Manual Defibrillation item; chart attachments (blocks QM Files tab); limiting locked-chart edits to the assigned reviewer (today anyone with QM access can edit when a Documentation review exists).
- Decided, do not reopen: SSN stays as is (Option B); Crew level/license get no dots (Recommended only).
