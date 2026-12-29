import {
  Callout, Card, CardBody, CardHeader, Divider, H1, H2, H3,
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

const VERIFY = "cd /Users/jeremywichtner/CursorProjects/FireUltimate-V1.0.0.0 && npm run lint && npm run build && npm test";
const NOTES = "docs/meetings/2026-12-17-firstdue-demo-notes.md";

const stages: StageDef[] = [
  {
    id: "0", name: "Stage 0 — Planning only",
    summary: `Fire Prevention already has Properties, Pre-Plans, and Inspections (src/pages/prevention/, server/modules/prevention*.mjs). This plan adds the FirstDue meeting ideas (${NOTES}).`,
    steps: [
      { n: "0.1", title: "Record the FirstDue notes and open this plan", status: "Done",
        problem: "Pre-plan and inspection ideas from the meeting had no plan.",
        why: "Quick pre-plan, full pre-plan, and inspections are separate menu items that SuperAdmin can switch on or off per department.",
        fix: "This canvas, created December 20, 2026.",
        who: "Agent.",
        done: "Plan exists and is listed in docs/plans/canvases/README.md.",
        gate: "None." },
      { n: "0.2", title: "Operator answers Still open", status: "Next",
        problem: "Which marker types make the quick pre-plan, how the organizer works, and the code list for failed items are not decided.",
        why: "Stage 1 and Stage 4 depend on those answers.",
        fix: "Operator answers the Still open table. If possible, get a FirstDue screenshot of the pre-plan organizer.",
        who: "Operator.",
        done: "Rows marked 'before 1.1' and 'before 3.1' are answered.",
        gate: "None." },
    ],
  },
  {
    id: "1", name: "Stage 1 — Quick pre-plan",
    summary: "From the notes (P1-3): the quick pre-plan sits with CAD and map view. SuperAdmin can switch it separately from the full Fire Prevention pre-plan. Colored zones, a strip of quick markers, and friendlier marker popups. Built from the existing map markers and geofences.",
    steps: [
      { n: "1.1", title: "Quick marker strip on the map and the call screen (P1-3)", status: "New",
        problem: "Map markers exist (MapMarker types include hydrant, FDC, Knox, hazard, preplan), but there is no one-line summary of a building's key markers.",
        why: "In the FirstDue screenshot, a strip of icons (pre-plan, premise note, hazmat, warning, access, contact, Knox, FDC, FACP, shutoff locations) shows at the top of the map for the address, with attached documents and a one-line building summary.",
        fix: "1) For the call address or a selected property: a horizontal strip of icon tiles for each marker linked to that property or within its geofence. 2) Below it, attached documents (pre-plan files). 3) One-line summary: occupancy name, construction type, access problems, Knox location, needed fire flow, risk score (fields from the property and pre-plan). 4) Show on Map View, the display board call map (src/pages/displays/CallMap.tsx), and later the phone call screen. Marker icons follow the backlog plan 4.1 icon library (Still open which plan builds it).",
        who: "Agent; operator click-check.",
        done: "Opening a test property on cifpdil staging shows the strip, documents, and summary; a call at that address shows the same on the call map.",
        files: "src/pages/maps/MapViewPage.tsx, src/pages/displays/CallMap.tsx, src/pages/prevention/PropertyScreen.tsx, server/modules/maps.mjs.",
        checks: `${VERIFY}. node --test: markers for another tenant never appear.`,
        gate: "Marker list from 0.2. No schema expected." },
      { n: "1.2", title: "Friendlier marker popup (P1-3)", status: "New",
        problem: "Marker popups show raw fields.",
        why: "The FirstDue FDC popup shows type, last test date, address link, and a photo; the Alarm Panel popup shows panel type, location, annunciator location, code, and a photo.",
        fix: "Per marker type, a short field list (for example FDC: type, last test date; Alarm panel: type, location, annunciator location, code) and a photo thumbnail. Address links to the property. Fields per type are set by an admin on Map Markers.",
        who: "Agent; operator click-check.",
        done: "Clicking an FDC marker shows its type, test date, photo, and property link.",
        files: "src/pages/maps/MapCanvas.tsx, src/pages/maps/MapMarkersPage.tsx.",
        checks: `${VERIFY}.`,
        gate: "Photos depend on Shared foundations Stage 1." },
      { n: "1.3", title: "Colored zones: sprinkler zones and pre-planned attack zones (P1-3)", status: "New",
        problem: "Geofences today are districts and stations (plus property and pre-plan links). There are no building zones.",
        why: "FirstDue draws colored zones for sprinkler zones, pre-planned attack zones, and similar, with a legend (Sprinkler Zones, Evac, Fireground, Ground).",
        fix: "New geofence kinds for zones inside a property: sprinkler zone, attack zone, evacuation area, fireground layout, plus admin-defined kinds, each with a color. Layer toggles and a legend on the map. Linked to the property and pre-plan.",
        who: "Agent; operator click-check.",
        done: "A sprinkler zone drawn on a test property shows in its color with a legend and can be hidden.",
        files: "src/pages/maps/GeofenceDraw.tsx, src/pages/maps/GeofenceLinkFields.tsx, server/modules/mapsGeometry.mjs.",
        checks: `${VERIFY}.`,
        gate: "No schema if kind is a free value on Geofence; otherwise approve first." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Quick add tickets and photos",
    summary: "From the notes (P1-5): crews add building facts on scene; someone enters them properly later.",
    steps: [
      { n: "2.1", title: "Quick add ticket in Pre-Plans (P1-5)", status: "New",
        problem: "There is no short 'enter this later' record for a building.",
        why: "Contact information, building size, and hazards learned on scene are lost if they wait for a full pre-plan.",
        fix: "Ticket record against an address or property: contact, building size, hazards, note, photos, who and when. Pre-Plans shows a 'Needs entry' list. Opening a ticket lets a prevention user copy its facts into the property or pre-plan and close it. Created from the desktop or the phone (phone plan 5.5).",
        who: "Operator approves schema; agent builds.",
        done: "A ticket created on staging shows under Needs entry and can be closed after its facts are copied.",
        files: "prisma/schema.prisma (ticket table, after approval), server/modules/preventionPrePlans.mjs, src/pages/prevention/PrePlansPage.tsx.",
        checks: `${VERIFY}. node --test for tenant scope.`,
        gate: "Schema approval." },
      { n: "2.2", title: "Photos and floor plans on pre-plans (P1-5, P1-7)", status: "New",
        problem: "Images are stored as base64 in JSON (src/pages/prevention/preventionUtils.ts) until file storage exists.",
        why: "Pre-plans need photos, floor plans per floor, and occupant lists (also used by the Command 360 Building tab).",
        fix: "Move pre-plan images and add floor plan files to the shared file store (Shared foundations Stage 1). Floor plans are tagged by floor. Occupant or tenant lists for high rises are a table on the pre-plan.",
        who: "Agent after Shared foundations Stage 1.",
        done: "A pre-plan holds two floor plans and an occupant list; the file downloads only for that tenant.",
        files: "src/pages/prevention/preventionUtils.ts, src/pages/prevention/PrePlanScreen.tsx, file storage helpers.",
        checks: `${VERIFY}.`,
        gate: "Depends on Shared foundations Stage 1." },
    ],
  },
  {
    id: "3", name: "Stage 3 — Inspection improvements",
    summary: "Failed items cite a code, reinspections keep the original number, and a contact log on the property.",
    steps: [
      { n: "3.1", title: "Failed item must cite a code (P1-10)", status: "New",
        problem: "Inspection checklist items are labels only (server/modules/preventionDefaults.mjs). A failed item has no code reference.",
        why: "From the notes: when an item fails, the inspector must cite the code, for example an IFC section.",
        fix: "1) Department code library (code book, section, short text), seeded with common IFC sections the operator approves. 2) Each template item may carry a default code. 3) When an item fails, a code is required (default filled, editable, pick from the library). 4) The code shows on the inspection report and letter.",
        who: "Agent; operator supplies the first code list.",
        done: "Failing an item without a code blocks completion; the report shows the cited section.",
        files: "server/modules/preventionInspections.mjs, server/modules/preventionDefaults.mjs, src/pages/prevention/InspectionScreen.tsx, template builder.",
        checks: `${VERIFY}.`,
        gate: "No schema if codes live in template itemsJson and department settings; otherwise approve." },
      { n: "3.2", title: "Reinspection number = original number plus -1, -2 (P2-11)", status: "New",
        problem: "A reinspection gets a new FPI-YY-#### number (nextInspectionNumber in server/modules/preventionInspections.mjs).",
        why: "From the notes: FirstDue keeps the original number with -1 behind it, which keeps the dashboard clean.",
        fix: "When a reinspection is created from a failed inspection, its number is the original number plus -1 (then -2 for the next). nextInspectionNumber ignores suffixed numbers when finding the highest. Existing reinspections keep their numbers. The Inspections list can group a reinspection under its original.",
        who: "Agent; operator click-check.",
        done: "Failing FPI-26-0012 with a reinspection date creates FPI-26-0012-1; the next new inspection is still FPI-26-0013.",
        files: "server/modules/preventionInspections.mjs, src/pages/prevention/InspectionsPage.tsx.",
        checks: `${VERIFY}. node --test for numbering with suffixed rows.`,
        gate: "No schema expected." },
      { n: "3.3", title: "Contact log on the property (P1-8)", status: "New",
        problem: "Property contacts have notes, but there is no dated log of past contacts at the address.",
        why: "From the notes: inspections have a log of previous contacts at the residence.",
        fix: "Dated log entries on the property (who, when, method, note), visible from the property and its inspections and pre-plans.",
        who: "Agent.",
        done: "An inspector adds a contact note and sees it on the next inspection at that property.",
        files: "src/pages/prevention/PropertyContactsTab.tsx, server/modules/prevention.mjs.",
        checks: `${VERIFY}.`,
        gate: "Schema approval if a log table is needed." },
      { n: "3.4", title: "New owner or contact from a NERIS report goes to review (P1-8)", status: "New",
        problem: "People and contacts added on a NERIS report never reach the property record.",
        why: "From the notes: if a NERIS report adds an owner or contact not on file, the inspection or pre-plan goes to a review status so someone confirms it, or it updates automatically.",
        fix: "When a NERIS report for an address with a property adds a person or contact not on the property, create a 'Review' item on the property. A prevention user accepts (adds the contact) or dismisses. Automatic update is a department setting, off by default (Still open).",
        who: "Agent; operator click-check.",
        done: "Adding an owner on a test NERIS report creates a review item on the matching property.",
        files: "NERIS draft save in server/neris-proxy.mjs (read only hook), server/modules/prevention.mjs.",
        checks: `${VERIFY}. NERIS export unchanged.`,
        gate: "Never changes the NERIS export. Schema approval if a review table is needed." },
    ],
  },
  {
    id: "4", name: "Stage 4 — Pre-plan and inspection organizer",
    summary: "From the notes (P1-6): the fire prevention lead assigns inspections and pre-plans to teams, apparatus, or individuals. Details still to be gathered.",
    steps: [
      { n: "4.1", title: "Assign inspections and pre-plans to teams, apparatus, or people (P1-6)", status: "New",
        problem: "Inspections store lead and other inspectors as text, plus station, shift, and unit. There is no team or assignment board.",
        why: "The prevention lead needs to hand out work and see what is overdue.",
        fix: "Organizer page: list of properties due for inspection or pre-plan (by last date and department interval), assign to a person, a Group, or an apparatus, set due dates, and track status. Assigned work shows on the assignee's dashboard and the phone (later). Final shape waits on the operator's FirstDue screenshots.",
        who: "Agent after 0.2.",
        done: "The prevention lead assigns 10 properties to Engine 1 and Engine 1's crew sees them as due.",
        files: "src/pages/prevention/, server/modules/preventionInspections.mjs, Groups (existing).",
        checks: `${VERIFY}.`,
        gate: "Needs organizer details (Still open). Schema approval likely." },
    ],
  },
  {
    id: "5", name: "Stage 5 — Property and NERIS sync",
    summary: "From the notes (P1-12): property facts fill NERIS, and NERIS fills the property, where the fields match.",
    steps: [
      { n: "5.1", title: "Fill NERIS fields from the property and the last inspection (P1-12)", status: "New",
        problem: "Property has square feet and occupancy type; pre-plans have stories and construction. NERIS asks for some of the same facts and they are typed again.",
        why: "From the notes: construction type, square feet, and similar should come from the property or a past inspection.",
        fix: "1) Map table: property and pre-plan fields to NERIS fields, checked against NERIS 1.5 (backlog plan 7.1). 2) When a NERIS report's address matches a property, fill the empty mapped fields and mark them 'from property'. 3) Person edits are never overwritten.",
        who: "Agent; operator approves the map table.",
        done: "A NERIS report at a test property shows its construction type and square feet filled from the property.",
        files: "src/pages/NerisReportFormPage.tsx, src/nerisMetadata.ts, server/modules/prevention.mjs.",
        checks: `${VERIFY}. NERIS export tests unchanged.`,
        gate: "Depends on backlog plan 7.1." },
    ],
  },
];

const decided = [
  ["2026-12-20", "Packages", "Quick pre-plan (Stage 1) is part of the basic package with CAD and map view. The full pre-plan, inspections, and organizer are the Fire Prevention package (Shared foundations Stage 4)."],
  ["2026-12-21", "Menu switches", "Named packages wait. SuperAdmin checkboxes turn each menu and submenu on or off, including Quick Pre-plan and the Fire Prevention pages (Shared foundations Stage 4)."],
  ["2026-12-20", "Quick add", "Crews create a quick add ticket on scene; someone enters it properly later. Photos can go to the ticket or straight into a pre-plan."],
  ["2026-12-20", "Failed items", "A failed inspection item needs a code reference (for example IFC)."],
  ["2026-12-20", "Reinspection numbers", "Reinspections use the original number with -1 behind it."],
];

const stillOpen = [
  ["Quick markers (before 1.1)", "Which marker types belong in the quick pre-plan strip? The FirstDue screenshot shows pre-plan, premise note, consideration, contact, Knox, FDC, FACP, shutoff, and location markers."],
  ["Who maintains quick markers (before 1.1)", "Crews, prevention staff, or both?"],
  ["Code list (before 3.1)", "Which code books (IFC year, NFPA, local ordinance)? Can the operator send the sections Kankakee cites most?"],
  ["Auto update from NERIS (before 3.4)", "Review first (suggested), or allow automatic update as a department setting?"],
  ["Organizer (before 4.1)", "Screenshots of the FirstDue pre-plan organizer if possible. Assign to Groups, apparatus, people, or all three?"],
  ["Box cards", "Command 360 1.4 may store box areas as geofences here. OK?"],
];

const dependsOn = [
  ["Shared foundations Stage 4", "Menu and submenu switches for Quick Pre-plan and Fire Prevention pages"],
  ["Shared foundations Stage 1", "Photos, floor plans, documents"],
  ["Backlog plan 4.1", "Marker icon library. Several plans name it, so build it once and point the others here."],
  ["Backlog plan 7.1", "NERIS 1.5 field names before 5.1"],
  ["Phone plan 5.5", "Quick add from the phone (uses 2.1)"],
  ["Command 360 Stage 3", "Uses floor plans and quick pre-plan data from here"],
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

export default function Plan() {
  const theme = useHostTheme();
  const tabs = ["Start here", ...stages.map((s) => `Stage ${s.id}`), "Decisions", "Data safety", "Parked & future"];
  const [tab, setTab] = useState<string>("Start here");
  const st = stages.find((s) => `Stage ${s.id}` === tab);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 29, 2026 (Chicago) · Kankakee sprint (docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx): Preview → B5; 1.2, 3.1 and 3.2 built for real in B5 · Earlier: December 21, 2026 (Chicago) · Menu switches noted · Branch feature/demo-modules (planning) · Planning only · Next is Stage 0.2 questions</Text>
        <H1>Fire Ultimate — Fire Prevention and pre-plans plan</H1>
      </Stack>
      <Callout tone="info" title="Next: Stage 0.2">
        Answer the Still open table. Steps 3.1 and 3.2 need no schema and are good early work once the code list is chosen.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={12}>
          <Text>Properties, Pre-Plans, and Inspections are already built. This plan adds the quick pre-plan, quick add tickets, inspection improvements, the organizer, and the property and NERIS sync.</Text>
          <Text size="small" tone="secondary">Source: {NOTES} (Part 1 bullets 3, 5, 6, 7, 8, 10, 12; Part 2 bullet 11).</Text>
          <H3>Needs these first</H3>
          <Table headers={["Plan and step", "Why"]} rows={dependsOn} striped />
          <Callout tone="warning" title="Hard rules">
            Click tests only on cifpdil staging. Tenant isolation. 24-hour time. No schema, migration, or auth without approval. Never change the NERIS export or overwrite a person's NERIS edit.
          </Callout>
        </Stack>
      )}
      {st && (
        <Stack gap={10}>
          <H2>{st.name}</H2>
          <Text tone="secondary">{st.summary}</Text>
          {st.steps.map((s) => <StepCard key={s.n} s={s} />)}
        </Stack>
      )}
      {tab === "Decisions" && (
        <Stack gap={12}>
          <H2>Decided</H2>
          <Table headers={["Date", "Topic", "Decision"]} rows={decided} striped />
          <H2>Still open</H2>
          <Table headers={["Topic", "Question"]} rows={stillOpen} striped />
        </Stack>
      )}
      {tab === "Data safety" && (
        <Table
          headers={["Rule", "What it means"]}
          rows={[
            ["Tenant isolation", "Properties, tickets, codes, zones, and files belong to one department."],
            ["Contacts", "Owner and contact phone numbers are personal data; show only to users with prevention or incident rights."],
            ["NERIS", "Fill empty fields only; person edits win. NERIS export unchanged unless approved."],
            ["Files", "Through the shared file store with tenant-prefixed keys; no base64 growth in JSON."],
            ["Schema", "Ticket, log, and organizer tables wait for approval. Neon backup branch first."],
            ["Staging", "Click tests on https://cifpdil.staging.fireultimate.app."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table
          headers={["Item", "Why it waits"]}
          rows={[
            ["Permits, smoke alarms, fire investigations", "Menu items exist but are not built (src/appData.ts). Not in the FirstDue notes."],
            ["Mutual-aid sharing of pre-plans", "Phone plan 5.3 and Shared foundations Stage 3."],
            ["Inspection exposures", "Health and wellness plan 1.3."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
