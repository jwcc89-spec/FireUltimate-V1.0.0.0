# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-24 (America/Chicago). Product version **2.1.2**. 15.1–15.6 passed click-check 2026-12-24. Stage 16 and State Submission click-checks passed (2026-12-26). 9.3 agent review, Patient Lookup POST and Destination address fix passed click-check 2026-12-24. Monitor is LIFEPAK 35 (not 15). Waiting on NEMSIS ticket NEMSD-7883, EMS|MC and Stryker replies.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance`. Staging `staging/staging-checks` (`https://cifpdil.staging.fireultimate.app` or ciems). Confirm `pwd`. Do not `cd` to a Mac path.
- Session start: fetch, check out `NEMSIS/compliance`, `git pull --ff-only`, merge `origin/staging/staging-checks`. Changes: lint/build/test if code → commit + push → staging pull `--ff-only` → merge → push → switch back.
- Conflict: stop and name the files. Never force-push. No PR unless asked. No schema/migration/auth without operator OK.
- Canvas: repo copy + weblink in `docs/plans/canvases/README.md` (`https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/77b8c064-648c-40e1-bfac-4b9b9482dee7`).

## Tip
- Product version `2.1.2` in `package.json`. NEMSIS EMS/DEM files write Creator `Fire Ultimate HQ`, Name `Fire Ultimate`, Version from `package.json`.
- Lock fixes stay: billing skip, signature names, Numeric pain, required Current Medications, eSituation.10 PN. Keep staging NERIS card; leftover NERIS labels say ePCR.
- Operator click-check of the 2.1.2 identity (EMS and DEM XML) passed on staging 2026-12-22.

## Plan and Next
- Canvas: `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx` and the weblink above. **Next:** IDPH credentials arrived 2026-12-24 (user `IL-6773-a`, system 0746, `https://data.biospatial.io/NemsisWsService/?wsdl`; password never in repo/chat docs; no test endpoint). 8.2/8.3 built 2026-12-24 (`server/modules/emsSubmit.mjs`, EMS Settings > State Submission; env `IDPH_NEMSIS_MODE/URL/ACCOUNTS`, production only). Next: `docs/ems/production-rollout-checklist.md` blockers (what goes to main, prod migrate status, IDPH organization value), then 6b.2 production ciems and one QueryLimit login check (approved). SSN decided 2026-12-24: keep as is (Option B). Not vendor-blocked after that: 9.1 BAA research refresh. Waiting: 7.1/8.2 (NEMSIS + IDPH logins), 14.2 (EMS|MC), 14b.2 (Stryker). Open: Manual Defibrillation item; workflow rule format when Shared foundations Stage 7 decides; Destination pick-list address bug fixed 2026-12-24.
- 14.1 done: `docs/ems/emsmc-billing-research.md`; questions sent via emsmc.com form 2026-12-23. 14.2 waits on reply.
- 14b.1 done: `docs/ems/physio-lifenet-research.md`. 14b.2 waits on Stryker / LIFENET answers.
- Weblink republished 2026-12-24 by a cloud agent (same link, sha256 matches the repo copy). Local sessions have no canvas publish tool: to republish, start a **cloud** agent (Task, environment cloud) told to WriteCanvas the repo copy to canvas id `77b8c064-648c-40e1-bfac-4b9b9482dee7` and stop if it would create a new link.
- Staging migration applied: `20261214180000_add_custom_fields_and_ems_qm`. `20261224190000_add_ems_qm_review_score` applied on staging 2026-12-24. Production needs Neon backup + migrate deploy for both.

## Hard rules
- Never leave uncommitted files. Staging-only click tests (numbered). No local `npm run dev` unless no other way.
- Edit Access is Super Admin only. Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only.
- Legal name "Fire Ultimate HQ". Product name "Fire Ultimate". Version `2.1.2`. Never change NERIS export or `NerisDraft`.
- No Prisma / migration / auth without OK. No calls to NEMSIS/IDPH/EMS|MC/Physio without approval.
- `npm test`: 2 known local-Postgres failures OK. Leave `main` alone. Prefer Sonnet + medium unless operator says Opus.
- End with **Agent used for this response:** + model actually used.

## Open decisions / do-not-re-do
- Do not re-do Batch A/B/C/D, 13.9, 13.10–13.12, the 2026-12-22 lock click-check fixes, or the 2.1.2 identity change unless a new bug.
- Version bumps only when the operator names a new release number. Patch = small UI/fix; minor = new module; major = large release.
- Staging NERIS Edit Fields rewrite stays.
- Lock skips ePayment.01 / ePayment.50. History Medications required on patient contact (RxNorm or None Reported). Symptom Not Present needs an ICD-10 code.
- Open: NEMSIS VSA + Okta; EMS|MC and Physio contact / BAA. QM Files tab blocked on chart attachments.
