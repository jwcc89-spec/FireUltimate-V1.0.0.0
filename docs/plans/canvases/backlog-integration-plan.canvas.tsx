import {
  Callout,
  Card,
  CardBody,
  CardHeader,
  Divider,
  H1,
  H2,
  Pill,
  Row,
  Stack,
  Table,
  Text,
  useHostTheme,
  useState,
} from "cursor/canvas";

interface Step {
  n: string;
  title: string;
  status?: "Done" | "Next" | "Updated" | "New";
  problem: string;
  why: string;
  fix: string;
  who: string;
  done: string;
}

interface StageDef {
  id: string;
  name: string;
  summary: string;
  steps: Step[];
}

const stages: StageDef[] = [
  {
    id: "0",
    name: "Stage 0 - Scheduling and trades refinements (first ship target)",
    summary:
      "Tighten existing schedule and trades behavior before adding new modules. This stage is mostly edits to built pages, not net-new architecture.",
    steps: [
      {
        n: "0.1",
        title: "Command-style full month personnel calendar",
        status: "Next",
        problem:
          "The schedule already supports week/month toggling, but command-level month visibility by apparatus and seat is still hard to scan quickly.",
        why:
          "This is the central operations request and should become the baseline schedule surface for officers. Personnel 3.1 and payroll 1.5 name the same command staffing view.",
        fix:
          "Do not build a second copy. The Shift Board lives on Shared foundations Stage 11. If this step is the first plan to need that screen, build Shared foundations 11.1 then and point this step at it. Keep current day-block editing intact. Style changes go in src/App.css under existing personnel-schedule classes.",
        who: "Agent",
        done:
          "Month view shows each apparatus row with per-day condensed staffing, with no regression to existing drag/drop, OT splits, and day block edits.",
      },
      {
        n: "0.2",
        title: "Default schedule shift to signed-in member shift",
        status: "New",
        problem:
          "Schedule defaults to first shift option, not the signed-in member's configured shift.",
        why:
          "Users should land on their own shift immediately.",
        fix:
          "In src/PersonnelSchedulePage.tsx, use /api/auth/session identity plus scheduler personnel mapping to set selectedShift on load when no explicit URL shift is present.",
        who: "Agent",
        done:
          "A member assigned to C shift opens Personnel > Schedule and lands on C shift by default, unless ?shift= is explicitly supplied.",
      },
      {
        n: "0.3",
        title: "Trade request day picker: future-only",
        status: "New",
        problem:
          "Select Scheduled Day can include historical dates because saved assignment history is merged into the picker source.",
        why: "Past dates create invalid trade requests and confusion.",
        fix:
          "Filter scheduledDates in src/PersonnelTradesPage.tsx to strictly future dates for the Select Scheduled Day dropdown (while preserving manual date entry validation path).",
        who: "Agent",
        done:
          "Dropdown never shows past dates; request validation and existing trade reads remain unchanged.",
      },
      {
        n: "0.4",
        title: "Seat move behavior parity for qualification override prompts",
        status: "New",
        problem:
          "Dragging a person seat-to-seat can follow a different qualification path than dragging from the right roster list.",
        why:
          "Both interactions must trigger the same warning and override workflow.",
        fix:
          "Normalize seat-to-seat flow through the same assignment gate in src/PersonnelScheduleDayBlockModal.tsx (handleDrop / assignDraggedPersonToSegment) and src/PersonnelSchedulePage.tsx (assignPersonToSlot / openScheduleNotice override action).",
        who: "Agent",
        done:
          "Seat-to-seat and roster-to-seat drag produce identical qualification messaging and reviewer override actions.",
      },
      {
        n: "0.5",
        title: "Trades and Kelly displays: move to Trades bucket and unify condensed tokens",
        status: "New",
        problem:
          "Some accepted trade and Kelly-related visuals are surfacing in Info or disappearing in day blocks.",
        why:
          "Command staff need predictable placement: trades in Trades, not Info.",
        fix:
          "Audit and adjust coverage aggregation in src/PersonnelSchedulePage.tsx (getCoverageLines) and condensed formatters in src/scheduleUtils.ts (formatSegmentCoverageLines, formatScheduleSegmentToken). Verify support row visibility behavior from scheduler additional fields in src/App.tsx.",
        who: "Agent",
        done:
          "Accepted trade and Kelly-derived condensed lines appear in Trades consistently in both month/day block contexts.",
      },
      {
        n: "0.6",
        title: "Condensed segmented time display rules for day blocks",
        status: "New",
        problem:
          "Day block segmented labels currently rely on HH:MM rendering, which is too wide for narrow cells.",
        why:
          "Requested compact format is required for readability in constrained day cells.",
        fix:
          "Replace day-cell segment label formatting in src/PersonnelSchedulePage.tsx (timeLabel render path) with a shared compact formatter in src/scheduleUtils.ts supporting examples like 7A, 0730-1030, and 0730-11A.",
        who: "Agent",
        done:
          "Calendar/day block condensed labels use compact format while expanded day block edit forms keep current detailed times.",
      },
      {
        n: "0.7",
        title: "Admin direct trade placement (without counterpart acceptance)",
        status: "New",
        problem:
          "Current trade flow requires requester/counterpart handshake before schedule application.",
        why:
          "Migration and schedule cleanup require admin-assisted direct entries.",
        fix:
          "Add an explicit admin-only action in server/neris-proxy.mjs trade handlers to create and apply a trade immediately when admin is not one of the parties. Wire UI controls in src/PersonnelTradesPage.tsx with clear audit/history actions.",
        who: "Agent (approval needed for behavior change)",
        done:
          "Authorized admin can place a trade directly; if admin is one of the two parties, normal approval workflow is enforced.",
      },
    ],
  },
  {
    id: "1",
    name: "Stage 1 - Role and account boundaries (superadmin rules)",
    summary:
      "Harden visibility and controls around superadmin accounts, while preserving tenant-scoped auditability.",
    steps: [
      {
        n: "1.1",
        title: "Hide or lock superadmin targets in Personnel Management for admins",
        status: "Done",
        problem:
          "Server blocks superadmin modification by non-superadmin, but UI still presents superadmin rows and reset actions to admins.",
        why:
          "UI should not offer controls that will be denied, especially for privileged accounts.",
        fix:
          "Update /api/users behavior in server/neris-proxy.mjs and row rendering/actions in src/App.tsx user table and reset-password panel so non-superadmin views cannot initiate superadmin resets/edits.",
        who: "Agent (auth logic approval required)",
        done:
          "Done December 23–24, 2026 by Shared foundations 2.1a (superadmin accounts hidden from admin and below). Admin users do not see actionable superadmin password reset/edit controls; superadmin still can manage all accounts.",
      },
      {
        n: "1.2",
        title: "Account audit visibility: keep superadmin actions logged but filtered for admins",
        status: "Done",
        problem:
          "Account audit endpoint currently returns recent entries for the tenant without superadmin-target filtering.",
        why:
          "Requirement is asymmetric: record superadmin changes, but prevent admin visibility into superadmin-targeted changes.",
        fix:
          "Add viewer-aware filtering in server/neris-proxy.mjs /api/account-audit and adjust rendering assumptions in src/RolePermissionsPanel.tsx.",
        who: "Agent (auth logic approval required)",
        done:
          "Done by Shared foundations 2.1a (audit log hides superadmin rows from admin and below). Superadmin sees complete account log; admin sees filtered log that excludes protected superadmin change detail.",
      },
      {
        n: "1.3",
        title: "Role model decision: secretary visibility and custom roles",
        status: "Updated",
        problem:
          "User type labels are editable, but backend role enforcement maps only user/subadmin/admin/superadmin semantics.",
        why:
          "Without explicit policy, custom labels can imply permissions they do not actually grant.",
        fix:
          "Document and decide whether custom roles are display-only or permission-bearing. Touchpoints: src/App.tsx userTypeValues editor and server/neris-proxy.mjs mapUserTypeToRole plus server/auth/permissions.mjs role hierarchy.",
        who: "User decision + agent implementation",
        done:
          "Role policy is explicit, and UI copy matches backend enforcement to avoid security misunderstandings.",
      },
    ],
  },
  {
    id: "2",
    name: "Stage 2 - CAD parsing resilience (ICOMM + KANCOMM)",
    summary:
      "Keep existing ICOMM behavior stable while adding robust parsing for KANCOMM and imperfect real-world email variance.",
    steps: [
      {
        n: "2.1",
        title: "Split initial-create vs update-incident parsing behaviors",
        status: "Done",
        problem:
          "Ingest currently runs one incident pipeline; create and update tolerance cannot be configured independently.",
        why:
          "Dispatch streams can differ between initial call emails and subsequent update emails.",
        fix:
          "Branch incident automation path in server/neris-proxy.mjs (cadIngestApplyIncidentAutomation, merge-key handling) and expose configuration in src/pages/DispatchParsingIncidentPanel.tsx.",
        who: "Agent",
        done:
          "Done November 29, 2026 (CAD Batch J, priority C8; migration 20261123160000_add_cad_incident_update_flag). Departments can configure distinct create/update extraction behavior without breaking existing ingest.",
      },
      {
        n: "2.2",
        title: "Dispatch-center profile support (ICOMM and KANCOMM)",
        status: "Updated",
        problem:
          "Current rule packs are ICOMM-oriented and require manual ad-hoc rewrites for other centers.",
        why:
          "Profile-driven setup reduces breakage and accelerates onboarding.",
        fix:
          "Add profile packs in src/cadDispatch/rulePresets.ts and profile selection wiring in Dispatch Parsing UI modules (message + incident panels). Keep tenant isolation in config persistence paths.",
        who: "Agent",
        done:
          "Built with the KANCOMM plan (PRs #61–#65); waiting on the operator click-check (sprint session B-1). Selectable profile presets exist for ICOMM and KANCOMM, and switching profiles does not affect other tenants.",
      },
      {
        n: "2.3",
        title: "Tolerant semicolon segmentation and malformed-email fallback",
        status: "Updated",
        problem:
          "Rule engine supports regex extraction but lacks first-class fallback patterns for imperfect semicolon-delimited payloads.",
        why:
          "User-reported 5 percent format variance must not break incident creation updates.",
        fix:
          "Extend parser behavior in src/cadDispatch/ruleEngine.ts and mirrored server/cadDispatchRuleEngine.mjs, then surface diagnostics in parsing preview panels.",
        who: "Agent",
        done:
          "Built with the KANCOMM plan (PRs #61–#65); waiting on the operator click-check (sprint session B-1). KANCOMM sample parses successfully while existing ICOMM regression fixtures still pass.",
      },
      {
        n: "2.4",
        title: "Regression fixtures and parity tests",
        status: "Updated",
        problem:
          "Preview and ingest can drift without targeted fixture coverage.",
        why:
          "Cross-center parsing updates are high-risk without deterministic tests.",
        fix:
          "Add/update tests in src/cadDispatch/ruleEngine.test.ts and src/cadDispatch/incidentMappingPreview.test.ts plus server-side ingest tests under server/cad.",
        who: "Agent",
        done:
          "Built with the KANCOMM plan (PRs #61–#65); waiting on the operator click-check (sprint session B-1). Tests prove ICOMM compatibility and KANCOMM support in both preview and ingest paths.",
      },
      {
        n: "2.5",
        title: "Research a live CAD feed (XML pull or SFTP) instead of email only (FirstDue notes P1-2)",
        status: "New",
        problem:
          "CAD data arrives only as dispatch emails (POST /api/cad/inbound-email in server/neris-proxy.mjs, KANCOMM parser in server/kancommParse.mjs). Follow-up emails update the incident, but anything the 911 center does not email (unit times, later notes, disposition) never arrives. FirstDue gets CAD data through an XML pull and an SFTP feed.",
        why:
          "A feed gives every change to the call (units added, times, notes, closing) instead of only the first page, and is more reliable than reading email text.",
        fix:
          "Research only, no code. 1) Ask KANCOMM and ICOMM which CAD software they run and whether it can export incidents as XML (or JSON) by: a) a web address we pull every 30 to 60 seconds, b) files dropped on an SFTP server (theirs or ours), or c) a push to our web address. 2) Ask for a sample file, the update frequency, what fields it carries, whether it sends updates and closes, cost, and any VPN or IP allow-list rule. 3) Write a short findings note and a build proposal: a per-department feed setting, credentials in Render env or a secret store (never payloadJson), the same incident create and update automation the email path uses, and email kept as backup. SFTP means Secure File Transfer Protocol: an encrypted way for one computer to put files in a folder on another.",
        who: "Operator contacts the 911 centers; agent writes questions and the findings note",
        done:
          "Findings note in docs/ lists, per 911 center, whether a feed is possible, its format, and cost, with a go or no-go recommendation.",
      },
    ],
  },
  {
    id: "3",
    name: "Stage 3 - Calendar and events platform buildout",
    summary:
      "Move events from placeholder state into a first-class calendar module, and align display-board/event behavior with operations needs.",
    steps: [
      {
        n: "3.1",
        title: "Build Calendar > Events from placeholder to functional page",
        status: "New",
        problem:
          "Calendar submenus are flagged not built and route resolver falls back to generic placeholder content.",
        why:
          "Standard users need event visibility and scheduling controls.",
        fix:
          "Enable and route new events page from src/appData.ts and src/App.tsx (placeholder fallback currently via src/SubmenuPlaceholderPage.tsx). Implement page/component modules under src/pages for event creation, multi-day spans, and recurrence UX.",
        who: "Agent",
        done:
          "Calendar > Events is a real module accessible to standard users with multi-day and repeating event support.",
      },
      {
        n: "3.2",
        title: "Command-style calendar design spec and visual parity",
        status: "Updated",
        problem:
          "Requested command-board month layout needs explicit structure before implementation.",
        why:
          "Another agent must build with minimal ambiguity. This spec belongs with the one Shift Board on Shared foundations 11.",
        fix:
          "Write the command board sections against Shared foundations 11.1: per-day staffing, trades/OT badges, event overlays, and apparatus status chips. Do not start a second command calendar.",
        who: "Agent",
        done:
          "Design spec is approved and directly implementable in existing schedule layout architecture.",
      },
      {
        n: "3.3",
        title: "Display-board event rendering and day-window controls",
        status: "New",
        problem:
          "No current event display surface supports configurable day windows or overflow auto-scroll.",
        why:
          "Stations need a glanceable rolling event board (today through N days).",
        fix:
          "Implement display-board event widget with default 3-day window, admin-configurable day count, and slow auto-scroll for overflow. Place controls in event/calendar admin settings, not hidden admin-only display silos.",
        who: "Agent",
        done:
          "Display board shows event title plus smaller detail text, with configurable day window and graceful overflow behavior.",
      },
      {
        n: "3.4",
        title: "Future extension: groups/members event targeting with alerts",
        status: "New",
        problem:
          "Group/member targeting for event alerts depends on unfinished group management modules.",
        why:
          "This should ship after base events are stable.",
        fix:
          "Defer until Manage Groups foundation is built (src/appData.ts admin-functions/manage-groups currently not built).",
        who: "Agent later",
        done:
          "Event audience targeting launches in a separate follow-on stage after groups data model is available.",
      },
    ],
  },
  {
    id: "4",
    name: "Stage 4 - Mapping, takeover defaults, and out-of-service visibility",
    summary:
      "Build operational map-marker and apparatus status visibility across dashboard, calendar, and maintenance contexts.",
    steps: [
      {
        n: "4.1",
        title: "Map marker icon library and optional custom uploads",
        status: "New",
        problem:
          "Incidents / Mapping marker management is placeholder-only; requested icon set is not available.",
        why:
          "Preplans and incident safety workflows need standardized visual symbols.",
        fix:
          "Implement /incidents-mapping/map-markers module from placeholder with built-in icon catalog (fire, hydrant, AED, Knox Box, hazard, electrical room, solar, standpipe, EV charger) and optional tenant upload support.",
        who: "Agent",
        done:
          "Departments can select required built-in marker icons and optionally add custom marker assets safely per tenant.",
      },
      {
        n: "4.2",
        title: "Takeover map default: road vs satellite",
        status: "New",
        problem:
          "No implemented takeover/map-view setting currently exists for default basemap mode.",
        why:
          "Operators need predictable map context for their department's use case.",
        fix:
          "Add department setting for map default mode and wire it into map/takeover screen initialization once /incidents-mapping/map-view is built.",
        who: "Agent",
        done:
          "Admin can set default basemap, and takeover/map view opens in that mode consistently.",
      },
      {
        n: "4.3",
        title: "Apparatus out-of-service visibility across modules",
        status: "New",
        problem:
          "No single clear out-of-service indicator exists in dashboard/calendar/maintenance surfaces.",
        why:
          "Units out for service must be visible to command planning at a glance.",
        fix:
          "Define one canonical out-of-service status model and render it in dashboard cards, schedule command calendar badges, and maintenance logs once maintenance module ships.",
        who: "Agent",
        done:
          "Out-of-service status appears consistently in all selected operations surfaces and references one source of truth.",
      },
    ],
  },
  {
    id: "5",
    name: "Stage 5 - Apparatus inspections, inventory, and work-order lifecycle",
    summary:
      "Built Dec 17, 2026 on features/worktree-3. The Maintenance module already existed (records, PM, parts, inspections); Stage 5 filled the gaps below. Operator click-check passed Dec 18, 2026 (Chicago).",
    steps: [
      {
        n: "5.1",
        title: "Compartment inventory and OK / Repair Needed / Repair Made / N/A checks",
        status: "Done",
        problem:
          "Inspections had OK / X / O / N/A buttons and no per-unit compartment inventory. Repair Made did nothing.",
        why:
          "Crews need each unit's compartments, subheaders and items on its inspection, and a fix made on the spot must be documented.",
        fix:
          "New ApparatusInventory table (migration 20261218030000, additive). Apparatus > Equipment List > Compartment Inventory tab: compartments > subheaders > items with quantity, reorder, copy from another unit (maintenance.manage to save). Each item joins that unit's inspection under its subheader. Every row is now an OK check box plus a Repair Needed / Repair Made / N/A dropdown. Repair Made opens a work order the crew must fill in (problem, repair, performed by, labor hours) before the inspection can be submitted. Costs, parts and an attachment can be added there and are not required to submit the inspection. Without all three, the record is saved as Draft. With all three, it is Completed. A Draft Repair Made record cannot be completed until those three are on it.",
        who: "Agent (done). Operator click-check passed.",
        done:
          "Admins configure compartment inventories, crews check them on the inspection, and Repair Made files a work order that stays Draft until costs, parts and an attachment are added.",
      },
      {
        n: "5.2",
        title: "Repair Needed quick triage and work-order creation",
        status: "Done",
        problem:
          "X opened the full maintenance form, and the record's readings were overwritten at completion.",
        why:
          "Maintenance committee needs standardized defect intake with minimal user friction.",
        fix:
          "Repair Needed opens a short dialog (what needs repair, priority, out of service). On submit the server files the record (Deficiency) with opened-by, opened time, the inspection's mileage / engine / pump hours, a link back to the inspection, and a first audit comment. An item with a still-open record links to it instead of making a duplicate. If any work order fails, the inspection stays a draft with the ones already made linked.",
        who: "Agent (done).",
        done:
          "X path opens concise triage form, creates work order with opening metrics and audit trail first comment.",
      },
      {
        n: "5.3",
        title: "Work-order completion gate fields and dual metric snapshots",
        status: "Done",
        problem:
          "Completion-only fields and open-vs-complete metrics were not separately represented.",
        why:
          "Downtime analytics requires both starting and completion metrics.",
        fix:
          "Records store openReadings (inspection readings, or the unit's latest readings for records entered by hand) and completedReadings (set on completion, cleared on reopen) in detailsJson. Completion readings can't be lower than opening. Record form: Work Complete check box (managers) reveals the completion fields; Mileage and Engine Hours still required, Pump Hours optional as before; opening stamp with a link to the source inspection.",
        who: "Agent (done).",
        done:
          "Each work order records both opening and completion metrics and supports downstream analytics without manual reconstruction.",
      },
      {
        n: "5.4",
        title: "Dedicated Labor tab on work orders",
        status: "Done",
        problem:
          "The first Labor tab used a tight table that did not match Costs and Parts.",
        why:
          "Hours by pay type feed the Cost and Down Time report now and payroll later, so the tab has to be as easy to use as Costs and Parts.",
        fix:
          "Labor uses the same panel, row list, dropdowns and Add button as Costs and Parts. Each line is Date Worked, Person, Hours, Pay Type (On Shift, Overtime, Comp Time) and Note, with a total and a total for each pay type. Stored in detailsJson.laborHours. Repair Made still adds a dated labor line.",
        who: "Agent (done). Operator click-check passed. Payroll link waits for the payroll plan.",
        done:
          "Anyone who can edit the ticket logs dated labor by pay type on the Labor tab, and the Cost and Down Time report still totals it.",
      },
    ],
  },
  {
    id: "6",
    name: "Stage 6 - Low-risk corrections and copy cleanup",
    summary:
      "Small, isolated fixes that can ship independently once larger stage dependencies are settled.",
    steps: [
      {
        n: "6.1",
        title: "NERIS location typo correction: DETATCHED -> DETACHED",
        status: "New",
        problem:
          "Primary location enum labels include misspelled values for detached residential options.",
        why: "Terminology quality and reporting accuracy.",
        fix:
          "Correct values in src/nerisMetadata.ts and add compatibility handling so previously saved misspelled values still render safely.",
        who: "Agent",
        done:
          "UI shows corrected spelling without breaking existing stored incident/report data.",
      },
      {
        n: "6.2",
        title: "Copy cleanup: Add Board wording",
        status: "New",
        problem:
          "Requested wording change (remove Panels) must be applied in the eventual display-board UI surface.",
        why: "Terminology consistency for operators.",
        fix:
          "Apply copy update in whichever display-board component owns Add Board controls once that module is identified or built.",
        who: "Agent",
        done:
          "All Add Board surfaces use approved wording with no leftover Panels label.",
      },
    ],
  },
  {
    id: "7",
    name: "Stage 7 - NERIS 1.5 check (FirstDue notes P2-12)",
    summary:
      "FirstDue says it is NERIS 1.5 compliant. docs/plans/NERIS_N13_SCHEMA_VERSION_FINDINGS.md found the live NERIS API reports 1.5.3, the national 1.5 schema took effect 2026-10-01, and our field lists (src/nerisMetadata.ts) are pre-1.5. cifpdil submits to NERIS production, so this is a compliance check first.",
    steps: [
      {
        n: "7.1",
        title: "Confirm what NERIS accepts from us today and what 1.5 changes",
        status: "New",
        problem:
          "The app talks to the NERIS v1 API without a pinned schema version, and the 1.5 gap list in the findings doc has not been checked against live submissions.",
        why:
          "If 1.5 rejects or drops values we send (incident types, location uses, tactics, fire module fields), cifpdil reports could fail or lose data without anyone noticing.",
        fix:
          "1) Read the latest cifpdil submissions and NERIS responses for errors or warnings. 2) Compare the 1.5 gap list in the findings doc with src/nerisMetadata.ts and mark each item: required by 1.5, optional, or new values only. 3) Check whether NERIS 1.5 has per-unit actions taken (needed for phone plan 5.6). 4) Write the result into the findings doc with a must-fix list. No code change and no NERIS export change in this step.",
        who: "Agent",
        done:
          "Findings doc has a dated 1.5 must-fix list and says whether any cifpdil submission was rejected or warned.",
      },
      {
        n: "7.2",
        title: "Update NERIS field lists to 1.5",
        status: "New",
        problem:
          "Pick lists and fields follow the pre-1.5 dictionary.",
        why:
          "Crews must be able to choose the values 1.5 expects, and old saved reports must still open.",
        fix:
          "Update src/nerisMetadata.ts for the must-fix items from 7.1, keep old values readable on saved drafts, and map renamed values on export. Any change to the export shape is listed for operator approval first (NERIS export rule).",
        who: "Agent after operator approves the must-fix list",
        done:
          "A new cifpdil staging report with 1.5 values validates against the NERIS test environment, and an older draft still opens.",
      },
      {
        n: "7.3",
        title: "Staging export check and production release",
        status: "New",
        problem:
          "1.5 changes touch a live production integration.",
        why: "A broken NERIS export stops cifpdil reporting.",
        fix:
          "Run the NERIS export tests, submit a test incident to the NERIS test environment from staging, then release with written OK.",
        who: "Agent; operator gives written OK for production",
        done:
          "Test submission accepted; production release done with OK.",
      },
    ],
  },
];

