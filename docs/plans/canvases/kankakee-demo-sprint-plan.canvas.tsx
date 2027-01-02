import {
  Callout, Card, CardBody, CardHeader, Divider, H1, H2, H3,
  Pill, Row, Stack, Table, Text, useHostTheme, useState,
} from "cursor/canvas";

type Status = "Done" | "Next" | "Updated" | "New";

interface Batch {
  id: string;
  title: string;
  status: Status;
  when: string;
  agentTime: string;
  model: string;
  refs: string;
  problem: string;
  why: string;
  fix: string[];
  files: string;
  mustNot: string;
  tests: string;
  done: string;
  gate: string;
  click: string;
}

interface Lane { id: string; name: string; worktree: string; branch: string; summary: string; batches: Batch[] }

const SITE = "https://kankakee.staging.fireultimate.app";
const A_PATH = "/Users/jeremywichtner/CursorProjects/FireUltimate-V1.0.0.0";
const B_PATH = "/Users/jeremywichtner/CursorProjects/FireUltimate-worktree2";
const C_PATH = "/Users/jeremywichtner/CursorProjects/FireUltimate-worktree3";
const verify = (p: string) => `cd ${p} && npm run lint && npm run build && npm test (2 known local-Postgres failures are OK)`;
const STRONG = "Strongest model you can afford (design-critical)";
const NORMAL = "Auto or a Sonnet-class model is enough with this spec";

// ---------------------------------------------------------------------------
// Phase 0 — shared work. Lane A runs A0 and A1. Lanes B and C run B0 and C0 at the same time (safe files only).
// ---------------------------------------------------------------------------
const phase0: Batch[] = [
  {
    id: "A0", title: "Shared skeleton: register every new page and API once", status: "Done",
    when: "Day 1 (Dec 29) right after the Day 1 approvals", agentTime: "45-60 min", model: STRONG,
    refs: "Shared foundations 4.2 (menu switches); every new module in Lanes A, B, C",
    problem: "Every new module needs the same shared files: src/appData.ts menu list, server/auth/menuSwitches.mjs, server/auth/accessCatalog.mjs and src/access/accessDescriptions.ts, the App.tsx imports and route resolver, server/modules/registerModuleRoutes.mjs, server/auth/permissions.mjs (permissionForRequest), and the package.json test list.",
    why: "If three agents each add their module to those files, every merge into staging conflicts and agents stop. One batch adds all of them first; afterwards each lane only edits its own new files.",
    fix: [
      "Create one stub page per new screen (table on the File ownership tab). Each stub shows the page title and 'Being built' and imports its own empty CSS file next to it (for example src/pages/analytics/analytics.css). New CSS never goes into src/App.css during the sprint.",
      "Add every route to the App.tsx route resolver in one block marked // Sprint pages (A0), placed before the generic placeholder fallback. Put /reporting/neris-settings BEFORE the path.startsWith('/reporting/neris/') branch, otherwise it opens as a report called 'settings'. Add all imports in one block at the end of the import list.",
      "Add the menu entries to src/appData.ts and server/auth/menuSwitches.mjs. New main menus and new submenus are defaultOff (the '+path' rule) so no department sees them until Fire Ultimate HQ turns them on. Keep menuSwitches.test.mjs passing.",
      "Add permission keys: <module>.view and <module>.manage for analytics, supplies, ppe, journal, timeOff, jobBoard, otCallout, otEqualization, vacationBid, shiftBoard, payrollPreview, command360, dispatchAudio, healthWellness, phonePreview. View = user and up, manage = admin (sub admin for timeOff approve). node scripts/check-access-keys.mjs must pass.",
      "Create one server module per new API (server/modules/supplies.mjs, ppe.mjs, journal.mjs, analytics.mjs, timeOff.mjs, otCallouts.mjs, otEqualization.mjs, jobBoard.mjs, vacationBid.mjs, personHub.mjs), each with register() and GET /api/<module>/health that checks the session tenant. Register them in registerModuleRoutes.mjs and add permissionForRequest lines for each /api prefix.",
      "Create one test file per new server module with one passing tenant-scope placeholder test, and add all of them to the package.json test list now, so lanes never edit that list.",
      "Cross-lane slots (empty components another lane fills later): src/pages/supplies/SupplyRestockSlot.tsx mounted in the ePCR restock panel (src/pages/ems/EmsReportFormPage.tsx, owned by Lane C); src/pages/analytics/AnalyticsDashboardSwitcherSlot.tsx mounted on src/pages/dashboard/DashboardPage.tsx (Lane C); person-page tab slots in src/pages/personnelHub/slots/: PpeTab.tsx (C), ReportPullsTab.tsx (C), ScoreCardTab.tsx (C), ExposuresTab.tsx (B), PayTab.tsx (B). Each renders nothing until its lane fills it.",
      "Insight Board slot (operator, December 29): src/pages/analytics/InsightBoardSlot.tsx (Lane C). In MainMenuLandingPage (App.tsx) wrap the existing submenu cards as <InsightBoardSlot menuPath={menu.path} fallback={cards} />. The stub returns fallback, so every main menu looks exactly as today until C5 assigns a board to that menu.",
      "In each shared file that allows comments, add three marked sections '// --- Lane A additions ---', '// --- Lane B additions ---', '// --- Lane C additions ---' at least 10 lines apart. A lane that later needs a new key, route, or menu line adds it only inside its own section.",
      "Update this canvas: A0 Done, the stub list confirmed. Do not change any page behavior that exists today.",
    ],
    files: "src/appData.ts, src/App.tsx (imports + route resolver only), server/auth/menuSwitches.mjs (+ test), server/auth/accessCatalog.mjs, src/access/accessDescriptions.ts, server/auth/permissions.mjs, server/modules/registerModuleRoutes.mjs, package.json (test list), new stub files listed on the File ownership tab, src/pages/ems/EmsReportFormPage.tsx (one slot line), src/pages/dashboard/DashboardPage.tsx (one slot line), src/App.tsx MainMenuLandingPage (one wrapper line).",
    mustNot: "No schema. No behavior change to existing pages. Do not touch NerisReportingPage, ReportingAdminPage, or DepartmentDetailsPage regions of App.tsx (Lanes B and A own them).",
    tests: verify(A_PATH) + ". Add a menuSwitches test that every new path is defaultOff.",
    done: "Built Dec 29: every page, API and slot on the File ownership tab exists. All 74 existing menu addresses act the same as before for user, admin and superadmin. New pages are hidden until HQ turns them on; a superadmin can open them by address. While a page is off its API answers 403 MENU_OFF.",
    gate: "Day 1 approvals answered (permission key defaults).",
    click: "No operator click session. The agent checks two stub addresses on staging with the API health routes.",
  },
  {
    id: "A1", title: "One schema batch for every sprint table", status: "Done",
    when: "Day 1 evening, right after A0", agentTime: "30-45 min plus operator SQL", model: STRONG,
    refs: "Logistics 4.1, 5.1, 6.1; Personnel and scheduling 3.3, 4.1, 4.3, 5.1, 5.2; Analytics 1.2, 2.2, 3.1, 5.1",
    problem: "Supplies, PPE, Journal, time off, availability, OT callouts, Job Board, vacation bidding, and Analytics all need new tables. Three lanes adding models to prisma/schema.prisma at once would conflict, and the operator would apply SQL several times.",
    why: "One approval and one staging SQL run instead of six.",
    fix: [
      "Add the models exactly as approved on the Day 1 approvals tab (Sprint tables). Every table has id (cuid), tenantId (indexed), createdAt, updatedAt; person links use userId (Shared foundations 5.1 rule).",
      "Also add the Day 1 approval 21 additions: OtEqualizationCharge, OtRuleSetPublication, PpeType, AnalyticsDashboard.menuPath (nullable), TimeOffRequest.decidedAsSeat (nullable). TimeOffType is not a table: types live with Scheduler Settings.",
      "Group them in prisma/schema.prisma under three marked sections: // ===== Sprint Lane A: scheduling =====, // ===== Sprint Lane C: logistics =====, // ===== Sprint Lane C: analytics =====, far apart.",
      "One additive migration named <timestamp>_sprint_tables. New tables only; no column on an existing table.",
      "Ask the operator to create the Neon backup branch backup-2026-12-29-sprint-tables, then give the exact numbered steps to paste prisma/migrations/<name>/migration.sql into the staging Neon SQL editor and mark it applied (same as earlier staging migrations).",
      "Merge into staging/staging-checks only after the operator says the SQL is applied. Update docs/data_model.md.",
    ],
    files: "prisma/schema.prisma, prisma/migrations/<timestamp>_sprint_tables/, docs/data_model.md.",
    mustNot: "No change to existing models. No production database.",
    tests: verify(A_PATH) + ". npx prisma validate.",
    done: "Staging has the 21 tables. Operator applied the SQL January 1 at 13:50 Central. Read-only check: all tables present and empty, migration checksum matches, decidedAsSeat and menuPath are nullable, no TimeOffType table.",
    gate: "Day 1 approvals 1 and 21 in writing. Operator applies SQL on staging Neon.",
    click: "Operator: Neon backup branch, paste SQL, confirm. About 15 minutes.",
  },
  {
    id: "B0", title: "NERIS form fixes, NERIS 1.5 check, ePCR narrative dot", status: "Done",
    when: "Day 1, in parallel with A0", agentTime: "45-60 min", model: NORMAL,
    refs: "Priority list N4, N5, N7, N8, N9, N10; backlog 6.1 and 7.1; NEMSIS narrative gap",
    problem: "Small NERIS form issues remain open and the form uses the pre-1.5 NERIS lists.",
    why: "NERIS must look finished in the demo. 1.5 research is needed before any list change.",
    fix: [
      "N4: long NERIS dropdowns (Primary incident type and the other long lists) stay fully visible and scroll inside the window, like Primary location use. Use usePortal on NerisGroupedOptionSelect / NerisFlatMultiOptionSelect inside scroll containers.",
      "N5: after a primary incident type is chosen the form shows only the last name (for example Motor Vehicle Collision). The saved value and the export keep the full NERIS code.",
      "N7: NERIS table dates show MM/DD/YY HH:MM, 24-hour (NerisReportingPage and NerisExportsPage).",
      "N8: Add Person has Save at the top and at the bottom.",
      "N9: on the Motor Vehicle Collision tab hide the call fields copied from earlier sections (run date, time alarm received, time call cleared, run number, total personnel on scene, law enforcement report number, street, city, state, ZIP). Keep sending them; do not remove the mapping.",
      "N10: Hazards Save, Back and Next use the same button style as the rest of the report.",
      "Backlog 6.1: DETATCHED becomes DETACHED in src/nerisMetadata.ts; a saved draft with the old value still shows and exports correctly.",
      "Backlog 7.1 (no code): read docs/plans/NERIS_N13_SCHEMA_VERSION_FINDINGS.md, compare with src/nerisMetadata.ts, and add a dated 'NERIS 1.5 must-fix list' section: each item marked required by 1.5, optional, or new values only, and any export shape change flagged for operator approval.",
      "ePCR: the Narrative box (eNarrative.01) gets the required dot like other Required fields (src/pages/ems/RequiredDot.tsx).",
    ],
    files: "src/pages/NerisReportFormPage.tsx, src/nerisMetadata.ts, src/App.tsx (NerisReportingPage and NerisExportsPage functions only), src/pages/ems/EmsReportFormPage.tsx (narrative dot only), docs/plans/NERIS_N13_SCHEMA_VERSION_FINDINGS.md.",
    mustNot: "No NERIS export shape change. No NerisDraft change. Do not touch the A0 shared files.",
    tests: verify(B_PATH) + ". Add a test that the old DETATCHED value still maps.",
    done: "Each fix visible on staging; must-fix list written for the operator.",
    gate: "None (all items were already approved as priority items).",
    click: "Click session B-1.",
  },
  {
    id: "C0", title: "Logistics 2.5 flow changes, plus the Analytics count engine", status: "Done",
    when: "Day 1, in parallel with A0", agentTime: "45-60 min", model: NORMAL,
    refs: "Logistics 2.5; Analytics 1.1 (server part)",
    problem: "Sealed kits (2.5) is built but the operator said the flow does not fit most departments yet. Analytics has no server query code.",
    why: "2.5 must be accepted before Supplies and the due list build on it. The count engine has no shared-file needs, so it can start before A0 lands.",
    fix: [
      "2.5 (Day 1 approval 15): no new flow changes. The operator's change (the daily rig check only confirms the seal; a full kit check happens only on Open and Reseal) was built Dec 24 for kits set to Tag seal. Do: (a) make Tag seal the default when an admin marks a kit as sealed, and make sure no daily rig check asks for a full count of a Tag seal kit; (b) fix the known gap: the Drug box checkbox saves in a second request, so a failed second request on a new kit can create a duplicate on retry (save both in one request). Change the existing code; do not rebuild it: server/modules/kitSeals.mjs, src/pages/kits/, the seal row in src/pages/maintenance/InspectionsPage.tsx. Kit settings stay in Kit.detailsJson (no schema). Moving the reseal action into E-Checks happens in C2 (it needs the A0 route).",
      "Analytics engine: new server/analytics/incidentCounts.mjs. Inputs: tenantId plus filters (date range, hours of day, incident type, EMS vs fire, station or district, apparatus). Sources: Incident, NerisDraft.payload (incident type, unit times), EmsReport.payload (level of care for ALS vs BLS). Outputs: total calls, calls per type, ALS vs BLS, average call time (definition from Day 1 approval 14). Every query filters on tenantId.",
      "Tests: server/analytics/incidentCounts.test.mjs with two tenants (no cross-tenant rows) and a hand-counted fixture. Add it to the package.json test list (standing OK: if the only conflict is the test list, keep both lists).",
    ],
    files: "server/modules/kitSeals.mjs, src/pages/kits/*, src/pages/maintenance/InspectionsPage.tsx (seal row only), new server/analytics/incidentCounts.mjs and test, package.json test list.",
    mustNot: "No schema. Do not create the A0 stub files (src/pages/analytics/*.tsx) yet.",
    tests: verify(C_PATH) + ".",
    done: "2.5 changes on staging; count engine tested.",
    gate: "None.",
    click: "Click session C-1.",
  },
];

