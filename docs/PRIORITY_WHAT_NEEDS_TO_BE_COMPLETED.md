# What needs to be completed

**Updated:** 2026-12-11, morning America/Chicago (Fire Recovery Eric Hoffmann reply filed; Twilio number Registered; ESO and PSTRAX parked).  
**Branch:** `staging/staging-checks`.  
**How to use this file:** open work from the plan review, grouped by topic. Do not start coding an item until the operator names it. Each ID appears once. Rows marked **Waiting on click check** are listed with steps in `docs/click_by_click_checks.md`. Older incident and NERIS UX history (items 2–11) stays in `docs/completed/BACKLOG_INCIDENTS_NERIS_UX.md`.

**Group order:** Backlog integration (new top priority) → Canvas open-item inventory → Open docs/plans inventory → Completed docs cross-reference → NERIS → Fire Recovery → Incidents and dashboard → UI and layout → Roles, admin, and security → Scheduling → CAD → Waiting on Fire Recovery → Much later → Not scheduled → Marked done.

---

## Top priority — backlog integration execution plan (planning handoff)

Source of truth: `docs/plans/canvases/backlog-integration-plan.canvas.tsx` (canvas id `f0c37ac5-609e-4a27-af2b-c337ad901635`).

| ID | Status | Area | Item |
|----|--------|------|------|
| BI-0.1 | Next | Scheduling / calendar | Command-style full month personnel calendar. |
| BI-0.2 | New | Scheduling | Default schedule shift to signed-in member shift. |
| BI-0.3 | New | Trades | Trade request day picker future-only. |
| BI-0.4 | New | Scheduling drag/drop | Seat move behavior parity for qualification override prompts. |
| BI-0.5 | New | Scheduling / trades display | Move accepted trade + Kelly lines into Trades bucket and unify condensed tokens. |
| BI-0.6 | New | Scheduling display | Condensed segmented time labels (`7A`, `0730-1030`, `0730-11A`) in day cells. |
| BI-0.7 | New | Trades workflow | Admin direct trade placement (when admin is not one of the two parties). |
| BI-1.1 | New | Roles / account management | Hide or lock superadmin account targets from admin-level Personnel Management actions. |
| BI-1.2 | New | Audit visibility | Keep superadmin actions logged but filter admin-visible account-audit results. |
| BI-1.3 | Updated | Role policy | Decide secretary/custom-role policy (label-only vs permission-bearing). |
| BI-2.1 | Done (plan archived) | CAD parsing | KANCOMM creates or updates one Draft by dispatch number. Plan archived: `docs/completed/kancomm-cad-parsing-plan.canvas.tsx`. Open leftovers on backlog “Parked from other plans”. Merged through PR #65. |
| BI-2.2 | Waiting on click check | CAD parsing | ICOMM / KANCOMM profile on Incident Parsing. Crescent stays ICOMM. |
| BI-2.3 | Waiting on click check | CAD parsing | HTML-only bodies, jammed/spaced city+occupancy, and dispatcher notes between the address and the CAD bracket. |
| BI-2.4 | Waiting on click check | CAD tests | Unit fixtures cover short and notes bodies. Operator still confirms Preview, Raw Email Reprocess, and the occupancy column on staging. |
| BI-3.1 | New | Calendar/events | Build Calendar > Events from placeholder to functional module. |
| BI-3.2 | Updated | Calendar design | Command-style month calendar spec aligned to existing schedule architecture. |
| BI-3.3 | New | Display board / events | Event rendering with day-window controls + overflow auto-scroll. |
| BI-3.4 | New | Events future work | Group/member event-targeted alerts (deferred until groups module exists). |
| BI-4.1 | New | Mapping | Map marker icon library (+ optional custom uploads). |
| BI-4.2 | New | Mapping / takeover | Admin default basemap (road vs satellite) for takeover. |
| BI-4.3 | New | Operations visibility | Apparatus out-of-service status across dashboard/calendar/maintenance surfaces. |
| BI-5.1 | New | Apparatus inventory | Equipment inventory model with compartments/subheaders and item check states. |
| BI-5.2 | New | Inspections/work orders | X-path quick triage and work-order creation with opening metric snapshots. |
| BI-5.3 | New | Work-order lifecycle | Completion-gated fields + dual open/close metric snapshots. |
| BI-6.1 | New | NERIS copy/data | Typo correction `DETATCHED` → `DETACHED` with compatibility handling. |
| BI-6.2 | New | Display copy | Remove “Panels” wording in Add Board surfaces. |