const touchpoints = [
  [
    "Schedule month/command view",
    "src/PersonnelSchedulePage.tsx; src/App.css; src/scheduleUtils.ts",
    "Existing month/week toggles, day blocks, condensed display helpers already live here.",
  ],
  [
    "Trades workflow and permissions",
    "src/PersonnelTradesPage.tsx; server/neris-proxy.mjs (/api/trades); server/trades/applySchedule.mjs; server/trades/eligibility.mjs",
    "All trade creation, approval, application, and cancellation logic is centralized here.",
  ],
  [
    "Superadmin boundaries",
    "server/auth/permissions.mjs; server/neris-proxy.mjs (/api/users, /api/account-audit, /api/users/:id/reset-password); src/App.tsx; src/RolePermissionsPanel.tsx",
    "Backend deny checks exist; UI visibility and audit filtering need alignment.",
  ],
  [
    "CAD parsing",
    "src/pages/DispatchParsing*Panel.tsx; src/cadDispatch/ruleEngine.ts; src/cadDispatch/rulePresets.ts; server/neris-proxy.mjs CAD ingest; server/cadDispatchRuleEngine.mjs",
    "Preview and ingest engines must stay behaviorally in sync.",
  ],
  [
    "Calendar/events",
    "src/appData.ts; src/App.tsx route resolver; src/SubmenuPlaceholderPage.tsx; new src/pages/CalendarEventsPage.tsx + server events endpoints",
    "Calendar submenus are currently placeholder-routed.",
  ],
  [
    "Map markers/takeover",
    "src/appData.ts (incidents-mapping map-view/map-markers); src/App.tsx routing; src/HydrantsAdminPage.tsx placeholder map blocks",
    "Map modules are scaffolded but not built.",
  ],
  [
    "Apparatus inspections/inventory/maintenance",
    "server/modules/inspections.mjs, apparatusInventory.mjs, maintenance.mjs; src/pages/maintenance/InspectionsPage.tsx, EquipmentListPage.tsx, CompartmentInventoryPanel.tsx, MaintenanceRecordForm.tsx",
    "Stage 5 work lives here. MaintenanceRecordForm is shared by Maintenance Logs and Equipment Maintenance.",
  ],
  [
    "NERIS typo fix",
    "src/nerisMetadata.ts",
    "Misspelled values are declared in the metadata options list.",
  ],
];