// ---------------------------------------------------------------------------
// Lane A — scheduling and Personnel Management (worktree FireUltimate-V1.0.0.0, feature/demo-modules)
// ---------------------------------------------------------------------------
const laneA: Batch[] = [
  {
    id: "A2", title: "Seat qualifications go live (Shared foundations 5.2c)", status: "Done",
    when: "Dec 30", agentTime: "60 min", model: STRONG,
    refs: "Shared foundations 5.2 (packet approved Dec 24), Personnel and scheduling 2.1",
    problem: "The Qualification and PersonQualification tables are filled on staging, but the schedule, trades and overrides still use the old name lists and the 'higher rank fits a lower seat' rule.",
    why: "Every department moves to seat qualifications; the Personnel Management hub and OT callouts read these tables.",
    fix: [
      "Right before switching, rerun node scripts/qualifications-backfill.mjs (dry run), then --apply on staging (Day 1 approval 3). It only adds rows and stops if saved rows no longer match.",
      "Eligibility for the schedule, trades and overrides reads the tables plus each seat's seatQualificationIds: a person fits if they hold any one accepted qualification that is not expired.",
      "Scheduler Settings: Personnel Qualifications edits the Qualification table (name, color, order, active); Personnel edits PersonQualification with optional issued and expiry dates; Scheduler Apparatus gets a per-seat 'Accepts' multi-select (DD-M, NerisFlatMultiOptionSelect with usePortal).",
      "Saves write the tables. The old payloadJson lists stay read-only as a fallback for one release.",
      "Write userId next to names: schedulerPersonnelRecords, kellyAssignments, new saved days (assignmentUserIds and userId on slot segments), and QualificationOverrideRequest.personUserId (Day 1 approval 2).",
      "Run the old-vs-new eligibility check for kankakee, cifpdil, ciems and watsekademo; it must print 0 differences before merge.",
    ],
    files: "server/trades/eligibility.mjs, applySchedule.mjs, scheduleDefaults.mjs, server/qualifications/*, scripts/qualifications-backfill.mjs, src/scheduleUtils.ts, src/PersonnelSchedulePage.tsx, src/PersonnelScheduleDayBlockModal.tsx, src/App.tsx (DepartmentDetailsPage schedulerSettings region only), server/neris-proxy.mjs (schedule and qualification routes only).",
    mustNot: "No new migration. No NERIS or EMS files.",
    tests: verify(A_PATH) + ". Seat matching tests; trade tests changed only where they assert the old hierarchy.",
    done: "Kankakee seats offer the same people as before; a person missing an accepted qualification is not offered the seat; the eligibility check prints 0 differences.",
    gate: "Day 1 approvals 2 and 3.",
    click: "Click session A-1.",
  },
  {
    id: "A3", title: "Qualification expiry, warnings and rename fixes (Shared foundations 5.2d)", status: "Done",
    when: "Dec 30 (same agent run as A2)", agentTime: "45 min", model: NORMAL,
    refs: "Shared foundations 5.2 decisions Dec 24 (expiry) and Dec 23 (rename gaps)",
    problem: "Expiry dates do nothing yet, and renames miss split shifts, ||OT|| pairs and qualification renames.",
    why: "A seat filled by someone whose Paramedic expired must be visible before the shift.",
    fix: [
      "An expired qualification stops counting the day after it expires. Blank means never expires. Paramedic and EMT-B read the EMS license expiry on Personnel details.",
      "New daily job qualificationExpiryScan in the job runner (server/jobs/runner.mjs): 30 days before expiry, notify the member and admins; after expiry, flag every already-scheduled shift seat red and notify admins.",
      "Schedule page: red seat flag and tooltip for expired holders.",
      "Person rename also updates split-shift segments (slotSegments[unit][seat][]) and ||OT|| pairs (server/personnelRename.mjs). Qualification rename is id-based, so people, seats and override rules follow.",
    ],
    files: "server/jobs/runner.mjs (register job only), new server/qualifications/expiryScan.mjs and test, server/personnelRename.mjs and test, src/PersonnelSchedulePage.tsx (flag).",
    mustNot: "No schema.",
    tests: verify(A_PATH) + ".",
    done: "A test qualification expiring tomorrow shows a warning; one expired yesterday flags its future seat red; renames carry through split shifts.",
    gate: "None beyond A2.",
    click: "Click session A-1.",
  },
  {
    id: "A4", title: "Personnel Management hub: one page per person", status: "Next",
    when: "Dec 31", agentTime: "60 min", model: NORMAL,
    refs: "Personnel and scheduling 1.1; operator direction Dec 29, 2026",
    problem: "A person is edited in Users, Scheduler Settings > Personnel, Profile, and EMS Settings crew. The operator wants one Personnel Management page that holds every personnel setting, as a second way in. The old screens stay.",
    why: "Admins change a person's password, qualifications, schedule assignment and ePCR or NERIS details in one place.",
    fix: [
      "Admin Functions > Personnel Management > Users: clicking a row opens /admin-functions/personnel-management/person/<userId>. Today's inline editing keeps working. Add User on the hub uses the existing Add User flow.",
      "Person page tabs. Account: username, user type, reset password, disable (existing /api/users routes and reset form). Profile and contact: PersonnelDetails. Schedule: shift, station, apparatus, seat role, Kelly slot, assignment history with Effective Date (same writes as Scheduler Settings > Personnel). Qualifications: PersonQualification with issued and expiry (A2 API). ePCR and NERIS: EMS level, license number and expiry, state ID, Personnel ID (fields that already exist). Access: groups and person overrides (existing Access/Restrictions panels). Time off: list from A7. Slots: PPE, Report pulls, Score card (Lane C), Exposures, Pay (Lane B).",
      "Every tab edits the same master record as the old screens (Shared foundations 5.1 table). Change something on the hub and it shows on the old screen, and the other way round.",
      "A member can open their own page read-only (Profile, Qualifications, Time off). Pay and Access are admin only.",
      "No new person fields (rule 42d), with one approved exception (Day 1 approval 24): Hire date, Seniority adjustment (days, plus a note such as '32-day layoff, corrected anniversary 10/01/10') and Seniority number override, stored in PersonnelDetails.detailsJson (no schema). Admin edits them on the person page Profile tab.",
      "Department Seniority list (operator, December 29): built automatically from hire date minus adjustment days. Columns: rank number, last, first, date of hire, years of seniority (2 decimals, today). Ties: earlier hire date, then the override. Adjustment notes print as footnotes. Shown at File Center > Department Lists > Department Seniority with a 'Department Seniority' heading and the department name, printable; always current (computed on open, no stored copy). Excludes promotions; Rank seniority (used for apparatus bidding) is parked.",
      "Seniority helper server/personnel/seniority.mjs (pure, tested) is what the OT list tie-break (A8) and vacation bid order (A10) use. Members without a hire date are listed last with 'Hire date missing'.",
    ],
    files: "new src/pages/personnelHub/PersonPage.tsx and tab files, new server/personnel/seniority.mjs and test, src/pages/fileCenter/DepartmentListsPage.tsx (A0 stub), src/api/personHub.ts, server/modules/personHub.mjs (aggregated read, tenant-scoped) and test, src/App.tsx (DepartmentDetailsPage personnelManagement region: row click only).",
    mustNot: "Do not edit the slot files owned by Lanes B and C. No schema.",
    tests: verify(A_PATH) + ". node --test: a member cannot read another member's Account or Pay tab; another tenant gets 404.",
    done: "Editing a qualification on the person page shows on the schedule and in Scheduler Settings; resetting a password from the hub works; entering hire dates produces the Department Seniority list in File Center.",
    gate: "None.",
    click: "Click session A-2.",
  },
  {
    id: "A5", title: "Schedule and trade fixes (backlog Stage 0.2 to 0.7)", status: "New",
    when: "Dec 31 (same run as A4)", agentTime: "60 min", model: NORMAL,
    refs: "Backlog plan 0.2, 0.3, 0.4, 0.5, 0.6, 0.7 (files listed on each step there)",
    problem: "Six known schedule and trade rough edges.",
    why: "These are the first things a Kankakee shift commander touches in the demo.",
    fix: [
      "0.2 Schedule opens on the signed-in member's shift unless ?shift= is given.",
      "0.3 Trade day picker shows future dates only.",
      "0.4 Seat-to-seat drag uses the same qualification gate and override prompt as roster-to-seat drag.",
      "0.5 Accepted trades and Kelly lines show in the Trades row, never Info, in month and day block.",
      "0.6 Compact segment labels in day cells (7A, 0730-1030, 0730-11A); edit forms keep full times.",
      "0.7 Admin direct trade placement when the admin is not one of the two people, with audit history (Day 1 approval 6).",
    ],
    files: "src/PersonnelSchedulePage.tsx, src/PersonnelScheduleDayBlockModal.tsx, src/PersonnelTradesPage.tsx, src/scheduleUtils.ts, server/neris-proxy.mjs (trade handlers only).",
    mustNot: "No schema.",
    tests: verify(A_PATH) + ". Add formatter tests for 0.6.",
    done: "Each item visible on staging.",
    gate: "Day 1 approval 6 for 0.7.",
    click: "Click session A-2.",
  },
  {
    id: "A6", title: "Minimum staffing and the Shift Board", status: "New",
    when: "Jan 1", agentTime: "60-90 min", model: STRONG,
    refs: "Personnel and scheduling 2.2 and 3.1, Shared foundations 11.1, backlog 0.1 and 3.2, payroll 1.5",
    problem: "Nobody can define what 'short' means, and there is no single command screen for a day's staffing.",
    why: "FirstDue's Shift Board is where a shift commander spends most of the day. OT callouts need the minimums.",
    fix: [
      "Scheduler Settings > Minimum Staffing: per apparatus (riders and accepted qualifications), per station, and per shift department-wide (for example 2 Paramedics). Stored in DepartmentDetails payload key scheduleMinimumStaffing (no secrets, no schema).",
      "One shared shortfall helper: src/scheduleStaffing.ts with a server copy server/schedule/staffing.mjs; tests compare the two.",
      "Schedule month and week: a below-minimum day shows a red chip with the reason.",
      "Shift Board page /personnel/shift-board: date picker (default today and the signed-in shift), every apparatus and seat with who fills it, open seats, below-minimum warnings, time off, trades and Kelly badges, available people (A7) first, and actions: assign (same qualification gate as the schedule), move, start an OT callout (A8).",
      "Month command view toggle on the Shift Board: apparatus rows by day with condensed names (backlog 0.1). Do not build a second calendar anywhere else.",
    ],
    files: "new src/pages/schedule/ShiftBoardPage.tsx (stub from A0) and css, new src/scheduleStaffing.ts and test, new server/schedule/staffing.mjs and test, src/App.tsx (schedulerSettings region: new tab), src/PersonnelSchedulePage.tsx (red chip).",
    mustNot: "No schema.",
    tests: verify(A_PATH) + ".",
    done: "Setting Medic 1 to need a Paramedic flags a day where Medic 1 has none, and the shift commander fills that seat from the Shift Board.",
    gate: "None.",
    click: "Click session A-3.",
  },
  {
    id: "A7", title: "Time off requests and member availability", status: "New",
    when: "Jan 2", agentTime: "60 min", model: NORMAL,
    refs: "Personnel and scheduling 5.1 and 3.3 (phone screen is phone plan 5.7, later)",
    problem: "Members cannot request time off or say when they are available.",
    why: "The operator called time off very important. The Shift Board and OT callouts list available people first.",
    fix: [
      "Personnel > Time Off: request (type, dates, full shift or hours, note).",
      "Time-off types in Scheduler Settings: start with Vacation, Sick, Personal, Comp. Admins add, rename, reorder and hide types. A type already used on a request can only be hidden, never deleted, so old requests keep their type.",
      "Who approves (Day 1 approvals 9 and 20): Admin and Sub Admin always. Plus 'Approving seats' in Scheduler Settings: the admin picks seats (for example Car 6 officer). Whoever fills that seat, including out of rank (OOR, acting), can approve or deny requests for any future date, but only while they are working that seat: from the department's shift start on their shift day until the next shift start (Kankakee 0700 to 0700). Before and after that window they are a regular user again. The server checks the schedule and the clock at the moment of the decision; the request records 'Decided as Car 6 (OOR)' in decidedAsSeat and in the audit log.",
      "Approve writes leave onto the schedule with the same mechanism Kelly and leave rows use today (server/trades/applySchedule.mjs pattern), opens the seat, and notifies the member. Deny and cancel restore.",
      "Schedule shows a time-off badge; the Shift Board and person page list it.",
      "Availability: a member marks dates (or hours) available; the Shift Board and OT callout lists show them first.",
      "Phone-width layout works (narrow window).",
    ],
    files: "server/modules/timeOff.mjs and test (A0 stub), src/pages/schedule/TimeOffPage.tsx (A0 stub) and css, src/PersonnelSchedulePage.tsx (badge), src/pages/personnelHub tab.",
    mustNot: "No schema beyond A1.",
    tests: verify(A_PATH) + ". Tenant scope and approver rights: a user in an approving seat can decide any future request during their 0700-to-0700 shift day; the same user before 0700 or on a day they are not in that seat cannot; a hidden type cannot be picked for a new request.",
    done: "A request approved on desktop shows on the schedule and the seat shows open; a regular user working the Car 6 seat can approve next month's request today; the day after, the Approve button is gone for them.",
    gate: "Day 1 approvals 9 and 20.",
    click: "Click session A-3.",
  },
  {
    id: "A8", title: "OT Equalization list and the KFD hiring rules engine", status: "New",
    when: "Jan 3 (one prompt with A9; strongest model)", agentTime: "75 min", model: STRONG,
    refs: "Personnel and scheduling 4.1; operator KFD rules December 29 (Day 1 approval 22); operator's OT list spreadsheet (READ FIRST notes)",
    problem: "KFD hires overtime from the Overtime Equalization list by hand in a spreadsheet. The rules are union contract language: who is Not Qualified, Ineligible or Eligible, who is charged, and the order shift commanders call in.",
    why: "The callout (A9) is only worth showing if it follows the KFD list and rules. Members must be able to see the list and the rules.",
    fix: [
      "The list (Personnel > OT Equalization list): name with rank, shift letter, current hours, a '*NLM' marker for members without the Lead Medic qualification, eligible today yes or no. Order: lowest current hours first; ties by Department Seniority (A4). Members see it read-only with a Rules tab (plain-language KFD rules and the published version date).",
      "List rules from the spreadsheet notes: a member added to the list starts at the highest current hours on the list; when every member has 100 or more hours, 100 is subtracted from everyone automatically (charge kind reset, logged). Admins add adjustments (plus or minus hours, required reason) and opening balances; they never edit rules. Every charge row shows who, when and why; nothing is deleted.",
      "Rule engine (pure functions, no database): server/overtime/rules/kankakeeFd.mjs behind server/overtime/rules/index.mjs. For one OT seat (date, half 0700-1900 front or 1900-0700 back, apparatus, seat, minimum qualification) and one member it returns NQ, IE or E with a reason.",
      "NQ (Not Qualified): lacks the seat's minimum qualification (Lead Medic seat needs Lead Paramedic; officer seat needs officer or OOR-qualified), or is scheduled to work that day. NQ is never called and never charged.",
      "IE (Ineligible): not working both their own previous and next scheduled shift days around the OT date (for example shift days 1/1, 1/4, 1/7 with OT on 1/2: must work 1/1 and 1/4), or on sick, military or leave of absence. Officers are IE when 4 officers are already scheduled that day (counting OT already filled). IE is called only after all eligible members and is never charged.",
      "E (Eligible): everyone else. An eligible member who is offered the OT is charged the slot hours (12, 8, ...) whether they accept, decline or do not answer (Day 1 approval 25). In Broadcast mode every eligible member who was sent the message and did not get a seat because they said No or did not answer is charged; an eligible Yes who was not reached because the seats filled or who became NQ or IE is not charged.",
      "Charges are pending until every slot on that day is filled; then they are applied once. A member is never charged twice for the same OT day.",
      "Contract walk order (what shift commanders do today): front half first. Pass 1: walk the list top to bottom calling E members for any open front-half seat they qualify for. Pass 2: from the top, call IE members; a member who is now NQ for every remaining seat is marked IE/NQ and skipped. Back half: continue from the member after the last front-half hire (do not restart), calling members marked IE who qualify (all officers count as IE once 4 officers are on), then wrap to the top for members marked IE/NQ who are now qualified for the back-half seat.",
      "Test fixture from the operator's 12/27/26 example with made-up names: C-shift day; front half Amb 1 seat 1 (Lead Medic) and E4 seat 1 (officer or OOR); back half A1 seat 1 (Lead Medic). Expected: C-shift members and non-lead-medics are NQ; an eligible member who declines is charged 12; the first eligible lead medic who accepts fills Amb 1 seat 1 and is charged 12; an IE officer accepts E4 seat 1 uncharged; back half resumes after that officer and a front-half IE/NQ member becomes IE and qualifies for A1 seat 1. Every step is an assertion.",
      "OT settings (Scheduler Settings > Overtime; admins set, stored with Scheduler Settings): mode Contract (sequential, response window default 10 minutes) or Broadcast (send to all eligible or to all members, response window 1, 2, 4 hours or custom); 'Admin must approve OT' (default on); message templates (A9). Rule logic is not a setting.",
    ],
    files: "new server/overtime/rules/* and tests (fixture with made-up names), server/modules/otEqualization.mjs and test (A0 stub), src/pages/schedule/OtEqualizationPage.tsx (A0 stub) and css, Scheduler Settings section in DepartmentDetailsPage (Lane A region of App.tsx), HQ tenant page (one Publish OT rules button).",
    mustNot: "No schema beyond A1. Department admins never edit rule logic. No real member names in test fixtures. No live texts.",
    tests: verify(A_PATH) + ". The 12/27/26 fixture passes step by step; 100-hour drop; new member at highest hours; officer 4-on rule; never charged twice in one day; tenant scope.",
    done: "Kankakee shows the published rules and an ordered list from opening balances; for a test OT day the engine marks each member NQ, IE or E with the reason the operator expects.",
    gate: "Day 1 approvals 10, 21, 22 and 25. Approval 26 SQL applied on staging (write userName on every charge row).",
    click: "Click session A-4.",
  },
  {
    id: "A9", title: "OT hiring run: Broadcast and Contract modes, OT sheet review, publish to schedule and File Center; Job Board", status: "New",
    when: "Jan 3", agentTime: "75 min", model: STRONG,
    refs: "Personnel and scheduling 4.1 and 4.3; Shared foundations 8.1 job runner; operator December 29",
    problem: "OT seats are filled by phone calls and a spreadsheet, then copied onto the schedule by hand.",
    why: "Automatic OT hiring that follows the Equalization list, with a reviewed OT sheet, is a headline feature for Kankakee.",
    fix: [
      "Admin Functions > Overtime Hiring: Start OT hiring for a day. It lists the open seats (front half, then back half) from minimum staffing and the schedule; the admin can add or remove seats.",
      "Broadcast mode (demo default): one text and email per member in the chosen group, for example 'OT available 12/27/26 0700-1900. 2 spots: 1 Lead Medic or higher, 1 OOR or higher. Tap to claim: <link>'. The link opens an in-app Yes or No page (replying YES by text needs an inbound text hook; parked). When the response window ends, the engine takes the Yes answers in list order (lowest hours first, eligible before ineligible), re-checks NQ, IE or E after every assignment (for example the 4-officer rule), assigns each to a seat they qualify for, and charges only per the A8 rules. Then the back-half message goes out the same way.",
      "Contract mode: the A8 walk order, one member at a time, text plus email, each with the response window (default 10 minutes); the job runner moves to the next member when time runs out. Phone calls wait for Shared foundations 8.2.",
      "Every member who answered Yes gets a reply from an admin-editable template, with placeholders {date} {start} {end} {hours} {status}. Defaults: 'You accepted the OT. You have been charged {hours} hours and agreed to work {date} from {start} to {end}.' and 'You responded yes, but became {status} or the OT was filled before your turn. You have not been charged any hours.'",
      "OT sheet: when all seats are filled the system fills an OT sheet like today's spreadsheet (member, shift, current hours, E/IE/NQ per half with reason, response, hours charged, new total, date of OT, reason, time slots). The shift commander (Admin, Sub Admin, or the person in an approving seat that day, approval 20) reviews and clicks Save and publish: OT segments go on the schedule, charges apply, the list reorders, and the sheet is saved to File Center > Department Lists > OT Hiring Records (stored in OtCallout.sheetJson, printable). If 'Admin must approve OT' is off, it publishes automatically.",
      "Job Board (Personnel > Job Board): admin posts a job (date, times, seats, accepted qualifications, note); members sign up; admin confirms; confirmed people land on the schedule as OT.",
    ],
    files: "server/modules/otCallouts.mjs and jobBoard.mjs with tests (A0 stubs), src/pages/schedule/OtCalloutPage.tsx, OtCalloutRespondPage.tsx and JobBoardPage.tsx (A0 stubs), src/pages/fileCenter/DepartmentListsPage.tsx (OT Hiring Records tab), server/notifications/dispatch.mjs (new event types only), server/jobs/runner.mjs (register job only).",
    mustNot: "No live texts from staging (MESSAGING_MODE=log). No schema beyond A1. Charges only through the A8 engine.",
    tests: verify(A_PATH) + ". Broadcast: 10 Yes answers fill 2 seats lowest-hours-first and the officer seat re-check works; nobody charged twice; reply templates fill; publish writes schedule and sheet once.",
    done: "On kankakee in log mode a Broadcast run for one day fills front and back half, sends the right reply to each Yes, produces the OT sheet, and Save and publish updates the schedule and adds the sheet to File Center.",
    gate: "A8.",
    click: "Click session A-4.",
  },
  {
    id: "A10", title: "Vacation bidding, Kankakee mode (stretch)", status: "New",
    when: "Jan 4 (only if A8 and A9 are done)", agentTime: "60-75 min", model: NORMAL,
    refs: "Personnel and scheduling 5.2",
    problem: "Vacation bidding is on paper.",
    why: "Kankakee bids once a year by seniority.",
    fix: [
      "Kankakee rules (Day 1 approval 11): one bid per shift (A, B, C) per year, in Department Seniority order within that shift (A4 helper; promotions do not count). Each member gets 72 hours from the moment their turn starts.",
      "Turn flow: member gets a text and email ('Your vacation bid is open; you have 72 hours'); picks all their days; clicks Submit. The shift commander for that shift (approving seat or Admin) gets a text, reviews the picks against the rules, and clicks Accept and send to next (or Return with a note). Accept starts the next member's 72 hours and texts them.",
      "Maximum off per day per shift comes from the existing schedule settings and the vacation Kelly layout already in the system; a pick that breaks it is blocked with the reason.",
      "A timed-out turn is flagged to the shift commander (skip or extend); the job runner checks every 15 minutes. Accepted picks write vacation onto the schedule through the A7 path.",
      "If this batch is not done by Jan 4 at 18:00, ship the bid page in Preview mode with sample data instead (operator decides).",
    ],
    files: "server/modules/vacationBid.mjs and test (A0 stub), src/pages/schedule/VacationBidPage.tsx (A0 stub), server/jobs/runner.mjs (register job only).",
    mustNot: "No schema beyond A1.",
    tests: verify(A_PATH) + ".",
    done: "A test bid on one shift with 3 people runs in Department Seniority order, each submit reaches the shift commander, accept starts the next 72 hours, and accepted picks land on the schedule.",
    gate: "Day 1 approval 11.",
    click: "Rehearsal day (D3).",
  },
];

