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
  gate?: string;
}

const NOTES = "docs/meetings/2026-12-17-firstdue-demo-notes.md";

const steps: Step[] = [
  { n: "0.1", title: "Record the meeting notes word for word", status: "Done",
    problem: "The FirstDue meeting notes existed only in chat.",
    why: "Later agents must be able to pull the exact wording when the operator does not remember the context.",
    fix: `Part 1 (December 18) and Part 2 (December 20) saved verbatim with screenshots in ${NOTES}. Bullets are cited as P1-1 to P1-12 and P2-1 to P2-37 (numbering only; the text is unchanged).`,
    who: "Agent.",
    done: "File committed on feature/demo-modules." },
  { n: "0.2", title: "Put every note into a plan", status: "Done",
    problem: "49 notes touched almost every area of the app.",
    why: "Each needs one owning plan and step so work is not lost or done twice.",
    fix: "Added to 7 existing canvases (Shared foundations, phone app, Logistics, Analytics, payroll, NEMSIS, backlog) and created 5 new ones (Command 360, Fire Prevention, Personnel and scheduling, AI assistant, Health and wellness). See the Every note tab.",
    who: "Agent, December 20, 2026.",
    done: "Every note has a plan and step on the Every note tab." },
  { n: "1.1", title: "Operator answers the key questions", status: "Done",
    problem: "Several foundations cannot be designed without operator decisions.",
    why: "Packages, eligibility mode, exposure privacy, voice calls, and the AI vendor block several plans each.",
    fix: "Answered December 21, 2026 (Chicago). SuperAdmin menu checkboxes for every main menu and submenu (custom packages later). Everyone moves to seat qualifications. Exposure types are a starting list admins can extend; read by the member, admins, people attached to that report, and a health/safety officer the admin grants. Twilio Voice and SFTP are OK. AI vendor is later; comparison kept on Shared foundations 9.1. Overlaps that several plans name live in Shared foundations and are built once; call-shift OT hiring and open-seat sign-up reminders stay two separate tools. Answers copied to the owning canvases.",
    who: "Operator answered; agent recorded.",
    done: "Rows answered and copied to the owning canvases." },
  { n: "1.2", title: "Confirm the order and assign worktrees", status: "Done",
    problem: "The Proposed order tab is a suggestion only.",
    why: "Several agents run on branches and worktrees at the same time; each needs a clear lane.",
    fix: "Operator approves or changes the waves and lanes. Agent updates each canvas's Next step and the README.",
    who: "Operator decides; agent records.",
    done: "Each worktree has its Next step written on its canvas." },
  { n: "1.3", title: "Send the missing screenshots", status: "New",
    problem: "Some features cannot be designed from notes alone.",
    why: "The operator offered or needs: Kankakee dry-erase command board, RED BOX example, ESO Insights reports, FirstDue personnel view, Shift Board, and pre-plan organizer.",
    fix: "Attach in chat; agent saves them under docs/meetings/assets/ and links them from the owning canvas.",
    who: "Operator.",
    done: "Screens saved and linked." },
];