const decided = [
  [
    "Grouping strategy",
    "Scheduling and trades fixes are Stage 0 (first ship target), split into focused substeps.",
  ],
  [
    "Data integrity",
    "No Prisma schema, migration, or auth-logic edits are implemented without explicit user approval.",
  ],
  [
    "Tenant safety",
    "All new reads/writes remain tenant-scoped; no cross-tenant shared state for events, markers, trades, or work orders.",
  ],
  [
    "Apparatus module data model (Dec 17)",
    "Schema OK given. One new table (ApparatusInventory). Opening/completion readings and the inspection link live in MaintenanceRecord.detailsJson, so staging keeps working before the migration.",
  ],
  [
    "Who owns inspection repair flow (Dec 17)",
    "This plan (Stage 5), not the Logistics plan. Logistics Stage 3 (templates) must keep OK check box + Repair Needed / Repair Made / N/A and the work-order dialog.",
  ],
  [
    "Inspection result control (Dec 17)",
    "OK check box plus a dropdown: Repair Needed (short work order for maintenance), Repair Made (crew documents the fix before submit), N/A. Stored values stay OK / X / O / NA.",
  ],
  [
    "Repair Made completion (Dec 18)",
    "Costs, parts and an attachment are optional on the truck inspection. A Repair Made record is Completed only when it has at least one cost, one part and one attachment. Otherwise it is saved as Draft, and Work Complete stays blocked until those three are added.",
  ],
  [
    "Labor tracking (Dec 17)",
    "Dedicated Labor tab between Parts and Attachments. Each line is person, date worked, hours, pay type and note, so payroll can read it later. Pay types stay On Shift / Overtime / Comp Time until payroll defines its own.",
  ],
  [
    "When work orders are filed (Dec 17)",
    "On inspection submit, so every record carries the inspection's final readings and number. Repair Made is Completed by the server only when the inspection included a cost, a part and an attachment. Otherwise it is Draft. Crews still cannot close records themselves.",
  ],
  [
    "Stage 5 click-check (Dec 18)",
    "Operator click-check of the Labor tab and the Repair Made Draft rule passed on staging.",
  ],
  [
    "FirstDue meeting (Dec 20)",
    "Added 2.5 (research a live CAD feed by XML pull or SFTP) and Stage 7 (NERIS 1.5 check). The FirstDue Shift Board overlaps 0.1 and 3.2, and the quick pre-plan markers overlap 4.1; see Still open. Source: docs/meetings/2026-12-17-firstdue-demo-notes.md.",
  ],
  [
    "Shift Board home (Dec 21)",
    "One Shift Board on Shared foundations Stage 11. Backlog 0.1 and 3.2 point there. Build it when the first plan needs it.",
  ],
];