// ---------------------------------------------------------------------------
// Lane B — ePCR, NERIS, field rules, Preview-mode modules, polish (worktree2, NEMSIS/compliance)
// ---------------------------------------------------------------------------
const laneB: Batch[] = [
  {
    id: "B-R", title: "Kelly at IDPH: production rollout (operator-led)", status: "New",
    when: "Dec 30, or Jan 7 if hours run short (Day 1 approval 16)", agentTime: "30 min agent, 60-90 min operator", model: NORMAL,
    refs: "NEMSIS plan 6b.2; docs/ems/production-rollout-checklist.md",
    problem: "Kelly needs the production ciems department before any real file can go to IDPH. Promoting staging to main promotes every lane's work.",
    why: "IDPH is priority 1. Real charts still wait for the BAAs, the 9.3 sign-off and the contract.",
    fix: [
      "Today: operator emails Kelly for the IDPH organization value and asks whether she wants to watch the first real file (5 minutes).",
      "Cut the release from staging commit c81fb32 (before any sprint code). Branch release/2026-12-30 from that commit, so the sprint can keep merging to staging.",
      "Follow the rollout checklist: operator runs the read-only production prisma migrate status; agent lists every pending production migration (including 20261216180000_add_maintenance_assigned_user_id, 20261224150000_add_job_run, 20261224200000_add_tenant_disabled_menus, 20261224210000_add_qualifications, the NEMSIS Stage 12/13/16 migrations, and the Logistics migrations) with the order to apply.",
      "Operator gives written OK, Neon production backup branch, applies migrations, then the release PR to main is merged.",
      "Create the production ciems department per 6b.2. IDPH sender stays off until the operator turns it on.",
    ],
    files: "docs/ems/production-rollout-checklist.md (notes only), no app code.",
    mustNot: "No made-up chart to IDPH. IDPH password only in production Render env.",
    tests: "Production smoke on https://cifpdil.fireultimate.app after release.",
    done: "Production ciems exists; Kelly has what she asked for.",
    gate: "Written OK for the production release.",
    click: "Production smoke (operator, 10 min).",
  },
  {
    id: "B1", title: "NERIS Settings from three places, Configure Table, primary unit", status: "Done",
    when: "Dec 30", agentTime: "60 min", model: NORMAL,
    refs: "Operator Dec 29: settings reachable from the NERIS menu, the side menu, and Admin Functions; priority N3 and N17",
    problem: "NERIS settings are spread over Admin Functions > NERIS Reporting, Setup/Configuration > NERIS configuration, Narrative Builder, custom fields and Fire Recovery.",
    why: "Admins should find every NERIS setting from wherever they are.",
    fix: [
      "New page NERIS Settings at /reporting/neris-settings (A0 stub). Tabs render the existing components, not copies: Required Fields and Edit Fields (ReportingAdminPage, src/pages/neris/NerisEditFields.tsx), Custom fields (src/pages/NerisCustomFieldsCard.tsx), Narrative Builder (src/pages/NarrativeBuilderAdminPage.tsx), NERIS configuration (entity ID and export settings from Setup/Configuration), Fire Recovery settings. Admin only.",
      "Three ways in: a NERIS Settings button on Reporting > NERIS; the side menu Reporting > NERIS Settings; Admin Functions > NERIS Reporting shows the same tabs. A save in one place shows in the others.",
      "N3: Configure Table on Reporting > NERIS with the same column drag and resize as Incidents (table preferences).",
      "N17: the primary unit is the unit with the earliest on-scene time; a 'Primary unit' checkbox decides when times are missing or tied (Day 1 approval 5).",
    ],
    files: "src/pages/neris/NerisSettingsHubPage.tsx (A0 stub), src/App.tsx (NerisReportingPage and ReportingAdminPage only), src/pages/NerisReportFormPage.tsx (Resources primary unit), the export mapping that picks the primary unit (search 'primary' in NerisReportFormPage.tsx and server/neris-proxy.mjs).",
    mustNot: "No other export change. Do not edit the A0 shared files (use the Lane B section if a key is missing).",
    tests: verify(B_PATH) + ". Primary-unit tests for earliest time, missing time and tie.",
    done: "Built January 1: NERIS Settings opens from Reporting > NERIS, the side menu, and Admin Functions > NERIS Reporting. Configure Table on the NERIS queue saves per user. Primary unit is earliest on-scene time; the checkbox decides when times are missing or tied. Click checks passed January 1, including the ePCR-style restyle.",
    gate: "Day 1 approval 5 for N17.",
    click: "Click session B-1.",
  },
  {
    id: "B2", title: "One field-rule format for ePCR and NERIS (Shared foundations 7.1)", status: "Done",
    when: "Dec 30 (same run as B1)", agentTime: "60 min", model: STRONG,
    refs: "Shared foundations 7.1 packet (Stage 7 tab); NEMSIS 15.6; priority E1",
    problem: "ePCR and NERIS Edit Fields allow one condition per field and cannot require procedures or medications. The server Lock check ignores department rules.",
    why: "This is the admin customizability the operator wants for NERIS and ePCR.",
    fix: [
      "Rule: when (all of: field + any of values) then require, hide, show, require procedures, require medications. Stored as fieldRules next to the existing lists (EmsAgencySettings.detailsJson.fieldRules; payloadJson.nerisFieldLayout.fieldRules).",
      "One pure rule checker used by the ePCR form, the NERIS form, and the server ePCR Lock check (for example src/fieldRules/evaluate.mjs with types). Existing requiredWhen entries are read as one-condition rules.",
      "Edit Fields on both reports: add, edit and turn off rules.",
      "Server Lock enforcement: first a dry-run report of current drafts it would block; switch on only if none are newly blocked, otherwise show the operator the list.",
      "NERIS gap: a field NERIS can require by condition shows again when its condition fires, even if hidden.",
    ],
    files: "src/pages/ems/EmsEditFields.tsx, src/pages/ems/EmsReportFormPage.tsx (rule evaluation only), server/modules/ems.mjs (Lock check), src/pages/NerisReportFormPage.tsx, src/pages/neris/NerisEditFields.tsx, src/nerisMetadata.ts, new src/fieldRules/.",
    mustNot: "No schema. Existing rules must behave the same (tests compare old and new on saved settings).",
    tests: verify(B_PATH) + ".",
    done: "Built January 1: one field-rule format on ePCR and NERIS Edit Fields. Existing requiredWhen still works. Chest Pain can require the 12-lead; a two-condition NERIS rule requires a field only when both match. Server Lock of department rules stayed off after the dry run: 10 kankakee unlocked charts would be newly blocked.",
    gate: "Day 1 approval 4 (7.1 packet).",
    click: "Click session B-1.",
  },
  {
    id: "B3", title: "NERIS 1.5 lists on staging (backlog 7.2 and the staging part of 7.3)", status: "New",
    when: "Dec 31", agentTime: "45-60 min", model: NORMAL,
    refs: "Backlog plan 7.2, 7.3; must-fix list from B0",
    problem: "Pick lists follow the pre-1.5 dictionary.",
    why: "FirstDue claims 1.5; Kankakee will ask.",
    fix: [
      "Update src/nerisMetadata.ts for the approved must-fix items. Old saved values still open and export (map renamed values).",
      "Any export shape change listed and approved first (NERIS export rule).",
      "Submit one made-up test incident from staging to the NERIS test environment.",
      "Production release waits for written OK (after the demo unless the operator says otherwise).",
    ],
    files: "src/nerisMetadata.ts, src/pages/NerisReportFormPage.tsx, export mapping files only if approved.",
    mustNot: "No production NERIS submission.",
    tests: verify(B_PATH) + ". Existing NERIS export tests.",
    done: "A 1.5 test report validates in the NERIS test environment and an older draft still opens.",
    gate: "Operator approves the must-fix list (after B0).",
    click: "Click session B-2.",
  },
  {
    id: "B4", title: "Preview pack 1: phone app, Payroll, Health and wellness", status: "New",
    when: "Dec 31 to Jan 1", agentTime: "60 min", model: NORMAL,
    refs: "Phone plan 3.0 to 3.2 (Preview); Payroll 1.1, 2.1 to 2.3 (Preview); Health and wellness 2.1 and 2.2 (Preview)",
    problem: "These modules are planning only. The operator wants to breeze through them in the demo.",
    why: "Preview pages show the direction without building the real system yet.",
    fix: [
      "Rules for every Preview page: a small 'Preview' pill in the header (Day 1 approval 7); sample data lives in a demoData.ts file next to the page; nothing is written to the server (browser storage only); real department names and apparatus are read from existing APIs where it helps.",
      "Phone app preview /phone-preview: centered phone-width layout. Dashboard swipes between Now Responding (sample responders), On Duty (today's real schedule), Apparatus (real units on open incidents, reuse the phone 3.0 logic); My Agency / Mutual Aid toggle (Mutual Aid sample). Incidents tab: open incidents with CAD text (real) and an Audio tab (sample). Bottom menu links to Schedule, Trades, E-Checks, Map View, Messages.",
      "Payroll preview /payroll/time-clock and /payroll/time-cards: IN, OUT, CLEAR, Note buttons; time cards for real member names with sample hours and pay codes (On Shift, Overtime, Comp Time); Approve; CSV export downloads the table.",
      "Health and wellness preview /personnel/health-wellness: exposure list (sample), Add exposure dialog (browser only), exposure types. Fill the ExposuresTab and PayTab slots on the person page with that person's sample rows (admin only for Pay).",
    ],
    files: "src/pages/mobilePreview/*, src/pages/payroll/*, src/pages/healthWellness/* (A0 stubs), src/pages/personnelHub/slots/ExposuresTab.tsx and PayTab.tsx.",
    mustNot: "No schema, no server writes, no shared files.",
    tests: verify(B_PATH) + ".",
    done: "Each Preview page opens with believable data on kankakee staging and nothing is saved to the server.",
    gate: "Day 1 approval 7.",
    click: "Click session B-2.",
  },
  {
    id: "B5", title: "Preview pack 2: Command 360, dispatch audio, Fire Prevention, AI screenshot", status: "New",
    when: "Jan 1 to Jan 2", agentTime: "60 min", model: NORMAL,
    refs: "Command 360 1.1 to 2.3 and 4.1 (Preview); dispatch audio 2.1 and 2.2 (Preview); Fire Prevention 1.2, 3.1, 3.2 (real, small); AI assistant 1.1 (screenshot)",
    problem: "Same as B4.",
    why: "Command 360 and Fire Prevention are strong demo moments for a career department.",
    fix: [
      "Command 360 /command-360: pick an open incident; Tactical template (Command, Fire Attack, Ventilation, Search, RIT, Water Supply, EMS, Staging) and Divisions template; unit chips from the incident's assigned units, drag into boxes; PAR timer per group (20 minutes, red at zero); IDLH clock; benchmarks with time stamps (Primary search all clear, Fire under control, Loss stopped); command log; print timeline. Browser storage per incident. Works on an iPad width.",
      "Dispatch audio /incidents-mapping/dispatch-audio: clip list with 3 to 5 short bundled sample clips (time, channel, matched tone, length, play), and a tone-alert banner. Label it Preview.",
      "Fire Prevention (real, small): a failed inspection item must cite a code (3.1); reinspection numbers are the original plus -1, -2 (3.2); friendlier pre-plan marker popup (1.2).",
      "AI assistant /ai-assistant-preview: static mock of dictation turning into a narrative and suggested NERIS and ePCR fields, for a screenshot. Superadmin only.",
    ],
    files: "src/pages/command360/*, src/pages/dispatchAudio/* (+ src/assets/demo-audio/), src/pages/aiPreview/* (A0 stubs); src/pages/prevention/* and server/modules/preventionInspections.mjs for 3.1 and 3.2.",
    mustNot: "No schema. Fire Prevention changes must keep old inspection numbers.",
    tests: verify(B_PATH) + ". Test for the reinspection number rule.",
    done: "Each page works at its target width; a failed item cannot be saved without a code.",
    gate: "Day 1 approval 7.",
    click: "Click session B-2.",
  },
  {
    id: "B6", title: "Polish the modules that already exist", status: "New",
    when: "Jan 2", agentTime: "45-60 min", model: NORMAL,
    refs: "Priority N2, E5, F2; backlog 4.3 (optional)",
    problem: "Some dashboard and Incidents cards still show demo-style numbers; the open-incident Status box offers Draft.",
    why: "A fake number in front of a prospect undermines the real modules.",
    fix: [
      "Find every hard-coded sample widget (search src/pages/dashboard and the Incidents page for sample, demo, mock, fixture). Wire each to live tenant data (Open Calls, Average Turnout, Average Travel, Calls Awaiting Closure) or hide it.",
      "F2: the open-incident Status box offers unit statuses (Dispatched, Enroute, On scene, Cleared), not Draft.",
      "Optional if time: apparatus out-of-service chip on the dashboard and Shift Board (backlog 4.3), reading the maintenance Out of Service flag.",
      "List every placeholder page that should be switched off for kankakee in Phase 3 (for the operator's HQ step).",
    ],
    files: "src/pages/dashboard/*, src/App.tsx (incident detail and Incidents page regions only).",
    mustNot: "Do not edit AnalyticsDashboardSwitcherSlot (Lane C).",
    tests: verify(B_PATH) + ".",
    done: "No fake numbers anywhere on kankakee staging.",
    gate: "None.",
    click: "Click session B-2.",
  },
];