Primary touchpoints for BI items:
- `src/PersonnelSchedulePage.tsx`, `src/PersonnelScheduleDayBlockModal.tsx`, `src/PersonnelTradesPage.tsx`, `src/scheduleUtils.ts`
- `server/neris-proxy.mjs`, `server/trades/applySchedule.mjs`, `server/trades/eligibility.mjs`
- `server/auth/permissions.mjs`, `src/RolePermissionsPanel.tsx`
- `src/pages/DispatchParsing*`, `src/cadDispatch/*`, `server/cadDispatchRuleEngine.mjs`
- `src/appData.ts`, `src/App.tsx`, `src/SubmenuPlaceholderPage.tsx`, `src/nerisMetadata.ts`

---

## Canvas open-item inventory (docs/plans/canvases)

| Canvas file | Current state | Open items still to complete |
|-------------|---------------|------------------------------|
| `backlog-integration-plan.canvas.tsx` | Active planning-only handoff | BI-0.1 through BI-6.2 (all items listed in top-priority section above). Parked leftovers from NERIS EMS-look and KANCOMM. |
| `groups-permissions-messaging-plan.canvas.tsx` | Active | **Next = Stage G** (production Resend + Twilio live send). Stages 0–11 Done. |
| `nemsis-compliance-plan.canvas.tsx` | Active | Continue from the step marked Next on that canvas. |
| `schedule-mobile-plan.canvas.tsx` | Parked (do not start until asked) | M1–M5 (all New): choose phone layout, then mobile header/day list/pickers/day-block modal sequence. |
| `repair-plan.canvas.tsx` | Mixed historical plan (many done; remaining items still tracked). Updated 2026-12-11 with Eric Hoffmann FR answers; ESO/PSTRAX parked. | 9C (New), 10/11/13/15/17/18/20/21/23/26/27/28 (Updated), 21A (New). FR vendor wait is A3 only. |
| Completed canvases (weekday schedule, Steps 5–6 design, KANCOMM, Kelly, NERIS EMS look, schedule visual) | Archived under `docs/completed/` | See `docs/completed/README.md`. |

---

## Open docs/plans inventory (what still needs completion in docs/plans)

| Plan doc | Status now | Open work that remains |
|----------|------------|------------------------|
| `docs/plans/CAD_DISPATCH_PARSING_IMPLEMENTATION_PLAN.md` | In progress | Next is Batch J (split create vs update switches, needs schema approval), then Batch K (user-friendly rules library + no-JSON normal setup), plus later allowlist UI/retention/admin polish. |
| `docs/plans/CONDITIONAL_REQUIRED_FIELDS_MULTI_LAYER_PLAN.md` | Execution plan ready | Phased implementation still pending; handoff checklist remains unchecked (`lint/build`, tenant isolation validation, deferred tracking). |
| `docs/plans/FIRE_RECOVERY_INCIDENT_BILLING_UX_PLAN.md` | Product direction approved | Verify/finish any remaining queue send + list amount/tracking details that are still open in this priority file (see G9). |
| `docs/plans/NERIS_N13_SCHEMA_VERSION_FINDINGS.md` | Findings only | Operator must choose which 1.5 additions to implement before form changes begin. |
| `docs/plans/PHASE_C_FIRE_RECOVERY_PLAN.md` | Active until closeout | Wave 5b still open. Nov 17 follow-up: A2/A4/A5/A6 answered 2026-12-11 (Eric Hoffmann); A3 (Is Resident No) still with Fire Recovery development. Archive only after A3 closes and the operator confirms. |
| `docs/plans/ROLE_HIERARCHY_PHASE1_IMPLEMENTATION_GUIDE.md` | Partially implemented guide | Continue replacing direct `role === "admin"` patterns with level-threshold checks; run staged click checks. |
| `docs/plans/SCHEDULE_OVERTIME_IMPLEMENTATION_SPEC.md` | Spec with partial build | Phase 1 UI completion and Phase 2 hour-accounting are still pending. |
| `docs/plans/TENANT_ROLES_AND_PERMISSIONS_PLAN.md` | Long-term plan | Tenant-configurable hierarchy + capability UI/enforcement remains later-phase work. |
| `docs/plans/security-remediation-plan.md` | Live open-work tracker | Deferred restrictions D1–D7 and open decisions (Fix 16 details, D2 rule, docs copy-forward choice) remain. |
| `docs/plans/task-2-multitenant-domain-plan.md` | Core done + deferred backlog | Deferred hardening/later items remain (cross-device preferences, auth hardening, etc.) and should stay tracked here/later backlog. |

