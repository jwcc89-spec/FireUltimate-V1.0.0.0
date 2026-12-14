# Active Context Snapshot (staging/staging-checks)

## Tip (2026-12-14 evening, America/Chicago — staging branch rename)
- **Git staging branch** is now **`staging/staging-checks`** (was `submenu/neris-golive-cifpd`). Handoff folder: `agent-handoffs/branches/staging--staging-checks/`.
- Agents merge finished work into **`staging/staging-checks`** and push it. Do not use the old branch name for new merges.
- Operator: Render staging Web Service **Branch** must be **`staging/staging-checks`**. After that is Live, the old branch name can be deleted on GitHub.
- **Crescent production smoke:** passed. Fire Recovery credentials may still need restore on CIFPDIL (Welcome email / Neon Tenant columns / staging); confirm Render has `FIRE_RECOVERY_CREDENTIAL_KEY` and `FIRE_RECOVERY_MODE`.
- **HIPAA:** **Render BAA still open** — park hosting alternatives for later (cost).
- Ongoing feature work stays on this branch; next production cut is an intentional staging→`main` release only.

## Tip (2026-12-14, America/Chicago — production catch-up)
- **Production (`main`)** includes this branch through frozen tip `a1ce93a` via PR [#68](https://github.com/jwcc89-spec/FireUltimate-V1.0.0.0/pull/68), plus PR [#69](https://github.com/jwcc89-spec/FireUltimate-V1.0.0.0/pull/69) (Fire Ultimate HQ public pages). Production migrations applied (operator). Crescent smoke: `https://cifpdil.fireultimate.app`.
- **This branch** remains the Render staging build. New work still merges here first. `main` may be ahead of this tip (SEO + company-name commits). Before the next release to `main`, merge or rebase so staging does not drop those pages, or re-apply them in the release PR.
- See `.cursor/project-context.md` § Production vs staging.

## Current focus (2026-12-09, America/Chicago — NEMSIS compliance kickoff)
- **Branch:** `staging/staging-checks`. No app code changed in this chat.
- **Operator online kickoff done:** NEMSIS TAC new-vendor account; read compliance overview; downloaded v3.5.1 Pre-Testing Package; emailed IDPH Kelly Vrablic (`Kelly.Vrablic@illinois.gov`) with pilot **Crescent-Iroquois EMS** (not Crescent-Iroquois Fire Department); bookmarked NEMSIS/IDPH pages.
- **Waiting:** Okta/CTA account setup; Kelly’s reply on Illinois validation + test credentials.
- **Do not** submit the formal NEMSIS Compliance Application yet (90-day clock).
- **Next:** build a dedicated NEMSIS Collect Data + Illinois IDPH **compliance canvas plan**, then software waves (valid EMS+DEM XML, Schematron/XSD, pre-test cases, TAC, IDPH submit, HIPAA). Operator may use Opus for the plan.
- **Source docs:** `docs/plans/ems-ehr-build-plan.md` (Later §), `docs/ems/README.md`, `docs/integrations.md`. Draft XML only: `server/modules/emsNemsisXml.mjs`.
- **Handoff:** `agent-handoffs/branches/staging--staging-checks/sessions/2026-12-09-nemsis-compliance-kickoff.md`
- Older sections below are history. KANCOMM operator follow-ups still open if Incidents/occupancy or Reprocess still need work.

## Current focus (2026-12-07 evening, America/Chicago — KANCOMM session end)
- **Tip:** `3fae252` — Merge pull request #65 (Raw Email reprocess). KANCOMM work is on this branch through PRs **#61, #62, #64, #65**.
- **Built:** ICOMM/KANCOMM profile, `Incident.occupancy`, HTML-only email text, notes between the address and the CAD bracket, Raw Email **Reprocess with current rules**.
- **Crescent:** stays on ICOMM. Do not change that path unless asked.
- **Operator still:** (1) apply migration `20261207180000_add_incident_occupancy` on staging Neon if Incidents shows “Unexpected incidents list error”; (2) hard-refresh `https://kankakee.staging.fireultimate.app`, confirm Preview, then Reprocess old Raw Email rows; (3) confirm one Draft per dispatch number.
- **Later, not now:** map the trailing callback phone; optional Subject/Date header labels.
- **Read next:** `agent-handoffs/branches/staging--staging-checks/sessions/2026-12-07-kancomm-cad-session-end.md` and `docs/plans/canvases/kancomm-cad-parsing-plan.canvas.tsx`.
- Older sections below are history. Do not treat the November tip as current.

## Current branch
- `staging/staging-checks`
- **Tip (2026-11-30):** `10abaaa` — fix(users): keep calendar data when deleting a sign-in

## Schedule HIRE / HIRE on split OT seats (2026-11-30)
- Bug: day-block split with OT on both empty segments showed calendar **OPEN** (red) instead of **HIRE / HIRE**.
- Cause: calendar merge dropped empty OT placeholders and redrew one non-OT OPEN window.
- Fix: `mergeDynamicHireSegments` keeps empty OT segments; tests in `src/scheduleDynamicHire.test.ts`. Commit `7290da3`.

## Schedule seats batch (2026-12-01)
- **HIRE / HIRE one line:** smaller split pill text/padding, flex basis with slack, day column 7.4rem.
- **Default calendar view:** Schedule Setup → Default calendar view (Week/Month), payload key `scheduleDefaultCalendarView`, department-wide. A `?date=` link still opens week.
- **Schedule Settings layout:** left menu (same classes as Setup/Configuration); Enable Schedule in the sidebar header; editor renders inline (portal into right pane). Other pages still use the modal.
- **Seat field:** Personnel `seatRole` (`officer` / `driver` / `backstep`). Defaults place Officer seat 1, Driver seat 2, BackStep 3+; no seat = open seats in list order (`placePersonnelBySeatRole`).
- **Effective Date:** editing shift/station/apparatus/seat on an existing person saves `assignmentHistory` (`withPersonnelEffectiveDate`); schedule defaults and Kelly use `personnelOnDate`. Saved days never change.
- **No promotion:** removed reorder on day-block close, on load (`didPlaceQualifications`), and on drop; Kelly/leave leaves the seat empty instead of shifting people up.
- **Qualification prompt:** drop/select now checks the actual seat (not "can this person fill any open requirement"). Root cause of the missing "Place in seat" prompt: with the lower seat split, crew-level check let a Lt OOR into the officer seat because he could fill the empty lower seat. Split-seat prompts now place into the exact timed piece.
- **Populate Schedule:** button left of X/Undo (sub admin+). Copies apparatus seats, splits and timed pieces from one shift day to rest of month / through a date / picked days. Skips leave rows; anyone on leave/Kelly that day keeps an open seat; seats holding a trade are left alone; one Undo.
- **Out of Rank (green):** operator chose to reuse the qualification override. A name placed through an approved override ("Place in seat") shows green on the calendar for everyone (`OUT_OF_RANK_STYLE`). Pending requests keep "(Pending)" until approved.
- **Tests:** `src/schedulePersonnelSeats.test.ts`.

## Trades / Kelly batch (2026-12-01)
- **OT red:** any person in a segment with OT checked shows red text (no qualification color, no green/blue).
- **Inline Schedule Settings tables:** Personnel / Apparatus / Qualifications tables have no 280px cap inside the inline editor.
- **Kelly Rotation:** one rotation per member. Choosing a member who already has one loads it and the button becomes Update.
- **Trade Requests:** Trade Type dropdown first (Hours / Kelly Days). Hours = old form plus **24 hour** checkbox (sends start = end = shift start; server allows equal times only with `fullShift: true`).
- **Kelly day trades (no schema change):** marked by `tradeKind: "kelly"` on the first `historyJson` entry; `tradeDate` = requester's Kelly day, `paybackDate` = counterpart's Kelly day, times blank. Server checks setting `tradeKellyDayAllowed`, same shift, both dates are real Kelly days (`server/trades/kellyDays.mjs`, mirrors `src/kellyDays.ts`), within 365 days, no overlapping open Kelly trade. After the counterpart accepts it always goes to admin approval.
- **Schedule effect (replaced 2026-12-01 round 2):** approval now writes both days (`applyKellyTrade` in `server/trades/applySchedule.mjs`): the person working goes back to their own Personnel seat, the person off goes to the Kelly row and leaves their seat. `scheduleChangeJson` saves the old days; cancel restores them. Trades accepted before this round have no `scheduleChangeJson` and cancel as status-only — operator should cancel and redo them.
- **Blue:** every name in an in-effect trade on its trade date (and payback date) shows blue (`TRADE_STYLE`). Info row shows `WICJ KDT RITD` in blue on both Kelly days.
- **Tests:** `server/trades/kellyDays.test.mjs` (server vs client Kelly math, swap rules).

## Trades round 2 (2026-12-01)
- **Unsaved days:** server trade checks and approval used to read only saved schedule rows ("not scheduled" until an admin re-placed names). `server/trades/scheduleDefaults.mjs` is a server copy of the page's default day (seat role, Personnel history, Kelly rotations + Kelly trades). `tradeScheduleRows` in `neris-proxy.mjs` fills missing days/units before eligibility and approval.
- **Seat placement:** when the arriving person meets every seat the leaving person holds on that unit, they take that exact seat (`coverSeatDirectly`). Otherwise the old rank re-seat runs.
- **Trade labels:** hours trades show `REQ TRD CP 07:00-19:00` (or `24 HR`) in the Trades row (Info row if Trades is hidden).
- **Day block drag:** a single-name seat can be dragged to an open seat or onto another single-name apparatus seat (swap). Qualification checks run before anything is cleared.
- **Split pills:** names show as `WICJ` (`formatScheduleSegmentToken`).
- **Allow members to self schedule:** Schedule Settings checkbox `scheduleSelfScheduleAllowed` (default on). Off = regular users view only (no day block, no claiming); server refuses limited schedule saves with 403.
- **Tests:** `server/trades/scheduleDefaults.test.mjs`.

## Schedule round 3 (2026-12-01)
- **Gear button** (admins only) next to X / Undo on the schedule header opens `/admin-functions/scheduler-settings`.
- **Trade form:** Start Time, End Time and the 24 hour box sit on one line (`trade-request-time-row`).
- **Kelly trade qualifications:** `applyKellyTrade` (with `payload`) only seats the returning person in an open seat they are qualified for (home seat first, then any open qualified seat on that unit). Otherwise they are left off the apparatus, the approval response carries a `message`, and the schedule page flags the day: red bold date chip, and the day block lists that person first with a red `!` until they are in a seat (`kellyTradeNeedsSeat`, derived — nothing extra stored).
- **Populate Schedule redesigned:** dialog lists every apparatus with its seats, prefilled from Personnel (seat role placement, Kelly ignored). Admin sets the open seats (a name can only be used once; unqualified picks are red and block Populate). Fills every shift day from the start day to the end of that month; Kelly/leave people leave their seat open that day; trade seats untouched; splits and OT on overwritten seats are cleared. Undo restores.

## Current focus (2026-11-30 — operator testing session)
- **Mode:** Operator is click-testing on staging. Agent waits for feedback and applies fixes **one-by-one or in named batches**. Match existing UI/API style. Do not invent new work.
- **Staging:** Render builds this branch. Test on `https://cifpdil.staging.fireultimate.app` (CIFPD / NERIS) and `https://kankdemo.staging.fireultimate.app` (demo modules / EMS). No local `npm run dev` unless unavoidable.
- **Shipped this session:** Narrative Builder persistence hardened (round 2). Staging had not picked up round 1 yet (`index-Bqv8FWqG.js`). Round 2: Setup/Configuration POST **omits** narrative keys (never sends `[]`); server still preserves when omitted; after save re-GETs full payload into localStorage; Narrative Builder debounced auto-save on edits, local draft for in-progress new template, Done editing flushes save. UI name is **Admin Functions → Setup/Configuration** (code still says department-details).
- **Demo modules (merged here):** W0–W7 (Maintenance, Maps, Displays, Checklists, Dashboard, Policies, Fire Prevention) + EMS E0–E7 + ESO feedback + click-check polish. Latest small ship: delete sign-in for personnel users without wiping calendar data (`34e6b33`, `10abaaa`).
- **EMS next (after operator review):** NEMSIS XML nest/Not Values + TAC/Illinois validate; crew level/license from Personnel Management once design is approved. Plan: `docs/plans/ems-ehr-build-plan.md`.
- **W8/W9 Payroll:** parked. Personnel fields live in Personnel Management → Users; ask before adding any person field.
- **Open NERIS/priority items:** see `docs/PRIORITY_WHAT_NEEDS_TO_BE_COMPLETED.md`. Waiting on click check: N6, N19, E2, C1/C3/C4/C7. Do not start until named.
- **CAD Batches J/K:** still on hold until the operator lifts it.
- **Fire Recovery email (A2–A6):** waiting on vendor reply; do not change mappings.
- **Holds / hard rules:** tenant isolation; no secrets in `payloadJson`; no Prisma/migration/auth without explicit approval; 24-hour time; NERIS print + required-fields parity when form fields change.

## Narrative template persistence (2026-11-30)
- Cherry-picked to `main` via `cursor/narrative-template-persist-d679`.
- Setup/Configuration no longer wipes Narrative Builder templates; edits auto-save; server preserves `narrativeTemplates` when omitted.


## Current focus (2026-11-13 — evening review)
- **Open work list:** `docs/PRIORITY_WHAT_NEEDS_TO_BE_COMPLETED.md` is the list to work from. Reorganized 2026-11-17 by topic. Do not start a new build until the operator names the item.
- **N13 (2026-11-17):** Live NERIS schema is **1.5.x** (OpenAPI **1.5.3**). “NERIS 2.0” is still future. Our form is pre–1.5. Gap list: `docs/plans/NERIS_N13_SCHEMA_VERSION_FINDINGS.md`. No form changes until the operator picks which 1.5 fields to add.
- **N14 / N15 / N16 (2026-11-17 evening):** Done. Narrative Builder Resources values, Validate/Export, and the washed-out Export button passed. Import and Get Incident (Test) stay for superadmin only.
- **N17:** The primary responding unit is the first unit in the Resources list, not the earliest on-scene unit. Do not change that until named. Preferred rule is earliest on-scene time.
- **N18 (2026-11-17 evening):** Done. Complete and Collapse saves a valid Resources unit, and the personnel and times remain after reload.
- **D1 (2026-11-17 evening):** Done. Watseka staging has the weekday 12-hour schedule. Crescent’s 24/48 schedule is unchanged.
- **E12 (2026-11-17 evening):** Done. Reset password opens an in-app form with **Save Reset Password**.
- **E16 (2026-11-17 evening):** Done. Staging and production are two separate Render services.
- **F5 (2026-11-17 evening):** Done. Dispatched and canceled en route fills Dispatch, Canceled, and Clear with the call arrival time.
- **G2 (2026-11-17 evening):** Done. The Fire Recovery preview opens after NERIS accepted the export. Incident type and Alarm fit without scrolling, and **Confirm and send** is a second click.
- **N12 (2026-11-17 evening):** Done. On View Exports, **Not sent** opens the bill preview for a billable motor-vehicle call. **Confirm and send** is a second click. A non-billable call shows a grey long dash and is not clickable.
- **N19 (2026-11-22):** Waiting on click check. Structure fires require the four Risk Reduction presence answers, export sends those NERIS modules, Show Required Fields Only hides a field until it is required, and Was aid given or received is required.
- **G3 (2026-11-17 evening):** Done. A second **Confirm and send** does not create a second bill. The tracking ID and the export date stay the same.
- **NERIS re-export:** a second export updates the same incident. It does not create a second one. The re-export-then-bill button is not approved.
- **Fire Recovery email (2026-11-17):** Follow-up sent covering A2 cleared time, A3 Is Resident No, A4 commercial trucking, A5 lost tracking ID, A6 billing status timing. Status: **Open / Waiting on Email Reply**. Do not change mappings until they answer.
- **Cleared time:** Recovery Hub’s clear-time box accepts `HH:MM` only. Sending seconds may be why Time Call Cleared stayed blank.
- **Is Resident:** Yes shows on their site. No did not show when sent as `Isresident: false`.
- **CAD:** every Stage D item is still open. Do not start coding until the operator names the first CAD step.
- **File moves:** Task 2 plan is `docs/plans/task-2-multitenant-domain-plan.md`. Wave 6 runbook is `docs/completed/wave-6-domain-routing-runbook.md`. Admin API guide is `docs/procedures/admin-api-beginner-guide.md`.

## Current focus (2026-11-13 — session end)
- **Branch:** stay on `staging/staging-checks` unless the user says to switch. Production `main` is at `b60eb44` (merge of this branch). Do not create branches unless asked.
- **Wave 8 production release happened.** Neon backup `backup-2026-11-13-wave8-fire-recovery` (63 incidents). Production migrations were already applied. Crescent allowed sender `dispatch@co.iroquois.il.us` (id `allow-cifpdil-dispatch-20261101`) was inserted before the code release. PR #44 merged staging into `main`. Operator set production Fire Recovery to live and sent one real bill. Tracking ID `412c2d90-6489-4b63-9fa0-6570adf33bb2` (run `2026-006`). Recovery Hub shows it as a **Draft**. Fire Ultimate status is **Sent**.
- **Do not start Wave 5b** or Fire Recovery email items 5, 6, and 8 until asked. Those still wait on Fire Recovery’s development team.
- **Follow-ups from the live bill (not fixed in code yet):** Recovery Hub left Time Call Cleared blank even though we sent `ClearedDateTime` `2025-11-11T13:59:45` (24-hour ISO, same shape as Alarm). Is Resident **No** was sent as `Isresident: false` and did not show in their UI. A later YES test was not finished. Ask Fire Recovery before changing those mappings.
- **Shipped after the bill:** Filed By uses the person’s full name (`42d0718` / `main` `69cd69a`). A successful NERIS export marks the saved report **Exported** on the server (`6d13157` / `main` `9733211`). NERIS Reporting **Incident Type** shows the last primary-type segment as words, for example **Motor Vehicle Collision** (`22b366d` / `main` `b60eb44`).
- **CAD hold from 2026-04-09 still stands.** Do not start Batch J/K until the user lifts it.
- **Handoff:** `sessions/2026-11-13-wave8-session.md` and `conversations/2026-11-13-session-summary.md`.

## Earlier focus (2026-04-09 — kept as history)
- **HOLD:** User asked to **pause the rest of the CAD dispatch roadmap** for now. Do **not** start **Batch J / K** or other plan slices until the user **lifts the hold**. Bugfixes or small follow-ups they request are still in scope.
- **CAD — last ship this session:** **Raw Email** expanded rows: copy **decoded MIME** (pre-rules), **replay JSON** for `POST /api/cad/inbound-email`, **base64 raw** — commit **`3fa8683`**, files `DispatchParsingSettingsPage.tsx`, `App.css`. See **`conversations/2026-04-09-session-summary.md`**.
- **When hold lifts:** **`docs/plans/CAD_DISPATCH_PARSING_IMPLEMENTATION_PLAN.md`** — next planned work is **Batch J** (split create vs update — **requires explicit Prisma/schema approval**) → **Batch K** (user-friendly parsing UX). Confirm with user before migrations.
- **Handoff:** **`sessions/2026-04-09-session.md`** · **`conversations/2026-04-09-session-summary.md`** · **`COPY_PASTE_START_PROMPT.md`** (points to ACTIVE_CONTEXT for hold status).
- **Personnel Schedule (2026-03-19):** Segmentation + per-segment OT + OT roster filter + duplicate-segment grey-out + calendar/qual fixes committed on this branch. Spec: `docs/plans/SCHEDULE_OVERTIME_IMPLEMENTATION_SPEC.md`. Session: `sessions/2026-03-19-schedule-segmentation-ux-session-end.md`.
- **CAD (product):** Receiving verified; ingest + rule pipelines + Dispatch Parsing admin UI per **`docs/plans/CAD_DISPATCH_PARSING_IMPLEMENTATION_PLAN.md`** through **Batch I**. **Further batches (J/K) on user hold.** When ready, point Worker `CAD_INGEST_API_URL` to production (B11 in `EMAIL_AND_CAD_SETUP.md`).
- **NERIS cross-browser:** Phases 1–3 done. **View Exports Report Status** complete (staging): list shows **Exported** after successful submit, matches queue. See `NERIS_CROSS_BROWSER_FINDINGS.md`.
- **Incident Detail:** Go-live item #1 verified — edits persist via API across browsers.
- NERIS go-live for tenant cifpdil: continue staging/prod promotion as planned.

## Latest known status
- Implemented incident queue fix for live tenants:
  - `Incidents / Mapping | Incidents` now uses tenant-local queue storage (host-scoped localStorage key).
  - `Create Incident` now works and creates a live queue row, then opens incident detail.
  - `Reporting | NERIS` and `Reporting | NERIS | Exports` now read from the same queue source as Incidents.
  - Live tenants no longer show fixture sample rows in Incidents queue.
- Implemented Phase B tenant-scoped backend NERIS entity support:
  - Added `Tenant.nerisEntityId` (Prisma schema + SQL migration).
  - `POST /api/department-details` now syncs a valid entity ID into `Tenant.nerisEntityId` when present in payload.
  - Entity resolution for validate/export/debug now prioritizes tenant entity and fails closed for tenant traffic (no env fallback for tenant requests).
  - `/api/neris/health` now exposes `hasTenantEntityId`.
- Updated frontend error copy in `NerisReportFormPage` to point users to tenant-scoped Department Details entity config.
- Added step-by-step wait/after-support runbook:
  - `agent-handoffs/branches/staging--staging-checks/docs/NERIS_WAITING_AND_POST_SUPPORT_STEPS.md`
- Updated backend debug flow to match NERIS support guidance:
  - `/api/neris/debug/entities` now clearly reports that `GET /entity` is a directory listing endpoint.
  - Added `/api/neris/debug/entity-check` to run:
    - `GET /entity?neris_id=<id>`
    - `GET /entity/<id>`
    - `GET /account/enrollment/<clientId>`
  - 403 troubleshooting now references entity IDs returned by `GET /entity` as informational, not canonical authorization truth.
- Updated branch runbooks/checklists to use `debug/entity-check` for entity verification.
- Validation completed locally:
  - `npm run lint` passes.
  - `node --check server/neris-proxy.mjs` passes.
- Latest live endpoint checks (2026-03-11):
  - Staging `tenant/context`: OK (tenant resolves to `cifpdil`).
  - Staging `neris/health`: OK, `baseUrl=api-test`, `hasTenantEntityId=false`.
  - Staging `debug/entity-check?nerisId=FD17075450`: OK for entity query/path.
  - Production `tenant/context`: OK.
  - Production `neris/health`: OK (`baseUrl=api`).
  - Production `debug/entity-check`: **missing route** (`Cannot GET`) because production deploy still tracks `main` and branch work is not merged yet.
- Latest UX implementation status (this branch, not yet staging-verified by user):
  - Added `Incidents Setup` section under `Admin Functions -> Department Details`.
  - Added configurable option lists for `incidentType`, `priority`, `stillDistrict`, `currentState`, and `reportedBy` (when in dropdown mode).
  - Added `reportedBy` mode toggle (`fill-in` vs dropdown).
  - Added required/non-required checkboxes per Create Incident field.
  - `Create Incident` now opens a modal with all required go-live fields and supports partial save when fields are not marked required.
  - Incident Detail now provides editable input boxes for all requested fields with Save action.
  - `Incident #` display now resolves from `incidentNumber` (fallback to `callNumber`) in incident and NERIS queues.
  - NERIS form now seeds `incident_internal_id` from queue `incidentNumber`, and updates queue `incidentNumber`/`dispatchNumber` when those NERIS fields change.
- **NERIS Resources module (2026-03):** Resources list now shows **only incident-assigned apparatus** (not all department apparatus). Default list is built from `incidentAssignedResourceUnitOptions` (detail.apparatus + parseAssignedUnits(detail.assignedUnits)); Add-unit dropdown still offers full department list. Effect that applied default resource units now runs **once per incident** when there is no persisted draft (`hasAppliedDefaultResourceUnitsForCall` ref); it no longer overwrites state after delete or expand/collapse, so delete removes the unit and the arrow toggle works.
- **Incident Detail lock when NERIS In Review/Exported:** When the NERIS report for an incident is In Review or Exported, Edit Incident (Incident Detail) is now locked: Assigned Units and all other incident fields are read-only or disabled; Save and Delete are disabled; a message explains that editing is locked until the report is back to Draft. Uses `readNerisDraft(callNumber)?.reportStatus` in `IncidentCallDetailPage` (`App.tsx`).

## Current blocker / status
- **CAD dispatch roadmap:** **user hold** — do not start Batch J/K until user lifts it (see **Current focus**).
- No code blocker. **2026-03-20:** Docs + `App.tsx` View Exports Report Status fix committed on this branch; verify in two browsers after deploy.
- User chose Option B: Worker stays on staging until parsing is dialed in; then switch `CAD_INGEST_API_URL` to production.
- User must run migration `20260314000000_add_neris_export_history` once if not yet run (see NERIS_CROSS_BROWSER_FINDINGS.md).
- NERIS support confirmed production client/entity enrollment active. Deployment gate: production behind branch until PR to `main`; staging validation still required before promotion.

## External dependency status
- Remaining dependencies are deployment/environment readiness only (staging/prod release + migration + final live credential sanity checks).

## Now vs Later
- **Now (respecting CAD hold):**
  - Treat **CAD batches J+** as **later** until the user **lifts the hold**; then re-read **`CAD_DISPATCH_PARSING_IMPLEMENTATION_PLAN.md`** and confirm **Batch J vs K** vs staging priorities.
  - Optional: test **Raw Email** copy buttons (`3fa8683`) on staging after deploy.
  - confirm/save tenant entity source so staging `hasTenantEntityId=true`,
  - validate staging UX (Incidents Setup, Create Incident, Incident Detail, NERIS aid list with locals),
  - run staging validate/export proof,
- **Later**:
  - Aid: exclude/grey tenant’s own FD in CORE list (#8); optional server allowlist check on export,
  - switch Worker **CAD_INGEST_API_URL** to production when parsing ready (per user choice),
  - move incident table preferences to backend per-user persistence,
  - PR branch -> `main`, deploy production, verify production endpoints,
  - run first controlled production export and 24-48h stabilization monitoring.

## Last session (2026-04-09 — CAD + handoff + hold)
- **Earlier in day:** Merged CAD plan docs; **Batches E–I** per plan (rule engine, Incident/Message Parsing UI, ingest automation, G1 MIME, staging checklist docs — see **`CAD_DISPATCH_PARSING_IMPLEMENTATION_PLAN.md`**); handoff convention in **`COPY_PASTE_START_PROMPT.md`**; **`sessions/2026-04-09-session.md`** + **`conversations/2026-04-09-session-summary.md`**.
- **Session end:** Raw Email **copy decoded MIME / replay JSON / base64** for ICOMM-style testing; commit **`3fa8683`** pushed. User: **hold** on further roadmap changes until they say otherwise.
- **Next when unpaused:** **Batch J** (schema approval) → **Batch K** — confirm with user.

## Previous session (2026-03-19 — Personnel Schedule segmentation)
- **Scope:** Timed segments per apparatus/support slot, `ScheduleSegment.overtime`, full OT roster (`name`+`shift` in Scheduler Personnel), qualification + calendar behavior for segmented slots, red **×** segment remove, **greyed** shift-dropdown options when a person is already on another segment of the same slot (OT segment uses full roster), drag-drop aligned with same rule, removed visible **“Segment”** label (tooltip + `aria-label` remain).
- **Files (high level):** `PersonnelSchedulePage.tsx`, `PersonnelScheduleDayBlockModal.tsx`, `scheduleUtils.ts`, `scheduleStorage.ts`, `scheduleDomain.ts`, `App.css`, `App.tsx`; docs: `SCHEDULE_OVERTIME_IMPLEMENTATION_SPEC.md`, `task-2-multitenant-domain-plan.md` (pointer), `seed-and-tenant-reference.md`, `TENANT_ONBOARDING_CHECKLIST.md` (scheduler bullets).
- **Verify:** `npm run lint`, `npm run build`.

## Previous session (Incident lock when NERIS In Review/Exported)
- **Edit Incident lock:** When NERIS report is In Review or Exported, Incident Detail form is locked: Assigned Units (and all fields) read-only/disabled; Save and Delete disabled; message shown. File: `App.tsx` (`IncidentCallDetailPage`). User to test: set a report to In Review or Exported, open that incident’s Edit Incident — form and apparatus add/remove should be locked.

## Previous session (2026-03-12 — handoff only)
- **COPY_PASTE_START_PROMPT:** Expanded so “read the COPY_PASTE_START_PROMPT for this branch” fully orients a new agent. Added numbered doc list (1–15), BACKLOG_INCIDENTS_NERIS_UX, GO_LIVE_CHECKPOINT, ROLE_HIERARCHY; “when touching” architecture/data/incidents/integrations; branch rules aligned. Commit `c210d42` pushed. Session note: `sessions/2026-03-12-copy-paste-start-prompt-handoff.md`. Summary: `conversations/2026-03-12-copy-paste-start-prompt-session-summary.md`.

## Previous session (2026-03-18)
- **NERIS CORE Aid department:** (1) Confirmed name-only labels in UI; export still uses FD/FM ID (commit `f757f52`). (2) **Local-only mutual aid** in CORE: Department Details local-only rows now appear in "Aid department name(s)" dropdown; `readConfiguredMutualAidAidDepartmentOptions()` in `mutualAidAllowlist.ts`; synthetic `LOCAL_AID_OPT:*` value (not sent as `department_neris_id`). (3) Docs: PRIORITY (11.3a–d, session summary), BACKLOG (status on aid/FIRE/24h), task-2 pointer, session handoff; conversation summary in `conversations/2026-03-18-session-summary.md`.
- **Uncommitted (before end-of-session commit):** `src/mutualAidAllowlist.ts`, `src/pages/NerisReportFormPage.tsx` (local-only); PRIORITY, BACKLOG, task-2, sessions/2026-03-18-mutual-aid-department-details.md.

## Previous session (2026-03-16)
- **CAD email UI:** Decode base64; extract plain-text dispatch content from MIME so Dispatch Parsing Settings shows usable CAD text first.
- **Docs/scripts:** CREATE_SUPERADMIN_PRODUCTION.md + create-superadmin.ts; STAGING_VS_PROD; GIT_WORKTREE Option A/B. User chose Option B (Worker on staging until parsing ready).

## Previous session (2026-03-14)
- **NERIS cross-browser Phase 1:** Implemented server-side export history. Added `NerisExportHistory` table (Prisma + migration `20260314000000_add_neris_export_history`), GET/POST `/api/neris/export-history`, client API and App state; NERIS Exports/Details/Report Form use server data when available. Beginner-friendly “Steps for you” added to NERIS_CROSS_BROWSER_FINDINGS.md (run migration once; no commit/push this session per user).
- **Docs (earlier in conversation):** Consolidated three CAD/email guides into **EMAIL_AND_CAD_SETUP.md**; added B11 (Worker staging→production). GO_LIVE and PRIORITY refs updated. Two commits already pushed (docs; then GIT_WORKTREE, package files).

## Previous session (2026-03-12)
- Branch confirmed; preflight and continuity docs read. Lint and build pass. Incident Detail editable + Save confirmed in code. User testing plan and STAGING_TEST_CHECKLIST_DETAILED.md added. CAD email ingest Part 2+3 implemented (Worker, /api/cad/inbound-email, CadEmailIngest). NERIS cross-browser findings doc added; priority updated.

## Recent key commits (latest first)
- `3fa8683` feat(cad): raw email copy actions and replay JSON on dispatch parsing page
- `2507a93` feat(schedule): segmentation, OT roster, duplicate grey-out, handoff docs
- `c210d42` docs(handoff): expand COPY_PASTE_START_PROMPT with full doc list and when-to-read
- `f757f52` NERIS CORE: aid department dropdown shows name only (export still uses FD ID)
- `4f65b55` feat(ui): extract plain-text dispatch content from MIME base64 in CAD emails
- `162b38c` feat(docs+ui): CAD email decode, superadmin script, staging vs prod notes
- `f6f9bfc` Handoff: ACTIVE_CONTEXT recent commit hash
- `63e66a3` Dispatch Parsing Settings + doc/handoff updates (session end)
- `f3ac5ad` Edit Times: place Clear button to the right of each time header
- `eb4c21a` Edit Times: HH:mm:ss format + Clear buttons
- `527b292` NERIS Edit Times: validation rules + doc note
- `2911eca` Edit Times: fix cursor jumping; doc: where to view CAD emails

## Next-step checklist (detailed)

**Current priority:** See `docs/PRIORITY_WHAT_NEEDS_TO_BE_COMPLETED.md`. CAD ingest verified; in-app email viewing (Dispatch Parsing Settings) implemented. NERIS cross-browser Phase 1 in branch (run migration if not done).

**CAD (you):** **Hold** on new roadmap implementation until you say otherwise. Worker stays on staging (Option B) until parsing is dialed in; then set CAD_INGEST_API_URL to production (EMAIL_AND_CAD_SETUP.md B11). **Admin Functions → Dispatch Parsing Settings → Raw Email:** expand a row to **copy decoded MIME or replay JSON** for testing (`3fa8683`). Full plan: **`docs/plans/CAD_DISPATCH_PARSING_IMPLEMENTATION_PLAN.md`** (next when unpaused: **Batch J** → **K**).

**NERIS cross-browser (you, once):** Run migration for Phase 1 — see `docs/procedures/NERIS_CROSS_BROWSER_FINDINGS.md` “Steps for you.” Use same DATABASE_URL as your API (e.g. Render); then redeploy API if needed. Test: export in Browser A, check NERIS Exports in Browser B.

**When ready:** Commit and push Phase 1 changes (prisma schema + migration, server routes, src/api/nerisExportHistory.ts, App.tsx wiring, NERIS_CROSS_BROWSER_FINDINGS.md).

**Staging/incident testing:** `docs/procedures/STAGING_TEST_CHECKLIST_DETAILED.md` (A1–A5). Incident Detail editable + Save already in code.

## Next agent should do this first
1. Read **COPY_PASTE_START_PROMPT.md** (or user message: “read the COPY_PASTE_START_PROMPT for this branch”), then the docs it lists — **note CAD “hold” in this file (Current focus)**.
2. Read `.cursor/project-context.md` (or `cursoragent-context.md` if present) and this file (**ACTIVE_CONTEXT.md**).
3. Read **sessions/2026-04-09-session.md** and **conversations/2026-04-09-session-summary.md** for the latest CAD + hold + `3fa8683` details.
4. Read **docs/PRIORITY_WHAT_NEEDS_TO_BE_COMPLETED.md** and **docs/procedures/EMAIL_AND_CAD_SETUP.md** (and **docs/procedures/NERIS_CROSS_BROWSER_FINDINGS.md** if working on NERIS cross-browser).
5. Read **docs/agent-execution-contract.md**, **docs/plans/task-2-multitenant-domain-plan.md**, **docs/later-changes-backlog.md** (see COPY_PASTE_START_PROMPT.md for full list).
6. **If CAD hold is still on:** do not start **Batch J/K** unless the user explicitly lifts the hold and names the next task. Otherwise continue from the user’s stated priority only. Do not redo completed work.