const stillOpen = [
  [
    "Role policy",
    "Should secretary remain a first-class default user type, and should custom roles become permission-bearing or stay label-only?",
  ],
  [
    "Events storage strategy",
    "Do we approve schema-backed event tables now, or ship a no-schema interim model first?",
  ],
  [
    "Takeover screen source",
    "Confirm which current or new route owns takeover map behavior before default basemap implementation.",
  ],
  [
    "Production database after PR 77",
    "PR 77 put this staging work on main and production before the planned production release. Confirm whether production Neon has assignedUserId and ApparatusInventory. Apply only after a production backup and written OK.",
  ],
  [
    "Repair Made with no part",
    "Completion currently requires a cost, a part and an attachment. Say so if a repair that used no part should still be allowed to complete.",
  ],
  [
    "Marker library vs quick pre-plan markers (before 4.1)",
    "4.1 marker icon library should match the Fire Prevention plan Stage 1 quick pre-plan markers (FDC, Knox, FACP, shutoffs). Several plans name it, so build it once (Shared foundations if it is still unowned when work starts) and point the other plans there.",
  ],
];

function StepCard({ s }: { s: Step }) {
  return (
    <Card
      collapsible
      defaultOpen={s.status === "Next" || s.status === "Updated" || s.status === "New"}
    >
      <CardHeader trailing={<Pill size="sm" active={s.status === "Next"}>{s.status ? `Step ${s.n} - ${s.status}` : `Step ${s.n}`}</Pill>}>
        {s.title}
      </CardHeader>
      <CardBody>
        <Stack gap={8}>
          <Text size="small">
            <Text as="span" weight="semibold">What is wrong: </Text>
            {s.problem}
          </Text>
          <Text size="small">
            <Text as="span" weight="semibold">Why it matters: </Text>
            {s.why}
          </Text>
          <Text size="small">
            <Text as="span" weight="semibold">Implementation path (with code touchpoints): </Text>
            {s.fix}
          </Text>
          <Divider />
          <Row gap={16} wrap>
            <Text size="small" tone="secondary">
              <Text as="span" weight="semibold">Who: </Text>
              {s.who}
            </Text>
            <Text size="small" tone="secondary">
              <Text as="span" weight="semibold">Done when: </Text>
              {s.done}
            </Text>
          </Row>
        </Stack>
      </CardBody>
    </Card>
  );
}