const everyNote = [
  ["P1-1", "Command board (Command 360): drag units, PAR and IDLH timers, crews split, templates, box cards, to NERIS", "Command 360 (all stages); phone 5.4"],
  ["P1-2", "CAD by XML pull and SFTP feed for live updates", "Backlog 2.5"],
  ["P1-3", "Colored zones, quick marker strip, friendlier popups; quick pre-plan in basic package", "Fire Prevention 1.1 to 1.3; Shared foundations 4"],
  ["P1-4", "AI narrative fills NERIS and NEMSIS fields", "AI assistant 1.1, 1.2"],
  ["P1-5", "Quick add pre-plan ticket and photos from the phone", "Phone 5.5; Fire Prevention 2.1, 2.2; Shared foundations 1"],
  ["P1-6", "Pre-plan organizer: assign inspections and pre-plans", "Fire Prevention 4.1"],
  ["P1-7", "RED BOX replacement inside Command 360", "Command 360 3.1; Fire Prevention 2.2"],
  ["P1-8", "Inspection contact log; NERIS contacts go to review", "Fire Prevention 3.3, 3.4"],
  ["P1-9", "Procedure restock list", "NEMSIS 15.5; Logistics 4.2"],
  ["P1-10", "Failed inspection item needs a code (IFC)", "Fire Prevention 3.1"],
  ["P1-11", "Apparatus narrative and actions taken from the app", "Phone 5.6; backlog 7.1 (per-unit actions in NERIS 1.5)"],
  ["P1-12", "Property and NERIS sync (construction type, square feet)", "Fire Prevention 5.1"],
  ["P2-1", "AI assistant: voice narrative and field fill", "AI assistant 1.1, 1.2"],
  ["P2-2", "Default medication doses, admin ranges, confirm box", "NEMSIS 15.3"],
  ["P2-3", "Workflow rules by call type", "NEMSIS 15.6; Shared foundations 7"],
  ["P2-4", "Required Fields button on by default; admin-hidden stays hidden", "NEMSIS 15.2; Shared foundations 7"],
  ["P2-5", "One No Delay for all delay fields", "NEMSIS 15.1"],
  ["P2-6", "Workflows can require procedures", "NEMSIS 15.6"],
  ["P2-7", "CMS level (BLS, ALS1, ALS2) auto-assigned", "NEMSIS 15.4"],
  ["P2-8", "Exposures on EMS, inspection, NERIS, linked to personnel", "Health and wellness 1.1 to 1.3; Shared foundations 6"],
  ["P2-9", "FirstDue personnel view (screens needed)", "Personnel and scheduling 0.2, 1.1"],
  ["P2-10", "Exposures on Command 360", "Command 360 4.3; Health and wellness 1.4"],
  ["P2-11", "Reinspection number with -1", "Fire Prevention 3.2"],
  ["P2-12", "NERIS 1.5 compliance", "Backlog Stage 7"],
  ["P2-13", "AI QA on lock based on protocol", "AI assistant 2.1, 2.2"],
  ["P2-14", "Fields each QM review type may edit", "NEMSIS 16.1"],
  ["P2-15", "AI score and reviewer scores; awards later", "AI assistant 2.3; NEMSIS 16.2; Analytics parked"],
  ["P2-16", "Score card in Analytics", "Analytics 6.1"],
  ["P2-17", "Time off from the phone (very important)", "Phone 5.7; Personnel and scheduling 5.1"],
  ["P2-18", "Call shifts: robo call or text by qualification and group", "Personnel and scheduling 4.1; Shared foundations 8"],
  ["P2-19", "Qualifications revamp; one Personnel Management section", "Shared foundations 5; Personnel and scheduling 1.1, 2.1"],
  ["P2-20", "Apparatus assignments and split shifts easier", "Personnel and scheduling 2.3"],
  ["P2-21", "Smart call shift suggests moves", "Personnel and scheduling 4.2"],
  ["P2-22", "Minimum staffing", "Personnel and scheduling 2.2"],
  ["P2-23", "Shift Board", "Shared foundations 11.1 (Personnel 3.1, backlog 0.1 and 3.2, payroll 1.5 point there)"],
  ["P2-24", "Scheduling deputy and part-time violations", "Personnel and scheduling 3.2"],
  ["P2-25", "Members mark availability", "Personnel and scheduling 3.3"],
  ["P2-26", "Job Board and comp time", "Personnel and scheduling 4.3; payroll Still open"],
  ["P2-27", "Vacation bidding", "Personnel and scheduling 5.2"],
  ["P2-28", "Bulk hose and SCBA flow tests", "Logistics 3.5"],
  ["P2-29", "Bulk bottle hydro", "Logistics 3.5"],
  ["P2-30", "Health and wellness module", "Health and wellness 2.2; Shared foundations 6"],
  ["P2-31", "Ad hoc reports, templates, SFTP send, schedules, expiring items, auto-send", "Analytics 4.1, 4.3, 5.1, 5.2"],
  ["P2-32", "Pivot tables", "Analytics 4.2"],
  ["P2-33", "Embed reports on dashboards", "Analytics 3.2"],
  ["P2-34", "Prebuilt dashboards (EMS, Maintenance, Fire, Injuries, Inspections)", "Analytics 3.1"],
  ["P2-35", "Share dashboards to people and groups", "Analytics 3.3"],
  ["P2-36", "Forecaster: training vs results", "Analytics 6.2 (needs a Training module)"],
  ["P2-37", "FirstWatch as the model", "Analytics 6.2 and Still open"],
];