---

## Completed docs cross-reference (docs/completed) — keep tracked here

Purpose: make sure every item in `docs/completed/` is represented in this priority tracker as completed/archive context.

| Completed file | Priority-doc tracking note |
|----------------|----------------------------|
| `docs/completed/BACKLOG_INCIDENTS_NERIS_UX.md` | Already referenced in this file intro as historical completed items 2–11. |
| `docs/completed/INCIDENT_NUMBERS_AND_API_PERSISTENCE_PLAN.md` | Completed reference; no open action. |
| `docs/completed/INCIDENT_TABLE_PROPOSAL.md` | Completed reference; no open action. |
| `docs/completed/NARRATIVE_BUILDER_AND_REPORTING_UI_PLAN.md` | Completed reference; no open action. |
| `docs/completed/NERIS_CROSS_BROWSER_FINDINGS.md` | Completed findings reference; no open action. |
| `docs/completed/NERIS_GO_LIVE_CIFPDIL_PLAN.md` | Completed release reference; no open action. |
| `docs/completed/NERIS_QUEUE_STATUS_AND_ENTITY_ID_FINDINGS.md` | Completed findings reference; no open action. |
| `docs/completed/NERIS_SUPPORT_EMAIL_EXPORT_AND_PRODUCTION.md` | Completed support/release reference; no open action. |
| `docs/completed/NERIS_WAITING_AND_POST_SUPPORT_STEPS.md` | Completed follow-up reference; no open action. |
| `docs/completed/PHASE_1_CIFPDIL_TENANT_LIVE.md` | Completed tenant go-live reference; no open action. |
| `docs/completed/SECURITY_REMEDIATION_ARCHIVE_2026-11.md` | Active open security work points to this frozen archive; do not edit archive. |
| `docs/completed/STAGING_TEST_STEPS_BEGINNER.md` | Completed operator-runbook reference; no open action. |
| `docs/completed/wave-6-domain-routing-runbook.md` | Completed Wave 6 reference; keep as historical runbook. |
| `docs/completed/schedule-visual-mockup-plan.canvas.tsx` | Marked complete and archived; mobile schedule remains separate parked plan (`docs/plans/canvases/schedule-mobile-plan.canvas.tsx`). |
| `docs/completed/README.md` | Completed index reference for archive context. |

---

## NERIS report and form

