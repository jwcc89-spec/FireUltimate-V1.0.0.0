# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-22 (America/Chicago). Product version **2.1.2**. Next: 14.1 after go. Waiting on NEMSIS ticket NEMSD-7883.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance`. Staging `staging/staging-checks` (`https://cifpdil.staging.fireultimate.app` or ciems). Confirm `pwd`. Do not `cd` to a Mac path.
- Session start: fetch, check out `NEMSIS/compliance`, `git pull --ff-only`, merge `origin/staging/staging-checks`. Changes: lint/build/test if code → commit + push → staging pull `--ff-only` → merge → push → switch back.
- Conflict: stop and name the files. Never force-push. No PR unless asked. No schema/migration/auth without operator OK.
- Canvas: repo copy + weblink in `docs/plans/canvases/README.md` (`https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/77b8c064-648c-40e1-bfac-4b9b9482dee7`).

## Tip
- Product version `2.1.2` in `package.json`. NEMSIS EMS/DEM files write Creator `Fire Ultimate HQ`, Name `Fire Ultimate`, Version from `package.json`.
- Lock fixes stay: billing skip, signature names, Numeric pain, required Current Medications, eSituation.10 PN. Keep staging NERIS card; leftover NERIS labels say ePCR.
- Staging still needs the operator click-check of the NEMSIS XML identity after Render deploys.

## Plan and Next
- Canvas: `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx` and the weblink above. **Next:** 14.1 EMS|MC research — wait for operator go. Then 14b.1 Physio. Stages 15–16 planning only.
- Staging migration applied: `20261214180000_add_custom_fields_and_ems_qm`. Production still needs Neon backup + migrate deploy before Batch C/D.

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