const buildFirst = [
  ["Shared 4 SuperAdmin menu switches", "Every department's main menus and submenus, and every new module", "4.1 decided: per-menu checkboxes now, custom packages later. 4.2 needs schema, auth, and the SuperAdmin menu under Admin Functions"],
  ["Shared 5 Person record and qualifications", "Personnel and scheduling, OT callouts, payroll rate, Command 360 crews, exposures, score cards", "5.1 field table now (no code); 5.2 seat qualifications for every department (schema). Operator goal: finish Shared foundations first where possible"],
  ["Shared 1 File storage", "Quick add photos, pre-plan floor plans, Command 360 building tab, Logistics photos, dispatch audio", "Amazon S3 decided December 22, 2026. Operator creates the private bucket. Schema approval. AWS BAA before any real patient file."],
  ["Shared 6 Exposure record", "EMS, NERIS, inspections, Command 360, PPE, Health and wellness", "Schema and privacy rule"],
  ["Shared 7 Field rules", "NEMSIS 15.2 and 15.6, NERIS conditional rules", "No schema expected"],
  ["Shared 8 Jobs and delivery", "Scheduled reports, OT callouts, sign-up reminders, retention", "Schema; voice and SFTP accounts"],
  ["Shared 10 Live updates", "Command 360, phone call screens, display board", "Approval"],
  ["Shared 9 AI service", "AI assistant only", "Later in the build. Vendor comparison is on 9.1 for review when it is time. BAA first"],
  ["Backlog 7.1 NERIS 1.5 check", "cifpdil live NERIS reporting, Command 360 4.2, Fire Prevention 5.1, phone 5.6", "Read-only research; do early"],
  ["Shared 11 Shift Board", "Personnel 3.1, backlog 0.1 and 3.2, payroll 1.5 command calendars", "One screen. Build when the first of those plans needs it, then mark the others pointing at it"],
];

const waves = [
  ["Wave 0 (now, no code)", "Operator answers Still open and sends screenshots. Agent: backlog 7.1 NERIS 1.5 check, Shared 5.1 person field table. Operator: call KANCOMM and ICOMM about a CAD feed (backlog 2.5)."],
  ["Wave 1 (quick wins, no schema)", "NEMSIS 15.1 No Delay, 15.2 Required Fields switch, 15.3 default doses (after 13.9 and 14.1). Fire Prevention 3.2 reinspection numbers and 3.1 code references. Backlog 7.2 if 7.1 finds must-fix items."],
  ["Wave 2 (foundations, need approvals)", "Shared 4 SuperAdmin menu switches, Shared 1 storage, Shared 5.2 seat qualifications, Shared 6 exposures, Shared 7 field rules, Shared 8 jobs, Shared 10 live updates, Shared 11 Shift Board when the first calendar plan needs it. Operator goal: finish Shared foundations first where possible. Build each just before its first user unless the operator changes the order. AI (Shared 9) stays later."],
  ["Wave 3 (features on foundations)", "Personnel hub and schedule revamp, Fire Prevention Stages 1, 2, 4, 5, Health and wellness, Analytics 3 to 5 (after Analytics 1 and 2), NEMSIS 15.4 to 16.2, Logistics 3.5."],
  ["Wave 4 (after the phone app works)", "Phone 5.4 to 5.7, Command 360, AI assistant (after BAA), vacation bidding, forecaster (after a Training module)."],
];

const lanes = [
  ["worktree2 · NEMSIS/compliance", "NEMSIS 13.9, 14.1, then Stages 15 and 16"],
  ["worktree3 · features/worktree-3", "Phone app Stage 1 (operator store accounts), Logistics, Shared foundations builds, Analytics"],
  ["V1.0.0.0 · feature/demo-modules", "Backlog 7 (NERIS 1.5), Fire Prevention plan, Personnel and scheduling planning, Shared 5.1 field table"],
  ["worktree-main · worktree/main", "SEO plan only (unchanged)"],
];

