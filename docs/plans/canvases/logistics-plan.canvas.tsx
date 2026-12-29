import {
  Callout, Card, CardBody, CardHeader, Divider, Grid, H1, H2, H3,
  Pill, Row, Stack, Table, Text, useHostTheme, useState,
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
  files?: string;
  checks?: string;
  gate?: string;
}

interface StageDef { id: string; name: string; summary: string; steps: Step[] }

const VERIFY = "cd /Users/jeremywichtner/CursorProjects/FireUltimate-worktree3 && npm run lint && npm run build && npm test";

const stages: StageDef[] = [
  {
    id: "0", name: "Stage 0 — Plan setup (planning only)",
    summary: "Put the Logistics plan in the handoff folder and a canvas so later agents follow one live plan. No app code, schema, or auth.",
    steps: [
      { n: "0", title: "Handoff folder, logistics canvas, README, and task-2 note", status: "Done",
        problem: "This branch had no handoff folder, and the Logistics plan lived only in a Cursor plan file outside the repo.",
        why: "Later agents need a short ACTIVE_CONTEXT, matching quick prompts, and one canvas that is the live plan.",
        fix: "Created agent-handoffs/branches/features--worktree-3/ (ACTIVE_CONTEXT.md, QUICK_PROMPTS.md like feature--demo-modules, sessions/, conversations/), this canvas and its repo copy, a README row, and a task-2 decision note. After Stage 0, the live plan is this canvas plus the repo copy.",
        who: "Agent.",
        done: "Done December 16, 2026. Planning files only. Next is Stage 1.1 after the operator says go." },
    ],
  },
  {
    id: "1", name: "Stage 1 — Foundation",
    summary: "Split department items, checks, and repairs into Assets, E-Checks, and Maintenance. Then hashed member PIN. Schema and auth wait for approval.",
    steps: [
      { n: "1.1", title: "Assets, E-Checks, and Maintenance menus; move pages; permission keys", status: "Done",
        problem: "Items, checks, and repairs are mixed under Apparatus and File Center. There is no Assets list, no E-Checks group, and no Maintenance group.",
        why: "Assets hold the item. E-Checks hold the check on that item. Maintenance holds the repair history. SuperAdmin menu switches can later sell those groups separately.",
        fix: "Replace the Apparatus top-level menu with Assets, E-Checks, and Maintenance. Assets: Apparatus and Stations (read-only lists from Department Details), Equipment (moved Equipment List), Kits (moved from Checklists), plus PPE, Hose, and SCBA placeholders. E-Checks: Supplies and Journal (moved File Center placeholders), Checklists, Daily Rig Checks (new placeholder), Apparatus Inspections (renamed from Inspections), Fuel Logs, Mileage Logs, and Controlled Substances (placeholder). Maintenance: Maintenance Logs and Equipment Maintenance. Old /apparatus and /file-center check paths redirect to the new pages. Drop the unused Units page. Add page View keys for the new pages, plus controlled.sign, controlled.manage, supplies.manage, and ppe.manage. No schema. No login or PIN change.",
        who: "Agent; operator click-checks on cifpdil staging after merge.",
        done: "Done December 22, 2026. Operator click-check passed on cifpdil staging. The left menu shows Assets, E-Checks, and Maintenance. Moved pages still open. File Center no longer holds Checklists. Apparatus is gone from the top-level menu.",
        files: "First: merge the latest origin/staging/staging-checks into features/worktree-3. Then src/appData.ts, src/App.tsx (routes and old-path redirects), src/pages for Apparatus, Stations, and Kits, moved page paths, server/auth/accessCatalog.mjs, server/auth/permissions.mjs if a new route needs a key, scripts/check-access-keys.mjs, module settings gear paths, dashboard and notification links.",
        checks: `${VERIFY}. Operator on https://cifpdil.staging.fireultimate.app after merge to staging/staging-checks: 1) Sign in as an admin. 2) The left menu shows Assets, E-Checks, and Maintenance, and no Apparatus group. 3) Assets > Equipment, Kits, Apparatus, and Stations open. 4) E-Checks > Checklists and Apparatus Inspections open the same screens as before. 5) File Center no longer lists Checklists. 6) Maintenance > Maintenance Logs opens. 7) An old /apparatus/inspections link still lands on Apparatus Inspections. 8) Admin Functions > Manage Groups shows the new permission keys.`,
        gate: "None. No schema, no auth." },
      { n: "1.2", title: "Link kits, equipment, hose, and SCBA to an apparatus (no schema)", status: "Done",
        problem: "Equipment and kits already store a unit or station name, but an admin cannot yet say that a later inspection or check should also appear on that apparatus.",
        why: "When a check is completed, it should also show on the linked apparatus when the admin configured that link.",
        fix: "No schema (operator chose this December 23). An item is linked when its Location is an apparatus. The Location list on Kits, Equipment, Hose, and SCBA labels each choice (Apparatus) or (Station), and each list shows a Linked Apparatus column. Assets > Hose and Assets > SCBA are now built: the Equipment List filtered by type, and Add pre-fills the type. Assets > Apparatus shows a Linked Items panel per unit. Apparatus and stations stay Department Details name references. Showing the completed check on the apparatus is built with the E-Check screens that create those checks.",
        who: "Agent built December 23, 2026; operator click-checks on cifpdil staging.",
        done: "Done December 23, 2026. Operator click-check passed on cifpdil staging. An admin can link a kit or equipment item to an apparatus, the link shows on Assets > Apparatus, and a second department cannot see it.",
        files: "src/pages/assets/assetLinks.ts (+ test), src/pages/maintenance/EquipmentListPage.tsx (typeFilter for Hose and SCBA), src/pages/checklists/ChecklistsPage.tsx (Kits), src/pages/maintenance/ApparatusOverviewPage.tsx (Linked Items), src/App.tsx (routes), src/appData.ts (Hose and SCBA built). No server or schema change.",
        checks: `${VERIFY}. Operator on https://cifpdil.staging.fireultimate.app after merge to staging/staging-checks: 1) Assets > Kits: edit a kit; Location lists units marked (Apparatus) and stations marked (Station); pick a unit and save; the Linked Apparatus column shows it. 2) Assets > Equipment: same for one item. 3) Assets > Hose: Add Hose pre-fills type Hose; save with a unit as Location; it lists here and on Equipment. 4) Assets > SCBA: same with SCBA. 5) Assets > Apparatus: Linked Items lists those items under the unit; clicking a name opens its list. 6) A kit with a station Location does not show under Linked Items. 7) Another department does not see these items.`,
        gate: "None. No schema, no auth." },
      { n: "1.3", title: "Member PIN: hashed, lockout, self-set, admin reset (auth approval)", status: "Done",
        problem: "No PIN is stored or checked today. E-Checks > Checklists ask for a PIN, but the server only checks that the box is not empty. Apparatus inspections record only a typed name.",
        why: "Controlled Substances needs two people to sign with a secret each person sets. A typed name is not a signature.",
        fix: "Each member sets a 4 to 6 digit PIN from their own profile. Store only a hash. Lock after repeated wrong tries. Admins can reset a PIN and never see it. Add a server verify-PIN check used only for signing. The PIN never goes into payloadJson or the browser. The same check replaces the checklist PIN box. This is an auth change and needs approval first. Do not put personnel fields on a new table without asking; person fields stay in Personnel Management.",
        who: "Operator approved auth and schema December 23, 2026; agent built; operator applies the migration on staging, then agent merges to staging; operator click-checks.",
        done: "Built December 23, 2026. Staging migration applied December 23 (the December 16 assignee migration was marked applied first; the December 18 ApparatusInventory table was also missing and is now applied). Operator click-check passed December 23, 2026. Done when a member can set and use a PIN, an admin can reset it, wrong tries lock, the raw PIN is never stored, and the checklist PIN is actually verified.",
        files: "prisma/schema.prisma (User: pinHash, pinSetAt, pinFailedAttempts, pinLockedUntil), prisma/migrations/20261223140000_add_user_signing_pin, server/auth/pin.mjs (+ pin.test.mjs; bcrypt; 5 tries, 15-minute lock), server/auth/permissions.mjs (reset-pin = users.manage), server/neris-proxy.mjs (register routes; users list pinSet), server/modules/checklists.mjs (verify PIN), src/pages/profile/SigningPinPanel.tsx (My Profile), src/pages/profile/ResetSigningPinControl.tsx (Personnel users > Reset Password panel), audit log labels.",
        checks: `${VERIFY}. Order: 1) Neon backup branch backup-2026-12-23-logistics-pin. 2) Operator runs prisma migrate deploy against staging. 3) Agent merges to staging/staging-checks. Then on https://cifpdil.staging.fireultimate.app: sign-in still works; My Profile > Signing PIN sets a PIN with your password; a checklist signs with the right PIN; a wrong PIN shows tries left; five wrong tries lock for 15 minutes; Personnel Management > Users > Reset Password > Reset PIN clears it; Admin audit log shows Signing PIN set / reset / locked. Payroll 2.1 may reuse this PIN for the time clock.`,
        gate: "Approved December 23, 2026 (four User fields; 15-minute lock after 5 tries)." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Controlled Substances (top priority)",
    summary: "Count checks, two-person PIN sign-off, append-only events, and DEA-style reports. Drugs live only in drug-box kits. Count screens live under E-Checks.",
    steps: [
      { n: "2.1", title: "Drug list, lots, append-only events, signatures (schema approval)", status: "Done",
        problem: "There is no controlled-drug list, lot, event ledger, or signature record.",
        why: "Narcotics records must be tenant-scoped, never hard-deleted, and must survive a later recount. Expirations are tracked per lot.",
        fix: "Add a drug list (name, concentration, unit, DEA schedule); ControlledLot (drug, lot #, expiration, drug-box kit); ControlledEvent as append-only ledger rows (mistakes get a reversing entry, never an edit or delete); ControlledSignature (event, user, time, method). The PIN itself is never stored here. Needs schema approval.",
        who: "Operator approves schema; agent builds.",
        done: "Built December 23, 2026 after the operator approved the tables. Six new tables: ControlledDrug, ControlledLot, ControlledEvent, ControlledEventLine, ControlledSignature, ControlledSettings (migration 20261223180000_add_controlled_substances; the operator runs it on staging before the click-check). Drug boxes are kits ticked as drug boxes in Setup (Kit.detailsJson.drugBox). The drug list starts with Fentanyl, Ketamine, Morphine and Versed (Midazolam) and is fully editable. No edit or delete routes exist for the ledger; a test proves it. Migration applied on staging and click-check passed December 24, 2026. Done when tables exist, every read and write is tenant-scoped, and a test proves an event cannot be updated or deleted.",
        files: "prisma/schema.prisma, prisma/migrations/20261223180000_add_controlled_substances, server/modules/controlled.mjs (new), server/modules/registerModuleRoutes.mjs, server/auth/permissions.mjs, server/modules/checklists.mjs (kit edits keep the drug-box flag), server/modules/controlled.test.mjs (new).",
        gate: "Schema approved December 23, 2026." },
      { n: "2.2", title: "Phone-friendly count check with tag, two-PIN sign-off, discrepancy flow",
        problem: "There is no count check that compares vial counts and the seal tag with the last check, and no two-person sign-off.",
        why: "A missing vial or a changed tag must be caught on the apparatus, on a phone, by two licensed signers.",
        status: "Done",
        fix: "Open E-Checks > Controlled Substances. Pick the drug-box kit. Enter vial counts per drug and the current tag number and color, with the last check's tag shown. Two signers enter PINs. The server checks each signer's EMS license level and controlled.sign permission. On a mismatch: both signers write an explanation, the record is flagged, and an alert goes out through existing Notifications. Crew screen must work on a phone. Settle count frequency, starting drug list, and tag colors before this step is built.",
        who: "Agent; operator click-checks on cifpdil staging, including a phone-width window.",
        done: "Built December 23, 2026; migration applied and click-check passed December 24, 2026. Drug Boxes tab shows each box's status (Counted, Count overdue, Never counted by the admin's count frequency), seal tag, on hand and expiring lots. Count: enter each drug, the seal tag color (red, green, blue, purple, yellow, orange) and the tag number (required or not recorded, admin's choice); Check Count compares with the ledger and the last tag; then your PIN plus a second signer and their PIN. A mismatch or a tag changed with no logged event needs both explanations, saves flagged, and sends the new Controlled-substance discrepancy alert (admin picks who gets it in Notifications). Each signer needs Sign controlled-substance counts and, if the admin ticked EMS levels, one of those levels on their personnel record. Done when a matching count saves with two signatures, a mismatch requires two explanations, flags the record, and sends the alert, and the PIN is never stored on the signature.",
        files: "src/pages/controlled/ControlledSubstancesPage.tsx (new), src/api/controlled.ts (new), src/App.tsx, src/appData.ts, src/App.css, server/notifications/events.mjs (controlled.discrepancy)." },
      { n: "2.3", title: "Receive, restock, transfer, administer, waste, dispose events",
        problem: "Counts alone do not explain how a vial left or entered a box.",
        why: "Chain of custody needs receive, restock, transfer between boxes, administer, waste, and expire/dispose, each with two signatures.",
        status: "Done",
        fix: "Each event type appends ledger rows and updates on-hand by lot. Two signatures required. Administer stays unlinked to EMS charts in version 1 (parked).",
        who: "Agent; operator click-check.",
        done: "Built December 23, 2026; migration applied and click-check passed December 24, 2026. Log Event: receive (new lot number and expiration), restock (existing lot), transfer (writes both boxes and both new seal tags), administer (optional incident or report number, no patient details), waste and dispose (reason required). Date plus 24-hour time, up to 7 days back. Nothing can leave a box below zero. Event Log > Correct This Event reverses every line once; counts and corrections cannot be reversed. Done when each event type writes an append-only row, on-hand matches the ledger, and a correction is a reversing entry." },
      { n: "2.4", title: "Audit reports and print/export",
        problem: "There is no on-hand, expiration, or event report for a DEA-style audit.",
        why: "An auditor needs on-hand by box and lot, upcoming expirations, and an event log by date, box, and user.",
        status: "Done",
        fix: "Build those reports and a print/export. Times in 24-hour format.",
        who: "Agent; operator click-check.",
        done: "Built December 23, 2026; migration applied and click-check passed December 24, 2026. Reports tab (Manage controlled substances): on hand by box and lot with expiration status, an Expiring or Expired Only filter, CSV export and Print. Event Log tab: filter by dates, box and event type, CSV export with every line and both signers. Done when each report is tenant-scoped and prints or exports the filtered rows." },
      { n: "2.5", title: "Sealed kits: one seal shared by rig checks, kit checks and controlled substances", status: "Updated",
        problem: "A drug box is treated three separate ways. The daily rig check asks the crew to count every medication in Amb1 Drug Box, which means opening a sealed box. The rig check does not show its controlled substances. The seal tag lives only in Controlled Substances. Administering from a box that holds narcotics only logs that drug, not a full check of the box.",
        why: "Kankakee keeps narcotics inside each ambulance's sealed drug box: the daily check only confirms the seal, any opening needs two EMS signers, a full contents check and a new tag, and expirations are checked monthly. Other departments keep narcotics in a separate box with its own seal, or in a keypad cabinet with no seal that is counted each shift. One setup has to fit all three.",
        fix: "Decided December 24, 2026. 1) Kit settings: Seal (tag seal, or none for a locked keypad cabinet), Holds controlled substances, and Signers when opened (admin sets one or two per kit). 2) Daily rig check: a sealed kit shows only a Seal row with the last seal applied (color, number, when, who); the crew types the number they see and the app compares it. A mismatch or missing seal is flagged and alerts. Unsealed kits keep today's contents count. 3) Open and Reseal: any time the seal is broken (administer a controlled or non-controlled medication, restock, expiring item, broken seal) the crew records what was used, checks every item's count and expiration against what the kit should hold, applies a new tag, and signs. Controlled drugs used or counted also go on the controlled ledger. The new tag is the expected seal for the next rig check and controlled count. 4) Expirations come from each reseal (lot-level for controlled drugs); the app lists what expires and warns ahead by the admin's days (for example 30 or 90), so the first-Friday monthly opening is no longer needed. 5) A separate narcotics box or keypad cabinet keeps today's Controlled Substances count. Build in three batches: a) kit settings and the seal row on rig checks; b) Open and Reseal; c) expiration list and warnings.",
        who: "Operator settles the open questions; agent builds in small batches after approval.",
        done: "Built December 24, 2026 as one batch (operator asked for a, b and c together); waiting for the staging click-check. No schema or migration. Kit dialog has Seal (None or Tag seal) and Signers When Opened (locked at 2 for a drug box). Assets > Kits has Seals and Expirations tabs. A sealed kit shows only a Seal row on the rig check; the app compares it on submit and alerts on a mismatch (no work order). Open and Reseal is on the Seals tab and on drug box cards. Reseals are saved in the controlled event history: CS- for drug boxes, KIT- for other kits (KIT- stays out of the controlled Event Log). Expirations come from the latest reseal or rig check plus controlled lots, with an hourly alert scan. Done when a sealed Amb1 Drug Box shows only its seal on the daily rig check, any opening forces a full signed reseal check with a new tag, controlled drugs in it stay on the ledger, expirations are visible without opening the box, and a department with a separate narcotics box or keypad cabinet still works as it does today.",
        gate: "No schema: kit settings in Kit.detailsJson; reseals are ControlledEvent rows of type reseal. Follow-up December 24 evening: the reason Seal found broken or missing now marks the seal missing (no color or number asked), and the kit dialog has a Drug box checkbox for Manage controlled substances. Next: operator tries the flow against how departments really work, lists changes, then final click-check on cifpdil staging (steps in agent-handoffs/branches/features--worktree-3/sessions/2026-12-24-logistics-2-5-sealed-kits.md)." },
    ],
  },
  {
    id: "3", name: "Stage 3 — Customizable apparatus inspections and asset checks",
    summary: "Named templates, per-apparatus copies, Daily Rig Checks, and asset content checks. Apparatus Inspections live under E-Checks.",
    steps: [
      { n: "3.1", title: "Multiple apparatus templates; rename seeded template", status: "Done",
        problem: "Every department has one seeded template named Engine / Truck Apparatus Inspection.",
        why: "An ambulance inspection is not an engine inspection. Old submissions must keep the wording they were filled with.",
        fix: "Allow multiple apparatus templates. Rename the seeded template to Default Engine Inspection for every department, keeping saved versions. Old inspections stay readable through their saved template version.",
        who: "Agent. Schema change only if a new column is required, and only after approval.",
        done: "Built and click-checked December 23, 2026 (no schema). The seeded template is renamed the first time a department opens inspections. Inspections > Templates lists them; managers add, edit, duplicate, turn off, or delete (the default can't be turned off or deleted). Operator follow-up the same day: templates are linked to apparatus and the form has no Template picker or Template row (see 3.3). Done when each department still has its saved versions, the default name is Default Engine Inspection, and an old inspection still opens with its original wording.",
        files: "server/modules/inspectionTemplates.mjs (new: template routes, header, seeding and rename), server/modules/inspectionDefaults.mjs, server/modules/inspections.mjs, server/auth/permissions.mjs (template writes = maintenance.manage), src/api/inspections.ts, src/pages/maintenance/InspectionsPage.tsx (Templates list, picker, Template column), inspections.test.mjs." },
      { n: "3.2", title: "Template editor and per-template header readings", status: "Done",
        problem: "The server forces mileage, engine hours, and pump hours on every inspection. Admins cannot pick item types beyond today's checklist types for apparatus.",
        why: "An Ambulance template can drop pump hours. Items need OK/X/O/N/A, a fuel-style level, a pick-from-list, and Equipment or Kit items.",
        fix: "Adapt ChecklistTemplateBuilder: sections, items, and those item types. Each template chooses which header readings it shows and which are required (mileage, engine hours, pump hours, generator hours, aerial hours). The server stops forcing today's three readings on every inspection and enforces the template's own list. Default Engine Inspection keeps today's required readings. Header layout stays as it is today.",
        who: "Agent; operator approves if a schema change is needed.",
        done: "Built and click-checked December 23, 2026 (no schema). The editor sets the name, in use, sections (with Start as N/A), items, and each header reading as Required, Optional, or Hidden (Aerial Hours added). The server enforces the template's own required readings and blanks hidden ones. Item types stay OK | X | O | N/A for now; level, pick-from-list, and Kit items move to 3.3 and 3.4. Done when an Ambulance template can save without pump hours and Default Engine Inspection still requires officer, station, mileage, engine hours, and pump hours.",
        files: "src/pages/maintenance/ApparatusTemplateEditor.tsx (new), InspectionsPage.tsx (readings follow the template; report shows Template and Aerial Hours), server/modules/inspections.mjs (applyHeaderReadings).",
        checks: `${VERIFY}. See the combined staging click-check in the December 23 session note.` },
      { n: "3.3", title: "Per-apparatus inspection copy, Daily Rig Checks, and New Inspection flow", status: "Done",
        problem: "Every apparatus uses the same inspection. Results only allow OK | X | O | NA. Daily Rig Checks is a separate E-Checks page with no screen yet.",
        why: "Each apparatus gets its own copy of a template, which the admin can then edit. Daily Rig Checks stay separate from Apparatus Inspections. New Inspection must ask for the apparatus first.",
        fix: "Start an apparatus inspection from a template, then edit that copy. New Inspection asks for the apparatus and loads its inspection. Build Daily Rig Checks as its own E-Checks page. Expand the results format to hold level and select values. A Fail or X still creates a maintenance record. When an item is linked to an apparatus and the admin configured it, the completed check also appears on that apparatus.",
        who: "Agent; operator click-check.",
        done: "Part built and click-checked December 23, 2026 (no schema): the template editor has an Apparatus list; each apparatus has one template and one template can cover several. New Inspection loads the template linked to the picked apparatus (no picker for the crew); an apparatus with none uses Default Engine Inspection; a draft keeps its template while its unit is unchanged. Links are ChecklistAssignment rows (targetKind apparatus) that E-Checks Checklists ignores. The rest was built later on December 23 (no schema) and passed click-check December 24: E-Checks > Daily Rig Checks is its own page with its own templates (Default Daily Rig Check, subjectKind rigcheck, numbers RIG-), its own apparatus links, and readings mileage and engine hours optional. Items can be OK / X / O / N/A, a level (Full to Empty), or pick-from-list, and the admin ticks which choices mean Repair Needed; those file a work order automatically. Done when picking an apparatus loads that apparatus's inspection, Daily Rig Checks opens from E-Checks, level and select answers save, and a Fail or X still creates maintenance.",
        files: "server/modules/inspectionTemplates.mjs (links, templateForUnit), server/modules/inspections.mjs (template from the unit), server/modules/checklists.mjs (skip inspection links), ApparatusTemplateEditor.tsx (Apparatus list), InspectionsPage.tsx (no picker, no Template row or column; Apparatus column on Templates)." },
      { n: "3.4", title: "Asset content checks",
        problem: "An inspection can point at Equipment List items, but it cannot check a kit's contents (quantity and expiration).",
        why: "Drug boxes, jump bags, and RIT packs are kits. Their contents need a check on the apparatus.",
        fix: "Kit content checks using the existing checklist item types: quantity and expiration per item. Equipment stays the list of single tools. Both kits and equipment can be picked as inspection items.",
        who: "Agent; operator click-check.",
        status: "Done",
        done: "Built December 23, 2026 (no schema); click-check passed December 24, 2026. Kits on Assets > Kits list their contents (item, count, expires). A template turns on Kit contents (on by default for Daily Rig Checks), and the check adds one section per kit on that apparatus: count each item (short of the kit's count files a work order) and the earliest expiration when the item expires (an expired date files one). Hose and SCBA committee members without Manage maintenance no longer see Add Vendor or Add Part (the 3.6 gap). Done when an inspection item can be a Kit, and the check records quantity and expiration for its contents." },
      { n: "3.5", title: "Bulk test entry: hose, SCBA flow tests, and bottle hydro (FirstDue notes P2-28, P2-29)", status: "Done",
        problem: "Annual hose testing, SCBA flow testing, and cylinder hydrostatic tests are entered one item at a time, if at all.",
        why: "When 30 sections of hose are tested on one day, the crew should check all 30 and enter the result once.",
        fix: "1) On Assets > Equipment, Hose, and SCBA, select many items (filter by type: hose, SCBA, cylinder). 2) One form: test type (hose service test, SCBA flow test, hydrostatic test), pass or fail, test date, tested by, vendor, note. Individual items can be switched to fail before saving. 3) Saving writes one maintenance record per item, so each item keeps its own history and next-due date. 4) The existing Maintenance compliance view (grouped by NFPA standard, such as 1962 for hose and 1852 for SCBA) shows the results. 5) Next-due dates feed the Analytics 'expiring soon' report (Analytics plan 4.3).",
        who: "Agent; operator click-check.",
        done: "Built and click-checked December 23, 2026 (no schema). Managers tick items (or Select All), click Enter Test Results, fill one form (test, maintenance category with its NFPA standard, date, tested by, vendor, note) and tick Failed on any item. Each item gets its own record: passed = Completed on the test date; failed = Open, High, Out of Service. Next-due dates wait for Analytics 4.3. Done when selecting 30 hose sections and entering one passed test creates 30 dated records, and failing two marks only those two out of service.",
        files: "src/pages/assets/bulkTest.ts (+ test), src/pages/maintenance/BulkTestDialog.tsx (new), src/pages/maintenance/EquipmentListPage.tsx (select column and Enter Test Results). Uses the existing POST /api/maintenance/records.",
        checks: `${VERIFY}. Staging: bulk-test 3 hose items on cifpdil, then open each item's history.`,
        gate: "No schema if results fit MaintenanceRecord.detailsJson; otherwise approve first." },
      { n: "3.6", title: "Equipment, Hose and SCBA permissions; Hose and SCBA off the Equipment page (auth approval)", status: "Done",
        problem: "Maintenance managers (maintenance.manage) controlled every Equipment List item and record. Hose and SCBA also showed on Assets > Equipment.",
        why: "The maintenance committee should not run equipment by default. Only the SCBA committee runs SCBA items, and only the Hose committee runs hose.",
        fix: "New permissions equipment.manage, hose.manage and scba.manage (default admin; give them to groups in Access Settings). Seeing items uses the existing Open Assets > Equipment / Hose / SCBA keys. The server checks the item's group (type with SCBA = SCBA, else with Hose = Hose, else Equipment) on every equipment add, edit and delete, and on equipment maintenance records: seeing a record needs the group's view key; closing, reopening, deleting or editing someone else's record needs its manage key. maintenance.manage now covers apparatus records, types, vendors, parts, PM, compartment inventory and inspection templates. Assets > Equipment no longer lists Hose or SCBA.",
        who: "Operator approved the permissions December 23, 2026; agent built; operator click-checks.",
        done: "Built and click-checked December 23, 2026 (no schema). Known gap: Hose or SCBA committee members without Manage maintenance still see Add Vendor / Add Part inside a record, and the server refuses that save. Done when a Hose committee member can manage hose items and records only, SCBA can be hidden from a group, and a maintenance manager cannot close an equipment record without the equipment right.",
        files: "server/auth/equipmentAccess.mjs (new), server/auth/accessCatalog.mjs, server/auth/permissions.mjs, server/modules/maintenance.mjs (equipment routes, record rights), src/access/accessDescriptions.ts, src/appData.ts (edit keys), src/pages/assets/assetLinks.ts, EquipmentListPage.tsx, MaintenancePage.tsx, maintenance.test.mjs and access.test.mjs.",
        gate: "Approved December 23, 2026 (auth change, no schema)." },
    ],
  },
  {
    id: "4", name: "Stage 4 — Supplies",
    summary: "Station, cleaning, and non-controlled EMS supplies, with par levels, lots, and reorder alerts. The Supplies check lives under E-Checks.",
    steps: [
      { n: "4.1", title: "Supply items, lots, ledger, checks, reorder and expiration alerts",
        problem: "E-Checks > Supplies is still a placeholder. Parts already have a stock ledger, but supplies do not.",
        why: "Crews need minimum (par) levels, lots with expirations at a station or kit, and alerts before a supply runs out or expires.",
        fix: "Supply items (category, unit, par/min level, vendor), lots with expiration at a station or kit, and a transaction ledger that follows the PartTransaction pattern (quantity on hand is the sum of transactions). Add a supplies check flow, reorder and expiration alerts, and usage reports. Needs schema approval.",
        who: "Operator approves schema; agent builds; operator click-check.",
        done: "A supply with a lot can be received, used, and counted. Reorder and expiration alerts fire. The Supplies placeholder is replaced." },
      { n: "4.2", title: "Restock list from the EMS chart takes supplies off the shelf (P1-9)", status: "New",
        problem: "When a chart records an IV start, nothing knows that a catheter, start kit, and lock kit were used.",
        why: "A restock list after a cardiac arrest saves the crew from guessing, and the supply count stays right.",
        fix: "The EMS chart builds the restock list (NEMSIS plan 15.5: each procedure and medication maps to supply items). This step lets the crew confirm that list and post it as 'used' transactions against the unit's supply stock, which then drives reorder alerts.",
        who: "Agent after 4.1 and NEMSIS 15.5; operator click-check.",
        done: "Confirming a chart's restock list lowers the unit's stock for each item.",
        files: "Supply ledger from 4.1, EMS chart restock panel (NEMSIS 15.5).",
        checks: `${VERIFY}. Staging: chart an IV on cifpdil, confirm restock, see the counts drop.`,
        gate: "Depends on 4.1 and NEMSIS plan 15.5." },
    ],
  },
  {
    id: "5", name: "Stage 5 — PPE",
    summary: "Gear items live under Assets > PPE. Events, retirement, and due alerts attach to that gear. PPE links to the user record.",
    steps: [
      { n: "5.1", title: "PPE items, events, retirement, due alerts",
        problem: "There is no gear record with serial numbers, retirement date, inspections, cleaning, exposure, or repairs.",
        why: "PPE is tracked per member. The 10-year retirement date should be calculated. Exposure records link to an incident.",
        fix: "PPE items per member under Assets > PPE: type, manufacturer, model, serial, size, manufacture and in-service dates, retirement date calculated automatically. Events: routine and advanced inspection, cleaning, exposure (linked to an incident), repair, out of service. Configurable due intervals and alerts. No new person fields in Personnel Management without asking. Settle default inspection and cleaning intervals before build. Needs schema approval.",
        who: "Operator approves schema and intervals; agent builds.",
        done: "A member's gear shows serial, retirement date, events, and due alerts. Exposure can link to an incident. No new person fields were added." },
    ],
  },
  {
    id: "6", name: "Stage 6 — Journal and due list",
    summary: "Station and apparatus journal under E-Checks, plus a phone-friendly list of what is due.",
    steps: [
      { n: "6.1", title: "Journal: manual entries plus automatic activity feed",
        problem: "E-Checks > Journal is still a placeholder. Checks and narcotics events do not appear in one station log.",
        why: "A station needs handwritten-style entries and an automatic feed of checks, failures, and narcotics events.",
        fix: "Manual journal entries by station or apparatus, plus an automatic feed. Replace the Journal placeholder. Photo uploads wait until file storage exists. Needs schema approval if a new table is required.",
        who: "Agent; operator click-check.",
        done: "A station can add a manual entry, and a completed check or narcotics event appears in the feed." },
      { n: "6.2", title: "Per-station due list",
        problem: "There is no one screen that shows what is due at a station.",
        why: "Crews on a phone need apparatus inspections, daily rig checks, kit checks, narcotics count, supplies, and PPE that are due, with alert counts.",
        fix: "Add a due list under E-Checks after the earlier stages so it has real records to show. Phone-friendly, per station, with alert counts.",
        who: "Agent; operator click-checks on cifpdil staging, including a phone-width window.",
        done: "A station sees due inspections, rig checks, kit checks, narcotics count, supplies, and PPE, with alert counts, on a narrow screen." },
    ],
  },
];

const decided = [
  ["2026-12-23", "Groups and User Type", "After 3.3 links and 3.6 passed: Groups moved from Admin Functions into Personnel Management as its own side menu entry \"Groups\" under Access/Restrictions (group leaders who are not admins keep their own Groups page). User Type is unused for now, so only Super Admin sees it, shown in red.", "—"],
  ["Before 2026-12-16", "Menu", "Superseded 2026-12-22. Old plan: one Logistics group; Apparatus > Inspections stayed put.", "1.1"],
  ["2026-12-22", "Menu", "Three top-level menus. Assets: Apparatus, Stations, Equipment, Kits, PPE, Hose, SCBA. E-Checks: Supplies, Journal, Checklists, Daily Rig Checks, Apparatus Inspections, Fuel Logs, Mileage Logs, Controlled Substances. Maintenance: Maintenance Logs, Equipment Maintenance. Drop the old Logistics group and the Apparatus group. Menu name is Assets.", "1.1"],
  ["2026-12-22", "Split", "Assets hold the item. E-Checks hold the check on that item. Maintenance holds repair history. Drug boxes stay Kits under Assets. Controlled Substances counts and events go under E-Checks. Daily Rig Checks is separate from Apparatus Inspections.", "1.1, 2, 3"],
  ["2026-12-22", "Apparatus and Stations in 1.1", "Crew-facing lists that still read Department Details. Full asset tables wait for later approval.", "1.1"],
  ["Before 2026-12-16", "Assets", "Kits, equipment, hose, SCBA, and PPE are asset kinds. An admin can link them to an apparatus so a completed check can also appear there when configured. Equipment and Kit locationRef already store a unit or station name.", "1.2, 3.4"],
  ["Before 2026-12-16", "Controlled Substances", "Version 1: count check plus receive, restock, transfer, administer, waste, expire/dispose. Expirations per lot. Drugs stored only in drug-box kits. Both signers need an EMS license level on file and the new sign permission. A mismatch needs a written explanation from both signers, flags the record, and sends a notification.", "2"],
  ["Before 2026-12-16", "PIN", "Each member sets their own 4 to 6 digit PIN. Stored only as a hash. Admins can reset it and never see it. Auth change; approval required. PIN never goes in payloadJson or the browser.", "1.3"],
  ["Before 2026-12-16", "Supplies", "Station and cleaning supplies plus non-controlled EMS supplies: par levels, lots with expirations, reorder alerts. Menu home is E-Checks > Supplies.", "4"],
  ["Before 2026-12-16", "PPE", "Gear with serial numbers, 10-year retirement, routine and advanced inspections, cleaning and exposure (linked to an incident), and repair history. Linked to the user record. Item list lives under Assets > PPE. Ask before adding Personnel Management fields.", "5"],
  ["Before 2026-12-16", "Journal", "Manual station/apparatus entries plus an automatic activity feed. Menu home is E-Checks > Journal.", "6.1"],
  ["2026-12-14", "Inspections", "Admin builds named templates. Item types: OK/X/O/N/A, fuel-style level, pick-from-list, Equipment or Kit items. Each apparatus gets its own editable copy. New Inspection picks the apparatus first. Each template chooses which header readings it shows and which are required. Current template saved as Default Engine Inspection. Menu home is E-Checks > Apparatus Inspections.", "3"],
  ["Before 2026-12-16", "Order", "Shared foundation, then Controlled Substances, then inspections and asset checks, then Supplies, then PPE, then Journal and the due list.", "1–6"],
  ["Before 2026-12-16", "Phones", "Web first. Crew screens (due list, running an inspection, narcotics count) must work on a phone.", "2.2, 3, 6.2"],
  ["2026-12-16", "Planning", "Stage 0 created the features--worktree-3 handoff and this canvas. After Stage 0, the live plan is this canvas plus docs/plans/canvases/logistics-plan.canvas.tsx.", "0"],
  ["2026-12-16", "Tests", "Operator click tests stay on https://cifpdil.staging.fireultimate.app. Tenant isolation. 24-hour time. No secrets in payloadJson. Demo tenant stays.", "All"],
  ["2026-12-16", "Hold", "Stage 1.1 waited until the other planning questions were written down. Released 2026-12-17 evening. Product order after NEMSIS: phone app, then Logistics, then payroll, Analytics, dispatch audio.", "1.1"],
  ["2026-12-16", "Phone tracking", "Later phone work includes Logistics tracking: narcotics, PPE, supplies, and apparatus inspections. That lives on the phone response plan Stage 5.1, after the response screen works.", "Phone 5.1"],
  ["2026-12-16 evening", "Who reported an X", "Firefighter / Driver on the inspection is enough for now. A separate reporter name on each X item is not required.", "3"],
  ["2026-12-16 evening", "PM schedules", "PM due dates belong on the calendar, not on the phone for now.", "Later"],
  ["2026-12-17", "Call-type vitals", "Conditional vital rules are department-specific and admin-only for now. That work stays on the NEMSIS plan.", "Later"],
  ["2026-12-17 afternoon", "PM on calendar", "When someone schedules a PM such as an oil change for A1, it appears on the calendar so the shift commander can see it and not put a crew on that unit, and so volunteers do not take that apparatus out.", "Later"],
  ["2026-12-17 evening", "Hold released", "Planning review closed. Stage 1.1 is Next (no schema, no auth). Merge latest staging/staging-checks into this branch first.", "1.1"],
  ["2026-12-17 evening", "Photos", "Photo uploads use the Shared foundations Stage 1 file store when it exists.", "6.1, 3"],
  ["2026-12-20", "FirstDue notes", "Bulk tests for hose, SCBA flow, and bottle hydro are 3.5. The EMS restock list posting to supplies is 4.2. PPE exposure events (5.1) will use the shared exposure record (Shared foundations Stage 6) so exposures show in one place on the person. Source: docs/meetings/2026-12-17-firstdue-demo-notes.md.", "3.5, 4.2, 5.1"],
  ["2026-12-23", "Signing PIN", "Operator approved four User fields (pinHash, pinSetAt, pinFailedAttempts, pinLockedUntil) and a 15-minute lock after 5 wrong tries. Members set the PIN in My Profile with their password; admins with users.manage reset it.", "1.3"],
  ["2026-12-23", "Templates per apparatus", "After the 3.1/3.2/3.5 click-check passed: templates link to apparatus; the crew never picks a template; an apparatus with no template uses Default Engine Inspection; one template can cover several apparatus; Manage maintenance edits and links templates; no Template row on reports.", "3.3"],
  ["2026-12-23", "Committee permissions", "Operator approved equipment.manage, hose.manage and scba.manage (group-assignable; default admin). Viewing uses the existing Open Assets > Equipment / Hose / SCBA keys. Maintenance managers no longer manage equipment by default. Hose and SCBA show only on their own pages.", "3.6"],
  ["2026-12-23", "Batch 3.1, 3.2, 3.5", "Operator approved building 3.1, 3.2, and 3.5 together with no schema change. Template header readings live in the template version's saved items. Bulk tests write ordinary maintenance records, one per item; failed items go Out of Service. Advanced item types move to 3.3 and 3.4.", "3.1, 3.2, 3.5"],
  ["2026-12-23", "Asset links without schema", "An item is linked to an apparatus when its Location is that apparatus. No new column or table. Hose and SCBA are Equipment List items filtered by type.", "1.2"],
  ["2026-12-24", "Expiration warning", "One department-wide warning number (Controlled Substances > Setup) covers every kit and drug box. A per-kit override waits until it is needed.", "2.5"],
  ["2026-12-24", "Sealed kits build", "Built a, b and c as one batch. Seal answers are compared only on submit, so a draft never shows the expected seal. A seal mismatch alerts (drug box: controlled discrepancy alert; other kits: new Kit seal problem alert) and never files a work order. Items short or expiring at a reseal are listed for restock and do not block saving. New Kit item expiring alert, scanned hourly, one alert per kit per earliest date.", "2.5"],
  ["2026-12-24", "Sealed kits", "Rig check: crew types the seal number they see and the app compares. Expirations are tracked from each reseal and warned ahead by admin-set days (for example 30 or 90), replacing the first-Friday monthly opening. Any broken seal, including using a non-controlled medication, means a full Open and Reseal check: what was used, every item's count and expiration, a new tag. Signers per kit are set by the admin (one or two).", "2.5"],
  ["2026-12-24", "Stage 2 passed", "Operator applied the Stage 2 migration on staging; Stage 2, the rest of 3.3 and 3.4 passed click-check. Operator raised how drug boxes, controlled substances and rig checks fit together (Kankakee: narcotics inside each ambulance's sealed drug box; other departments: separate narcotics box or keypad cabinet). Captured as 2.5.", "2.5"],
  ["2026-12-23", "Narcotics count", "Operator: the count frequency is set by each department's admin (every 12 or 24 hours, weekly or monthly). The drug list is fully admin-editable and starts with Fentanyl, Ketamine, Morphine and Versed. Seal tag colors are red, green, blue, purple, yellow and orange. A tag number can be recorded, and the admin makes it required or not recorded.", "2.2"],
  ["2026-12-23", "Narcotics tables", "Operator approved the Stage 2.1 tables. Drug boxes are kits ticked as drug boxes. Every count and event has two PIN signers; the second signer is picked from a list and types their PIN on the same device. Allowed EMS levels are optional (none ticked = anyone with the sign permission). A box's expected seal tag is the last one written by a count or any box-opening event, so a new tag after a logged event is not flagged.", "2.1–2.4"],
  ["2026-12-22", "Stage 1 rewrite", "Operator confirmed Assets spelling, dropping Logistics and Apparatus groups, Controlled Substances under E-Checks, Daily Rig Checks separate from Apparatus Inspections, and Department Details lists for Apparatus and Stations in 1.1.", "1"],
  ["2026-12-29", "Modules", "Assets lists what the department owns (admin adds, edits, deletes). Every check, inspection and reseal is done in E-Checks. Problems found in a check go to Maintenance as a work order. Separately sold: Assets base, Maintenance and E-Checks add-ons.", "Sprint C2"],
  ["2026-12-29", "PPE", "Intervals 6 / 12 / 12 months and retire at 10 years, editable per PPE type. PPE checks in E-Checks and on the due list.", "5.1, sprint C2"],
  ["2026-12-29", "2.5", "Operator: the daily check only confirms the seal, no full kit check. That was built December 24 for kits set to Tag seal. Sprint C0 adds the Tag seal default and fixes the duplicate-kit gap; then the final click-check (sprint C-1) and 2.5 is Done.", "2.5"],
];

const stillOpen = [
  ["Sealed kit flow (2.5)", "Operator is trying the Open and Reseal and seal-row flow against how most departments work (December 24). Collect the changes, build them, then do the final click-check."],
  ["PPE intervals", "What are the default PPE inspection and cleaning intervals?"],
  ["Photos", "Photo uploads for journal and inspections wait for Shared foundations Stage 1 (file storage)."],
  ["Schema / auth", "Later new tables (Supplies, PPE) each need explicit approval before build. Stage 2.1 tables were approved December 23, 2026."],
  ["Units page", "The unused Apparatus > Units placeholder was dropped with the Apparatus menu. Add it later only if asked."],
];

function Line({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return <Text size="small" tone="secondary"><Text as="span" weight="semibold">{label}: </Text>{value}</Text>;
}

function StepCard({ s }: { s: Step }) {
  return (
    <Card collapsible defaultOpen={s.status === "Next" || s.status === "Updated" || s.status === "New"}>
      <CardHeader trailing={<Pill size="sm" active={s.status === "Next"}>{s.status ? `Step ${s.n} · ${s.status}` : `Step ${s.n}`}</Pill>}>{s.title}</CardHeader>
      <CardBody>
        <Stack gap={8}>
          <Text size="small"><Text as="span" weight="semibold">What is wrong: </Text>{s.problem}</Text>
          <Text size="small"><Text as="span" weight="semibold">Why it matters: </Text>{s.why}</Text>
          <Text size="small"><Text as="span" weight="semibold">The fix: </Text>{s.fix}</Text>
          <Divider />
          <Line label="Files to touch" value={s.files} />
          <Line label="Checks" value={s.checks} />
          <Line label="Gate" value={s.gate} />
          <Row gap={16} wrap>
            <Text size="small" tone="secondary"><Text as="span" weight="semibold">Who: </Text>{s.who}</Text>
            <Text size="small" tone="secondary"><Text as="span" weight="semibold">Done when: </Text>{s.done}</Text>
          </Row>
        </Stack>
      </CardBody>
    </Card>
  );
}

function StartHere() {
  return (
    <Stack gap={14}>
      <Callout tone="info" title="Next: 2.5 sealed kits click-check on staging">
        Kit seal settings, Open and Reseal, the seal row on daily rig checks, and kit expirations are built and on staging. No migration. Click-check steps are in the 2.5 session note.
      </Callout>
      <Callout tone="warning" title="Hard rules">
        Click tests only on cifpdil staging. Tenant isolation on every read and write. 24-hour time. No secrets in payloadJson. Demo tenant stays. No schema, migration, or auth without approval. Narcotics records are never hard-deleted. Migrations only add tables or columns.
      </Callout>
      <H2>What this plan copies</H2>
      <Text>The plan copies what PSTrax does, not its layout: assets hold the item, E-Checks hold the check, Maintenance holds the repair, plus PPE per member, supplies with expirations and reorder alerts, Controlled Substances with dual sign-off and an uneditable chain of custody, and a Journal.</Text>
      <Grid columns={2} gap={14}>
        <Card>
          <CardHeader>Already in the app</CardHeader>
          <CardBody>
            <Stack gap={6}>
              <Text size="small">Checklist templates are versioned, so old submissions keep their wording.</Text>
              <Text size="small">The apparatus inspection is seeded from DEFAULT_INSPECTION_SECTIONS. Results today are OK, X, O, or NA.</Text>
              <Text size="small">Part and PartTransaction already sum stock and keep a reorder level. Supplies and controlled lots reuse that pattern.</Text>
              <Text size="small">PersonnelDetails.emsLevel already exists for narcotics signer license checks.</Text>
              <Text size="small">Equipment and Kits already store a unit or station name in locationRef.</Text>
            </Stack>
          </CardBody>
        </Card>
        <Card>
          <CardHeader>Not in the app yet</CardHeader>
          <CardBody>
            <Stack gap={6}>
              <Text size="small">No PIN is stored or checked. Checklist PIN boxes only test that something was typed.</Text>
              <Text size="small">Apparatus and stations live in DepartmentDetails.payloadJson, not their own tables. Stage 1.1 lists them from that data.</Text>
              <Text size="small">PPE, Hose, SCBA, Daily Rig Checks, Fuel Logs, Mileage Logs, Supplies, Journal, and Controlled Substances still need their own screens.</Text>
              <Text size="small">There is no installable phone app. Crew screens still need to work on a narrow browser.</Text>
            </Stack>
          </CardBody>
        </Card>
      </Grid>
      <H2>Assets menu</H2>
      <Table
        headers={["Item", "Purpose"]}
        rows={[
          ["Apparatus", "Crew-facing unit list from Department Details, plus current fleet status"],
          ["Stations", "Crew-facing station list from Department Details"],
          ["Equipment", "Current Equipment List"],
          ["Kits", "Drug boxes, jump bags, and other kits that hold contents"],
          ["PPE", "Gear items per member"],
          ["Hose", "Hose sections"],
          ["SCBA", "Packs and cylinders"],
        ]}
        striped
      />
      <H2>E-Checks menu</H2>
      <Table
        headers={["Item", "Purpose"]}
        rows={[
          ["Supplies", "Station, cleaning, and supply checks"],
          ["Journal", "Daily log: manual entries and automatic activity feed"],
          ["Checklists", "Moved here from File Center"],
          ["Daily Rig Checks", "Separate from Apparatus Inspections"],
          ["Apparatus Inspections", "Moved here from Apparatus > Inspections"],
          ["Fuel Logs", "Fuel usage and accountability"],
          ["Mileage Logs", "Mileage and utilization"],
          ["Controlled Substances", "Counts, events, two-person PIN sign-off, reports"],
        ]}
        striped
      />
      <H2>Maintenance menu</H2>
      <Table
        headers={["Item", "Purpose"]}
        rows={[
          ["Maintenance Logs", "Apparatus maintenance records"],
          ["Equipment Maintenance", "Equipment maintenance, schedules, and compliance"],
        ]}
        striped
      />
      <H2>Build order</H2>
      <Table
        headers={["Stage", "Purpose", "Schema or auth?"]}
        rows={[
          ["0 — Plan setup", "Handoff, canvas, README, task-2 note", "None. Done."],
          ["1 — Foundation", "Menus and keys, then asset links, then PIN", "1.1 none. 1.2 none. 1.3 auth."],
          ["2 — Controlled Substances", "Models, count check, events, reports", "2.1 schema. Later steps use the PIN."],
          ["3 — Inspections and asset checks", "Templates, Daily Rig Checks, kit checks", "Approve first if a new column is required."],
          ["4 — Supplies", "Items, lots, ledger, alerts", "Schema approval before tables."],
          ["5 — PPE", "Items, events, retirement, alerts", "Schema approval before tables."],
          ["6 — Journal and due list", "Journal feed, then the due list", "Schema approval if a new table is required."],
        ]}
      />
      <H3>How the pieces connect</H3>
      <Table
        headers={["From", "To", "Rule"]}
        rows={[
          ["Asset item", "E-Check", "The item lives under Assets; the check lives under E-Checks"],
          ["Inspection template", "Apparatus inspection copy", "Each apparatus gets its own editable copy"],
          ["Equipment, kit, hose, SCBA", "Apparatus", "Admin can link the item so a completed check can also appear there"],
          ["Drug-box kit", "Controlled lots and events", "Drugs stored only in drug-box kits; ledger is append-only"],
          ["Supply lots", "Station or kit", "On-hand is the sum of transactions"],
          ["Due list", "Inspections, narcotics, PPE, supplies", "Shows what is due at the station"],
        ]}
        striped
      />
    </Stack>
  );
}

function DecisionsTab() {
  return (
    <Stack gap={14}>
      <H2>Decided</H2>
      <Table headers={["Date", "Area", "Decision", "Step"]} rows={decided} striped />
      <H2>Still open — settle before the matching stage</H2>
      <Table headers={["Topic", "Question"]} rows={stillOpen} striped />
    </Stack>
  );
}

function Safety() {
  return (
    <Stack gap={12}>
      <H2>Data-safety rules for every Logistics change</H2>
      <Table
        headers={["Rule", "What it means"]}
        rows={[
          ["Tenant isolation", "Every read and write is scoped to tenantId from the request host."],
          ["Add, never remove", "Migrations only add tables or columns, and each one is approved first."],
          ["No auth without OK", "PIN storage, lockout, and verify-PIN are Stage 1.3 and wait for approval."],
          ["PIN never leaves the server", "Store only a hash. Never put a PIN in payloadJson, logs, signatures, or the browser after submit."],
          ["Narcotics never hard-deleted", "Mistakes are reversing ledger entries. Rows stay for audit."],
          ["No secrets in payloadJson", "Auth secrets stay off DepartmentDetails.payloadJson."],
          ["24-hour time", "Every time input and display uses 24-hour format."],
          ["Demo tenant stays", "Do not reset demo. Click checks use cifpdil staging."],
          ["Staging before production", "Operator click tests on https://cifpdil.staging.fireultimate.app after merge to staging/staging-checks."],
          ["Manual backup before schema", "Fresh Neon backup branch before any approved staging migration. Name it backup-YYYY-MM-DD-reason."],
          ["Personnel fields", "A field about a person stays in Personnel Management. Ask before adding one."],
          ["No schema in Stage 1.1", "Menus, moved pages, and permission keys only. Asset links and PIN wait."],
        ]}
        striped
      />
    </Stack>
  );
}

function Parked() {
  return (
    <Stack gap={14}>
      <H2>Parked for later</H2>
      <Table
        headers={["Item", "Why it waits"]}
        rows={[
          ["Barcode scanning", "Not in version 1."],
          ["Working offline on phones", "Needs a phone app and local storage design."],
          ["Link administered events to EMS charts", "Version 1 records the event; chart linking is later."],
          ["Photo uploads on journal and inspections", "Waits for Shared foundations Stage 1 (file storage)."],
          ["Phone app", "Owned by the phone response plan (Capacitor store app). Logistics crew screens still must work in a narrow browser. Later phone tracking is Stage 5.1 of that plan."],
          ["Past apparatus inspections on Maintenance", "Add later, after the current Maintenance Logs and Equipment Maintenance pages have moved."],
          ["Apparatus > Units", "Unused placeholder. Dropped with the Apparatus menu unless asked later."],
          ["Per-kit expiration warning days", "Operator chose one department number for now (December 24, 2026). Add a kit override only if it is needed."],
        ]}
        striped
      />
    </Stack>
  );
}

export default function Plan() {
  const theme = useHostTheme();
  const tabs = ["Start here", "Stage 0", "Stage 1 — Foundation", "Stage 2 — Controlled Substances", "Stage 3 — Inspections", "Stage 4 — Supplies", "Stage 5 — PPE", "Stage 6 — Journal and due list", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Start here");
  const stageFor: Record<string, string> = {
    "Stage 0": "0",
    "Stage 1 — Foundation": "1",
    "Stage 2 — Controlled Substances": "2",
    "Stage 3 — Inspections": "3",
    "Stage 4 — Supplies": "4",
    "Stage 5 — PPE": "5",
    "Stage 6 — Journal and due list": "6",
  };
  const st = stages.find((s) => s.id === stageFor[tab]);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 29, 2026 (Chicago) · Next: sprint C0 then C-1 click-check for 2.5 · Kankakee sprint (docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx): 2.5 flow changes → C0, 4.1 → C1, 5.1 and 4.2 → C2, 6.1 and 6.2 → C3 · Earlier: December 24, 2026 evening (Chicago) · 2.5 sealed kits built (no schema) · Next: operator reviews the 2.5 flow, then changes and final click-check · Branch features/worktree-3</Text>
        <H1>Fire Ultimate — Logistics module plan</H1>
      </Stack>
      <Callout tone="success" title="Stage 2, 3.3 and 3.4 passed; 2.5 sealed kits built">
        Stages 1, 2, 3.1 to 3.6 passed click-check. 2.5 sealed kits (seal settings, Open and Reseal, seal row on rig checks, expirations) is built with no schema change. Next: the 2.5 click-check on staging.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && <StartHere />}
      {st && (
        <Stack gap={10}>
          <H2>{st.name}</H2>
          <Text tone="secondary">{st.summary}</Text>
          {st.steps.map((s) => <StepCard key={s.n} s={s} />)}
        </Stack>
      )}
      {tab === "Decisions" && <DecisionsTab />}
      {tab === "Data safety" && <Safety />}
      {tab === "Parked & future" && <Parked />}
    </Stack>
  );
}