// ---------------------------------------------------------------------------
// Lane C — Logistics and Analytics (worktree3, features/worktree-3)
// ---------------------------------------------------------------------------
const laneC: Batch[] = [
  {
    id: "C1", title: "Supplies: items, lots, ledger, counts, reorder and expiration alerts (Logistics 4.1)", status: "Done",
    when: "Dec 30", agentTime: "60 min", model: NORMAL,
    refs: "Logistics 4.1; Parts ledger pattern in server/modules/parts.mjs",
    problem: "E-Checks > Supplies is a placeholder.",
    why: "Crews need par levels, lots with expirations, and alerts before a supply runs out or expires.",
    fix: [
      "Tables from A1: SupplyItem (name, category, unit, par level, minimum, vendor, active), SupplyLot (item, lot number, expiration, location kind station or apparatus or kit, location id), SupplyTransaction (item, lot, kind receive, use, adjust, transfer, waste, quantity signed, reason, userId, source kind and id). Quantity on hand is the sum of transactions.",
      "E-Checks > Supplies page tabs: Items (add, edit), Stock (by location, lot and expiration), Receive, Count (enter counted quantity; difference saved as adjust with reason), Reorder (on hand below minimum), Expiring (within the admin's warning days).",
      "Hourly alert job (pattern: server/notifications/kitExpirationScan.mjs) for below-minimum and expiring lots; one alert per item per day.",
      "Permissions supplies.view and supplies.manage (A0). Flip isBuilt for /e-checks/supplies in src/appData.ts (one line).",
    ],
    files: "server/modules/supplies.mjs and test (A0 stub), new server/notifications/supplyAlertScan.mjs, server/jobs/runner.mjs (register job only), src/pages/supplies/* (A0 stub), src/api/supplies.ts.",
    mustNot: "Do not change Parts or Controlled Substances behavior. No delete for a supply item: deleting one erases its ledger, so hide it with active = false.",
    tests: verify(C_PATH) + ". Ledger math and tenant scope.",
    done: "A supply with a lot can be received, used and counted; reorder and expiration lists fill; alerts fire once.",
    gate: "A1 tables on staging.",
    click: "Click session C-1.",
  },
  {
    id: "C2", title: "PPE (Logistics 5.1) and the Assets vs E-Checks split", status: "Done",
    when: "Dec 30 (same run as C1)", agentTime: "60 min", model: NORMAL,
    refs: "Logistics 5.1; operator rule December 29: Assets lists, E-Checks checks, Maintenance fixes",
    problem: "There is no gear record. Some check actions (kit reseal, the seal row) sit under Assets or Maintenance instead of E-Checks.",
    why: "PPE retirement dates are expected. The operator sells Assets, Maintenance and E-Checks as separate modules, so every check must live in E-Checks.",
    fix: [
      "PpeItem (userId, type, manufacturer, model, serial, size, manufactureDate, inServiceDate, status); retirement date = manufacture date plus 10 years, computed. PpeEvent (item, kind routine inspection, advanced inspection, cleaning, advanced cleaning, exposure with optional incident number, repair, out of service, note, userId, date).",
      "PpeType (name, routine inspection months, advanced inspection months, advanced cleaning months, retirement years, active). Defaults per type: 6, 12, 12, 10. Admins edit them on Assets > PPE > Settings (Day 1 approval 13).",
      "Assets > PPE (the list): by member, add or edit or retire an item, item history. Admin only for add, edit, delete.",
      "E-Checks > PPE checks (/e-checks/ppe-checks, A0 stub): everything due by member and station; record a routine inspection, advanced inspection or cleaning; a failed item can open a Maintenance work order the same way rig checks do. PPE due items also appear on the E-Checks due list (C3) and in the hourly due alert.",
      "Assets vs E-Checks split: list every check action reachable from Assets or Maintenance today and write the list in the batch notes. Move the kit reseal to E-Checks > Kit seals (/e-checks/kit-seals, A0 stub, reusing src/pages/kits/KitResealScreen.tsx). Assets > Kits keeps the kit details and a read-only seal history with a 'Reseal in E-Checks' link. Maintenance keeps work orders and manual logs.",
      "Fill the PpeTab slot on the person page with that member's gear and due checks.",
    ],
    files: "server/modules/ppe.mjs and test (A0 stub), src/pages/ppe/* (A0 stubs PpePage.tsx, PpeChecksPage.tsx), src/pages/kits/* (KitSealsPage.tsx A0 stub), src/pages/maintenance/InspectionsPage.tsx (seal row link only), src/pages/personnelHub/slots/PpeTab.tsx.",
    mustNot: "No new person fields. Keep old kit seal records readable. Do not change Maintenance work-order behavior.",
    tests: verify(C_PATH) + ". Due dates follow the PPE type intervals; tenant scope.",
    done: "A member's gear shows its retirement date; PPE checks are recorded in E-Checks and show on the due list; kit reseal opens from E-Checks; Assets pages only list and edit.",
    gate: "Day 1 approvals 13 and 21; A1. Approval 26 SQL applied on staging (write userName on every PPE item).",
    click: "Click session C-1.",
  },
  {
    id: "C3", title: "Journal and the per-station due list (Logistics 6.1, 6.2)", status: "Next",
    when: "Dec 31", agentTime: "45-60 min", model: NORMAL,
    refs: "Logistics 6.1, 6.2",
    problem: "E-Checks > Journal is a placeholder and nothing shows what is due at a station.",
    why: "Crews on a phone need one list of what is due today.",
    fix: [
      "JournalEntry (station or apparatus, text, userId, occurredAt). Manual entries plus an automatic feed built by query (no new table): inspections, rig checks, controlled events, kit reseals, supply transactions, PPE events.",
      "Due list /e-checks/due-list per station: apparatus inspections due, rig checks not done today, kit expirations, narcotics count due, supplies below minimum or expiring, PPE due, with alert counts. Phone-width layout.",
      "Photos wait for file storage (Shared foundations 1.1, parked).",
      "Restock from the ePCR (Logistics 4.2, moved here from C2): fill SupplyRestockSlot with the chart's restock list matched to supply items (admin mapping on Supplies > Settings: procedure or medication code to supply item and quantity). 'Post to unit stock' creates use transactions once per chart (by report id).",
    ],
    files: "server/modules/journal.mjs and test (A0 stub), src/pages/journal/JournalPage.tsx and DueListPage.tsx (A0 stubs), src/pages/supplies/SupplyRestockSlot.tsx, server/modules/supplies.mjs.",
    mustNot: "No schema beyond A1.",
    tests: verify(C_PATH) + ".",
    done: "A manual entry and a completed rig check both appear in the station's journal; the due list matches the records; posting a chart's restock lowers the unit's stock once.",
    gate: "None.",
    click: "Click session C-2.",
  },
  {
    id: "C4", title: "Analytics 1: reports page, saved templates, print and CSV, report-pull log", status: "New",
    when: "Dec 31 (same run as C3)", agentTime: "60 min", model: NORMAL,
    refs: "Analytics 1.1, 1.2, 1.3, 2.2",
    problem: "There is no Analytics page.",
    why: "The operator calls Analytics a major selling point for officers and chiefs.",
    fix: [
      "Analytics > Reports: the filters and numbers from the C0 engine, results table, and a simple bar chart.",
      "Save as template (ReportTemplate: name, filtersJson, createdBy). Any admin creates; anyone with analytics.view runs.",
      "Print view (department, filters, date range, printed-at time in 24-hour) and CSV export.",
      "Every export writes ReportPullLog (userId, report type, filtersJson). Fill the ReportPullsTab slot on the person page (admin only). Admin Functions > Reports redirects to Analytics.",
    ],
    files: "server/modules/analytics.mjs and test (A0 stub), server/analytics/*, src/pages/analytics/AnalyticsReportsPage.tsx (A0 stub), src/pages/personnelHub/slots/ReportPullsTab.tsx.",
    mustNot: "No raw SQL from the browser.",
    tests: verify(C_PATH) + ". Two-tenant test.",
    done: "Last month's count on kankakee matches a hand count of the incident list; a saved template reruns; CSV downloads and is logged.",
    gate: "Day 1 approval 14. Approval 26 SQL applied on staging (write userName on every ReportPullLog row).",
    click: "Click session C-2.",
  },
  {
    id: "C5", title: "Analytics 2: Insight Boards, sharing, expiring-items reports", status: "New",
    when: "Jan 1", agentTime: "60 min", model: NORMAL,
    refs: "Analytics 3.1, 3.2, 3.3, 4.3",
    problem: "There are no topic boards, and clicking a main menu shows plain submenu cards.",
    why: "The operator liked FirstDue's custom analytics pages: a named board (for example Maintenance) assigned to a main menu shows its numbers when that menu is clicked. The user-facing name is not 'dashboard', because Dashboard is already each user's home screen (Day 1 approval 23: Insight Boards).",
    fix: [
      "AnalyticsDashboard table (internal name only; the screens say Insight Boards): name, layoutJson, sharedWithJson, menuPath (nullable). Widgets are saved reports shown as a number, bar chart or table, plus the existing home Dashboard widgets where they make sense, using the react-grid-layout pattern in src/pages/dashboard/DashboardPage.tsx.",
      "Default boards created for each department: EMS, Maintenance, Fire Reporting (NERIS), Inspections, Logistics (supplies, PPE), Personnel (time off, OT). Admins and Sub Admins edit the defaults and create their own; regular users view.",
      "Assign to a main menu: on a board, 'Show when this menu is opened' picks a main menu (one board per menu). Fill InsightBoardSlot: when a board is assigned, clicking that main menu shows the board with a small 'Submenus' row on top; with no board, the cards show as today.",
      "Share with all personnel, a group, or named people; fill AnalyticsDashboardSwitcherSlot so each person can switch their home Dashboard to a shared board.",
      "Expiring report (4.3): maintenance next-due dates, equipment tests (Logistics 3.5), PPE and supply lots due now, in 30, 60, 90 days.",
    ],
    files: "server/analytics/*, src/pages/analytics/AnalyticsDashboardsPage.tsx (A0 stub), src/pages/analytics/AnalyticsDashboardSwitcherSlot.tsx, src/pages/analytics/InsightBoardSlot.tsx.",
    mustNot: "Do not edit DashboardPage.tsx itself (Lane B owns it); use the slot.",
    tests: verify(C_PATH) + ". A tile query never returns another tenant's rows.",
    done: "Opening the Maintenance main menu on kankakee shows the Maintenance board with real numbers; an admin edits a default board; a board shared with a group shows only for its members.",
    gate: "Day 1 approvals 21 and 23.",
    click: "Click session C-3.",
  },
  {
    id: "C6", title: "Analytics 3: report builder and pivot tables", status: "New",
    when: "Jan 2", agentTime: "60 min", model: NORMAL,
    refs: "Analytics 4.1, 4.2",
    problem: "Reports are limited to the incident filters.",
    why: "Without a builder every new question needs a programmer.",
    fix: [
      "Data sets as server-side views with a fixed column allow-list and a tenantId filter: Incidents, NERIS, ePCR, Inspections, Maintenance and equipment, Personnel, Schedule, Supplies, PPE, QM scores. Patient-level ePCR columns need ePCR view rights.",
      "Builder: pick a data set, columns, filters, group by, sort; save as a template; starter templates for common questions.",
      "Pivot: row field, column field, value (count, sum, average, minimum, maximum); CSV; pivot setup saved with the template.",
    ],
    files: "server/analytics/datasets/*, src/pages/analytics/ReportBuilderPage.tsx (A0 stub).",
    mustNot: "No raw SQL from the browser.",
    tests: verify(C_PATH) + ". Allow-list and tenant filter per data set; pivot math.",
    done: "An officer builds 'ePCR calls by station by month' without code; the pivot totals match the flat report.",
    gate: "None.",
    click: "Click session C-3.",
  },
  {
    id: "C7", title: "Scheduled reports by email and the score card (stretch)", status: "New",
    when: "Jan 3", agentTime: "45 min", model: NORMAL,
    refs: "Analytics 5.1, 5.2 (email only), 6.1; 6.2 forecaster as a Preview tile",
    problem: "Reports only run when someone opens them.",
    why: "Chiefs want the Monday report in their inbox.",
    fix: [
      "ReportSchedule (template, cadence daily, weekly on a day, monthly, every N months, HH:MM 24-hour in the department time zone, recipients). Job analyticsScheduleRun every 15 minutes emails the CSV through the existing email provider (staging log mode).",
      "QM score card: data set plus a personal tile (own scores only) and the ScoreCardTab slot on the person page.",
      "Forecaster (6.2) as a Preview tile with sample numbers; real one waits for a Training module.",
    ],
    files: "server/analytics/schedules.mjs, server/jobs/runner.mjs (register job only), src/pages/analytics/*, src/pages/personnelHub/slots/ScoreCardTab.tsx.",
    mustNot: "No SFTP (parked).",
    tests: verify(C_PATH) + ". Next-run calculation.",
    done: "A weekly Monday 0700 schedule produces a logged email run on staging.",
    gate: "None.",
    click: "Click session C-3.",
  },
];