const overlaps = [
  ["Shift Board vs command calendars", "Personnel and scheduling 3.1, backlog 0.1 and 3.2, payroll 1.5", "Decided 2026-12-21: one dedicated screen on Shared foundations Stage 11. Build it when the first of those plans needs it, then point the other plans at the finished step."],
  ["OT callout vs open-seat reminders", "Personnel and scheduling 4.1, payroll 3.2", "Decided 2026-12-21: two separate tools. Reminders ask people to open the calendar and sign up. The OT callout (name will change) runs when minimum manning is not met, using qualifications, the hiring equalization list, and the department overtime rules."],
  ["Hourly rate location", "Payroll 1.2, Personnel hub 1.1", "Same field, shown on the hub. Shared person record (Stage 5) is the home."],
  ["Exposures", "Logistics 5.1 PPE exposure, Shared 6, NERIS 'exposures' (different meaning)", "One record on Shared foundations 6; screens say 'Personnel exposures'"],
  ["Map marker icons", "Backlog 4.1, Fire Prevention 1.1, phone 5.1 marker edits", "One icon library. Several plans name it, so it belongs with Shared foundations when built; the first plan that needs it builds it once and the others point there."],
  ["Required fields", "NEMSIS Stage 12 Edit Fields, CONDITIONAL_REQUIRED_FIELDS plan, Shared 7", "One rule format on Shared foundations 7"],
  ["Restock", "NEMSIS 15.5 builds the list, Logistics 4.2 posts it", "Split agreed in both plans"],
  ["Order decided 2026-12-16", "NEMSIS, phone app, Logistics, payroll, Analytics, dispatch audio", "New plans slot in by wave; operator may reorder. Starting plans and lanes are 1.2."],
];

const answers = [
  ["What is SFTP?", "Secure File Transfer Protocol. An encrypted way for one computer to put files into a folder on another computer, with a username and password or key. Think of a locked shared drop box between two systems. Nobody emails anything; the systems do it on a schedule."],
  ["What does 'CAD by XML pull and SFTP feed' mean?", "XML is a file format: structured text with labels, for example <Unit>E1</Unit><OnScene>14:32:05</OnScene>. The 911 center's CAD writes a file like that for each call and for each change. Either the CAD drops the files into an SFTP folder, or our server 'pulls' them by asking the CAD's web address every 30 to 60 seconds. Either way we receive every update (units added, times, notes, closing), not just the first email. It needs the 911 center's agreement and their CAD vendor's export, sometimes a fee and a VPN or IP allow list. Backlog 2.5 is the research step."],
  ["What does 'send reports via SFTP' mean in Analytics?", "A scheduled report is dropped automatically as a file into another organization's SFTP folder, for example a billing company, a city records system, or a state agency, instead of being emailed. Analytics 5.2."],
  ["What is a pivot table?", "A way to regroup a long list of rows into a summary grid you can rearrange by dragging. Example: 2,000 incident rows become a grid with stations down the side, months across the top, and the number of calls in each box. Swap in 'average response time' or 'call type' without anyone writing a new report."],
  ["How do pivot tables help Analytics?", "Officers answer new questions themselves (which station is busiest on weekends, which month has the most cardiac arrests) by moving fields around, then save the layout as a report or dashboard tile. Analytics 4.2."],
  ["What is FirstWatch?", "A third-party data analysis service many EMS and fire agencies use to watch CAD and ePCR data, measure performance, and compare trends. FirstDue appears to have modeled its built-in analytics on it. Analytics 6.2 uses the same idea for the forecaster."],
];

