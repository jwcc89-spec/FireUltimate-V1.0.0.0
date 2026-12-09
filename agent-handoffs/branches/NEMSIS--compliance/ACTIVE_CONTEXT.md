# Active Context Snapshot (NEMSIS/compliance)

**Read this file at session start. Do not read `ACTIVE_CONTEXT_ARCHIVE.md` (if present) unless you need older history.** Keep this file short; long finished history goes to the archive.

Updated: 2026-12-09 (America/Chicago) — plan created; XML packages approved; Stage 6b (ciems department) added. Stages 0.1, 0.2 done. Next: Stage 0.3.

---

## Branch and push rule (every response)
- Work branch `NEMSIS/compliance`. Staging branch `submenu/neris-golive-cifpd` (Render auto-deploys; the operator tests only there).
- **After EVERY response that changes files:** lint/build/test if code changed → commit + push `NEMSIS/compliance` → `git fetch origin` → check out `submenu/neris-golive-cifpd`, `git pull --ff-only` → merge `NEMSIS/compliance` (FF if possible, else `--no-ff`) → `npm run build` if code changed → push staging → check out `NEMSIS/compliance`.
- Other agents push staging in parallel: always pull right before merging; never force-push; stop and ask on conflicts in files you did not touch. No PR unless asked.

## Tip
- Staging includes this branch through Stage 0.2 (docs/data only, no app code yet). Also committed the previously stray `website/` compliance page files.
- **Worktree:** `NEMSIS/compliance` is checked out in `/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2` (the main folder is on `feature/demo-modules` — never edit that branch). Work in the worktree.

## Active plan
- Canvas (repo copy is source of truth): `docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`. Stages 0–10 plus 6b.
- 0.1 DONE: official XSDs + national Schematron in `docs/ems/nemsis-3.5.1/` (public downloads, no login).
- 0.2 DONE: public IDPH files in `docs/ems/illinois/`. Newest IL Schematron is 3.5.0 (20231120); no public IL StateDataSet or 3.5.1 IL Schematron. OPERATOR to ask Kelly (agent cannot contact her).
- **Next: Stage 0.3** — install approved packages (xmllint-wasm, saxon-js, xslt3). Then 0.4 (coverage report). Package install touches package.json/lockfile: run lint/build/test.
- Pre-Testing Package: `docs/ems/nemsis-pretesting/`. Draft export `server/modules/emsNemsisXml.mjs` is NOT validated.
- Background only if needed: `docs/plans/ems-ehr-build-plan.md` ("Later" §), `docs/ems/README.md`.

## Decided (2026-12-09)
- Full path incl. HIPAA; validation on our server; automatic IDPH web service submission + monthly catch-up + history.
- Packages approved: `xmllint-wasm`, `saxon-js` + `xslt3`.
- Crescent-Iroquois EMS (IDPH agency 6773) is its own department: `ciems.staging.fireultimate.app`, later `ciems.fireultimate.app` (Stage 6b).
- Software target 2026-12-24; approvals depend on NEMSIS/IDPH.
- Do **not** submit the formal NEMSIS Compliance Application (90-day clock) until Stage 6 passes. No calls to NEMSIS/IDPH services without approval.

## Hard rules
- **Never end a session with uncommitted files** (a prior session left website files uncommitted). Run `git status`; commit everything or ask the operator.
- Staging-only click tests with numbered steps. No local `npm run dev` unless there is no other way.
- No Prisma schema / migration / auth / sign-in changes without explicit approval; apply migrations to staging before merging code that needs them.
- Never change NERIS export or `NerisDraft`. Tenant isolation (`request.tenant.id`). 24-hour time. No secrets in `payloadJson`. Demo tenant stays. Made-up patients only until HIPAA sign-off.
- `npm test`: 2 known local-Postgres failures OK.
- End responses with **Agent used for this response:** + the model actually used. Build default: Sonnet + medium unless the operator says Opus.

## Open decisions
- Software identity (Stage 2.1): recommended Creator = legal business name (operator to confirm), Name = FireUltimate, Version = real release number (package.json is 0.0.0).
- Addressed when reached: state-data storage (3.1), migrations EmsSubmission (8.1) / EmsAccessLog (9.2), BAAs.
- Waiting: Kelly/IDPH reply (endpoint, test credentials); NEMSIS Okta/CTA vendor login.