// ---------------------------------------------------------------------------
// Phase 3 — demo prep (all lanes)
// ---------------------------------------------------------------------------
const phase3: Batch[] = [
  {
    id: "D1", title: "Demo data for kankakee staging (each lane, its own modules)", status: "New",
    when: "Jan 4 morning", agentTime: "30 min per lane", model: NORMAL,
    refs: "Sprint decision Dec 29: demo on kankakee staging",
    problem: "New modules start empty.",
    why: "Dashboards, Analytics and the Shift Board need data to look real.",
    fix: [
      "One script per lane: scripts/demo-seed/laneA.mjs, laneB.mjs, laneC.mjs. Dry run by default; --apply writes; --remove deletes only rows it created (tag in detailsJson or a 'DEMO' prefix). Refuses any tenant slug except kankakee.",
      "Lane A: time-off requests, one vacation bid, one open callout, qualifications with a few expiring.",
      "Lane B: made-up patients only for ePCR charts and QM reviews; NERIS drafts on existing kankakee incidents (never exported).",
      "Lane C: supplies and lots, PPE for 10 members, journal entries, inspection history, two saved reports and a dashboard.",
    ],
    files: "scripts/demo-seed/* (new, one file per lane).",
    mustNot: "No real patient data. No other tenant. No production.",
    tests: "Dry run output reviewed by the operator before --apply.",
    done: "Every demo screen has data on kankakee staging.",
    gate: "Day 1 approval 8.",
    click: "Part of the rehearsal.",
  },
  {
    id: "D2", title: "HQ menu switches for kankakee", status: "New",
    when: "Jan 4", agentTime: "None (operator, 15 min)", model: "Operator",
    refs: "Shared foundations 4.2",
    problem: "New modules are off for every department by default; placeholder pages are still on.",
    why: "The demo should show only finished or Preview pages.",
    fix: [
      "As the HQ superadmin: Admin Functions > SuperAdmin > Menus > kankakee. Turn on every sprint module you will show.",
      "Turn off placeholders: Personnel > Certifications, E-Checks > Fuel Logs and Mileage Logs, Calendar > Events and Meetings, File Center items, Fire Prevention > Smoke Alarms, Permits, Fire Investigations, Admin Functions > Point Tracker and Expiration Tracker (plus anything B6 listed).",
      "Save menus. Sign in to kankakee as an admin and check the side menu.",
    ],
    files: "None.", mustNot: "Do not change cifpdil or ciems.", tests: "Visual.",
    done: "Kankakee's side menu shows only demo-ready pages.", gate: "None.", click: "Part of the rehearsal.",
  },
  {
    id: "D3", title: "Full rehearsal, fix batches, freeze", status: "New",
    when: "Jan 4 afternoon to Jan 5 noon", agentTime: "45 min per lane for fixes", model: NORMAL,
    refs: "Demo script tab",
    problem: "Pieces were checked one batch at a time.",
    why: "The demo runs end to end.",
    fix: [
      "Operator runs the Demo script tab end to end on kankakee staging (60 min) and writes one fix list, tagged A, B or C.",
      "Each lane gets one fix batch (its tagged items only).",
      "Operator re-checks only the fixed items (20 min). Code freeze Jan 5 at 12:00: after that, only the operator can approve a merge to staging.",
    ],
    files: "Per fix.", mustNot: "No new features after the freeze.", tests: "Each lane's verify command.",
    done: "The demo script runs without a stop.", gate: "None.", click: "Rehearsal.",
  },
];

const lanes: Lane[] = [
  { id: "P0", name: "Phase 0 — Shared first", worktree: "A0, A1 in FireUltimate-V1.0.0.0; B0 in worktree2; C0 in worktree3", branch: "each lane's branch", summary: "Lane A registers every new page, API, permission and table once. Lanes B and C start at the same time on batches that never touch the shared files. Everyone merges staging after A1 is applied.", batches: phase0 },
  { id: "A", name: "Lane A — Scheduling and Personnel Management", worktree: A_PATH, branch: "feature/demo-modules", summary: "Everything scheduling (priority 1): seat qualifications, the Personnel Management hub, schedule fixes, minimum staffing, Shift Board, time off, OT callouts, Job Board, vacation bidding.", batches: laneA },
  { id: "B", name: "Lane B — ePCR, NERIS, Preview modules, polish", worktree: B_PATH, branch: "NEMSIS/compliance", summary: "Kelly and IDPH, NERIS finish list, the shared field-rule engine for NERIS and ePCR, then the Preview-mode modules (phone, payroll, Command 360, dispatch audio, Fire Prevention, health and wellness, AI screenshot) and polish of existing pages.", batches: laneB },
  { id: "C", name: "Lane C — Logistics and Analytics", worktree: C_PATH, branch: "features/worktree-3", summary: "Logistics fully working (2.5 changes, Supplies, PPE, restock from ePCR, Journal, due list) and Analytics fully working (reports, templates, dashboards, builder, pivots, scheduled email).", batches: laneC },
  { id: "P3", name: "Phase 3 — Demo prep", worktree: "All three", branch: "each lane's branch", summary: "Demo data, menu switches, rehearsal, fixes, freeze.", batches: phase3 },
];

const timeline = [
  ["Tue Dec 29 (today)", "Day 1 approvals (30 min). Start A0, B0, C0 together. A1 after A0; operator applies sprint SQL on staging (15 min).", "A0, A1, B0, C0"],
  ["Wed Dec 30", "Every lane merges staging first. A2+A3, B1+B2, C1+C2 (one start prompt each, 2 batches per run). Optional B-R production release for Kelly.", "Click A-1, B-1, C-1 (evening)"],
  ["Thu Dec 31", "A4+A5, B3+B4, C3+C4.", "Click A-2, C-2"],
  ["Fri Jan 1", "Agents only if you want: A6, B5, C5.", "None"],
  ["Sat Jan 2", "A7, B6, C6.", "Click A-3, B-2, C-3"],
  ["Sun Jan 3", "A8 + A9 (OT Equalization and callouts), C7 stretch, B buffer.", "Click A-4"],
  ["Mon Jan 4", "D1 demo data (all lanes), D2 menus, rehearsal.", "Rehearsal (60 min)"],
  ["Tue Jan 5", "D3 fix batches in the morning, re-check, freeze at 12:00.", "Re-check (20 min)"],
  ["Wed Jan 6", "Kankakee demo on " + SITE + ".", "—"],
];

const hours = [
  ["Day 1 approvals", "0.5"],
  ["Sprint SQL on staging", "0.25"],
  ["Start prompts and short check-ins (about 14 runs)", "1.0"],
  ["Click sessions (9 sessions, 30-45 min each)", "5.5"],
  ["Kelly / production release (optional before the demo)", "1.5"],
  ["HQ menu switches", "0.25"],
  ["Rehearsal and fix re-check", "1.5"],
  ["Buffer", "1.5"],
  ["Total", "12.0"],
];