const decided = [
  ["2026-12-20", "Notes home", `${NOTES} is the single source for the FirstDue meeting. Plans cite bullets as P1-x and P2-x.`],
  ["2026-12-20", "Work first", "Work that affects several areas is planned on the Shared foundations canvas and done first (operator)."],
  ["2026-12-20", "Packages", "Quick pre-plan is in the basic package with CAD and map view; the full pre-plan is in the Fire Prevention package."],
  ["2026-12-20", "Command 360", "The command board feature is called Command 360."],
  ["2026-12-20", "Analytics", "Analytics is a major selling point at the officer and chief level."],
  ["2026-12-20", "Time off", "Time off from the phone is very important."],
  ["2026-12-21", "Menu switches", "Custom packages and pricing wait. For now Fire Ultimate HQ uses a SuperAdmin menu, under Admin Functions and visible only to superadmin, with a checkbox for every main menu and submenu per department. Unchecking Personnel hides Schedule, Certifications, Trades, and Notifications. Checking only Personnel > Notifications shows that submenu and not the other Personnel pages."],
  ["2026-12-21", "Seat qualifications", "Move every department to seat qualifications. Each department keeps a qualification list; qualifications sit on the person and on each apparatus seat. Today's logic already works this way but is hard-coded."],
  ["2026-12-21", "Exposure privacy", "By default the member and admins can read a member's exposures. A company officer, or anyone attached to that exposure report, can read that report. A health/safety officer can read when an admin grants that permission. Example types: back injury, needle stick, OPIM in the mouth, bed bugs. Admins can add more types."],
  ["2026-12-21", "Voice and SFTP", "OK to add Twilio Voice and an SFTP sender."],
  ["2026-12-21", "AI vendor", "Later in the build, not needed up front. Keep the vendor comparison on Shared foundations 9.1 so the operator can review it when it is time."],
  ["2026-12-21", "Shared work first", "If several plans name the same piece, it lives on Shared foundations and is built once. Goal: finish Shared foundations first where possible, unless something else must be built first. If a feature plan reaches a shared screen, build that screen then and point the other plans at the finished step. Priority can change; starting plans are chosen in 1.2."],
  ["2026-12-21", "Reminders vs OT callout", "Open-seat reminders and the OT callout are two separate tools. The current name 'call shifts' will be changed later."],
  ["2026-12-22", "File storage", "Amazon S3. Recorded on Shared foundations Stage 1. Operator creates the private bucket. AWS BAA before any real patient file."],
];

const stillOpen = [
  ["Order and lanes", "Approve or change the waves and worktree lanes. Operator is reviewing.", "This canvas 1.2"],
  ["Screenshots", "Kankakee command board, RED BOX, ESO Insights, FirstDue personnel view, Shift Board, pre-plan organizer", "This canvas 1.3"],
];