function StartHere() {
  return (
    <Stack gap={14}>
      <Callout tone="info" title="Planning scope for this canvas">
        Planning-only pass. No implementation is included here. This plan is structured so another agent can execute with minimal ambiguity and minimal accidental regressions.
      </Callout>
      <Table
        headers={["Stage", "Focus", "Main risk if skipped"]}
        rows={[
          ["Stage 0", "Scheduling/trades fixes on existing code", "Daily operations friction and inconsistent staffing visuals"],
          ["Stage 1", "Superadmin boundaries and audit visibility", "Privilege confusion and policy mismatch"],
          ["Stage 2", "CAD parsing hardening for ICOMM + KANCOMM", "Failed incident creation/update on malformed dispatch mail"],
          ["Stage 3", "Calendar/events buildout + command calendar UX", "No shared events platform for standard users"],
          ["Stage 4", "Mapping markers, takeover defaults, OOS visibility", "Operational map context remains placeholder-level"],
          ["Stage 5 (built Dec 17)", "Apparatus inspections/inventory/work orders", "No structured maintenance lifecycle or analytics"],
          ["Stage 6", "Low-risk typo/copy cleanup", "Terminology and quality debt persists"],
          ["Stage 7 (Dec 20)", "NERIS 1.5 check from the FirstDue meeting", "cifpdil NERIS submissions may fail or lose values under 1.5"],
        ]}
      />
      <Callout tone="warning" title="Approval gates before coding starts">
        Any Prisma schema changes, migrations, or authentication/authorization logic changes require explicit user approval before implementation.
      </Callout>
    </Stack>
  );
}