| ID | Status | Item |
|----|--------|------|
| E1 | Open | Conditional required fields: one shared rule for platform defaults and department rules, with an admin screen under NERIS Required Fields. Fire Recovery already has its own requirement levels; this item is the wider NERIS rule engine, not the billing tab alone. |
| E11 | Open | Each department’s NERIS settings (for example entity ID and export configuration) live in the database and load per request. The NERIS web address stays one setting per environment. |
| F1 | Open | Recover Reports: on Reporting → NERIS, next to Fire Recovery and View Exports, restore a deleted NERIS report with every typed answer. The incident stays on Incidents. Do not build until named. |
| N3 | Open | Reporting → NERIS needs a **Configure Table** button with the same drag-and-drop column layout as Incidents. |
| N4 | Open | NERIS dropdowns are cut off at the bottom of a short window. The open list must stay fully visible and scrollable. Primary location use now opens above the form and scrolls. Primary incident type and the other long lists still need the same treatment. |
| N5 | Open | After a primary incident type is chosen, the form should show only the last name (for example Motor Vehicle Collision), not the full path. Keep sending the full NERIS code. The reporting table already shows the last segment; the form field still shows the full path. |
| N6 | Waiting on click check | NERIS export sends the department incident number (for example 27-001) as the incident number. The dispatch number stays on the dispatch field. The form still shows both numbers. |
| N7 | Open | NERIS table dates show `year-month-day T HH:MM:SS`. Show `MM/DD/YY HH:MM` in 24-hour time. |
| N8 | Open | Add Person needs a **Save** button at the top and the bottom, so Close is not the only choice when an address is missing. |
| N9 | Open | On the Motor Vehicle Collision tab, hide the call fields that are copied from earlier sections: run date, time alarm received, time call cleared, run number, total personnel on scene, law enforcement agency report number, street, city, state, and ZIP. Keep sending them. Do not remove the mapping. |
| N10 | Open | Hazards **Save**, **Back**, and **Next** are oblong. Match the buttons used on the rest of the NERIS report. |
| N13 | Review findings | Live schema is **1.5.x** (OpenAPI `1.5.3`), not 2.0. Version 2 is still planned for later. Our form matches pre–1.5 lists. Findings: `docs/plans/NERIS_N13_SCHEMA_VERSION_FINDINGS.md`. Do not change the form until you pick which 1.5 fields Crescent needs. |
| N17 | Open | The primary responding unit is whichever unit is first in the Resources list. It is not the unit with the earliest on-scene time. NERIS export uses that first unit as the primary unit ID, type, staffing, and response mode. Preferred rule: the unit that arrived on scene first. A checkbox is the fallback when a time is missing or two units share the same time. Do not change it until named. |
| N19 | Waiting on click check | Structure fires require smoke alarm, fire alarm, other alarm, and fire suppression answers, with an asterisk, and those answers are sent on export. Show Required Fields Only keeps a field hidden until a condition makes it required. Was aid given or received is required. Risk Reduction Back, Save, and Next stay normal button height. |

---

## Fire Recovery and billing

| ID | Status | Item |
|----|--------|------|
| A2 | Answered — monitor (2026-12-11) | Time Call Cleared stayed blank in Recovery Hub on the live bill. We sent ISO with seconds (`2025-11-11T13:59:45`), same shape as Alarm. **Eric Hoffmann (Fire Recovery, 2026-12-11):** cleared times should still come through in ISO; if the blank continues, they will correct it on their side. **No mapping change.** Re-check a bill in Recovery Hub later; only change our code if they ask for a different format. |
| A3 | Open / Waiting on vendor development | Is Resident **No** (`Isresident: false`) did not show in Recovery Hub. **Yes** does show when resident is true. Follow-up email sent 2026-11-17. **Eric Hoffmann (2026-12-11):** elevated to their development team. **No mapping change** until they finish that work or ask us to change the payload. |
| G9 | Open | Finish any pieces of the April Fire Recovery billing screens that are still missing. Phase C already shipped preview, Sent / Failed / Needs review, the billing list, and Update billing status (replacing the old “DataSent” label). The View Exports **Not sent** box is done. Still confirm amount due, amount paid, and tracking ID on the list, and a manual send from the incident queue. |

---

## Incidents and dashboard

