import {
  Callout, Card, CardBody, CardHeader, Divider, H1, H2,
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
    id: "0", name: "Stage 0 — Planning only",
    summary: "Analytics is the name for saved incident reports, council printouts, and simple usage facts. Admin Functions > Reports is a placeholder (src/appData.ts around L654, isBuilt false).",
    steps: [
      { n: "0.1", title: "Open the Analytics plan", status: "Done",
        problem: "Incident counts, saved searches, last login, and last report pull have no home.",
        why: "Council and officers need the same numbers without rebuilding the filters each time.",
        fix: "This canvas. Maintenance keeps its own Analytics tab (src/pages/maintenance/MaintenanceReportTabs.tsx). This plan is department incident and usage Analytics.",
        who: "Agent.",
        done: "Plan exists.",
        gate: "None." },
      { n: "0.2", title: "Council list, definitions, and menu placement", status: "Next",
        problem: "Kenny's council printouts, the meaning of 'average time for a call', ALS/BLS source, what counts as a report pull, and where Analytics sits in the menu are not decided.",
        why: "A count is only useful if everyone agrees what it measures.",
        fix: "Operator gets Kenny's list or copies and answers Still open. Agent records answers.",
        who: "Operator.",
        done: "Still open rows marked 'before 1.1' and 'before 2.2' are answered.",
        gate: "None." },
    ],
  },
  {
    id: "1", name: "Stage 1 — Incident Analytics and saved templates",
    summary: "Run a search over incidents, save it as a shared template, and print or export it.",
    steps: [
      { n: "1.1", title: "Analytics page with filters and counts", status: "New",
        problem: "There is no incident Analytics page.",
        why: "Officers should not rebuild 'how many ambulance calls' each month.",
        fix: "Data sources: Incident (receivedAt, type, address, apparatusJson), NerisDraft.payload (incident type, unit times), EmsReport.payload (level of care for ALS/BLS, eTimes). Filters: date range, hours of day, incident type, EMS vs fire, station or district, apparatus. Hours criteria: call length, clock window, or unit hours on scene. First numbers: number of calls, number of each call type, ALS vs BLS, average time for a call (definition is Still open). All queries filter by tenantId on the server. Times 24-hour.",
        who: "Agent; operator click-check.",
        done: "On cifpdil staging, the counts for a chosen month match a hand count of the incident list for the same filters.",
        files: "src/appData.ts (menu item and accessKey), server/auth/accessCatalog.mjs (analytics.view), server/auth/permissions.mjs, new server/analytics/ query module, new src/pages/analytics/AnalyticsPage.tsx.",
        checks: `${VERIFY}. Add node --test for the count queries with two tenants (no cross-tenant rows). Operator: pick last month on cifpdil staging; compare total to the incident list.`,
        gate: "No schema for 1.1. Needs Still open definitions and menu placement." },
      { n: "1.2", title: "Saved report templates", status: "New",
        problem: "Filters cannot be saved.",
        why: "Council numbers should rerun the same way every month.",
        fix: "Save the current filters as a named template. Any admin can create; anyone with analytics.view can view and run. Template stores only filter settings (JSON), never results.",
        who: "Agent; operator click-check.",
        done: "A saved template reruns the same filters next month.",
        files: "prisma/schema.prisma (ReportTemplate, after approval), server/analytics/, src/pages/analytics/.",
        checks: `${VERIFY}. Operator: save 'Ambulance calls last month', reload, run it.`,
        gate: "Schema approval." },
      { n: "1.3", title: "Print and export", status: "New",
        problem: "Council gets printouts; there is no print layout.",
        why: "Kenny prints these for council meetings.",
        fix: "Print-friendly view (browser print) and CSV export of the result table. Header shows department, filters, date range, and printed-at time (24-hour). Each export counts as a report pull (2.2).",
        who: "Agent; operator click-check.",
        done: "A template prints cleanly on one page and exports CSV.",
        files: "src/pages/analytics/ (print CSS), export helper.",
        checks: `${VERIFY}. Operator prints to PDF from cifpdil staging.`,
        gate: "None." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Usage facts",
    summary: "Last desktop and last app sign-in, and a history of report pulls.",
    steps: [
      { n: "2.1", title: "Last desktop and last app sign-in columns", status: "New",
        problem: "Session.lastActiveAt exists, but User has no lastLogin. Desktop and app sessions are not told apart.",
        why: "Admins want to see who uses the website and who uses the app.",
        fix: "On each successful login, record the time and source (desktop or app). Personnel Management shows two columns: Last desktop sign-in and Last app sign-in. Admins only. The app source depends on the phone plan Stage 2.1 mobile session type; until then only the desktop column fills.",
        who: "Operator approves (touches login); agent builds.",
        done: "After signing in on the website and the app, both columns show the right times.",
        files: "server/neris-proxy.mjs (POST /api/auth/login around L6428), server/auth/sessions.mjs, prisma/schema.prisma (two columns or a login log, after approval), Personnel Management page under src/pages/personnel/.",
        checks: `${VERIFY}. Operator: sign in on https://cifpdil.staging.fireultimate.app, open Personnel Management, see today's desktop time.`,
        gate: "Auth-adjacent and schema approval. App column depends on phone plan 2.1." },
      { n: "2.2", title: "Report-pull log and admin history view", status: "New",
        problem: "Report downloads are not logged.",
        why: "Admins want to see who last pulled a report.",
        fix: "Log each download the operator lists (Still open; suggested: NERIS export, EMS export, Analytics print/CSV, payroll CSV, personnel/hydrant CSV exports) with user, time, report type, and filters. Personnel Management shows Last report pull; an admin opens the row to see that user's pull history. Admins only.",
        who: "Agent; operator click-check.",
        done: "Downloading an Analytics CSV shows as that user's latest pull, and the history lists it.",
        files: "prisma/schema.prisma (ReportPullLog, after approval), each download route, Personnel Management page.",
        checks: `${VERIFY}. Operator: export a CSV, then open Personnel Management and the user's pull history.`,
        gate: "Schema approval. Needs the download list." },
    ],
  },
  {
    id: "3", name: "Stage 3 — Dashboards (FirstDue notes P2-33, P2-34, P2-35)",
    summary: "Prebuilt and custom dashboards that pull live data: EMS, Maintenance, Fire Reporting, Injuries, Inspections. The operator calls this a huge selling point for officers and chiefs.",
    steps: [
      { n: "3.1", title: "Named dashboards with live tiles", status: "New",
        problem: "The Dashboard page (src/pages/dashboard/DashboardPage.tsx, react-grid-layout) has one layout of fixed widgets. There is no set of topic dashboards.",
        why: "FirstDue users open Analytics and click between EMS, Maintenance, Fire Reporting, Injuries, and Inspections dashboards that are already built and current.",
        fix: "1) A dashboard is a named layout of tiles. Each tile is a saved report (1.2) shown as a number, chart, or table, refreshed on open. 2) Ship default dashboards: EMS, Maintenance, Fire Reporting, Injuries and exposures, Inspections. 3) Admins copy and edit a default or build a new one. 4) Reuse the existing grid layout from the Dashboard page.",
        who: "Agent; operator picks the default tiles (Still open); operator click-check.",
        done: "Opening Analytics shows the five default dashboards; switching between them loads current numbers for cifpdil only.",
        files: "src/pages/dashboard/DashboardPage.tsx and DashboardWidgets.tsx (reuse), new src/pages/analytics/Dashboards*.tsx, server/analytics/.",
        checks: `${VERIFY}. Add node --test that a tile query never returns another tenant's rows.`,
        gate: "Schema approval for saved dashboards. Depends on 1.1 and 1.2." },
      { n: "3.2", title: "Embed any saved report on a dashboard", status: "New",
        problem: "Saved reports and dashboards are separate ideas today.",
        why: "A chief should pin the exact report they care about.",
        fix: "From any saved report, 'Add to dashboard' picks a dashboard and a tile style. The tile shows the report's latest result and opens the full report on click.",
        who: "Agent; operator click-check.",
        done: "A saved report added to a dashboard shows there and opens on click.",
        files: "src/pages/analytics/.",
        checks: `${VERIFY}.`,
        gate: "Depends on 3.1." },
      { n: "3.3", title: "Share dashboards to people and groups; toggle on the home dashboard", status: "New",
        problem: "Everyone sees the same dashboard page.",
        why: "Example from the notes: a training dashboard with overdue training sent to all personnel or a group, which each person can flip to on their own dashboard page.",
        fix: "An admin shares a dashboard with all personnel, a group (existing Groups), or named people. Each person's Dashboard page gets a switcher listing the dashboards shared with them. Tiles still run under that person's permissions, so nobody sees data their role cannot open.",
        who: "Agent; operator click-check with two accounts.",
        done: "A dashboard shared with a group appears in the switcher for a member of that group and not for someone outside it.",
        files: "Dashboard page, Groups lookup (existing), server/analytics/.",
        checks: `${VERIFY}. Staging: share to a test group on cifpdil, sign in as a member and a non-member.`,
        gate: "Depends on 3.1." },
    ],
  },
  {
    id: "4", name: "Stage 4 — Report builder (ad hoc) and pivot tables (P2-31, P2-32)",
    summary: "FirstDue calls this ADHOC, with starter templates ('First In reports'). We call it Analytics. Build any report from the data, not only the incident filters in Stage 1.",
    steps: [
      { n: "4.1", title: "Report builder with starter templates", status: "New",
        problem: "Stage 1 covers incident counts with fixed filters. Officers will want reports on EMS, inspections, maintenance, personnel, and training too.",
        why: "Without a builder, every new question needs a programmer.",
        fix: "1) Pick a data set (Incidents, NERIS, EMS charts, Inspections, Maintenance and equipment, Personnel, Schedule, Exposures, QM scores). 2) Pick columns, filters, grouping, and sort. 3) Save as a template (1.2). 4) Ship starter templates for common questions. Each data set is a server-side view with a fixed column list and a tenantId filter; the browser never sends raw SQL. Patient-level EMS columns need ems view rights.",
        who: "Agent; operator click-check.",
        done: "An officer builds 'EMS calls by station by month' without code and saves it.",
        files: "server/analytics/ (data set definitions), src/pages/analytics/ReportBuilder*.tsx.",
        checks: `${VERIFY}. node --test for each data set: tenant filter and column allow-list.`,
        gate: "Depends on 1.2. Exposure and QM data sets wait for those features." },
      { n: "4.2", title: "Pivot tables", status: "New",
        problem: "Reports are flat lists.",
        why: "A pivot table regroups rows into a grid you can rearrange, for example stations down the side, months across the top, call counts in the cells. Officers can answer a new question by dragging fields instead of asking for a new report.",
        fix: "Pivot view for any report result: choose row field, column field, and value (count, sum, average, minimum, maximum). Export the pivot to CSV. Save the pivot setup with the template.",
        who: "Agent; operator click-check.",
        done: "A saved pivot of calls by station and month matches the flat report totals.",
        files: "src/pages/analytics/.",
        checks: `${VERIFY}. Unit test the pivot math.`,
        gate: "Depends on 4.1." },
      { n: "4.3", title: "Expiring and due-soon reports", status: "New",
        problem: "Nothing lists gear, hose, or SCBA cylinders coming due.",
        why: "From the notes: show when gear and hose expire, and when one SCBA bottle is due for hydro, also show how many others are due in the next 3 months.",
        fix: "Starter templates over Maintenance, Equipment, Assets, and PPE due dates: expiring now, due in 30, 60, 90 days, grouped by type and station. Uses next-due dates from Logistics 3.5 bulk tests and PPE (Logistics 5.1).",
        who: "Agent.",
        done: "The report lists every item due in the next 3 months for cifpdil.",
        files: "server/analytics/ data sets for maintenance and equipment.",
        checks: `${VERIFY}.`,
        gate: "Depends on 4.1 and Logistics 3.5 or 5.1 for data." },
    ],
  },
  {
    id: "5", name: "Stage 5 — Scheduled reports and delivery (P2-31)",
    summary: "Run a report on a schedule or a trigger and send it to people, groups, or an outside system.",
    steps: [
      { n: "5.1", title: "Report schedules and triggers", status: "New",
        problem: "Reports only run when someone opens them.",
        why: "Examples from the notes: every Monday, every 6 months, or after a set number of a certain call type.",
        fix: "Each saved report can have schedules (daily, weekly on a day, monthly, every N months) and count triggers (after X calls of type Y since the last send). Times are 24-hour, department time zone. Runs on the shared job runner (Shared foundations Stage 8).",
        who: "Agent; operator click-check.",
        done: "A weekly Monday 0700 schedule produces a run each Monday on staging.",
        files: "server/analytics/, shared job runner (Shared foundations 8.1).",
        checks: `${VERIFY}. node --test for next-run calculation and the count trigger.`,
        gate: "Depends on Shared foundations Stage 8 and schema approval for schedules." },
      { n: "5.2", title: "Send to people, groups, or SFTP", status: "New",
        problem: "No delivery exists for reports.",
        why: "Chiefs want the report in their inbox. Some agencies want the file dropped automatically into another system's folder (SFTP: a secure file drop on another server).",
        fix: "Delivery targets: named people, Groups, or an SFTP destination (host, folder, username; the password or key stays in server secret storage, never payloadJson). Email uses the existing Resend setup. Each send is logged as a report pull (2.2).",
        who: "Agent; operator approves any secret storage design.",
        done: "A scheduled report arrives by email to a test group, and a test SFTP folder receives the CSV.",
        files: "server/notifications/ (email), shared delivery helpers (Shared foundations 8.2).",
        checks: `${VERIFY}. Staging: send to the operator's email; SFTP to a test server only.`,
        gate: "Depends on Shared foundations 8.2. SFTP credentials storage needs approval." },
    ],
  },
  {
    id: "6", name: "Stage 6 — Score card and forecaster (P2-15, P2-16, P2-36, P2-37)",
    summary: "Personal report scores and a default 'forecaster' dashboard that compares training with results.",
    steps: [
      { n: "6.1", title: "Score card data in Analytics", status: "New",
        problem: "QM scores (NEMSIS plan 16.2) and AI QA scores (AI assistant plan 2.3) will exist but are not reportable.",
        why: "The notes ask for score cards on each person's dashboard and in Analytics, and maybe year-end awards.",
        fix: "A QM scores data set for the report builder, a personal score card tile for each member (their own scores only), and an officer view by crew or shift. Awards report is a saved template, later.",
        who: "Agent after NEMSIS 16.2.",
        done: "A member sees only their own score card; an officer sees the crew view.",
        files: "server/analytics/, Dashboard tile.",
        checks: `${VERIFY}. node --test that a member cannot read another member's scores.`,
        gate: "Depends on NEMSIS plan 16.2 and 4.1." },
      { n: "6.2", title: "Forecaster dashboard: training vs results", status: "New",
        problem: "No view links training to field results.",
        why: "Example from the notes: successful intubations in the last 6 months, how many people attended intubation training, and the success rate in the 6 months after. It shows what to train on each month or quarter. FirstDue ships it as a standard dashboard, modeled on FirstWatch.",
        fix: "A default dashboard with side-by-side comparisons over a chosen skill: field success rate before and after a training date, attendance, and a 'focus next' list ranked by drop in success. Needs a training data source. There is no Training module yet (menu shell only in src/appData.ts), so this waits for a training plan.",
        who: "Agent after a Training module exists.",
        done: "The intubation example renders from real EMS and training data on staging.",
        files: "server/analytics/, EMS procedure data, future training tables.",
        checks: `${VERIFY}.`,
        gate: "Depends on a Training module (no plan yet) and 4.1." },
    ],
  },
];

const decided = [
  ["2026-12-16", "Name", "Call this work Analytics, not Reports."],
  ["2026-12-16", "Order", "After NEMSIS, the phone app, Logistics, and payroll. Before dispatch audio."],
  ["2026-12-16 evening", "Templates", "Any admin can create a saved template."],
  ["2026-12-16 evening", "First filters", "Date range, hours of day, incident type, EMS vs fire, station or district, and apparatus."],
  ["2026-12-16 evening", "Who sees pulls", "Admins only."],
  ["2026-12-17", "First numbers", "Number of calls, number of each call type, ALS or BLS, and average time for a call. Admins run reports for all Analytics."],
  ["2026-12-17", "EMS MC", "EMS Management & Consultants (emsmc.com). Billing comes from the EMS chart. No public API docs found."],
  ["2026-12-17 afternoon", "Templates", "Anyone can view a saved template. Pull history stays with the individual. FirstDue-style pinned dashboard is later."],
  ["2026-12-17 afternoon", "Hours criteria", "Call length, clock window, or unit hours on scene."],
  ["2026-12-17 afternoon", "Last login", "Two columns: last desktop sign-in and last app sign-in."],
  ["2026-12-17 afternoon", "Report pull", "Any report download counts. Admin can open a user's pull history."],
  ["2026-12-17 afternoon", "EMS MC customers", "Kankakee and CI EMS already send to EMS MC. Format not known yet."],
  ["2026-12-20", "FirstDue notes", "Dashboards, report builder, pivot tables, scheduled reports with delivery, expiring-items reports, score card, and the forecaster are Stages 3 to 6. Operator: Analytics is a major selling point at the officer and chief level. This replaces the 2026-12-17 note that a pinned dashboard is later. Source: docs/meetings/2026-12-17-firstdue-demo-notes.md (P2-31 to P2-37)."],
  ["2026-12-29", "Definitions", "Analytics is a new main menu. Average call time = alarm received to last unit clear. General council templates now; Kenny's list later."],
  ["2026-12-29", "Boards", "Named analytics boards with widgets; default ones per topic; Admin and Sub Admin edit and create; a board can be assigned to a main menu so clicking that menu shows it instead of cards. Called Insight Boards (not 'dashboard'). Sprint C5."],
];

const stillOpen = [
  ["Council list (before 1.1)", "Kenny's current council printouts: which numbers and layout?"],
  ["Average time for a call (before 1.1)", "Received to last unit clear? Dispatch to first on scene? Per unit or per call?"],
  ["ALS / BLS (before 1.1)", "Take it from the EMS chart level of care? What about fire calls with no chart?"],
  ["Menu placement (before 1.1)", "Replace the Admin Functions > Reports placeholder, or a new top-level Analytics menu?"],
  ["Pull list (before 2.2)", "Which downloads count? Suggested: NERIS export, EMS export, Analytics print/CSV, payroll CSV, personnel and hydrant CSV."],
  ["ESO Insights screenshots (before 3.1)", "Operator now has ESO Insights access and will send screenshots of its prebuilt reports. FirstDue dashboard screenshots are still welcome."],
  ["Default dashboard tiles (before 3.1)", "Which tiles go on the EMS, Maintenance, Fire Reporting, Injuries, and Inspections defaults?"],
  ["FirstWatch (before 6.2)", "Does any department we serve already use FirstWatch? Its reports are a good model for the forecaster."],
  ["EMS MC format", "What do Kankakee and CI EMS send today: NEMSIS file, portal upload, or something else?"],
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
  const tabs = ["Start here", "Stage 0", "Stage 1", "Stage 2", "Stage 3", "Stage 4", "Stage 5", "Stage 6", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Start here");
  const stageFor: Record<string, string> = { "Stage 0": "0", "Stage 1": "1", "Stage 2": "2", "Stage 3": "3", "Stage 4": "4", "Stage 5": "5", "Stage 6": "6" };
  const st = stages.find((s) => s.id === stageFor[tab]);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 29, 2026 (Chicago) · Kankakee sprint (docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx): count engine → C0; 1.1–1.3 and 2.2 → C4; 3.1–3.3 and 4.3 → C5; 4.1–4.2 → C6; 5.1 (email) and 6.1 → C7; 2.1, 5.2 SFTP and the real 6.2 forecaster after the demo · Earlier: December 20, 2026 (Chicago) · FirstDue notes added as Stages 3 to 6 · Branch features/worktree-3 · Planning only · Next is Stage 0.2 definitions</Text>
        <H1>Fire Ultimate — Analytics plan</H1>
      </Stack>
      <Callout tone="info" title="Next: Stage 0.2">
        Get Kenny's council list, define 'average time for a call' and ALS/BLS, pick the menu placement, and list which downloads count as a pull. No Analytics code in this pass.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={12}>
          <Text>Analytics saves search filters as report templates, prints the council numbers, and shows last sign-ins and report pulls. Maintenance Cost and Downtime stays on the Maintenance page.</Text>
          <Table
            headers={["Stage", "Purpose", "Schema or auth?"]}
            rows={[
              ["0", "Council list, definitions, menu placement", "None."],
              ["1", "Analytics page, saved templates, print/export", "1.1 none. 1.2 schema."],
              ["2", "Last sign-ins, report-pull log", "Schema. 2.1 touches login; needs approval."],
              ["3", "Dashboards: defaults, embed reports, share to people and groups", "Schema for saved dashboards."],
              ["4", "Report builder, pivot tables, expiring-items reports", "Builds on 1.2 templates."],
              ["5", "Scheduled reports and delivery (email, SFTP)", "Schema; depends on Shared foundations Stage 8."],
              ["6", "Score card and forecaster", "Depends on NEMSIS 16.2 and a Training module."],
            ]}
          />
          <Callout tone="warning" title="Hard rules">
            Click tests only on cifpdil staging. Every query filters by tenantId on the server. 24-hour time. No schema, migration, or auth without approval.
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
            ["Tenant isolation", "Templates, counts, and usage facts stay inside one department. Filter by tenantId in the query, not after."],
            ["Patient data", "Analytics shows counts and averages, not patient names or chart text."],
            ["Usage facts", "Sign-in times and pull history are admin-only in the API."],
            ["Schema", "Template, login, and pull-log tables wait for approval. Neon backup branch first."],
            ["Staging", "Click tests on https://cifpdil.staging.fireultimate.app."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table
          headers={["Item", "Why it waits"]}
          rows={[
            ["Year-end awards from score cards", "From the FirstDue notes (P2-15): may not be very useful. A saved report after 6.1, later."],
            ["Training module", "No plan yet. The forecaster (6.2) and training exposures need it."],
            ["EMS MC", "Billing company. Send format unknown; billing work, not a chart field."],
            ["Conditionally required vitals", "Belongs on the NEMSIS plan after Stage 11.5's required-vitals setting."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