function Touchpoints() {
  return (
    <Stack gap={12}>
      <H2>Exact code touchpoints by area</H2>
      <Table headers={["Area", "Primary files", "Why these files"]} rows={touchpoints} striped />
    </Stack>
  );
}

function Decisions() {
  return (
    <Stack gap={12}>
      <H2>Decided</H2>
      <Table headers={["Topic", "Decision"]} rows={decided} striped />
      <H2>Still open</H2>
      <Table headers={["Topic", "Question"]} rows={stillOpen} striped />
    </Stack>
  );
}

function Safety() {
  return (
    <Stack gap={12}>
      <H2>Data safety and execution contract reminders</H2>
      <Table
        headers={["Rule", "Execution note"]}
        rows={[
          ["Tenant isolation", "Every query and write must remain tenant-scoped end-to-end."],
          ["Auth and roles", "Do not alter auth or authorization behavior without explicit approval."],
          ["Schema controls", "Do not modify Prisma schema or migrations without explicit approval."],
          ["Secrets", "Do not store auth secrets in DepartmentDetails.payloadJson."],
          ["Demo tenant policy", "Demo remains persistent; no automatic reset behavior."],
          ["Time formatting", "All new and edited time input/output remains 24-hour format app-wide."],
          ["Verification", "After each implementation batch: run npm run lint; if app/server code changed, run npm run build."],
        ]}
        striped
      />
    </Stack>
  );
}