| ID | Status | Item |
|----|--------|------|
| E5 | Open | Incidents / Mapping stat cards (Open Calls, Average Turnout, Average Travel, Calls Awaiting Closure) use live, tenant-scoped numbers. Until then, hide or park the demo-style cards (see N2 for the dashboard). |
| E6 | Open | Export Call Queue performs a real export (CSV or agreed download). Define the target, tenant scope, and who may use it before coding. |
| F2 | Open | On an open incident, the Status box is unit status (Dispatched, Enroute, On scene, Cleared). Draft should not be a choice. This is not the NERIS report status (Draft, In Review, Exported) and is not the dispatch workflow list in Customization. |
| N2 | Open | Remove, hide, or park Active Calls and the other dashboard blocks that still use demo-style information on production and staging. Map them to live data later. |

---

## UI and layout

| ID | Status | Item |
|----|--------|------|
| F4 | Open | Unchecking a box in Admin Functions → Customization → Submenu Display Settings hides that item from the left menu. Edit Display on the submenu cards still controls which cards show on the menu page. |
| N1 | Open | Choices such as Edit My Display follow the signed-in person, including onto another browser and another computer. A shared station PC must not keep the previous person’s display. Then list every other setting that still lives only in one browser and should follow the person (this includes the old F6 Edit My Display note). |
| N11 | Open | Reduce the sidebar width by about 20 percent of its current width. |

---

## Roles, admin, and security

| ID | Status | Item |
|----|--------|------|
| B3 | Open | Clear report and incident data from the browser when the sign-in expires. On a shared station PC, people should not keep seeing the previous person’s data. Needs an approved clearing rule before coding. |
| B4 | Open | Remove the old readable-text password check on the server, after both databases stay at zero readable-text passwords. Safe only while that count stays zero. |
| B6 | Open | An unknown username must not get a faster sign-in reply than a real username (compare against a stand-in password hash when the username does not exist). |
| E2 | Waiting on click check | Department role permissions work. Admin Functions → Department Details → Access / Restrictions → **Who can do what**. Change one action to a lower role, save, and sign in as that role. The four roles are User, Subadmin, Admin, and Superadmin. A department cannot yet invent a new role name such as secretary. If those four roles and the saved choice behave as expected, mark done. |
| E3 | Open | Find any leftover checks that look for the exact word `admin` and use “admin and up,” so superadmin is included. Numbered role levels already exist in code. |
| E8 | Open | Super admin stays out of the normal user-type dropdown and is assigned another way (for example a production script or platform tool). |
| E9 | Open | An admin can enter a show/hide mode and click fields and menus to show or hide them by user type. Persist and apply those choices. |
| E13 | Open | Extra login slowdown or rate limit beyond the 15-minute lock that already exists after five wrong passwords. |
| E14 | Open | A clear record of who reset or changed a password, and when. Access / Restrictions already lists recent account changes. If a password reset already appears there with who/when/target, this item is done. |
| E15 | Open | Search and filter on large personnel and user lists. |

---

## Scheduling

D9 (schedule save erasing days missing from an open tab) is done. D1 (Watseka weekday schedule on staging, Crescent’s 24/48 unchanged) passed on 2026-11-17.

| ID | Status | Item |
|----|--------|------|
| D2 | Open / parked | Phone schedule. Parked until you ask to start it. Pick the layout first (day-first list recommended), then the phone header, one-day list, week and month pickers, and the day-block editor. Desktop week and month stay unchanged. Plan: `docs/plans/canvases/schedule-mobile-plan.canvas.tsx`. |
| D3 | Open | Scheduler Settings: Standard or Custom mode for each extra field. Not built yet. Spec: `docs/plans/SCHEDULE_OVERTIME_IMPLEMENTATION_SPEC.md`. |
| D4 | Open | Hour ledger: per-person and per-position hours, including the sick-time rule (for example remaining hours after a short sick day must be placed elsewhere). |
| D5 | Open | Full overtime hiring workflow on the server (beyond the per-segment OT checkbox already in the day-block UI). |
| D6 | Open | A history of segment edits (who changed a timed segment, when). |
| D7 | Open / parked | A screen to create a department without a script. Today only the program owner can create one with a script or the platform admin API. |
| D8 | Open / parked | Nights and weekends for volunteer or paid-on-call members. This test department does not schedule them in the app. |
| E4 | Open | Scheduler Apparatus: a way to remove or delete an imported apparatus row after Import Apparatus sync. |