const approvals = [
  ["1", "Sprint tables (A1)", "Lane A: TimeOffRequest, MemberAvailability, OtCallout, OtCalloutContact, JobPosting, JobSignup, VacationBid, VacationBidPick. Lane C logistics: SupplyItem, SupplyLot, SupplyTransaction, PpeItem, PpeEvent, JournalEntry. Lane C analytics: ReportTemplate, AnalyticsDashboard, ReportPullLog, ReportSchedule. New tables only, tenantId on every row, userId for people. Column details on each batch card.", "Approved Dec 29"],
  ["2", "5.2c: write userId next to names and fill QualificationOverrideRequest.personUserId", "Asked before; needed so renames and the hub stop matching by name text.", "Approved Dec 29"],
  ["3", "5.2c: rerun the qualifications copy with --apply on staging right before switching", "Adds rows only; stops if saved rows changed.", "Approved Dec 29"],
  ["4", "Shared foundations 7.1 field-rule packet (Stage 7 tab on that plan)", "No schema. Server Lock enforcement only after the dry run.", "Approved Dec 29 (as written)"],
  ["5", "N17: primary unit = earliest on-scene time, checkbox when missing or tied", "Changes which unit NERIS receives as primary; export shape unchanged.", "Approved Dec 29"],
  ["6", "Backlog 0.7: admin places a trade directly when not one of the two people", "Logged in trade history.", "Approved Dec 29"],
  ["7", "Preview pages show a small 'Preview' pill", "Honest with the prospect; easy to remove later.", "Approved Dec 29"],
  ["8", "Demo data scripts may write made-up data to kankakee staging only", "Tagged and removable; never production; never real patients.", "Approved Dec 29"],
  ["9", "Who approves time off; time-off types", "Admin and Sub Admin, plus approving seats (approval 20). Types start as Vacation, Sick, Personal, Comp; admins add, rename, reorder and hide; used types can only be hidden.", "Answered Dec 29"],
  ["10", "OT callout order and waves", "Order = the Overtime Equalization list under the KFD rules (eligible by charged hours, then ineligible). Rules programmed and published by Fire Ultimate; members view them; admins adjust the list with reasons, never the rules. Admin callout settings: first wave all eligible (default) or first N, response time limit, next wave. Texts and email; voice later.", "Answered Dec 29"],
  ["11", "Kankakee vacation bid rules", "72 hours per member from receipt; submit goes to the shift commander, who accepts and sends to the next; maximum off from the schedule and vacation Kelly layout; order by Department Seniority within the shift (hire date, no promotions).", "Answered Dec 29"],
  ["12", "Part-time hour limits", "None for Kankakee. Part-time rules moved to Parked.", "Answered Dec 29"],
  ["13", "PPE intervals", "Defaults 6 / 12 / 12 months and retire at 10 years, admin-editable per PPE type. PPE checks are done in E-Checks and show on the due list. Assets list, E-Checks check, Maintenance fixes.", "Answered Dec 29"],
  ["14", "Analytics definitions", "New main menu Analytics. Average call time = alarm received to last unit clear. General council templates now; Kenny's list later. Named boards assignable to a main menu (C5).", "Answered Dec 29"],
  ["15", "Logistics 2.5 change list", "Asked back Dec 29: the operator said on Dec 24 the sealed-kit flow does not fit most departments. C0 needs what to change, or 'accept as is'. Answered Dec 29: the change (daily rig check only confirms the seal; no full kit check) was already built Dec 24 for kits set to Tag seal. Accept as built after the C-1 click-check.", "Answered Dec 29"],
  ["16", "Kelly production release timing", "Dec 30 from frozen commit c81fb32, or Jan 7. Real files still wait for BAAs, the 9.3 sign-off and the contract.", "Dec 30 (operator, Dec 29)"],
  ["17", "Kankakee staging has a NERIS entity ID", "No (Dec 29). Operator is asking the NERIS helpdesk for an enterprise/vendor test setup. Until then NERIS Validate demos run on cifpdil or show the form only on kankakee.", "Answered Dec 29"],
  ["18", "KANCOMM emails still reach kankakee staging", "Yes (Dec 29).", "Answered Dec 29"],
  ["20", "Approving seats for time off (authorization change)", "Whoever fills an admin-picked seat (for example Car 6 officer, including OOR) may approve or deny time off for any future date, only during the shift day they work that seat (Kankakee 0700 to 0700); otherwise they are a regular user. Checked on the server from the schedule and clock; logged as 'Decided as <seat>'.", "Approved Dec 29"],
  ["21", "Added sprint tables", "OtEqualizationCharge (userId, hours, kind worked, refused, no_answer, manual_adjust, opening_balance, reset; calloutId; reason; createdBy), OtRuleSetPublication (rule set key, version, summary, published by and at), PpeType (intervals per type), AnalyticsDashboard.menuPath, TimeOffRequest.decidedAsSeat. Still one A1 migration.", "Approved Dec 29"],
  ["22", "KFD overtime and Equalization rules text", "Received Dec 29: NQ, IE, E definitions; eligible charged on accept or decline; IE never charged; officers IE at 4 on; charges applied once the day is filled; front half then back half walk; 100-hour drop; new members at highest hours. Written into A8.", "Answered Dec 29"],
  ["23", "Name for analytics boards", "Insight Boards (not 'dashboard', which is the home screen).", "Answered Dec 29"],
  ["24", "Hire date and seniority fields (exception to 'no new person fields')", "Hire date, seniority adjustment days with note, and a seniority override in PersonnelDetails.detailsJson (no schema). Feeds Department Seniority, the OT tie-break and vacation bidding.", "Approved Dec 29"],
  ["25", "Charging when an eligible member does not answer", "Contract mode: is an eligible member who does not answer in 10 minutes charged like a decline? Broadcast mode: are eligible members who say No or do not answer charged? Yes in both modes.", "Answered Dec 29"],
  ["26", "Keep history when a user is deleted (follow-up to A1)", "Migration 20270101180000_keep_history_after_user_delete: OtEqualizationCharge, PpeItem and ReportPullLog drop the link that deleted their rows with the account, and add userName. Applied on staging January 1 at 18:04 Central.", "Approved Jan 1"],
  ["19", "Weblink republish cadence during the sprint", "Repo copy and local canvas after every batch; cursor.com weblinks republished once a day by one cloud agent (cost).", "Approved Dec 29"],
];

const sessions = [
  { id: "A-1", when: "Dec 30 evening", covers: "A2, A3", minutes: "35", steps: [
    `Open ${SITE}/personnel/schedule for today and next week. Every seat shows the same names as before.`,
    "Admin Functions > Schedule Settings > Personnel Qualifications: add 'Test Seat', pick a color, save, reload.",
    "Schedule Settings > Personnel: give 'Test Seat' to one person with an expiry date tomorrow; give it to a second person with an expiry date yesterday.",
    "Schedule Settings > Scheduler Apparatus: on one seat set Accepts = Test Seat only. Save.",
    "Open that seat on the schedule (tomorrow's date). Only the first person is offered. The second is not (expired).",
    "Check the bell or notifications: an expiry warning for the first person.",
    "Rename the first person in Users. Open a day where they work a split shift: both pieces show the new name.",
    "Rename 'Test Seat' to 'Test Seat 2': the person and the seat both show the new name. Remove the test qualification and restore the seat.",
  ] },
  { id: "A-2", when: "Dec 31 evening", covers: "A4, A5", minutes: "40", steps: [
    "Admin Functions > Personnel Management > Users: click a member. The person page opens with tabs.",
    "Account tab: reset the password with the reset form; sign in as that member in a private window.",
    "Qualifications tab: add a qualification; open Schedule Settings > Personnel and see it there.",
    "Schedule tab: change the station with an Effective Date next week; the schedule shows the change only from that date.",
    "ePCR and NERIS tab: EMS level and license show the values from Personnel details.",
    "As that member: open your own person page; Account and Pay are not shown; nothing is editable except what you can edit on Profile today.",
    "Personnel > Schedule as a C-shift member: it opens on C shift.",
    "Trades > New request: the day picker has no past dates.",
    "Drag a person seat-to-seat into a seat they are not qualified for: the same prompt as dragging from the roster.",
    "An accepted trade and a Kelly day show in the Trades row; a split seat shows compact times like 0730-11A.",
    "As admin, place a trade between two other members directly; it shows in trade history.",
    "Person page > Profile: enter hire dates for five members and a 32-day adjustment with a note for one. File Center > Department Lists > Department Seniority shows the 'Department Seniority' heading, ranks, years with 2 decimals, and the footnote; print preview looks like the PDF.",
  ] },
  { id: "A-3", when: "Jan 2 evening", covers: "A6, A7", minutes: "40", steps: [
    "Schedule Settings > Minimum Staffing: Medic 1 needs a Paramedic; department needs 2 Paramedics per shift. Save.",
    "Remove the Paramedic from Medic 1 on a test day: the day shows a red below-minimum chip on the schedule.",
    "Personnel > Shift Board: the same day shows the open seat and the warning; assign a qualified person from the Shift Board; the warning clears.",
    "Switch the Shift Board to the month command view: apparatus rows by day.",
    "As a member: Personnel > Time Off > request a vacation day. Mark yourself available on another day.",
    "As admin: approve it. The schedule shows the time-off badge and the seat opens; the member gets a notice.",
    "Scheduler Settings: make Car 6 officer an approving seat; put a regular user in that seat today. As that user: approve a request for next month (works, shows 'Decided as Car 6'). Move that user out of the seat (or look at a day they are not in it): the Approve button is gone.",
    "Scheduler Settings > Time-off types: hide Personal; a new request no longer offers it; an old Personal request still shows its type.",
    "Shift Board for the available day: the member who marked available is listed first.",
  ] },
  { id: "A-4", when: "Jan 3 evening", covers: "A8, A9", minutes: "45", steps: [
    "As superadmin: HQ > kankakee > Publish OT rules. As a member: Personnel > OT Equalization list > Rules shows them; the list is lowest hours first, ties by seniority.",
    "As admin: enter opening hours for the test members. Add a +4 adjustment with a reason; the order changes and the row shows who and why. A regular user has no Add adjustment button.",
    "Build the 12/27/26-style test day on kankakee staging (two front-half seats: Amb 1 Lead Medic and E4 officer; one back-half Lead Medic seat). Overtime Hiring > Start: each member shows NQ, IE or E with the reason you expect.",
    "Settings: Broadcast to all eligible, 1-hour window (shorten to 2 minutes for the test), Admin must approve OT on. Start. The message log shows the texts.",
    "Answer Yes as four members, including an officer and a non-lead-medic. After the window: seats fill lowest hours first; the officer seat re-check works; each Yes got the right reply; the back-half message went out.",
    "Review the OT sheet; Save and publish: the schedule shows the OT, the list reorders once, and File Center > Department Lists > OT Hiring Records has the sheet.",
    "Turn off 'Admin must approve OT' and run a one-seat day: it publishes by itself.",
    "Personnel > Job Board: post a holiday shift; sign up as two members; confirm one; the schedule shows them.",
  ] },
  { id: "B-1", when: "Dec 30 evening", covers: "B0, B1, B2, plus waiting checks", minutes: "45", steps: [
    "Open a NERIS report on kankakee (or cifpdil for export checks). Long dropdowns stay inside the window; the incident type shows only its last name.",
    "Reporting > NERIS table: dates show MM/DD/YY HH:MM; Configure Table moves and resizes columns and keeps them after reload.",
    "Add Person: Save at top and bottom. Motor Vehicle Collision tab: the copied call fields are hidden. Hazards buttons match.",
    "A detached residential location shows DETACHED.",
    "NERIS Settings: open it from the Reporting > NERIS button, from the side menu, and from Admin Functions > NERIS Reporting; change one required field in one place and see it in the others.",
    "Resources: put the later-arriving unit first; the primary unit is still the earliest on scene.",
    "ePCR Edit Fields: rule 'impression Chest Pain requires 12-lead'. Start a made-up chart with Chest Pain; Lock asks for the 12-lead; change the impression; the requirement goes away.",
    "NERIS Edit Fields: two-condition rule; the field is required only when both match.",
    "ePCR: the Narrative box has the required dot.",
    "Waiting checks from the priority list: N6 (export sends the department incident number), N19 (structure-fire alarm answers required).",
    "CAD waiting checks: Dispatch Parsing > Raw Email on kankakee: the newest KANCOMM email made or updated one incident; a repeat delivery did not make a second row (C1); a later email filled only blank fields (C3, C4); Preview and Reprocess match (BI-2.2 to 2.4).",
  ] },
  { id: "B-2", when: "Jan 2 evening", covers: "B3, B4, B5, B6", minutes: "40", steps: [
    "NERIS: a new report uses the 1.5 lists and Validate passes in the test environment; an older draft still opens.",
    "Phone preview at phone width: swipe Now Responding, On Duty, Apparatus; toggle Mutual Aid; open an incident's CAD and Audio tabs.",
    "Payroll preview: clock in and out, open time cards, approve, export CSV.",
    "Health and wellness preview: list and add an exposure; the person page shows Exposures and (admin) Pay.",
    "Command 360 on an open incident: drag units into groups, start a PAR timer, stamp a benchmark, print the timeline.",
    "Dispatch audio: play a clip; the tone banner shows.",
    "Fire Prevention: fail an inspection item without a code (blocked), then with a code; start a reinspection (number ends in -1).",
    "Dashboard and Incidents: no fake numbers; open-incident Status offers unit statuses only.",
  ] },
  { id: "C-1", when: "Dec 30 evening", covers: "C0, C1, C2", minutes: "40", steps: [
    "Sealed kits: run the 2.5 changes the operator listed, then the final 2.5 click-check (steps in agent-handoffs/branches/features--worktree-3/sessions/2026-12-24-logistics-2-5-sealed-kits.md).",
    "E-Checks > Supplies: add an item (minimum 5), receive a lot of 6 with an expiry next week, use 2. Reorder lists it; Expiring lists it; one alert arrives.",
    "Count: enter 3 counted; an adjust of -1 is saved with the reason.",
    "Assets > PPE: add a coat for a member with manufacture date 2017; retirement shows 2027. Assets > PPE > Settings: the coat type shows 6, 12, 12, 10.",
    "E-Checks > PPE checks: the coat is listed as due; record a routine inspection; the due date moves 6 months. The person page PPE tab shows it.",
    "E-Checks > Kit seals: reseal a kit there. Assets > Kits shows the seal history read-only with a 'Reseal in E-Checks' link.",
  ] },
  { id: "C-2", when: "Dec 31 evening", covers: "C3, C4", minutes: "35", steps: [
    "E-Checks > Journal: add a manual entry for a station; complete a rig check; both show in the feed.",
    "E-Checks > Due list at phone width: inspections, rig checks, kits, narcotics, supplies and PPE due, with counts.",
    "ePCR: a made-up chart with an IV start; the restock panel shows mapped supplies; Post to unit stock lowers the count once; posting again does nothing.",
    "Analytics > Reports: last month on kankakee; compare the total with the Incidents list for the same dates.",
    "Save it as 'Calls last month', reload, run it again; print to PDF; export CSV.",
    "Person page > Report pulls (admin): the CSV export is listed.",
  ] },
  { id: "C-3", when: "Jan 2 evening", covers: "C5, C6, C7", minutes: "35", steps: [
    "Analytics > Insight Boards: EMS, Maintenance, Fire Reporting, Inspections, Logistics and Personnel boards show numbers for kankakee.",
    "Assign the Maintenance board to the Maintenance main menu; click Maintenance in the side menu: the board shows with a Submenus row on top. Unassign: the cards come back.",
    "As Sub Admin: edit the EMS board (add 'Calls last month'). Share a board with a group; a member can switch their home Dashboard to it; a non-member cannot.",
    "Expiring report: items due in 30, 60, 90 days.",
    "Report builder: ePCR calls by station by month; save; pivot stations by month; totals match.",
    "If C7 shipped: weekly schedule for Monday 0700 shows a logged run; person page Score card shows only your own scores.",
  ] },
];