function ParkedFromOtherPlans() {
  return (
    <Stack gap={12}>
      <H2>Parked from other plans</H2>
      <Callout tone="info" title="Source">
        NERIS EMS-look (Dec 13). KANCOMM leftovers (Dec 15). Groups cleanup (Dec 16). Groups plan closed Dec 17 (Stages 13–14 and the Stage 12 production migration moved here; plan archived to docs/completed/). Do not start until named.
      </Callout>
      <Table
        headers={["Item", "Notes", "From"]}
        rows={[
          ["NERIS report queue (list) in EMS style", "Out of scope for the form-only EMS-look plan (decided Dec 12, 2026). Future list restyle.", "NERIS EMS look"],
          ["Fire Recovery incident detail page", "Out of scope for NERIS form work.", "NERIS EMS look"],
          ["NERIS export detail page", "Out of scope for NERIS form work.", "NERIS EMS look"],
          ["Shared report-frame component for EMS and NERIS", "EMS-look reused EMS styles without changing EMS. Revisit if both forms keep growing.", "NERIS EMS look"],
          ["KANCOMM occupancy migration check", "Apply prisma/migrations/20261207180000_add_incident_occupancy on a database only if Incidents still shows Unexpected incidents list error. Crescent/ICOMM unchanged.", "KANCOMM CAD parsing"],
          ["KANCOMM callback phone after CAD bracket", "Trailing phone such as (877) 206-9141 after the CAD bracket is ignored today. Map to a callback field later if wanted.", "KANCOMM CAD parsing"],
          ["KANCOMM header label parsing", "Optional later: Subject and Date email headers. Body parse already works for KANCOMM.", "KANCOMM CAD parsing"],
          ["Twilio delivery and inbound webhooks", "Public Twilio callback routes + signature verify. STOP already works via Advanced Opt-Out. Needs auth/public-route approval.", "Groups plan"],
          ["SSE / WebSocket for bell and conversations", "Instant updates instead of 30–60s polling. Ops complexity on Render; v1 polling is enough until people complain.", "Groups plan"],
          ["Message attachments", "Photos/PDFs on threads. Waits for R2 (or similar) file storage + tenant-scoped upload APIs.", "Groups plan"],
          ["Mobile push notifications", "Lock-screen pushes. Needs a mobile app (or PWA push) + device tokens. Separate product effort.", "Groups plan"],
          ["Daily digest emails", "One rolled-up email instead of (or plus) per-event mail. Preference UI + scheduled job. Not requested yet.", "Groups plan"],
          ["Group create/rename/delete/membership audit rows", "Permission grants already audit; membership churn may not. Small additive AccountAuditLog work when named.", "Groups plan"],
          ["Groups + named people in one conversation", "Parked — operator does not foresee needing mixed recipients. Schema would need redesign. Stay groups-OR-people.", "Groups plan"],
          ["Separate settings.<module> keys", "Gears today use each module's manage key (e.g. maintenance.manage). Splitting setup vs manage needs new permission keys + server checks (auth OK). Lower priority — moved from Groups Dec 16.", "Groups plan"],
          ["Department User Types as real roles (was Groups Stage 13)", "Personnel Management > User Types are labels only; Access uses Superadmin / Admin / Subadmin / User. Operator decided Dec 17 to keep the four roles for now. If revived: pick a role model first (auth OK, maybe schema), no superadmin lockout, Groups Allow/Deny must still work.", "Groups plan"],
          ["User Types in Access role dropdowns (was Groups Stage 14)", "Only after the item above. Access role-minimum dropdowns would list department User Types, enforced on the server. No orphan labels the server ignores.", "Groups plan"],
          ["Production migration for ApparatusInventory (Stage 5)", "20261218030000_add_apparatus_inventory. Stage 5 click-check passed on staging. PR 77 merged this code to main on Dec 18, 2026 before the planned production apply. Confirm production Neon. If the table is missing: written OK, Neon backup, then apply.", "Stage 5"],
          ["Production migration for maintenance assignedUserId (Groups Stage 12)", "20261216180000_add_maintenance_assigned_user_id. PR 77 merged this code to main on Dec 18, 2026 before the planned production apply. Confirm production Neon. If the column is missing: written OK, Neon backup, then apply.", "Groups plan"],
        ]}
        striped
      />
    </Stack>
  );
}