---

## CAD

Every CAD item below is still open. Do not start coding until the operator names the first step. Batches A–I are done. A database change still needs an explicit yes before C2 or C8. Hold from 2026-04-09 still stands until lifted.

| ID | Status | Item |
|----|--------|------|
| C1 | Waiting on click check | The same message id or the same email body is stored once. A repeat delivery does not create a second row or update the incident again. Two copies that arrive at the same instant can still both land. |
| C2 | Open | One incident per call number, including both Crescent email shapes (short dispatch and closing summary). Needs an approved database rule. |
| C3 | Waiting on click check | A later CAD email fills only blank fields, does not append the same note twice, and does not create a new incident when that dispatch number is deleted. A different incoming value is left as saved, and Raw Email says CAD has newer information. Locking the incident screen so people edit the run report instead is still open. |
| C4 | Waiting on click check | Later emails fill only blank fields. A field that already has a value stays, and Raw Email says CAD has newer information. In Review and Exported reports are not changed. Any filled field is left alone, because the app does not record who typed it. |
| C5 | Open | Refuse broken or unsafe parsing rules when they are saved, with a clear message and a run-time limit. |
| C6 | Open | An admin screen for allowed senders. An empty list already rejects everyone. Crescent’s sender `dispatch@co.iroquois.il.us` is already saved. Do not delete that row. |
| C7 | Waiting on click check | A failed or warning ingest is written on the email and shown on Dispatch Parsing → Raw Email. An email over 1.5 million characters keeps the first part, is marked failed, and is not parsed. There is no separate holding inbox. Cloudflare still has no dead-letter queue. |
| C8 | Done (2026-11-29) | Separate switches for “create new incidents” and “update existing incidents” (Batch J). On production through PR #47 with migration `20261123160000_add_cad_incident_update_flag`. |
| C9 | Open | The admin preview and a real inbound email use the same engine and the same result, tested on Crescent’s sample emails. |
| C10 | In progress (2026-11-29) | Point the Cloudflare Worker at production (`CAD_INGEST_API_URL`). The operator changed the Worker URL to production; the first test email did not show in production Raw Email. Next: production allowed senders (exact email), the secret matching production Render, and a test row in production Raw Email, then tell dispatch. See `EMAIL_AND_CAD_SETUP.md` § B9 and § B11. |
| C11 | Open | A shared rule library departments turn on, in plain language, with no JSON for normal setup (Batch K). |
| C12 | Open | Automatic email cleanup after N days or M stored emails, with an admin setting. |
| C13 | Open | Apparatus matching polish (own units vs mutual aid) and duplicate-call tuning. |
| C14 | Open | Optional: the Cloudflare Worker drops a disallowed sender before it calls the API. |
| F7 | Open / later | After CAD is reliable: in-app alerts, dispatcher-note alerts, a map, optional text messages, a mobile app, and a station-log summary. Depends on C1–C4 working first. **2026-12-05:** in-app alerts, email and optional text messages are planned in `docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx` (Stages 7–9, Resend + Twilio). The "new incident or CAD dispatch" alert there still depends on C1–C4. **2026-12-11:** Twilio A2P 10DLC campaign is approved and the messaging number shows **Registered** in Twilio. Carrier registration is ready; app send code still waits on the messaging plan (Stage 8+) and operator go-ahead. See `docs/integrations.md` (Email and text messaging). |

---

## Waiting on Fire Recovery

Follow-up email sent to Fire Recovery on **2026-11-17** (cleared time, Is Resident No, commercial trucking, lost tracking ID, billing status timing). **Eric Hoffmann replied 2026-12-11** (points 1–5 map to A2–A6). Do not change billing mapping code for A2 or A3 until Recovery Hub display is confirmed or they request a format change.

