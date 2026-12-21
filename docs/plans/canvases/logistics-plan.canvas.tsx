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
    summary: "Add the Logistics menu and permission keys, then Assets, then a hashed member PIN. Schema and auth wait for approval.",
    steps: [
      { n: "1.1", title: "Logistics menu group, permission keys, move Checklists", status: "Next",
        problem: "Readiness work is split across Apparatus, File Center, and unused placeholders. There is no Logistics group and no controlled-substance sign permission.",
        why: "Crews need one place for Checks, Controlled Substances, Assets, Supplies, PPE, Journal, and Checklists. Permission keys must exist before later screens can hide or allow those pages.",
        fix: "Add a top-level Logistics menu group in src/appData.ts with Checks, Controlled Substances, Assets, Supplies, PPE, Journal, and Checklists (moved from File Center). Add logistics.view, controlled.sign, controlled.manage, supplies.manage, and ppe.manage, plus server permission mapping. Apparatus > Inspections stays where it is. No schema. No auth change.",
        who: "Agent (hold released December 17, 2026 evening); operator click-checks on cifpdil staging after merge.",
        done: "The Logistics group appears with those items, Checklists opens from Logistics, File Center no longer holds Checklists, and each new key is mapped on the server. Lint, build, and module tests pass.",
        files: "First: merge the latest origin/staging/staging-checks into features/worktree-3 so menu and permission files match staging. Then src/appData.ts (MAIN_MENUS: new Logistics group; move the Checklists submenu out of File Center), server/auth/accessCatalog.mjs (ACCESS_KEYS: logistics.view, controlled.sign, controlled.manage, supplies.manage, ppe.manage), server/auth/permissions.mjs (permissionForRequest mapping), scripts/check-access-keys.mjs (runs in npm test). Placeholder items (Checks, Controlled Substances, Assets, Supplies, PPE, Journal) use isBuilt false.",
        checks: `${VERIFY}. Operator on https://cifpdil.staging.fireultimate.app after merge to staging/staging-checks: 1) Sign in as an admin. 2) The left menu shows Logistics with seven items. 3) Logistics > Checklists opens the same checklists as before. 4) File Center no longer lists Checklists. 5) Admin Functions > Manage Groups shows the five new permission keys when editing a group's access.`,
        gate: "None. No schema, no auth." },
      { n: "1.2", title: "Asset model, migrate Kits, Assets UI (schema approval)", status: "New",
        problem: "Kits exist, but there is no Asset record for things with contents to check, such as Drug Box 1, a jump bag, or an RIT pack.",
        why: "Controlled lots live only in drug-box assets. Inspections and supplies also need a tenant-scoped asset that is assigned to an apparatus or a station.",
        fix: "Add an Asset model: name, type, serial, assigned apparatus or station, status, details. Every row has tenantId. Move existing Kit rows into Asset without losing any. Build Logistics > Assets list and editor. Apparatus and stations stay name references from DepartmentDetails.payloadJson, the same way Equipment.locationRef already works. Needs schema approval before any migration.",
        who: "Operator approves the schema; agent builds; operator applies the migration on staging after a backup.",
        done: "Every former Kit is an Asset with the same contents, the Assets screen lists and edits them, and a second tenant cannot see the first tenant's assets.",
        files: "prisma/schema.prisma (Asset, after approval), new migration that copies Kit rows, Kit API routes, new src/pages/logistics/AssetsPage.tsx.",
        checks: `${VERIFY}. Before migrating: count Kit rows per tenant; after: Asset counts match. Neon backup branch backup-YYYY-MM-DD-logistics-assets first.`,
        gate: "Schema approval." },
      { n: "1.3", title: "Member PIN: hashed, lockout, self-set, admin reset (auth approval)", status: "New",
        problem: "No PIN is stored or checked today. File Center checklists ask for a PIN, but the server only checks that the box is not empty. Apparatus inspections record only a typed name.",
        why: "Controlled Substances needs two people to sign with a secret each person sets. A typed name is not a signature.",
        fix: "Each member sets a 4 to 6 digit PIN from their own profile. Store only a hash. Lock after repeated wrong tries. Admins can reset a PIN and never see it. Add a server verify-PIN check used only for signing. The PIN never goes into payloadJson or the browser. The same check replaces the File Center checklist PIN box. This is an auth change and needs approval first. Do not put personnel fields on a new table without asking; person fields stay in Personnel Management.",
        who: "Operator approves the auth change; agent builds.",
        done: "A member can set and use a PIN, an admin can reset it, wrong tries lock, the raw PIN is never stored, and the File Center checklist PIN is actually verified.",
        files: "prisma/schema.prisma (PIN hash and lockout fields, after approval), new server/auth/pin.mjs (hash with a slow hash such as scrypt or bcrypt), checklist submit route, profile page.",
        checks: `${VERIFY}. Add node --test: wrong PIN x5 locks; correct PIN verifies; hash never equals the PIN. Payroll 2.1 may reuse this PIN for the time clock.`,
        gate: "Auth approval and schema approval." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Controlled Substances (top priority)",
    summary: "Count checks, two-person PIN sign-off, append-only events, and DEA-style reports. Drugs live only in drug-box assets.",
    steps: [
      { n: "2.1", title: "Drug list, lots, append-only events, signatures (schema approval)", status: "New",
        problem: "There is no controlled-drug list, lot, event ledger, or signature record.",
        why: "Narcotics records must be tenant-scoped, never hard-deleted, and must survive a later recount. Expirations are tracked per lot.",
        fix: "Add a drug list (name, concentration, unit, DEA schedule); ControlledLot (drug, lot #, expiration, drug-box asset); ControlledEvent as append-only ledger rows (mistakes get a reversing entry, never an edit or delete); ControlledSignature (event, user, time, method). The PIN itself is never stored here. Needs schema approval.",
        who: "Operator approves schema; agent builds.",
        done: "Tables exist, every read and write is tenant-scoped, and a test proves an event cannot be updated or deleted." },
      { n: "2.2", title: "Phone-friendly count check with tag, two-PIN sign-off, discrepancy flow",
        problem: "There is no count check that compares vial counts and the seal tag with the last check, and no two-person sign-off.",
        why: "A missing vial or a changed tag must be caught on the apparatus, on a phone, by two licensed signers.",
        fix: "Pick the drug box. Enter vial counts per drug and the current tag number and color, with the last check's tag shown. Two signers enter PINs. The server checks each signer's EMS license level and controlled.sign permission. On a mismatch: both signers write an explanation, the record is flagged, and an alert goes out through existing Notifications. Crew screen must work on a phone. Settle count frequency, starting drug list, and tag colors before this step is built.",
        who: "Agent; operator click-checks on cifpdil staging, including a phone-width window.",
        done: "A matching count saves with two signatures. A mismatch requires two explanations, flags the record, and sends the alert. The PIN is never stored on the signature." },
      { n: "2.3", title: "Receive, restock, transfer, administer, waste, dispose events",
        problem: "Counts alone do not explain how a vial left or entered a box.",
        why: "Chain of custody needs receive, restock, transfer between boxes, administer, waste, and expire/dispose, each with two signatures.",
        fix: "Each event type appends ledger rows and updates on-hand by lot. Two signatures required. Administer stays unlinked to EMS charts in version 1 (parked).",
        who: "Agent; operator click-check.",
        done: "Each event type writes an append-only row, on-hand matches the ledger, and a correction is a reversing entry." },
      { n: "2.4", title: "Audit reports and print/export",
        problem: "There is no on-hand, expiration, or event report for a DEA-style audit.",
        why: "An auditor needs on-hand by box and lot, upcoming expirations, and an event log by date, box, and user.",
        fix: "Build those reports and a print/export. Times in 24-hour format.",
        who: "Agent; operator click-check.",
        done: "Each report is tenant-scoped and prints or exports the filtered rows." },
    ],
  },
  {
    id: "3", name: "Stage 3 — Customizable apparatus inspections and Assets in inspections",
    summary: "Named templates, per-apparatus copies, and asset content checks. Apparatus > Inspections stays in its current menu.",
    steps: [
      { n: "3.1", title: "Multiple apparatus templates; rename seeded template",
        problem: "Every department has one seeded template named Engine / Truck Apparatus Inspection.",
        why: "An ambulance inspection is not an engine inspection. Old submissions must keep the wording they were filled with.",
        fix: "Allow multiple apparatus templates. Rename the seeded template to Default Engine Inspection for every department, keeping saved versions. Old inspections stay readable through their saved template version.",
        who: "Agent. Schema change only if a new column is required, and only after approval.",
        done: "Each department still has its saved versions, the default name is Default Engine Inspection, and an old inspection still opens with its original wording." },
      { n: "3.2", title: "Template editor and per-template header readings",
        problem: "The server forces mileage, engine hours, and pump hours on every inspection. Admins cannot pick item types beyond today's checklist types for apparatus.",
        why: "An Ambulance template can drop pump hours. Items need OK/X/O/N/A, a fuel-style level, a pick-from-list, and Equipment List or Asset items.",
        fix: "Adapt ChecklistTemplateBuilder: sections, items, and those item types. Each template chooses which header readings it shows and which are required (mileage, engine hours, pump hours, generator hours, aerial hours). The server stops forcing today's three readings on every inspection and enforces the template's own list. Default Engine Inspection keeps today's required readings. Header layout stays as it is today.",
        who: "Agent; operator approves if a schema change is needed.",
        done: "An Ambulance template can save without pump hours. Default Engine Inspection still requires officer, station, mileage, engine hours, and pump hours." },
      { n: "3.3", title: "Per-apparatus inspection copy and New Inspection flow",
        problem: "Every apparatus uses the same inspection. Results only allow OK | X | O | NA.",
        why: "Each apparatus gets its own copy of a template, which the admin can then edit. New Inspection must ask for the apparatus first.",
        fix: "Start an apparatus inspection from a template, then edit that copy. New Inspection asks for the apparatus and loads its inspection. Expand the results format to hold level and select values. A Fail or X still creates a maintenance record.",
        who: "Agent; operator click-check.",
        done: "Picking an apparatus loads that apparatus's inspection. Level and select answers save. A Fail or X still creates maintenance." },
      { n: "3.4", title: "Asset content checks",
        problem: "An inspection can point at Equipment List items, but it cannot check an asset's contents (quantity and expiration).",
        why: "Drug boxes, jump bags, and RIT packs are assets. Their contents need a check on the apparatus.",
        fix: "Asset content checks using the existing checklist item types: quantity and expiration per item. Equipment List stays the list of single tools. Both assets and equipment can be picked as inspection items.",
        who: "Agent; operator click-check.",
        done: "An inspection item can be an Asset, and the check records quantity and expiration for its contents." },
      { n: "3.5", title: "Bulk test entry: hose, SCBA flow tests, and bottle hydro (FirstDue notes P2-28, P2-29)", status: "New",
        problem: "Annual hose testing, SCBA flow testing, and cylinder hydrostatic tests are entered one item at a time, if at all.",
        why: "When 30 sections of hose are tested on one day, the crew should check all 30 and enter the result once.",
        fix: "1) On Equipment List and Assets, select many items (filter by type: hose, SCBA, cylinder). 2) One form: test type (hose service test, SCBA flow test, hydrostatic test), pass or fail, test date, tested by, vendor, note. Individual items can be switched to fail before saving. 3) Saving writes one maintenance record per item, so each item keeps its own history and next-due date. 4) The existing Maintenance compliance view (grouped by NFPA standard, such as 1962 for hose and 1852 for SCBA) shows the results. 5) Next-due dates feed the Analytics 'expiring soon' report (Analytics plan 4.3).",
        who: "Agent; operator click-check.",
        done: "Selecting 30 hose sections and entering one passed test creates 30 dated records; failing two of them marks only those two out of service.",
        files: "src/pages/maintenance/EquipmentListPage.tsx, server/modules/maintenance.mjs, Assets screens from 1.2.",
        checks: `${VERIFY}. Staging: bulk-test 3 hose items on cifpdil, then open each item's history.`,
        gate: "No schema if results fit MaintenanceRecord.detailsJson; otherwise approve first. Assets part depends on 1.2." },
    ],
  },
  {
    id: "4", name: "Stage 4 — Supplies",
    summary: "Station, cleaning, and non-controlled EMS supplies, with par levels, lots, and reorder alerts.",
    steps: [
      { n: "4.1", title: "Supply items, lots, ledger, checks, reorder and expiration alerts",
        problem: "File Center has a Medical Supplies placeholder that was never built. Parts already have a stock ledger, but supplies do not.",
        why: "Crews need minimum (par) levels, lots with expirations at a station or asset, and alerts before a supply runs out or expires.",
        fix: "Supply items (category, unit, par/min level, vendor), lots with expiration at a station or asset, and a transaction ledger that follows the PartTransaction pattern (quantity on hand is the sum of transactions). Add a supplies check flow, reorder and expiration alerts, and usage reports. Replace the Medical Supplies placeholder. Needs schema approval.",
        who: "Operator approves schema; agent builds; operator click-check.",
        done: "A supply with a lot can be received, used, and counted. Reorder and expiration alerts fire. Medical Supplies placeholder is gone." },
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
    summary: "Gear items per member, events, retirement, and due alerts. PPE links to the user record.",
    steps: [
      { n: "5.1", title: "PPE items, events, retirement, due alerts",
        problem: "There is no gear record with serial numbers, retirement date, inspections, cleaning, exposure, or repairs.",
        why: "PPE is tracked per member. The 10-year retirement date should be calculated. Exposure records link to an incident.",
        fix: "PPE items per member: type, manufacturer, model, serial, size, manufacture and in-service dates, retirement date calculated automatically. Events: routine and advanced inspection, cleaning, exposure (linked to an incident), repair, out of service. Configurable due intervals and alerts. No new person fields in Personnel Management without asking. Settle default inspection and cleaning intervals before build. Needs schema approval.",
        who: "Operator approves schema and intervals; agent builds.",
        done: "A member's gear shows serial, retirement date, events, and due alerts. Exposure can link to an incident. No new person fields were added." },
    ],
  },
  {
    id: "6", name: "Stage 6 — Journal and Checks hub",
    summary: "Station and apparatus journal, plus a phone-friendly list of what is due.",
    steps: [
      { n: "6.1", title: "Journal: manual entries plus automatic activity feed",
        problem: "File Center has a Daily Logs placeholder that was never built. Checks and narcotics events do not appear in one station log.",
        why: "A station needs handwritten-style entries and an automatic feed of checks, failures, and narcotics events.",
        fix: "Manual journal entries by station or apparatus, plus an automatic feed. Replace the Daily Logs placeholder. Photo uploads wait until file storage exists. Needs schema approval if a new table is required.",
        who: "Agent; operator click-check.",
        done: "A station can add a manual entry, and a completed check or narcotics event appears in the feed. Daily Logs placeholder is gone." },
      { n: "6.2", title: "Logistics > Checks: per-station due list",
        problem: "There is no one screen that shows what is due at a station.",
        why: "Crews on a phone need apparatus inspections, asset checks, narcotics count, supplies, and PPE that are due, with alert counts.",
        fix: "Logistics > Checks: a per-station, phone-friendly list of what is due, with alert counts. Built after the earlier stages so the due list has real records to show.",
        who: "Agent; operator click-checks on cifpdil staging, including a phone-width window.",
        done: "A station sees due inspections, asset checks, narcotics count, supplies, and PPE, with alert counts, on a narrow screen." },
    ],
  },
];

const decided = [
  ["Before 2026-12-16", "Menu", "New top-level Logistics group: Checks, Controlled Substances, Assets, Supplies, PPE, Journal, Checklists (moved from File Center). Apparatus > Inspections stays where it is and uses editable templates.", "1.1, 3"],
  ["Before 2026-12-16", "Assets", "Assets are things with contents to check. Existing Kits become Assets. An asset is assigned to an apparatus or a station. Equipment List stays the list of single tools. Both can be inspection items.", "1.2, 3.4"],
  ["Before 2026-12-16", "Controlled Substances", "Version 1: count check plus receive, restock, transfer, administer, waste, expire/dispose. Expirations per lot. Drugs stored only in drug-box assets. Both signers need an EMS license level on file and the new sign permission. A mismatch needs a written explanation from both signers, flags the record, and sends a notification.", "2"],
  ["Before 2026-12-16", "PIN", "Each member sets their own 4 to 6 digit PIN. Stored only as a hash. Admins can reset it and never see it. Auth change; approval required. PIN never goes in payloadJson or the browser.", "1.3"],
  ["Before 2026-12-16", "Supplies", "Station and cleaning supplies plus non-controlled EMS supplies: par levels, lots with expirations, reorder alerts.", "4"],
  ["Before 2026-12-16", "PPE", "Gear with serial numbers, 10-year retirement, routine and advanced inspections, cleaning and exposure (linked to an incident), and repair history. Linked to the user record. Ask before adding Personnel Management fields.", "5"],
  ["Before 2026-12-16", "Journal", "Manual station/apparatus entries plus an automatic activity feed.", "6.1"],
  ["2026-12-14", "Inspections", "Admin builds named templates. Item types: OK/X/O/N/A, fuel-style level, pick-from-list, Equipment List or Asset items. Each apparatus gets its own editable copy. New Inspection picks the apparatus first. Each template chooses which header readings it shows and which are required. Current template saved as Default Engine Inspection.", "3"],
  ["Before 2026-12-16", "Order", "Shared foundation, then Controlled Substances, then inspections and Assets, then Supplies, then PPE, then Journal and the Checks hub.", "1–6"],
  ["Before 2026-12-16", "Phones", "Web first. Crew screens (Checks, running an inspection, narcotics count) must work on a phone.", "2.2, 3, 6.2"],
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
];

const stillOpen = [
  ["Narcotics count", "How often is the count required (each shift or daily, per box)? What is the starting drug list (Fentanyl, Ketamine, Morphine, Versed)? What are the tag color choices?"],
  ["PPE intervals", "What are the default PPE inspection and cleaning intervals?"],
  ["Photos", "Photo uploads for journal and inspections wait for Shared foundations Stage 1 (file storage)."],
  ["Schema / auth", "Stage 1.2 Assets, Stage 1.3 PIN, Stage 2.1 narcotics models, and later new tables each need explicit approval before build."],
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
      <Callout tone="info" title="Next: Stage 1.1 (hold released December 17 evening)">
        Merge the latest staging/staging-checks into features/worktree-3, then add the Logistics menu group and permission keys and move Checklists. No schema and no auth.
      </Callout>
      <Callout tone="warning" title="Hard rules">
        Click tests only on cifpdil staging. Tenant isolation on every read and write. 24-hour time. No secrets in payloadJson. Demo tenant stays. No schema, migration, or auth without approval. Narcotics records are never hard-deleted. Migrations only add tables or columns.
      </Callout>
      <H2>What this plan copies</H2>
      <Text>The plan copies what PSTrax does, not its layout: a Checks hub, sectioned inspections, PPE per member, Assets and Supplies with expirations and reorder alerts, Controlled Substances with dual sign-off and an uneditable chain of custody, and a Journal.</Text>
      <Grid columns={2} gap={14}>
        <Card>
          <CardHeader>Already in the app</CardHeader>
          <CardBody>
            <Stack gap={6}>
              <Text size="small">Checklist templates are versioned, so old submissions keep their wording.</Text>
              <Text size="small">The apparatus inspection is seeded from DEFAULT_INSPECTION_SECTIONS. Results today are OK, X, O, or NA.</Text>
              <Text size="small">Part and PartTransaction already sum stock and keep a reorder level. Supplies and controlled lots reuse that pattern.</Text>
              <Text size="small">PersonnelDetails.emsLevel already exists for narcotics signer license checks.</Text>
            </Stack>
          </CardBody>
        </Card>
        <Card>
          <CardHeader>Not in the app yet</CardHeader>
          <CardBody>
            <Stack gap={6}>
              <Text size="small">No PIN is stored or checked. File Center PIN boxes only test that something was typed.</Text>
              <Text size="small">Apparatus and stations live in DepartmentDetails.payloadJson, not their own tables. Assets and drug boxes will point at them by name.</Text>
              <Text size="small">File Center Daily Logs and Medical Supplies are placeholders.</Text>
              <Text size="small">There is no installable phone app. Crew screens still need to work on a narrow browser.</Text>
            </Stack>
          </CardBody>
        </Card>
      </Grid>
      <H2>Logistics menu</H2>
      <Table
        headers={["Item", "Purpose"]}
        rows={[
          ["Checks", "Per-station list of what is due"],
          ["Controlled Substances", "Counts, events, two-person PIN sign-off, reports"],
          ["Assets", "Drug boxes, jump bags, RIT packs; contents to check"],
          ["Supplies", "Par levels, lots, reorder and expiration alerts"],
          ["PPE", "Gear per member, events, retirement"],
          ["Journal", "Manual entries and automatic activity feed"],
          ["Checklists", "Moved here from File Center"],
        ]}
        striped
      />
      <H2>Build order</H2>
      <Table
        headers={["Stage", "Purpose", "Schema or auth?"]}
        rows={[
          ["0 — Plan setup", "Handoff, canvas, README, task-2 note", "None. Done."],
          ["1 — Foundation", "Menu and keys, then Assets, then PIN", "1.1 none. 1.2 schema. 1.3 auth."],
          ["2 — Controlled Substances", "Models, count check, events, reports", "2.1 schema. Later steps use the PIN."],
          ["3 — Inspections and Assets", "Templates, per-apparatus copies, asset checks", "Approve first if a new column is required."],
          ["4 — Supplies", "Items, lots, ledger, alerts", "Schema approval before tables."],
          ["5 — PPE", "Items, events, retirement, alerts", "Schema approval before tables."],
          ["6 — Journal and Checks", "Journal feed, then the due list", "Schema approval if a new table is required."],
        ]}
      />
      <H3>How the pieces connect</H3>
      <Table
        headers={["From", "To", "Rule"]}
        rows={[
          ["Inspection template", "Apparatus inspection copy", "Each apparatus gets its own editable copy"],
          ["Asset", "Apparatus or station", "Assigned by name, like Equipment.locationRef"],
          ["Asset and Equipment List item", "Inspection", "Both can be picked as inspection items"],
          ["Drug-box asset", "Controlled lots and events", "Drugs stored only in drug-box assets; ledger is append-only"],
          ["Supply lots", "Station or asset", "On-hand is the sum of transactions"],
          ["Checks hub", "Inspections, narcotics, PPE, supplies", "Shows what is due at the station"],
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
          ["No schema in Stage 1.1", "Menu and permission keys only. Assets and PIN wait."],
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
        ]}
        striped
      />
    </Stack>
  );
}

export default function Plan() {
  const theme = useHostTheme();
  const tabs = ["Start here", "Stage 0", "Stage 1 — Foundation", "Stage 2 — Controlled Substances", "Stage 3 — Inspections", "Stage 4 — Supplies", "Stage 5 — PPE", "Stage 6 — Journal and Checks", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Start here");
  const stageFor: Record<string, string> = {
    "Stage 0": "0",
    "Stage 1 — Foundation": "1",
    "Stage 2 — Controlled Substances": "2",
    "Stage 3 — Inspections": "3",
    "Stage 4 — Supplies": "4",
    "Stage 5 — PPE": "5",
    "Stage 6 — Journal and Checks": "6",
  };
  const st = stages.find((s) => s.id === stageFor[tab]);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 20, 2026 (Chicago) · FirstDue notes added (3.5 bulk tests, 4.2 restock) · Branch features/worktree-3 · Stage 0 done · Next is Stage 1.1</Text>
        <H1>Fire Ultimate — Logistics module plan</H1>
      </Stack>
      <Callout tone="success" title="Stage 0 is done; Stage 1.1 is Next">
        Planning review closed December 17 evening and the hold is released. Stage 1.1 is menu and permission keys only: no schema, no auth. Merge latest staging/staging-checks first.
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