const demoScript = [
  ["1", "Dashboard", "Live cards only; switch to a shared Analytics dashboard."],
  ["2", "Incidents and CAD", "A KANCOMM email became an incident; Raw Email shows the parse."],
  ["3", "NERIS", "Report with 1.5 lists, required fields and a field rule; NERIS Settings from three places; Validate."],
  ["4", "ePCR and QM", "Made-up chart, call-type rule, restock to supplies, Lock, QM review and score card; IDPH state submission screen."],
  ["5", "Scheduling", "Schedule, Shift Board with minimum staffing, a trade, time off approval, OT callout, Job Board, vacation bid."],
  ["6", "Personnel Management", "One person page: account, qualifications with expiry, schedule, ePCR/NERIS details, PPE, report pulls."],
  ["7", "Logistics", "Daily rig check with a sealed drug box, controlled substances count, supplies reorder, PPE, due list, journal."],
  ["8", "Analytics", "Report, template, dashboard, builder and pivot."],
  ["9", "Preview tour (2 minutes)", "Phone app, Command 360, Payroll, dispatch audio, Fire Prevention, health and wellness."],
  ["10", "Roadmap", "AI assistant screenshot; native app; voice callouts."],
];

const ownership = [
  ["src/App.tsx imports and route resolver", "A0 only", "After A0, no lane adds imports to App.tsx; new components are imported inside the lane's own page files."],
  ["src/App.tsx NerisReportingPage, NerisExportsPage, ReportingAdminPage, incident detail, Incidents page", "Lane B", ""],
  ["src/App.tsx DepartmentDetailsPage (Personnel Management, Scheduler Settings)", "Lane A", ""],
  ["src/appData.ts, server/auth/menuSwitches.mjs, accessCatalog.mjs, accessDescriptions.ts, permissions.mjs, registerModuleRoutes.mjs", "A0", "Later: only inside your lane's marked section; one-line isBuilt flips by the owning lane. Every page needs its own accessKey: two pages sharing one would hide each other when one is switched off. API rule set by A0: GET needs <module>.view, everything else <module>.manage; open a member action (for example requesting time off) in your section."],
  ["package.json test list", "A0", "Standing OK: if the only conflict is the test list, keep both lists and rerun lint, build, tests."],
  ["prisma/schema.prisma and migrations", "A1", "A later additive migration only with operator OK, inside your lane's marked section."],
  ["src/App.css", "Nobody", "New styles go in a CSS file next to your page."],
  ["Schedule, trades, qualifications, personnelRename, server/trades/*", "Lane A", ""],
  ["src/pages/personnelHub/* (except slots)", "Lane A", "Slots: PpeTab, ReportPullsTab, ScoreCardTab (C); ExposuresTab, PayTab (B)."],
  ["NERIS form, nerisMetadata, src/pages/neris/*, src/pages/ems/*, server/modules/ems*.mjs, src/fieldRules/*", "Lane B", "Slot SupplyRestockSlot inside the ePCR page belongs to Lane C."],
  ["src/pages/dashboard/*", "Lane B", "Slot AnalyticsDashboardSwitcherSlot belongs to Lane C."],
  ["src/pages/prevention/*, src/pages/mobilePreview/*, payroll, command360, dispatchAudio, healthWellness, aiPreview", "Lane B", ""],
  ["src/pages/kits/*, supplies, ppe, journal, analytics, server/analytics/*, server/modules/kitSeals, supplies, ppe, journal, analytics", "Lane C", "Slot InsightBoardSlot inside MainMenuLandingPage belongs to Lane C."],
  ["server/overtime/*, otEqualization, otCallouts, jobBoard, vacationBid, timeOff", "Lane A", ""],
  ["server/jobs/runner.mjs", "Any lane", "Register your job with one line in your lane's marked section."],
  ["This sprint canvas", "Each lane edits only its own batch list status", "Lane A updates the top 'Updated' line and the README row."],
];

const stubs = [
  ["/admin-functions/personnel-management/person/<userId>", "src/pages/personnelHub/PersonPage.tsx", "A", "Reached from Users; no menu item"],
  ["/personnel/shift-board", "src/pages/schedule/ShiftBoardPage.tsx", "A", "Personnel submenu"],
  ["/personnel/time-off", "src/pages/schedule/TimeOffPage.tsx", "A", "Personnel submenu"],
  ["/personnel/job-board", "src/pages/schedule/JobBoardPage.tsx", "A", "Personnel submenu"],
  ["/personnel/vacation-bid", "src/pages/schedule/VacationBidPage.tsx", "A", "Personnel submenu"],
  ["/admin-functions/overtime-hiring", "src/pages/schedule/OtCalloutPage.tsx", "A", "Existing placeholder path"],
  ["/personnel/ot-respond/<calloutId>", "src/pages/schedule/OtCalloutRespondPage.tsx", "A", "Opened from the OT text link; no menu item"],
  ["/personnel/ot-equalization", "src/pages/schedule/OtEqualizationPage.tsx", "A", "Personnel submenu 'OT Equalization List'"],
  ["/file-center/department-lists", "src/pages/fileCenter/DepartmentListsPage.tsx", "A", "File Center submenu 'Department Lists' (Department Seniority, OT Hiring Records)"],
  ["/reporting/neris-settings", "src/pages/neris/NerisSettingsHubPage.tsx", "B", "Reporting submenu; must come before /reporting/neris/ in the resolver"],
  ["/phone-preview", "src/pages/mobilePreview/MobileDashboardPage.tsx", "B", "Main menu 'Phone App (Preview)'"],
  ["/payroll/time-clock, /payroll/time-cards", "src/pages/payroll/TimeClockPage.tsx, TimeCardsPage.tsx", "B", "Main menu Payroll"],
  ["/command-360", "src/pages/command360/Command360Page.tsx", "B", "Main menu"],
  ["/incidents-mapping/dispatch-audio", "src/pages/dispatchAudio/DispatchAudioPage.tsx", "B", "Incidents / Mapping submenu"],
  ["/personnel/health-wellness", "src/pages/healthWellness/HealthWellnessPage.tsx", "B", "Personnel submenu"],
  ["/ai-assistant-preview", "src/pages/aiPreview/AiAssistantPreviewPage.tsx", "B", "Superadmin only"],
  ["/e-checks/supplies", "src/pages/supplies/SuppliesPage.tsx", "C", "Existing placeholder path"],
  ["/assets/ppe", "src/pages/ppe/PpePage.tsx", "C", "Existing placeholder path (list only)"],
  ["/e-checks/ppe-checks", "src/pages/ppe/PpeChecksPage.tsx", "C", "E-Checks submenu 'PPE Checks'"],
  ["/e-checks/kit-seals", "src/pages/kits/KitSealsPage.tsx", "C", "E-Checks submenu 'Kit Seals'"],
  ["/e-checks/journal", "src/pages/journal/JournalPage.tsx", "C", "Existing placeholder path"],
  ["/e-checks/due-list", "src/pages/journal/DueListPage.tsx", "C", "E-Checks submenu"],
  ["/analytics/reports, /analytics/dashboards, /analytics/builder", "src/pages/analytics/AnalyticsReportsPage.tsx, AnalyticsDashboardsPage.tsx, ReportBuilderPage.tsx", "C", "Main menu Analytics; /admin-functions/reports redirects only where Analytics is on"],
];

const startTemplate = `Kankakee sprint. Lane: A. Batches: A2 and A3. Last click check: none.

Lanes (use your row):
A = /Users/jeremywichtner/CursorProjects/FireUltimate-V1.0.0.0 · branch feature/demo-modules · handoff agent-handoffs/branches/feature--demo-modules
B = /Users/jeremywichtner/CursorProjects/FireUltimate-worktree2 · branch NEMSIS/compliance · handoff agent-handoffs/branches/NEMSIS--compliance
C = /Users/jeremywichtner/CursorProjects/FireUltimate-worktree3 · branch features/worktree-3 · handoff agent-handoffs/branches/features--worktree-3

1. Start: cd to your worktree. git fetch origin, git pull --ff-only, git merge origin/staging/staging-checks. On a conflict, stop and name the files (standing OK: package.json test list, keep both lists).
2. Read only: your handoff ACTIVE_CONTEXT.md, and in docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx your batch cards, the File ownership tab and the Day 1 approvals tab. This plan overrides any other Next. Do not read the archive, old sessions or other plans unless a batch card points to them.
3. If the last click check lists failures, fix those first and tell me what changed.
4. Check each batch's Gate. If one is not met, stop and tell me what is missing.
5. Build the batches in order without stopping between them. Follow Fix, Files, Must not and Tests. Edit only files your lane owns; new lines in shared files go only in your lane's marked section. No schema, migration or auth change beyond what the batch card says is approved. Made-up patients only, 24-hour time, tenant isolation.
6. After each batch: npm run lint, npm run build, npm test (the 2 known local-Postgres failures are OK), commit, push, then pull, merge and push staging/staging-checks (if busy, wait 2 minutes and retry) and switch back. Never force-push.
7. Mark your batches Done on the sprint canvas repo copy (your lane only) and copy it to your local canvases folder. Do not republish weblinks.
8. Finish with what changed, what you verified, and numbered click steps for me on https://kankakee.staging.fireultimate.app (the batch's click session), with any SQL or operator steps first.
End with: Agent used for this response: <model actually used>.`;

const endTemplate = `Kankakee sprint. Lane: A. End of session. Republish weblinks: no.

Lanes (use your row):
A = /Users/jeremywichtner/CursorProjects/FireUltimate-V1.0.0.0 · branch feature/demo-modules · handoff agent-handoffs/branches/feature--demo-modules
B = /Users/jeremywichtner/CursorProjects/FireUltimate-worktree2 · branch NEMSIS/compliance · handoff agent-handoffs/branches/NEMSIS--compliance
C = /Users/jeremywichtner/CursorProjects/FireUltimate-worktree3 · branch features/worktree-3 · handoff agent-handoffs/branches/features--worktree-3

Do only:
1. ACTIVE_CONTEXT.md in your handoff folder: keep it short (branch tip, Next sprint batch, hard rules, open decisions). Move finished history to ACTIVE_CONTEXT_ARCHIVE.md. Do not re-append stage logs.
2. One sessions/<YYYY-MM-DD>-<batch IDs>.md note: what changed, what was verified, the click-check result, known gaps.
3. Sprint canvas repo copy: your lane's batch statuses, plus any decision I made this session in Decided or Still open. Copy it to your local canvases folder. If a feature plan's step changed, update that plan's repo copy too.
4. git status; commit everything so the tree is clean; pull --ff-only; push; then pull, merge and push staging/staging-checks and switch back. On a conflict, stop and name the files.
5. Only if Republish weblinks is yes: start one cloud agent to republish every canvas changed today to the weblink listed in docs/plans/canvases/README.md, updating in place (never a new canvas), and read each back to confirm it matches the repo copy.
6. Give me the next start prompt: the start template from the sprint canvas Start here tab with the next batches for this lane and the click-check line filled in.
Do not read the archive, rewrite the task-2 plan, paste long file lists or write a long prompt.
End with: Agent used for this response: <model actually used>.`;