| ID | Status | Item |
|----|--------|------|
| A4 | Answered — park API mark (2026-12-11) | How to mark a commercial trucking incident through the API. **Eric Hoffmann:** keep sending as we do; staff can update the run in Recovery Hub to a commercial trucking incident. **No API commercial-mark fields yet.** Park API work until Fire Recovery ships field names. Manual Recovery Hub update is the process until then. |
| A5 | Answered — verify when needed (2026-12-11) | How to find a tracking ID after a timeout. **Eric Hoffmann:** subscription key should no longer be required (given to their development team as well). Keep **Needs review** plus admin resolve until we confirm **Get Incident Tracking Id** works with Bearer-only auth. Update `docs/procedures/FIRE_RECOVERY_USA_API_REFERENCE.md` accordingly. |
| A6 | Answered (2026-12-11) | How soon billing status is available after submit, and how often we may check it. **Eric Hoffmann:** status is available immediately; call as often as needed; **Draft** is the expected early status (not an error). Keep manual **Update billing status** for now; automatic refresh stays under F8. |
| A11 | Open / Waiting on A3 + operator | Archive the Phase C plan (`docs/plans/PHASE_C_FIRE_RECOVERY_PLAN.md`) only after A2, A3, A4, A5, and A6 are closed and the operator says the Recovery Hub follow-ups are finished. A2/A4/A5/A6 answered 2026-12-11; **A3 still open** (vendor development). |

---

## Much later