function StepCard({ s }: { s: Step }) {
  return (
    <Card collapsible defaultOpen={s.status === "Next" || s.status === "New"}>
      <CardHeader trailing={<Pill size="sm" active={s.status === "Next"}>{s.status ? `Step ${s.n} · ${s.status}` : `Step ${s.n}`}</Pill>}>{s.title}</CardHeader>
      <CardBody>
        <Stack gap={8}>
          <Text size="small"><Text as="span" weight="semibold">What is wrong: </Text>{s.problem}</Text>
          <Text size="small"><Text as="span" weight="semibold">Why it matters: </Text>{s.why}</Text>
          <Text size="small"><Text as="span" weight="semibold">The fix: </Text>{s.fix}</Text>
          <Divider />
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
  const tabs = ["Start here", "Steps", "Every note", "Build first", "Proposed order", "Overlaps", "Answers", "Decisions", "Data safety", "Parked & future"];
  const [tab, setTab] = useState<string>("Start here");
  return (
    <Stack gap={18} style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 29, 2026 (Chicago) · Kankakee sprint (docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx): 1.2 order and lanes answered by the sprint plan (December 29, 2026) · Earlier: December 22, 2026 (Chicago) · Branch feature/demo-modules · Planning only · Amazon S3 recorded for Shared foundations Stage 1 · Next is Step 1.2 order and lanes</Text>
        <H1>Fire Ultimate — FirstDue meeting intake and priorities</H1>
      </Stack>
      <Callout tone="info" title="Next: Step 1.2">
        Step 1.1 answers are recorded on the Decisions tab and on the owning canvases. Approve or change the Proposed order and worktree lanes. Nothing is built from this canvas; it routes work to the owning plans.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={12}>
          <Text>The operator met with FirstDue on December 17, 2026. All 49 notes are saved word for word in {NOTES}. This canvas shows where each note went, what must be built first because several plans need it, a proposed order, and plain answers to the operator's questions.</Text>
          <Table
            headers={["Plan", "What it got", "Canvas file"]}
            rows={[
              ["Shared foundations (updated)", "Stages 4 to 11: SuperAdmin menu switches, person record and seat qualifications, exposures, field rules, jobs and delivery, AI service, live updates, Shift Board", "shared-foundations-plan.canvas.tsx"],
              ["Phone response app (updated)", "5.4 Command 360 entry, 5.5 quick add, 5.6 unit narrative, 5.7 time off", "mobile-response-plan.canvas.tsx"],
              ["NEMSIS compliance (updated)", "Stage 15 chart speed-ups, Stage 16 QM extras", "nemsis-compliance-plan.canvas.tsx"],
              ["Analytics (updated)", "Stages 3 to 6: dashboards, report builder, pivots, schedules, score card, forecaster", "analytics-plan.canvas.tsx"],
              ["Logistics (updated)", "3.5 bulk tests, 4.2 restock posting", "logistics-plan.canvas.tsx"],
              ["Backlog (updated)", "2.5 CAD feed research, Stage 7 NERIS 1.5", "backlog-integration-plan.canvas.tsx"],
              ["Payroll (updated)", "Shift Board points at Shared foundations 11; sign-up reminders stay separate from OT callouts", "payroll-plan.canvas.tsx"],
              ["Command 360 (new)", "Command board", "command-360-plan.canvas.tsx"],
              ["Fire Prevention (new)", "Quick pre-plan, quick add, inspections, organizer, NERIS sync", "fire-prevention-plan.canvas.tsx"],
              ["Personnel and scheduling (new)", "Person hub, seat qualifications, Shift Board pointer, OT callouts, time off, bidding", "personnel-scheduling-plan.canvas.tsx"],
              ["AI assistant (new)", "Voice narrative, AI QA", "ai-assistant-plan.canvas.tsx"],
              ["Health and wellness (new)", "Exposures and the module", "health-wellness-plan.canvas.tsx"],
            ]}
            striped
          />
        </Stack>
      )}
      {tab === "Steps" && (
        <Stack gap={10}>
          <H2>Intake steps</H2>
          {steps.map((s) => <StepCard key={s.n} s={s} />)}
        </Stack>
      )}
      {tab === "Every note" && (
        <Stack gap={10}>
          <H2>Every note and where it went</H2>
          <Text size="small" tone="secondary">P1 = Part 1 (12 bullets), P2 = Part 2 (37 bullets), in the order written in {NOTES}. Summaries are short; the notes file has the exact words.</Text>
          <Table headers={["Note", "Summary", "Plan and step"]} rows={everyNote} striped />
        </Stack>
      )}
      {tab === "Build first" && (
        <Stack gap={10}>
          <H2>Work that several plans need (do first)</H2>
          <Table headers={["Foundation", "Needed by", "Gate"]} rows={buildFirst} striped />
        </Stack>
      )}
      {tab === "Proposed order" && (
        <Stack gap={12}>
          <H2>Proposed order (operator to approve)</H2>
          <Table headers={["Wave", "What"]} rows={waves} striped />
          <H3>Suggested worktree lanes</H3>
          <Table headers={["Worktree and branch", "Work"]} rows={lanes} striped />
          <Callout tone="warning" title="Two lanes edit Shared foundations">
            Before writing any shared canvas, pull the latest repo copy and merge other agents' changes (planning-canvas rule).
          </Callout>
        </Stack>
      )}
      {tab === "Overlaps" && (
        <Stack gap={10}>
          <H2>Overlaps to settle</H2>
          <Table headers={["Topic", "Where", "Proposal"]} rows={overlaps} striped />
        </Stack>
      )}
      {tab === "Answers" && (
        <Stack gap={10}>
          <H2>Answers to the operator's questions</H2>
          <Table headers={["Question", "Answer"]} rows={answers} striped />
        </Stack>
      )}
      {tab === "Decisions" && (
        <Stack gap={12}>
          <H2>Decided</H2>
          <Table headers={["Date", "Topic", "Decision"]} rows={decided} striped />
          <H2>Still open</H2>
          <Table headers={["Topic", "Question", "Recorded on"]} rows={stillOpen} striped />
        </Stack>
      )}
      {tab === "Data safety" && (
        <Table
          headers={["Rule", "What it means"]}
          rows={[
            ["No build here", "This canvas only routes work. Each owning plan carries its own gates."],
            ["Schema and auth", "Every new table, migration, or access change needs explicit approval."],
            ["Patient data", "No AI or outside service gets patient data without a BAA."],
            ["Tenant isolation", "Every new feature filters by tenant on the server."],
            ["Staging", "Click tests on https://cifpdil.staging.fireultimate.app."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table
          headers={["Item", "Why it waits"]}
          rows={[
            ["Training module", "No plan yet. Needed by the forecaster (Analytics 6.2) and training exposures."],
            ["Year-end awards", "From the notes: may not be very useful; later."],
            ["ESO Insights review", "Operator has access and will send screenshots; feeds Analytics Stage 3."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