const decided = [
  ["2026-12-29", "Demo", "Kankakee demo January 6, 2027 on " + SITE + ". 12 operator hours; about $50 for stronger models; 3 worktrees."],
  ["2026-12-29", "Priority 1 (fully working)", "ePCR and IDPH (Kelly), NERIS, all scheduling, Logistics, Analytics."],
  ["2026-12-29", "Priority 2 (Preview mode)", "Phone app, Payroll, Command 360, Fire Prevention, dispatch audio, health and wellness."],
  ["2026-12-29", "Priority 3 (screenshot)", "AI assistant."],
  ["2026-12-29", "Existing modules", "One polish batch (B6) for pages already built."],
  ["2026-12-29", "Kelly", "Kelly Vrablic at IDPH: production ciems and the first real file (NEMSIS 6b.2 onward)."],
  ["2026-12-29", "Personnel Management", "A Personnel Management page holds every personnel setting (password reset, add users, schedule qualifications, ePCR and NERIS details) as a second way in; the existing screens stay."],
  ["2026-12-29", "NERIS", "Finish list = B0, B1, B2, B3 on this canvas. NERIS settings reachable from the NERIS page, the side menu, and Admin Functions."],
  ["2026-12-29", "CAD", "The email path works. Before the demo only the waiting click-checks run (in B-1). The live XML or SFTP feed (backlog 2.5) waits on KANCOMM (Andrew)."],
  ["2026-12-29", "Approvals", "Rows 1 to 8 approved as written. Kelly production release December 30 from c81fb32. Weblinks republished now and once a day."],
  ["2026-12-29", "Time off", "Admin, Sub Admin, plus approving seats: the person in an admin-picked seat (including OOR) decides any future request, only during the 0700-to-0700 shift day they work that seat (approval 20). Types editable and hideable."],
  ["2026-12-29", "Overtime", "Callouts follow the Overtime Equalization list and KFD rules, programmed and published by Fire Ultimate. Members see the list and rules. Admins adjust the list with reasons and set the callout waves; they do not edit rules. A8 and A9; vacation bidding moved to A10 (stretch)."],
  ["2026-12-29", "Assets, E-Checks, Maintenance", "Assets lists everything the department owns (admin adds, edits, deletes). Every check, inspection and reseal is done in E-Checks. Problems found in a check go to Maintenance as a work order. These are separately sold modules (Assets base; Maintenance and E-Checks add-ons)."],
  ["2026-12-29", "PPE", "Defaults 6 / 12 / 12 months and 10 years, editable per PPE type; checks in E-Checks and on the due list."],
  ["2026-12-29", "Insight Boards", "Named Insight Boards with widgets, default ones per topic, editable by Admin and Sub Admin, assignable to a main menu so clicking that menu shows the board instead of cards. Approvals 20 and 21 approved in writing."],
  ["2026-12-29", "Department Seniority", "Hire date per person in Personnel Management; the system builds the Department Seniority list (rank, hire date, years) kept current in File Center. Used for vacation bidding and the OT tie-break. Rank seniority later."],
  ["2026-12-29", "Vacation bidding", "Per shift by Department Seniority; 72 hours per member; shift commander accepts and sends to the next; limits from the schedule and vacation Kelly layout."],
  ["2026-12-29", "OT hiring", "KFD rules (NQ, IE, E; front then back half; charges once the day is filled) built as a tested engine. Admin picks Contract (sequential, 10 minutes) or Broadcast (all eligible or all members, set window). Shift commander reviews the OT sheet and publishes to the schedule and File Center, unless 'Admin must approve OT' is off. Reply texts are admin-editable."],
  ["2026-12-29", "Logistics 2.5", "Daily rig check only confirms the seal (built Dec 24); C0 fixes the duplicate-kit gap and the Tag seal default; accept after C-1."],
  ["2027-01-01", "Logistics 2.5", "Operator accepted 2.5 on kankakee staging. C0 click-checks passed, including the kit dialog layout recheck."],
  ["2027-01-01", "History after a user delete", "Operator approved approval 26. SQL applied on staging January 1 at 18:04 Central. Deleting a user no longer removes overtime charges, PPE items or the report log."],
  ["2026-12-29", "OT charging", "Eligible members are charged on accept, decline or no answer, in both Contract and Broadcast modes. Hire date and seniority fields approved (detailsJson)."],
  ["2026-12-29", "NERIS for kankakee", "No entity ID on kankakee staging. Operator contacts the NERIS helpdesk (Software Vendor Request) for an enterprise test setup."],
  ["2026-12-29", "Process", "Shared files and all tables first (A0, A1). Lanes own files (File ownership tab). Two batches per start prompt; one click session per pair."],
  ["2027-01-01", "NERIS Settings", "Operator passed the B1 click checks and the ePCR-style NERIS Reporting restyle on kankakee staging. Next Lane B batch is B2."],
];

const parked = [
  ["Shared foundations 1.1 Amazon S3", "Not needed by any priority-1 demo screen; photos stay out of Journal and PPE for now."],
  ["Shared foundations 3.1 mutual-aid links", "Phone Mutual Aid toggle is Preview."],
  ["Shared foundations 6.1 exposures (real tables)", "Health and wellness is Preview."],
  ["Shared foundations 8.2 voice calls and SFTP", "OT callouts use text and email; reports email only."],
  ["Shared foundations 9 AI, 10.1 live updates", "AI is a screenshot; Command 360 is single-screen Preview."],
  ["Personnel and scheduling 2.3 split-shift redesign, 4.2 smart callout", "Need the FirstDue screenshots (0.2) and A8 first."],
  ["Part-time hour limits (Personnel and scheduling 3.2)", "Kankakee has none (approval 12)."],
  ["Reply YES by text, OT phone calls", "Needs an inbound text hook and live sending; the demo uses the link in the text."],
  ["Rank seniority (apparatus bidding)", "Department Seniority first; rank seniority after the demo."],
  ["Module independence for billing", "Check that Assets, Maintenance and E-Checks each work when the others are switched off (for example a failed check with Maintenance off). Verify after the demo; fix then."],
  ["Analytics 2.1 last sign-in columns, 5.2 SFTP, 6.2 real forecaster", "Auth-adjacent / needs a Training module."],
  ["NERIS 1.5 production release (7.3)", "After the demo with written OK."],
  ["CAD C2, C5, C9, C10 to C14, backlog 2.5 live feed", "Email path works; feed waits on KANCOMM."],
  ["Calendar Events (backlog 3.1), map markers 4.1, takeover default 4.2", "Hidden for kankakee by menu switch."],
  ["Phone app Stages 1, 2 (store accounts, native shell)", "Preview only for the demo; store enrollment can start any time (operator)."],
  ["Dispatch audio hardware, Payroll real build, Command 360 real build, Fire Prevention 1.1, 1.3, 2.x, 4, 5", "Preview or later."],
];

function Line({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return <Text size="small" tone="secondary"><Text as="span" weight="semibold">{label}: </Text>{value}</Text>;
}

function BatchCard({ b }: { b: Batch }) {
  return (
    <Card collapsible defaultOpen={b.status === "Next"}>
      <CardHeader trailing={<Pill size="sm" active={b.status === "Next"}>{`${b.id} · ${b.status}`}</Pill>}>{b.title}</CardHeader>
      <CardBody>
        <Stack gap={8}>
          <Row gap={16} wrap>
            <Text size="small" tone="secondary"><Text as="span" weight="semibold">When: </Text>{b.when}</Text>
            <Text size="small" tone="secondary"><Text as="span" weight="semibold">Agent time: </Text>{b.agentTime}</Text>
            <Text size="small" tone="secondary"><Text as="span" weight="semibold">Model: </Text>{b.model}</Text>
          </Row>
          <Line label="Plan steps" value={b.refs} />
          <Text size="small"><Text as="span" weight="semibold">What is wrong: </Text>{b.problem}</Text>
          <Text size="small"><Text as="span" weight="semibold">Why it matters: </Text>{b.why}</Text>
          <Text size="small" weight="semibold">The fix, in order</Text>
          <Stack gap={4}>
            {b.fix.map((f, i) => <Text key={i} size="small">{i + 1}) {f}</Text>)}
          </Stack>
          <Divider />
          <Line label="Files" value={b.files} />
          <Line label="Must not" value={b.mustNot} />
          <Line label="Tests" value={b.tests} />
          <Line label="Gate" value={b.gate} />
          <Line label="Click check" value={b.click} />
          <Text size="small" tone="secondary"><Text as="span" weight="semibold">Done when: </Text>{b.done}</Text>
        </Stack>
      </CardBody>
    </Card>
  );
}

export default function Plan() {
  const theme = useHostTheme();
  const tabs = ["Start here", "Day 1 approvals", "Phase 0 — Shared", "Lane A", "Lane B", "Lane C", "Phase 3 — Demo prep", "Click sessions", "Demo script", "File ownership", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Start here");
  const laneFor: Record<string, string> = { "Phase 0 — Shared": "P0", "Lane A": "A", "Lane B": "B", "Lane C": "C", "Phase 3 — Demo prep": "P3" };
  const lane = lanes.find((l) => l.id === laneFor[tab]);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated January 1, 2027 evening (Chicago) · Kankakee demo January 6, 2027 · 3 lanes · A2 and A3 done January 1, click session A-1 waiting · Next: A4 (Lane A) · Approval 26 SQL applied January 1 · A0 and A1 check passed · Start and end prompt templates at the top of Start here</Text>
        <H1>Kankakee demo sprint</H1>
      </Stack>
      <Callout tone="info" title="How to run this">
        Answer the Day 1 approvals tab once. Then start one agent per worktree with the start template below, two batches per prompt, and close each session with the end template. Each pair of batches ends in one long click session instead of several short ones. Phase 0 puts every shared file and every table in place first, so the three lanes stop colliding.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={14}>
          <H2>Prompt templates</H2>
          <Text size="small" tone="secondary">Copy a template and change only the first line: the lane letter, the batch IDs, and the last click-check result (none, passed, or the failures to fix first). On the end template, write "Republish weblinks: yes" on the last session of the day. Add "Restate the plan and wait for my go" if you want to review before it builds.</Text>
          <Table
            headers={["Lane", "Start first line (next run)", "End first line"]}
            rows={[
              ["A", "Kankakee sprint. Lane: A. Batches: A2 and A3. Last click check: none.", "Kankakee sprint. Lane: A. End of session. Republish weblinks: no."],
              ["B", "Kankakee sprint. Lane: B. Batches: B2. Last click check: passed.", "Kankakee sprint. Lane: B. End of session. Republish weblinks: no."],
              ["C", "Kankakee sprint. Lane: C. Batches: C1 and C2. Last click check: passed.", "Kankakee sprint. Lane: C. End of session. Republish weblinks: no."],
            ]}
            striped
          />
          <H3>Start of session</H3>
          <Card><CardBody><Text size="small" style={{ whiteSpace: "pre-wrap" }}>{startTemplate}</Text></CardBody></Card>
          <H3>End of session</H3>
          <Card><CardBody><Text size="small" style={{ whiteSpace: "pre-wrap" }}>{endTemplate}</Text></CardBody></Card>
          <H2>Which worktree runs what</H2>
          <Table
            headers={["Worktree", "Branch", "Run in order"]}
            rows={[
              ["FireUltimate-V1.0.0.0 (Lane A)", "feature/demo-modules", "A0 → A1 (stop for SQL) → A2+A3 → A4+A5 → A6+A7 → A8+A9 → A10 stretch → D1 → D3 fixes"],
              ["FireUltimate-worktree2 (Lane B)", "NEMSIS/compliance", "B0 (with A0) → merge staging after A1 → B1+B2 → B-R (operator) → B3+B4 → B5 → B6 → D1 → D3 fixes"],
              ["FireUltimate-worktree3 (Lane C)", "features/worktree-3", "C0 (with A0) → merge staging after A1 → C1+C2 → C3+C4 → C5 → C6 → C7 → D1 → D3 fixes"],
            ]}
            striped
          />
          <Callout tone="warning" title="The one hard wait">
            Lanes B and C must not start B1 or C1 until A1's tables are applied on staging and merged. B0 and C0 are safe to run before that because they do not touch shared files.
          </Callout>
          <H2>Day by day</H2>
          <Table headers={["Day", "Agents", "Operator"]} rows={timeline} striped />
          <H3>Operator hours (budget 12)</H3>
          <Table headers={["Item", "Hours"]} rows={hours} striped />
          <H3>Model spend</H3>
          <Text size="small" tone="secondary">Use the strongest model for A0, A1, A2, A6 and B2 (the design-heavy ones). Everything else is written so Auto or a Sonnet-class model can follow it. Check Cursor's usage page after Day 1 to see the real cost per run and adjust.</Text>
        </Stack>
      )}
      {tab === "Day 1 approvals" && (
        <Stack gap={10}>
          <Text size="small" tone="secondary">Answer once, in chat with the Lane A agent. Agents treat 'Yes' and 'Default' rows as approved unless you change them.</Text>
          <Table headers={["#", "Approve", "Details", "Recommended"]} rows={approvals} striped />
        </Stack>
      )}
      {lane && (
        <Stack gap={10}>
          <H2>{lane.name}</H2>
          <Text size="small" tone="secondary">{lane.worktree} · {lane.branch}</Text>
          <Text tone="secondary">{lane.summary}</Text>
          {lane.batches.map((b) => <BatchCard key={b.id} b={b} />)}
        </Stack>
      )}
      {tab === "Click sessions" && (
        <Stack gap={10}>
          <Text size="small" tone="secondary">Run each session after the agent says its batches are merged and Render shows the staging deploy as Live. Use {SITE} unless a step says otherwise. Agents add exact labels in chat when they finish.</Text>
          {sessions.map((s) => (
            <Card key={s.id} collapsible defaultOpen={false}>
              <CardHeader trailing={<Pill size="sm">{`${s.minutes} min`}</Pill>}>{`Session ${s.id} · ${s.covers} · ${s.when}`}</CardHeader>
              <CardBody>
                <Stack gap={4}>{s.steps.map((st, i) => <Text key={i} size="small">{i + 1}) {st}</Text>)}</Stack>
              </CardBody>
            </Card>
          ))}
        </Stack>
      )}
      {tab === "Demo script" && (
        <Stack gap={10}>
          <Text size="small" tone="secondary">Order for the rehearsal (Jan 4) and the demo. Priority-1 modules first; Preview tour at the end.</Text>
          <Table headers={["#", "Area", "Show"]} rows={demoScript} striped />
        </Stack>
      )}
      {tab === "File ownership" && (
        <Stack gap={12}>
          <H2>Who may edit what during the sprint</H2>
          <Table headers={["File or area", "Owner", "Rule"]} rows={ownership} striped />
          <H2>Stub pages A0 creates</H2>
          <Table headers={["Address", "File", "Lane", "Menu"]} rows={stubs} striped />
        </Stack>
      )}
      {tab === "Decisions" && (
        <Stack gap={12}>
          <H2>Decided</H2>
          <Table headers={["Date", "Topic", "Decision"]} rows={decided} striped />
          <H2>Still open</H2>
          <Table headers={["Topic", "Question"]} rows={[
            ["Day 1 approvals", "All answered December 29. Approval 26 added, approved and applied on staging January 1."],
            ["NERIS 1.5 must-fix list", "Operator approves after B0 writes it."],
            ["A10 vacation bidding", "Real or Preview, decided Jan 4 at 18:00."],
          ]} striped />
        </Stack>
      )}
      {tab === "Data safety" && (
        <Table
          headers={["Rule", "What it means"]}
          rows={[
            ["Tenant isolation", "Every new query filters on tenantId from the session. Every new server module has a two-tenant test."],
            ["Schema", "Only A1's approved tables. Neon backup branch before the staging SQL. Nothing on production during the sprint except the optional B-R release with written OK."],
            ["Patient data", "Made-up patients only on staging. IDPH has no test service: never send a made-up chart."],
            ["Secrets", "No secrets in payloadJson or the browser. IDPH password only in production Render env."],
            ["Messaging", "Staging stays MESSAGING_MODE=log. No live texts or emails from callouts or scheduled reports."],
            ["Demo data", "Tagged, removable, kankakee staging only."],
            ["Production", "Sprint code reaches main only through a later release with written OK. The B-R cut is frozen at c81fb32."],
            ["Time", "24-hour everywhere."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table headers={["Item", "Why it waits"]} rows={parked} striped />
      )}
    </Stack>
  );
}