| ID | Status | Item |
|----|--------|------|
| F8 | Much later | Fire Recovery attachments, address validation, incident search, structure-fire and other run types, automatic billing-status refresh, bulk status, payment reconciliation, invoices, and inspection billing. Not for the current go-live. A6 confirms Draft is immediate and polling is allowed; auto-refresh remains later. |
| F9 | Parked / research | **ESO** agency forms and auto-generated narratives (product research, not an integration). Links noted 2026-12-11: [agency forms intro](https://www.eso.com/introducing-agency-forms-for-eso-ehr/), [ESO EHR other videos / help](https://www.esosuite.net/fileserver/api/public/TrainingMaterials/AllHelpSets/Content/ESO_MoreResourcesTab/Content/MoreResourcesTab/EHR/EHR_OtherVideos.htm). Compare later to our Narrative Builder (N14 done). Also parked on the repair plan **Parked & future** tab. Do not build until scheduled. |
| F10 | Parked / research | **PSTRAX** — program some local departments use. No demo seen yet; unknown how it works (API vs export vs other). Parked 2026-12-11 as a future integration and selling point. Gather vendor docs, data model, and auth before any plan or code. Listed in `docs/integrations.md`. Also parked on the repair plan **Parked & future** tab. |

---

## Not scheduled

Explained in the 2026-11-13 review. Not on the build list until the operator schedules them.

| ID | Why it is not scheduled |
|----|-------------------------|
| A1 | Some older incidents were exported before the server kept its own proof that NERIS accepted them. The plan was to export one again; if NERIS updated that same incident, we could later add a button that exports again and then opens the billing preview. You confirmed NERIS updates the same incident and does not create a second one. That answers the safety question. The optional re-export-then-bill button is not approved. |
| A7 | An optional security note said the server could store the name of the person who validated the export. The export screen already has a place for that name when one was saved. We never decided to require it. |
| A8 | After a bill is sent, someone may need to correct it in Recovery Hub. One idea was a screen that says “correct this in Recovery Hub” and records who clicked it, when, and why. Accidental double-send protection is already in the app. The guided correction screen was not requested. Vendor answer: re-send through the API only if Recovery Hub has not edited the run. |
| A9 | If someone edits a report after it was billed, Fire Recovery could still have the older bill. One idea was a warning that says the bill may be out of date, without sending another bill. That warning was not requested. The attempt-history table was not approved. |
| B2 | Suspended and archived departments can still sign in today. Cutting off a department by status alone is unsafe until sessions are cancelled and accounts are disabled. Needs a design conversation before any code. |
| B5 | When the browser calls the server, the server can check which website the request came from. That check can ignore the difference between `http` and `https`, and it can ignore a port number. Cloudflare already forces HTTPS, and the sign-in cookie is only sent to that department’s own address. Extra work was not requested. |
| B7 | Developer-tool warnings and session tests that skip when the local test database is not running. People using the department site never see this. |
| E20 | The website currently downloads as a large file. Splitting it into smaller pieces can make the first page open faster. The screens would look the same. Not requested. |
| G6 | Pretend-Fire-Recovery tests already live in `server/fireRecovery.test.mjs`. They run with `npm test` so a bug can be found without a real invoice. There is no screen for them. Treated as done; listed here so the ID is explained. |
| G7 | After Eric Hoffmann’s 2026-12-11 reply, the remaining open Fire Recovery email item is **A3** (Is Resident No — vendor development). A2/A4/A5/A6 are answered. The staging sandbox test itself is done (tracking ID `c7aaf46a-fd7b-4ea8-9bd6-d644bbfd3418`). |

---

## Marked done in this review

| ID | Item |
|----|------|
| A10 | Production CAD test email, and an unsigned `/api/users` request returns 401. |
| B1 | Capital letters and a trailing slash no longer skip sign-in or permissions. |
| D9 | Saving the schedule no longer erases days that are missing from an open browser tab. |
| E7 | Validate is available to the people who should validate. Export stays limited by the billing and NERIS permissions. |
| E10 | NERIS Export Configuration is saved for the department, not only in one browser. |
| F3 | Incidents → Configure Table drag-and-drop works. |
| G1 | The server writes the NERIS success receipt. |
| G2 | The Fire Recovery preview opens after NERIS accepted the export. Incident type and Alarm fit without scrolling, and **Confirm and send** is a second click. |
| G3 | A second **Confirm and send** does not create a second bill. The tracking ID and the export date stay the same. |
| G4 | The Fire Recovery password is encrypted, and sandbox versus live department ID is in place. |
| G5 | The Motor Vehicle Collision billing section and its required party fields are in place. |
| G8 | The production release and the one real bill are done. Tracking ID `412c2d90-6489-4b63-9fa0-6570adf33bb2`. |
| N12 | On View Exports, **Not sent** opens the bill preview for a billable motor-vehicle call. **Confirm and send** is a second click. A call that is not billable shows a grey long dash and cannot be clicked. |
| N14 | Narrative Builder can insert NERIS fields by section, including Resources unit-card values and the people selected on each unit. |
| N15 | Admins have **Validate/Export** beside **Export**. **Export** stays washed out until the report is **In Review** or **Exported**. Print and Delete stay visible. |
| N16 | **Import** and **Get Incident (Test)** stay, and only a superadmin sees them. |
| N18 | **Complete and Collapse** saves a Resources unit when that unit has no errors. The personnel and times remain after a reload. |
| D1 | Watseka staging shows the weekday 12-hour schedule. Crescent’s 24/48 schedule is unchanged. |
| E12 | Reset password is an in-app form with password fields and **Save Reset Password**. |
| E16 | The staging website and the production website are two separate Render services. |
| F5 | **Dispatched and canceled en route** fills Dispatch Time, Canceled Time, and Clear Time with the call arrival time. |

---

## Now vs Later

- **Now:** open rows above, one item at a time, after you name it. Prefer NERIS and Fire Recovery first unless you say otherwise.
- **Waiting on click check:** E2, N6, N19. Steps are in `docs/click_by_click_checks.md`. After a pass, mark Done. After a fail, move back to Open.
- **Waiting on Fire Recovery:** A3 (vendor development — Is Resident No). A2/A4/A5/A6 answered 2026-12-11. A11 waits on A3 plus your archive go-ahead.
- **Later:** F8, F9 (ESO research), F10 (PSTRAX research), and anything under Not scheduled, until you say to schedule it.
- **CAD:** listed because it is not done. Coding waits until you name the first CAD step and lift the hold.
