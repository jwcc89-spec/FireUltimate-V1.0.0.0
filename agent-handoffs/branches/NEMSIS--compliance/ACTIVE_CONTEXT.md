# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` unless you need older history.** Keep this file short.

Updated: 2026-12-22 (America/Chicago). Lock click-check: Current Medications required; eSituation.10 PN export fixed. Next: 14.1 after go.

## Branch and push rule (every response with changes)
- Work branch `NEMSIS/compliance`. Cloud agents use the repo already open; confirm with `pwd`. Do not `cd` to a Mac path. Staging `staging/staging-checks` (operator tests: `https://cifpdil.staging.fireultimate.app` or ciems).
- Session start: `git fetch origin`, check out `NEMSIS/compliance`, `git pull --ff-only`, then merge `origin/staging/staging-checks`. Every change: lint/build/test if code → commit + push → check out staging, `git pull --ff-only` → merge → push staging → switch back.
- If Git reports a conflict, stop and name the files. Do not edit those files or pick a side.
- Plan canvas: repo copy AND the same Cursor weblink in `docs/plans/canvases/README.md` (`https://cursor.com/canvas/store-145781ad-9ad5-4dec-b4ef-ebe57ce55ee4/77b8c064-648c-40e1-bfac-4b9b9482dee7`). After a plan change, republish that same link. Never force-push. No PR unless asked. No schema/migration/auth without operator OK.

## Tip
- Operator chose: keep staging’s NERIS card (`NerisCustomFieldsCard.tsx`), then rename leftover NERIS labels “EMS charts” / “Also on EMS” to ePCR. README kept staging’s backlog row and NEMSIS 13.10–13.12 row. Next: 14.1 after go. Click-check 13.10–13.12 on staging.

## Plan and Next
- Canvas: `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx` and the weblink above. **Next:** 14.1 — EMS|MC research (after operator go). Waiting staging click-check for 13.10–13.12, including lock/signature/pain, required Current Medications, and eSituation.10 Symptom Not Present.
- Built this session: 13.10 Clinical after Documentation (Approved / Approved - Do Not Bill; locked Documentation + Clinical names; Clinical-only Type polish), 13.11 ePCR labels, 13.12 resident ZIP list → ePayment.08. No schema/migration/auth.
- Later: 14b.1 Physio cloud research. Stages 15–16 planning only.
- Staging migration already applied: `20261214180000_add_custom_fields_and_ems_qm`. Production still needs Neon backup + migrate deploy before Batch C/D go live.

## Hard rules
- Never leave uncommitted files. Staging-only click tests (numbered). No local `npm run dev` unless no other way.
- Edit Access is Super Admin only. Do not ask an admin to use it.
- No Prisma schema / migration / auth without explicit approval; apply migrations on staging before merging code that needs them.
- Legal name "Fire Ultimate HQ". Never change NERIS export or `NerisDraft`. Tenant isolation. 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only.
- No calls to NEMSIS/IDPH/EMS|MC/Physio without approval. `npm test`: 2 known local-Postgres failures OK.
- Leave `main` alone. End with **Agent used for this response:** + model actually used. Prefer Sonnet + medium unless operator says Opus.

## Open decisions / do-not-re-do
- Do not re-do Batch A/B/C/D, the 2026-12-17 QM polish, 13.9, or 13.10–13.12 unless a new click-test bug.
- Staging NERIS Edit Fields rewrite stays. Do not restore the old NERIS department-fields card Edit/Add/Remove UI.
- Lock must not require ePayment.01 / ePayment.50 (admin-only billing). Primary Provider signature name = Primary Patient Caregiver; Secondary = Driver/Pilot. Pain Scale Type defaults to Numeric.
- History Medications required when patient contact is made (RxNorm or None Reported). Other Associated Symptoms: Symptom Not Present needs an ICD-10 code; use Symptoms Assessed, Not Present.
- 13.9 decided: path A. Key `ems.qm.clinical`; User without `ems.qm` is locked to QM routes. Review type must stay named Clinical. No new role.
- 13.10 decided: finished Documentation = Approved and Approved - Do Not Bill; Documentation and Clinical names locked.
- 13.12 decided: multi-ZIP list allowed; reuse `ePayment.08`; patient home ZIP only.
- Open: EMS|MC and Physio contact / BAA. QM Files tab still blocked on chart attachments.