function NowVsLater() {
  return (
    <Stack gap={12}>
      <H2>Now vs Later</H2>
      <Table
        headers={["Now (this plan execution sequence)", "Later (explicitly deferred)"]}
        rows={[
          ["Stage 0 scheduling/trades stabilization", "Event audience alerts tied to group membership (after groups module exists)"],
          ["Stage 1 superadmin visibility/audit boundary alignment", "Any broader role-system redesign beyond requested policy decisions"],
          ["Stage 2 CAD create/update + KANCOMM compatibility", "Schema-backed parsing profile catalog unless explicitly approved"],
          ["Stage 3 events core and display board behavior", "Large display-board redesigns outside event/calendar scope"],
          ["Stage 4 baseline markers/takeover defaults/OOS visibility", "Advanced GIS integrations and external map-service coupling"],
          ["Stage 6 typo/copy corrections", "Additional unrelated copy cleanup outside requested backlog"],
        ]}
        striped
      />
    </Stack>
  );
}

export default function Plan() {
  const theme = useHostTheme();
  const tabs = [
    "Start here",
    "Stage 0",
    "Stage 1",
    "Stage 2",
    "Stage 3",
    "Stage 4",
    "Stage 5",
    "Stage 6",
    "Stage 7",
    "Code touchpoints",
    "Decisions",
    "Data safety",
    "Now vs Later",
    "Parked from other plans",
  ] as const;
  type Tab = (typeof tabs)[number];
  const [tab, setTab] = useState<Tab>("Start here");
  const stageFor: Record<string, string> = {
    "Stage 0": "0",
    "Stage 1": "1",
    "Stage 2": "2",
    "Stage 3": "3",
    "Stage 4": "4",
    "Stage 5": "5",
    "Stage 6": "6",
    "Stage 7": "7",
  };
  const stage = stages.find((s) => s.id === stageFor[tab]);

  return (
    <Stack
      gap={18}
      style={{
        maxWidth: 1100,
        margin: "0 auto",
        padding: "28px 24px 64px",
        background: theme.bg.editor,
      }}
    >
      <Stack gap={6}>
        <Text size="small" tone="tertiary">
          Updated December 29, 2026 (Chicago) · Kankakee sprint (docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx): Stage 0.1 → A6, 0.2–0.7 → A5; Stage 2 waiting checks → click session B-1; Stage 6.1 and 7.1 → B0, 7.2 → B3. 1.1 and 1.2 Done (Shared foundations 2.1a); 2.1 Done (CAD Batch J, C8) · Earlier: December 21, 2026 (Chicago) - Shift Board overlap points at Shared foundations Stage 11. FirstDue meeting added 2.5 (live CAD feed research) and Stage 7 (NERIS 1.5 check). Stage 5 click-check passed Dec 18. Next: wait for go. Production database after PR 77 is still unconfirmed.
        </Text>
        <H1>Fire Ultimate - backlog integration execution plan</H1>
      </Stack>

      <Row gap={6} wrap>
        {tabs.map((t) => (
          <Pill key={t} active={t === tab} onClick={() => setTab(t)}>
            {t}
          </Pill>
        ))}
      </Row>
      <Divider />

      {tab === "Start here" && <StartHere />}
      {stage ? (
        <Stack gap={10}>
          <H2>{stage.name}</H2>
          <Text tone="secondary">{stage.summary}</Text>
          {stage.steps.map((s) => (
            <StepCard key={s.n} s={s} />
          ))}
        </Stack>
      ) : null}
      {tab === "Code touchpoints" && <Touchpoints />}
      {tab === "Decisions" && <Decisions />}
      {tab === "Data safety" && <Safety />}
      {tab === "Now vs Later" && <NowVsLater />}
      {tab === "Parked from other plans" && <ParkedFromOtherPlans />}
    </Stack>
  );
}
